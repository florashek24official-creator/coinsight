-- ==============================================================================
-- Coinsight — Production Database Architecture
-- Migration 12: Subscriptions Management, Auditable Payment Linking & RLS
-- File: supabase/migrations/20261119160000_subscriptions_management.sql
-- ==============================================================================
-- Financial & Architectural Guarantees:
-- 1. A subscription is a recurring commitment tracking record, NEVER a ledger
--    transaction. Creating, updating, pausing, cancelling, expiring, or archiving
--    a subscription never alters account balances, income, expenses, or net worth.
-- 2. Only actual expense transactions in public.transactions represent real
--    payments. public.subscription_payments links an existing expense transaction
--    1:1 to a subscription billing period.
-- 3. Composite foreign keys enforce multi-tenant user ownership across
--    subscriptions, categories (expense-only), accounts, and linked expense
--    transactions (matching user_id, account_id, type = 'expense', and exact amount).
-- 4. Concurrency-Safe Account & Financial Attribution Protection:
--    The composite foreign key:
--      fk_subscription_payments_transaction_ownership
--      (transaction_id, user_id, account_id, transaction_type, amount)
--      REFERENCES public.transactions(id, user_id, account_id, type, amount)
--      ON DELETE NO ACTION ON UPDATE NO ACTION DEFERRABLE INITIALLY IMMEDIATE
--    guarantees at the PostgreSQL C-level (via GetLatestSnapshot() in RI triggers)
--    that any concurrent or sequential attempt to mutate account_id, amount,
--    type, or user_id on a linked transaction is immediately rejected, eliminating
--    statement-snapshot visibility race conditions.
-- 5. One full payment per subscription billing period:
--    uq_subscription_payments_billing_period UNIQUE (subscription_id, billing_period_date)
--    plus pre-check in enforce_subscription_payment_integrity() prevents duplicate
--    payments for the same billing period while uq_subscription_payments_transaction
--    UNIQUE (transaction_id) prevents linking any expense transaction more than once.
-- 6. Individual monetary amounts are stored as BIGINT in integer paise, while
--    aggregate payment totals in public.subscription_payment_summaries use
--    exact PostgreSQL NUMERIC and native BIGINT counts.
-- 7. Historical payment records are append-only, subscriptions with payment
--    history cannot be deleted (must be cancelled or archived), and linked
--    transactions are protected from deletion or id/user_id/account_id/type/amount
--    mutation while preserving metadata editing (description, merchant, notes).
-- 8. Safe Repeatability & Upgrades:
--    Idempotent preflight checks verify prerequisite constraints on accounts,
--    categories, and transactions, gracefully backfill account_id if upgrading
--    an existing installation, and validate duplicate constraints without data loss.
-- ==============================================================================

BEGIN;

-- ------------------------------------------------------------------------------
-- 1. PREREQUISITE COMPOSITE UNIQUE CONSTRAINTS FOR COMPOSITE FOREIGN KEYS
-- ------------------------------------------------------------------------------
-- 1a. Ensure uq_accounts_id_user on public.accounts(id, user_id)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_catalog.pg_constraint c
        WHERE c.conrelid = 'public.accounts'::regclass
          AND c.conname = 'uq_accounts_id_user'
    ) THEN
        IF EXISTS (
            SELECT 1 FROM public.accounts GROUP BY id, user_id HAVING COUNT(*) > 1
        ) THEN
            RAISE EXCEPTION
                'Coinsight Migration Preflight Error: Duplicate (id, user_id) rows found in public.accounts.'
                USING ERRCODE = '23505';
        END IF;

        ALTER TABLE public.accounts
            ADD CONSTRAINT uq_accounts_id_user UNIQUE (id, user_id);
    END IF;
END $$;

-- 1b. Ensure uq_categories_id_user_type on public.categories(id, user_id, type)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_catalog.pg_constraint c
        WHERE c.conrelid = 'public.categories'::regclass
          AND c.conname = 'uq_categories_id_user_type'
    ) THEN
        IF EXISTS (
            SELECT 1 FROM public.categories GROUP BY id, user_id, type HAVING COUNT(*) > 1
        ) THEN
            RAISE EXCEPTION
                'Coinsight Migration Preflight Error: Duplicate (id, user_id, type) rows found in public.categories.'
                USING ERRCODE = '23505';
        END IF;

        ALTER TABLE public.categories
            ADD CONSTRAINT uq_categories_id_user_type UNIQUE (id, user_id, type);
    END IF;
END $$;

-- 1c. Ensure composite unique constraints on public.transactions
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_catalog.pg_constraint c
        WHERE c.conrelid = 'public.transactions'::regclass
          AND c.conname = 'uq_transactions_id_user'
    ) THEN
        ALTER TABLE public.transactions
            ADD CONSTRAINT uq_transactions_id_user UNIQUE (id, user_id);
    END IF;

    -- Composite unique including account_id for referential account immutability
    IF NOT EXISTS (
        SELECT 1
        FROM pg_catalog.pg_constraint c
        WHERE c.conrelid = 'public.transactions'::regclass
          AND c.conname = 'uq_transactions_id_user_account_type_amount'
    ) THEN
        IF EXISTS (
            SELECT 1
            FROM public.transactions
            GROUP BY id, user_id, account_id, type, amount
            HAVING COUNT(*) > 1
        ) THEN
            RAISE EXCEPTION
                'Coinsight Migration Preflight Error: Duplicate (id, user_id, account_id, type, amount) rows found in public.transactions.'
                USING ERRCODE = '23505';
        END IF;

        ALTER TABLE public.transactions
            ADD CONSTRAINT uq_transactions_id_user_account_type_amount
            UNIQUE (id, user_id, account_id, type, amount);
    END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 2. SUBSCRIPTIONS TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    provider TEXT,
    category_id UUID,
    category_type TEXT NOT NULL DEFAULT 'expense',
    account_id UUID,
    description TEXT,
    amount BIGINT NOT NULL,
    currency TEXT NOT NULL DEFAULT 'INR',
    billing_frequency TEXT NOT NULL,
    billing_interval INTEGER NOT NULL DEFAULT 1,
    custom_interval_unit TEXT,
    anchor_day INTEGER,
    billing_start_date DATE NOT NULL,
    next_billing_date DATE NOT NULL,
    trial_start_date DATE,
    trial_end_date DATE,
    reminder_days_before INTEGER DEFAULT 3,
    status TEXT NOT NULL DEFAULT 'active',
    is_archived BOOLEAN NOT NULL DEFAULT FALSE,
    paused_at TIMESTAMPTZ,
    cancelled_at TIMESTAMPTZ,
    expired_at TIMESTAMPTZ,
    archived_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    -- Constraints
    CONSTRAINT chk_subscriptions_name_length
        CHECK (char_length(btrim(name)) BETWEEN 1 AND 100),
    CONSTRAINT chk_subscriptions_provider_length
        CHECK (provider IS NULL OR char_length(btrim(provider)) <= 100),
    CONSTRAINT chk_subscriptions_description_length
        CHECK (description IS NULL OR char_length(btrim(description)) <= 500),
    CONSTRAINT chk_subscriptions_amount_positive
        CHECK (amount > 0 AND amount <= 1000000000000),
    CONSTRAINT chk_subscriptions_currency_format
        CHECK (currency ~ '^[A-Z]{3}$'),
    CONSTRAINT chk_subscriptions_expense_category_only
        CHECK (category_type = 'expense'),
    CONSTRAINT chk_subscriptions_frequency_valid
        CHECK (
            billing_frequency IN (
                'daily',
                'weekly',
                'monthly',
                'quarterly',
                'half_yearly',
                'yearly',
                'custom'
            )
        ),
    CONSTRAINT chk_subscriptions_interval_valid
        CHECK (billing_interval >= 1 AND billing_interval <= 365),
    CONSTRAINT chk_subscriptions_custom_unit_rule
        CHECK (
            (
                billing_frequency = 'custom' AND
                custom_interval_unit IN ('days', 'weeks', 'months', 'years')
            ) OR (
                billing_frequency <> 'custom' AND
                custom_interval_unit IS NULL AND
                billing_interval = 1
            )
        ),
    CONSTRAINT chk_subscriptions_anchor_day_valid
        CHECK (anchor_day IS NULL OR (anchor_day BETWEEN 1 AND 31)),
    CONSTRAINT chk_subscriptions_next_billing_after_start
        CHECK (next_billing_date >= billing_start_date),
    CONSTRAINT chk_subscriptions_trial_dates_valid
        CHECK (
            (trial_start_date IS NULL AND trial_end_date IS NULL) OR
            (
                trial_end_date IS NOT NULL AND
                (trial_start_date IS NULL OR trial_end_date >= trial_start_date)
            )
        ),
    CONSTRAINT chk_subscriptions_trial_status_requires_end_date
        CHECK (status <> 'trial' OR trial_end_date IS NOT NULL),
    CONSTRAINT chk_subscriptions_reminder_valid
        CHECK (
            reminder_days_before IS NULL OR
            reminder_days_before IN (0, 1, 3, 7)
        ),
    CONSTRAINT chk_subscriptions_status_valid
        CHECK (status IN ('active', 'trial', 'paused', 'cancelled', 'expired')),
    CONSTRAINT chk_subscriptions_archived_timestamp
        CHECK (
            (is_archived = TRUE AND archived_at IS NOT NULL) OR
            (is_archived = FALSE AND archived_at IS NULL)
        ),

    -- Composite Unique for child foreign key ownership verification
    CONSTRAINT uq_subscriptions_id_user UNIQUE (id, user_id),

    -- Composite Foreign Keys enforcing multi-tenant ownership & expense category type
    CONSTRAINT fk_subscriptions_category_ownership
        FOREIGN KEY (category_id, user_id, category_type)
        REFERENCES public.categories(id, user_id, type)
        ON DELETE SET NULL (category_id),

    CONSTRAINT fk_subscriptions_account_ownership
        FOREIGN KEY (account_id, user_id)
        REFERENCES public.accounts(id, user_id)
        ON DELETE SET NULL (account_id)
);

COMMENT ON TABLE public.subscriptions IS
'User-scoped recurring subscription commitments, billing schedules, trial windows, and reminder preferences. Does not modify account balances.';
COMMENT ON COLUMN public.subscriptions.amount IS
'Recurring subscription billing amount in integer minor currency units (paise).';
COMMENT ON COLUMN public.subscriptions.anchor_day IS
'Original day-of-month anchor (1..31) used for month/quarter/half-year/year billing cycles to prevent month-end and leap-year date drift.';
COMMENT ON COLUMN public.subscriptions.reminder_days_before IS
'Configured reminder lead time in days before next_billing_date (0 = on billing date, 1, 3, 7, or NULL for disabled).';

-- Performance indexes for subscription queries
CREATE INDEX IF NOT EXISTS idx_subscriptions_user_status_next_billing
    ON public.subscriptions (user_id, is_archived, status, next_billing_date ASC);

CREATE INDEX IF NOT EXISTS idx_subscriptions_user_category
    ON public.subscriptions (user_id, category_id)
    WHERE category_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_subscriptions_user_account
    ON public.subscriptions (user_id, account_id)
    WHERE account_id IS NOT NULL;

-- Apply reusable updated_at trigger
DROP TRIGGER IF EXISTS trg_subscriptions_updated_at ON public.subscriptions;
CREATE TRIGGER trg_subscriptions_updated_at
    BEFORE UPDATE ON public.subscriptions
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 3. SUBSCRIPTION PAYMENTS TABLE (AUDITABLE 1:1 EXPENSE TRANSACTION LINKS)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.subscription_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
    subscription_id UUID NOT NULL,
    transaction_id UUID NOT NULL,
    account_id UUID NOT NULL,
    transaction_type TEXT NOT NULL DEFAULT 'expense',
    amount BIGINT NOT NULL,
    paid_date DATE NOT NULL DEFAULT CURRENT_DATE,
    billing_period_date DATE NOT NULL,
    note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    -- Constraints
    CONSTRAINT chk_subscription_payments_amount_positive
        CHECK (amount > 0 AND amount <= 1000000000000),
    CONSTRAINT chk_subscription_payments_expense_only
        CHECK (transaction_type = 'expense'),
    CONSTRAINT chk_subscription_payments_note_length
        CHECK (note IS NULL OR char_length(btrim(note)) <= 500),

    -- Prevent a single transaction from ever being linked to more than one subscription payment
    CONSTRAINT uq_subscription_payments_transaction
        UNIQUE (transaction_id),
    CONSTRAINT uq_subscription_payments_user_transaction
        UNIQUE (user_id, transaction_id),

    -- Prevent duplicate full payments for the same subscription billing period
    CONSTRAINT uq_subscription_payments_billing_period
        UNIQUE (subscription_id, billing_period_date),

    -- Composite Foreign Keys enforcing user ownership, expense type, and 1:1 amount matching.
    CONSTRAINT fk_subscription_payments_subscription_ownership
        FOREIGN KEY (subscription_id, user_id)
        REFERENCES public.subscriptions(id, user_id)
        ON DELETE NO ACTION
        DEFERRABLE INITIALLY DEFERRED,

    -- Composite Foreign Key including account_id for referential account immutability
    CONSTRAINT fk_subscription_payments_transaction_ownership
        FOREIGN KEY (transaction_id, user_id, account_id, transaction_type, amount)
        REFERENCES public.transactions(id, user_id, account_id, type, amount)
        ON DELETE NO ACTION
        ON UPDATE NO ACTION
        DEFERRABLE INITIALLY IMMEDIATE
);

-- Safe upgrade migration logic for environments where public.subscription_payments
-- already existed without account_id, uq_subscription_payments_billing_period, or updated FK:
DO $$
DECLARE
    v_dup RECORD;
    v_mismatch RECORD;
    v_unresolvable RECORD;
BEGIN
    -- 3a. Ensure account_id column exists
    IF NOT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'subscription_payments'
          AND column_name = 'account_id'
    ) THEN
        ALTER TABLE public.subscription_payments
            ADD COLUMN account_id UUID;
    END IF;

    -- 3b. Verify consistency of any existing non-NULL account_id against linked transaction
    SELECT
        sp.id AS payment_id,
        sp.subscription_id,
        sp.transaction_id,
        sp.account_id AS payment_account_id,
        t.account_id AS transaction_account_id
    INTO v_mismatch
    FROM public.subscription_payments sp
    JOIN public.transactions t ON t.id = sp.transaction_id
    WHERE sp.account_id IS NOT NULL
      AND sp.account_id IS DISTINCT FROM t.account_id
    LIMIT 1;

    IF FOUND THEN
        RAISE EXCEPTION
            'Coinsight Migration Preflight Error: subscription_payment % (subscription %) has account_id % which conflicts with linked transaction % account_id %.',
            v_mismatch.payment_id,
            v_mismatch.subscription_id,
            v_mismatch.payment_account_id,
            v_mismatch.transaction_id,
            v_mismatch.transaction_account_id
            USING ERRCODE = '23514';
    END IF;

    -- 3c. Backfill NULL account_id values from linked transactions
    UPDATE public.subscription_payments sp
    SET account_id = t.account_id
    FROM public.transactions t
    WHERE t.id = sp.transaction_id
      AND sp.account_id IS NULL;

    -- 3d. Check for unresolvable account_id rows (missing transaction or NULL account_id on transaction)
    SELECT
        sp.id AS payment_id,
        sp.subscription_id,
        sp.transaction_id
    INTO v_unresolvable
    FROM public.subscription_payments sp
    WHERE sp.account_id IS NULL
    LIMIT 1;

    IF FOUND THEN
        RAISE EXCEPTION
            'Coinsight Migration Preflight Error: Found subscription_payment % (subscription %) with unresolvable transaction % or NULL account_id.',
            v_unresolvable.payment_id,
            v_unresolvable.subscription_id,
            v_unresolvable.transaction_id
            USING ERRCODE = '23502';
    END IF;

    -- 3e. Enforce NOT NULL on account_id regardless of whether column already existed
    ALTER TABLE public.subscription_payments
        ALTER COLUMN account_id SET NOT NULL;

    -- 3f. Ensure uq_subscription_payments_billing_period exists
    IF NOT EXISTS (
        SELECT 1
        FROM pg_catalog.pg_constraint c
        WHERE c.conrelid = 'public.subscription_payments'::regclass
          AND c.conname = 'uq_subscription_payments_billing_period'
    ) THEN
        -- Preflight check for duplicate billing periods
        SELECT
            p.subscription_id,
            p.billing_period_date,
            COUNT(*) AS dup_count
        INTO v_dup
        FROM public.subscription_payments p
        GROUP BY p.subscription_id, p.billing_period_date
        HAVING COUNT(*) > 1
        LIMIT 1;

        IF FOUND THEN
            RAISE EXCEPTION
                'Coinsight Migration Preflight Error: Duplicate subscription payments found for subscription % on billing_period_date % (% rows). Resolve duplicate billing-period rows before adding uq_subscription_payments_billing_period.',
                v_dup.subscription_id,
                v_dup.billing_period_date,
                v_dup.dup_count
                USING ERRCODE = '23505';
        END IF;

        ALTER TABLE public.subscription_payments
            ADD CONSTRAINT uq_subscription_payments_billing_period
            UNIQUE (subscription_id, billing_period_date);
    END IF;

    -- 3g. Ensure fk_subscription_payments_transaction_ownership references (id, user_id, account_id, type, amount)
    IF EXISTS (
        SELECT 1
        FROM pg_catalog.pg_constraint c
        WHERE c.conrelid = 'public.subscription_payments'::regclass
          AND c.conname = 'fk_subscription_payments_transaction_ownership'
    ) THEN
        ALTER TABLE public.subscription_payments
            DROP CONSTRAINT fk_subscription_payments_transaction_ownership;
    END IF;

    ALTER TABLE public.subscription_payments
        ADD CONSTRAINT fk_subscription_payments_transaction_ownership
        FOREIGN KEY (transaction_id, user_id, account_id, transaction_type, amount)
        REFERENCES public.transactions(id, user_id, account_id, type, amount)
        ON DELETE NO ACTION
        ON UPDATE NO ACTION
        DEFERRABLE INITIALLY IMMEDIATE;
END $$;

COMMENT ON TABLE public.subscription_payments IS
'Auditable 1:1 links between subscription billing periods and actual expense transactions in public.transactions.';
COMMENT ON COLUMN public.subscription_payments.transaction_id IS
'References the actual expense transaction in public.transactions that settled this subscription payment.';
COMMENT ON COLUMN public.subscription_payments.account_id IS
'The financial account from which the expense transaction was paid, protected against mutation by composite foreign key.';
COMMENT ON COLUMN public.subscription_payments.billing_period_date IS
'The scheduled subscription billing date settled by this payment (unique per subscription_id).';

-- Performance indexes for subscription payment history
CREATE INDEX IF NOT EXISTS idx_subscription_payments_pagination
    ON public.subscription_payments (user_id, subscription_id, paid_date DESC, created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_subscription_payments_account
    ON public.subscription_payments (user_id, account_id);

-- ------------------------------------------------------------------------------
-- 4. SUBSCRIPTIONS LIFECYCLE & INTEGRITY TRIGGER
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_subscription_integrity()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_cat_type TEXT;
    v_cat_active BOOLEAN;
    v_acc_active BOOLEAN;
BEGIN
    IF TG_OP = 'DELETE' THEN
        -- Allow cascade deletion when the owning auth.users record is being removed;
        -- clean up dependent payment records first so immediate/deferred FKs never block cascade order.
        IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = OLD.user_id) THEN
            DELETE FROM public.subscription_payments
            WHERE user_id = OLD.user_id
              AND subscription_id = OLD.id;
            RETURN OLD;
        END IF;

        -- Prevent deleting subscriptions that have recorded payment history
        IF EXISTS (
            SELECT 1
            FROM public.subscription_payments
            WHERE subscription_id = OLD.id
            LIMIT 1
        ) THEN
            RAISE EXCEPTION
                'Coinsight Error: Subscription "%" cannot be deleted because it has recorded payment history. Cancel or archive the subscription instead.',
                OLD.name
                USING ERRCODE = '23514';
        END IF;

        RETURN OLD;
    END IF;

    -- Normalize text fields on INSERT and UPDATE
    IF NEW.name IS NOT NULL THEN
        NEW.name := btrim(NEW.name);
    END IF;

    IF NEW.provider IS NOT NULL THEN
        NEW.provider := NULLIF(btrim(NEW.provider), '');
    END IF;

    IF NEW.description IS NOT NULL THEN
        NEW.description := NULLIF(btrim(NEW.description), '');
    END IF;

    NEW.category_type := 'expense';

    IF NEW.billing_frequency <> 'custom' THEN
        NEW.billing_interval := 1;
        NEW.custom_interval_unit := NULL;
    END IF;

    IF NEW.anchor_day IS NULL AND NEW.billing_start_date IS NOT NULL THEN
        NEW.anchor_day := EXTRACT(DAY FROM NEW.billing_start_date)::INTEGER;
    END IF;

    IF TG_OP = 'UPDATE' THEN
        IF (OLD.id IS DISTINCT FROM NEW.id) OR (OLD.user_id IS DISTINCT FROM NEW.user_id) THEN
            RAISE EXCEPTION 'Coinsight Error: Subscription identifier and user ownership are immutable.'
                USING ERRCODE = '23514';
        END IF;
    END IF;

    -- Validate optional category reference (must belong to user, be expense type, and if newly assigned, be active)
    IF NEW.category_id IS NOT NULL THEN
        SELECT type, COALESCE(is_active, TRUE)
        INTO v_cat_type, v_cat_active
        FROM public.categories
        WHERE id = NEW.category_id
          AND user_id = NEW.user_id
        FOR SHARE;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Coinsight Error: Selected category % does not exist or does not belong to you.', NEW.category_id
                USING ERRCODE = '23503';
        END IF;

        IF v_cat_type <> 'expense' THEN
            RAISE EXCEPTION 'Coinsight Error: Subscriptions can only be assigned to expense categories.'
                USING ERRCODE = '23514';
        END IF;

        IF (TG_OP = 'INSERT' OR NEW.category_id IS DISTINCT FROM OLD.category_id) AND NOT v_cat_active THEN
            RAISE EXCEPTION 'Coinsight Error: Cannot assign an archived category to a subscription.'
                USING ERRCODE = '23514';
        END IF;
    END IF;

    -- Validate optional account reference (must belong to user, and if newly assigned, be active)
    IF NEW.account_id IS NOT NULL THEN
        SELECT COALESCE(is_active, TRUE)
        INTO v_acc_active
        FROM public.accounts
        WHERE id = NEW.account_id
          AND user_id = NEW.user_id
        FOR SHARE;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Coinsight Error: Selected account % does not exist or does not belong to you.', NEW.account_id
                USING ERRCODE = '23503';
        END IF;

        IF (TG_OP = 'INSERT' OR NEW.account_id IS DISTINCT FROM OLD.account_id) AND NOT v_acc_active THEN
            RAISE EXCEPTION 'Coinsight Error: Cannot assign an archived account to a subscription.'
                USING ERRCODE = '23514';
        END IF;
    END IF;

    -- Maintain status lifecycle timestamps with consistent cleanup:
    -- - active / trial: Clear paused_at, cancelled_at, and expired_at
    -- - paused: Preserve or initialize paused_at; clear cancelled_at and expired_at
    -- - cancelled: Preserve or initialize cancelled_at; clear paused_at and expired_at
    -- - expired: Preserve or initialize expired_at; clear paused_at and cancelled_at
    IF NEW.status IN ('active', 'trial') THEN
        NEW.paused_at := NULL;
        NEW.cancelled_at := NULL;
        NEW.expired_at := NULL;
    ELSIF NEW.status = 'paused' THEN
        IF TG_OP = 'UPDATE' AND OLD.status = 'paused' AND OLD.paused_at IS NOT NULL THEN
            NEW.paused_at := OLD.paused_at;
        ELSE
            NEW.paused_at := COALESCE(NEW.paused_at, now());
        END IF;
        NEW.cancelled_at := NULL;
        NEW.expired_at := NULL;
    ELSIF NEW.status = 'cancelled' THEN
        IF TG_OP = 'UPDATE' AND OLD.status = 'cancelled' AND OLD.cancelled_at IS NOT NULL THEN
            NEW.cancelled_at := OLD.cancelled_at;
        ELSE
            NEW.cancelled_at := COALESCE(NEW.cancelled_at, now());
        END IF;
        NEW.paused_at := NULL;
        NEW.expired_at := NULL;
    ELSIF NEW.status = 'expired' THEN
        IF TG_OP = 'UPDATE' AND OLD.status = 'expired' AND OLD.expired_at IS NOT NULL THEN
            NEW.expired_at := OLD.expired_at;
        ELSE
            NEW.expired_at := COALESCE(NEW.expired_at, now());
        END IF;
        NEW.paused_at := NULL;
        NEW.cancelled_at := NULL;
    END IF;

    -- Maintain archived_at timestamp consistently with is_archived flag
    IF NEW.is_archived = TRUE THEN
        IF TG_OP = 'UPDATE' AND OLD.is_archived = TRUE AND OLD.archived_at IS NOT NULL THEN
            NEW.archived_at := OLD.archived_at;
        ELSE
            NEW.archived_at := COALESCE(NEW.archived_at, now());
        END IF;
    ELSE
        NEW.archived_at := NULL;
    END IF;

    RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.enforce_subscription_integrity() IS
'Enforces ownership immutability, expense category/account validation, lifecycle timestamp consistency, and prevents deleting subscriptions with payment history.';

REVOKE EXECUTE ON FUNCTION public.enforce_subscription_integrity() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.enforce_subscription_integrity() FROM anon;

DROP TRIGGER IF EXISTS trg_subscriptions_enforce_integrity ON public.subscriptions;
CREATE TRIGGER trg_subscriptions_enforce_integrity
    BEFORE INSERT OR UPDATE OR DELETE ON public.subscriptions
    FOR EACH ROW
    EXECUTE FUNCTION public.enforce_subscription_integrity();

-- ------------------------------------------------------------------------------
-- 5. CONCURRENCY-SAFE SUBSCRIPTION PAYMENT LINKING TRIGGER
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_subscription_payment_integrity()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_sub_amount BIGINT;
    v_sub_status TEXT;
    v_sub_archived BOOLEAN;
    v_sub_name TEXT;
    v_tx_account_id UUID;
    v_tx_type TEXT;
    v_tx_amount BIGINT;
BEGIN
    IF TG_OP = 'UPDATE' THEN
        RAISE EXCEPTION
            'Coinsight Error: Historical subscription payment records are immutable to preserve audit history.'
            USING ERRCODE = '23514';
    END IF;

    IF TG_OP = 'DELETE' THEN
        -- Allow cascade deletion only when the owning auth.users record is being removed
        IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = OLD.user_id) THEN
            RETURN OLD;
        END IF;

        RAISE EXCEPTION
            'Coinsight Error: Historical subscription payment records cannot be deleted.'
            USING ERRCODE = '23514';
    END IF;

    NEW.transaction_type := 'expense';

    IF NEW.note IS NOT NULL THEN
        NEW.note := NULLIF(btrim(NEW.note), '');
    END IF;

    IF NEW.paid_date IS NULL THEN
        NEW.paid_date := CURRENT_DATE;
    END IF;

    -- Acquire a row-level exclusive lock (FOR UPDATE) on the parent subscription row
    -- to serialize concurrent payment linking and deletion operations on the same subscription.
    SELECT amount, status, is_archived, name
    INTO v_sub_amount, v_sub_status, v_sub_archived, v_sub_name
    FROM public.subscriptions
    WHERE id = NEW.subscription_id
      AND user_id = NEW.user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION
            'Coinsight Error: Subscription % does not exist or does not belong to you.',
            NEW.subscription_id
            USING ERRCODE = '23503';
    END IF;

    IF v_sub_archived THEN
        RAISE EXCEPTION
            'Coinsight Error: Cannot record a payment for archived subscription "%". Restore the subscription first.',
            v_sub_name
            USING ERRCODE = '23514';
    END IF;

    IF v_sub_status IN ('paused', 'cancelled', 'expired') THEN
        RAISE EXCEPTION
            'Coinsight Error: Subscription "%" is currently %. Resume or reactivate the subscription before recording a payment.',
            v_sub_name,
            v_sub_status
            USING ERRCODE = '23514';
    END IF;

    -- Check for duplicate payment for the same subscription billing period under the
    -- parent subscription FOR UPDATE lock so concurrent attempts receive a clear
    -- application-readable error (backed by uq_subscription_payments_billing_period).
    IF EXISTS (
        SELECT 1
        FROM public.subscription_payments p
        WHERE p.subscription_id = NEW.subscription_id
          AND p.billing_period_date = NEW.billing_period_date
        LIMIT 1
    ) THEN
        RAISE EXCEPTION
            'Coinsight Error: A payment has already been recorded for subscription "%" for billing period %.',
            v_sub_name,
            NEW.billing_period_date
            USING ERRCODE = '23505',
                  CONSTRAINT = 'uq_subscription_payments_billing_period';
    END IF;

    -- Lock and verify the linked expense transaction
    SELECT account_id, type, amount
    INTO v_tx_account_id, v_tx_type, v_tx_amount
    FROM public.transactions
    WHERE id = NEW.transaction_id
      AND user_id = NEW.user_id
    FOR SHARE;

    IF NOT FOUND THEN
        RAISE EXCEPTION
            'Coinsight Error: Linked transaction % does not exist or does not belong to you.',
            NEW.transaction_id
            USING ERRCODE = '23503';
    END IF;

    IF v_tx_type <> 'expense' THEN
        RAISE EXCEPTION
            'Coinsight Error: Only expense transactions can be linked as subscription payments (selected transaction is "%").',
            v_tx_type
            USING ERRCODE = '23514';
    END IF;

    IF v_tx_amount <> v_sub_amount OR NEW.amount <> v_sub_amount THEN
        RAISE EXCEPTION
            'Coinsight Error: Linked transaction amount (% paise) must match the subscription payment amount (% paise).',
            v_tx_amount,
            v_sub_amount
            USING ERRCODE = '23514';
    END IF;

    -- Synchronize account_id directly from the locked transaction record
    NEW.account_id := v_tx_account_id;

    -- Check whether this transaction is already linked to any subscription payment
    IF EXISTS (
        SELECT 1
        FROM public.subscription_payments p
        WHERE p.transaction_id = NEW.transaction_id
        LIMIT 1
    ) THEN
        RAISE EXCEPTION
            'Coinsight Error: Expense transaction % is already linked to a subscription payment record.',
            NEW.transaction_id
            USING ERRCODE = '23505',
                  CONSTRAINT = 'uq_subscription_payments_transaction';
    END IF;

    -- Touch parent subscription updated_at
    UPDATE public.subscriptions
    SET updated_at = now()
    WHERE id = NEW.subscription_id
      AND user_id = NEW.user_id;

    RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.enforce_subscription_payment_integrity() IS
'Serializes payment linking via FOR UPDATE lock on public.subscriptions, synchronizes account_id from the locked transaction, enforces 1:1 expense transaction amount/ownership matching and single payment per billing period, and enforces append-only payment history.';

REVOKE EXECUTE ON FUNCTION public.enforce_subscription_payment_integrity() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.enforce_subscription_payment_integrity() FROM anon;

DROP TRIGGER IF EXISTS trg_subscription_payments_enforce_integrity ON public.subscription_payments;
CREATE TRIGGER trg_subscription_payments_enforce_integrity
    BEFORE INSERT OR UPDATE OR DELETE ON public.subscription_payments
    FOR EACH ROW
    EXECUTE FUNCTION public.enforce_subscription_payment_integrity();

-- ------------------------------------------------------------------------------
-- 6. PROTECT LINKED TRANSACTIONS FROM INVARIANT-BREAKING UPDATE, DELETE & REPLACEMENT
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.prevent_linked_subscription_tx_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        IF EXISTS (
            SELECT 1
            FROM public.subscription_payments p
            WHERE p.transaction_id = NEW.id
            LIMIT 1
        ) THEN
            RAISE EXCEPTION
                'Coinsight Error: Transaction % is already linked to a subscription payment and cannot be replaced or re-inserted.',
                NEW.id
                USING ERRCODE = '23514';
        END IF;

        RETURN NEW;
    END IF;

    IF (OLD.id IS DISTINCT FROM NEW.id)
       OR (OLD.user_id IS DISTINCT FROM NEW.user_id)
       OR (OLD.account_id IS DISTINCT FROM NEW.account_id)
       OR (OLD.type IS DISTINCT FROM NEW.type)
       OR (OLD.amount IS DISTINCT FROM NEW.amount)
    THEN
        IF EXISTS (
            SELECT 1
            FROM public.subscription_payments p
            WHERE p.user_id = OLD.user_id
              AND p.transaction_id = OLD.id
            LIMIT 1
        ) THEN
            RAISE EXCEPTION
                'Coinsight Error: Transaction % is linked to a subscription payment record and cannot have its account, amount, type, or ownership modified.',
                OLD.id
                USING ERRCODE = '23514';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.prevent_linked_subscription_tx_mutation() IS
'Prevents modifying account_id, amount, type, or ownership on an expense transaction linked to a subscription payment record while allowing metadata edits (description, merchant, notes).';

REVOKE EXECUTE ON FUNCTION public.prevent_linked_subscription_tx_mutation() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.prevent_linked_subscription_tx_mutation() FROM anon;

DROP TRIGGER IF EXISTS trg_transactions_prevent_linked_sub_mutation ON public.transactions;
CREATE TRIGGER trg_transactions_prevent_linked_sub_mutation
    BEFORE INSERT OR UPDATE OF id, user_id, account_id, type, amount ON public.transactions
    FOR EACH ROW
    EXECUTE FUNCTION public.prevent_linked_subscription_tx_mutation();

CREATE OR REPLACE FUNCTION public.prevent_linked_subscription_tx_deletion()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    -- Permit cascade deletion when the owning auth.users record is being removed;
    -- clean up dependent payment records referencing OLD.id first so INITIALLY IMMEDIATE
    -- fk_subscription_payments_transaction_ownership succeeds regardless of cascade order.
    IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = OLD.user_id) THEN
        DELETE FROM public.subscription_payments
        WHERE user_id = OLD.user_id
          AND transaction_id = OLD.id;
        RETURN OLD;
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.subscription_payments p
        WHERE p.user_id = OLD.user_id
          AND p.transaction_id = OLD.id
        LIMIT 1
    ) THEN
        RAISE EXCEPTION
            'Coinsight Error: Transaction % is linked to a subscription payment record and cannot be deleted.',
            OLD.id
            USING ERRCODE = '23514';
    END IF;

    RETURN OLD;
END;
$$;

COMMENT ON FUNCTION public.prevent_linked_subscription_tx_deletion() IS
'Prevents standalone deletion of an expense transaction linked to public.subscription_payments while allowing auth.users cascade deletion.';

REVOKE EXECUTE ON FUNCTION public.prevent_linked_subscription_tx_deletion() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.prevent_linked_subscription_tx_deletion() FROM anon;

DROP TRIGGER IF EXISTS trg_transactions_prevent_linked_sub_delete ON public.transactions;
CREATE TRIGGER trg_transactions_prevent_linked_sub_delete
    BEFORE DELETE ON public.transactions
    FOR EACH ROW
    EXECUTE FUNCTION public.prevent_linked_subscription_tx_deletion();

-- ------------------------------------------------------------------------------
-- 7. DATABASE-SIDE NUMERIC AGGREGATION VIEW FOR SUBSCRIPTION PAYMENTS
-- ------------------------------------------------------------------------------
DROP VIEW IF EXISTS public.subscription_payment_summaries;
CREATE VIEW public.subscription_payment_summaries
WITH (security_invoker = true)
AS
SELECT
    s.id AS subscription_id,
    s.user_id,
    COALESCE(SUM(p.amount), 0::NUMERIC) AS total_paid_paise,
    COUNT(p.id) AS payment_count,
    MAX(p.paid_date) AS last_paid_date,
    MAX(p.billing_period_date) AS last_billing_period_date
FROM public.subscriptions s
LEFT JOIN public.subscription_payments p
    ON p.subscription_id = s.id
   AND p.user_id = s.user_id
GROUP BY s.id, s.user_id;

COMMENT ON VIEW public.subscription_payment_summaries IS
'Security invoker view providing exact NUMERIC total paid amounts and native BIGINT payment counts per subscription.';

-- ------------------------------------------------------------------------------
-- 8. ROW LEVEL SECURITY (RLS) POLICIES & PERMISSIONS
-- ------------------------------------------------------------------------------
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_payments ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.subscriptions FROM PUBLIC;
REVOKE ALL ON TABLE public.subscriptions FROM anon;
REVOKE ALL ON TABLE public.subscription_payments FROM PUBLIC;
REVOKE ALL ON TABLE public.subscription_payments FROM anon;
REVOKE ALL ON TABLE public.subscription_payment_summaries FROM PUBLIC;
REVOKE ALL ON TABLE public.subscription_payment_summaries FROM anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.subscriptions TO authenticated;
GRANT SELECT, INSERT ON TABLE public.subscription_payments TO authenticated;
GRANT SELECT ON TABLE public.subscription_payment_summaries TO authenticated;

-- subscriptions policies
DROP POLICY IF EXISTS "subscriptions_select_own" ON public.subscriptions;
CREATE POLICY "subscriptions_select_own"
    ON public.subscriptions
    FOR SELECT
    TO authenticated
    USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "subscriptions_insert_own" ON public.subscriptions;
CREATE POLICY "subscriptions_insert_own"
    ON public.subscriptions
    FOR INSERT
    TO authenticated
    WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "subscriptions_update_own" ON public.subscriptions;
CREATE POLICY "subscriptions_update_own"
    ON public.subscriptions
    FOR UPDATE
    TO authenticated
    USING (user_id = (SELECT auth.uid()))
    WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "subscriptions_delete_own" ON public.subscriptions;
CREATE POLICY "subscriptions_delete_own"
    ON public.subscriptions
    FOR DELETE
    TO authenticated
    USING (user_id = (SELECT auth.uid()));

-- subscription_payments policies (append-only: SELECT and INSERT for authenticated owner)
DROP POLICY IF EXISTS "subscription_payments_select_own" ON public.subscription_payments;
CREATE POLICY "subscription_payments_select_own"
    ON public.subscription_payments
    FOR SELECT
    TO authenticated
    USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "subscription_payments_insert_own" ON public.subscription_payments;
CREATE POLICY "subscription_payments_insert_own"
    ON public.subscription_payments
    FOR INSERT
    TO authenticated
    WITH CHECK (user_id = (SELECT auth.uid()));

COMMIT;

-- Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';
