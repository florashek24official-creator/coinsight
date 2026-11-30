-- ==============================================================================
-- Coinsight — Production Database Architecture
-- Migration 9: Savings Goals Management, Auditable Contribution Ledger & RLS
-- File: supabase/migrations/20261119100000_savings_goals_management.sql
-- ==============================================================================
-- Safety & Financial Accounting Guarantees:
-- 1. Savings goal entries are tracking records and NEVER modify account balances,
--    income, expenses, or net worth views.
-- 2. Individual monetary amounts (target_amount, entry amount) are stored in
--    integer minor currency units (paise) using BIGINT (> 0 and <= 10^12),
--    while all aggregate calculations use exact PostgreSQL NUMERIC to prevent
--    BIGINT overflow or narrowing casts.
-- 3. Composite foreign keys enforce multi-tenant user ownership and 1:1 transfer
--    amount matching across savings_goals, savings_goal_entries, and transfers.
-- 4. Row-level locking (FOR UPDATE on parent savings_goals row) inside the
--    entry integrity trigger serializes concurrent withdrawals and guarantees
--    a goal's saved balance can never become negative.
-- 5. Goals with financial history cannot be deleted (archived instead), and
--    historical contribution/withdrawal entries are append-only (auditable).
-- ==============================================================================

BEGIN;

-- ------------------------------------------------------------------------------
-- 1. ENSURE COMPOSITE UNIQUES ON PUBLIC.TRANSFERS FOR OWNERSHIP & AMOUNT FK
-- ------------------------------------------------------------------------------
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_catalog.pg_constraint c
        WHERE c.conrelid = 'public.transfers'::regclass
          AND c.conname = 'uq_transfers_id_user'
    ) THEN
        ALTER TABLE public.transfers
            ADD CONSTRAINT uq_transfers_id_user UNIQUE (id, user_id);
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_catalog.pg_constraint c
        WHERE c.conrelid = 'public.transfers'::regclass
          AND c.conname = 'uq_transfers_id_user_amount'
    ) THEN
        ALTER TABLE public.transfers
            ADD CONSTRAINT uq_transfers_id_user_amount UNIQUE (id, user_id, amount);
    END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 2. SAVINGS GOALS TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.savings_goals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    target_amount BIGINT NOT NULL,
    target_date DATE,
    icon TEXT NOT NULL DEFAULT 'PiggyBank',
    color TEXT NOT NULL DEFAULT '#14B8A6',
    status TEXT NOT NULL DEFAULT 'active',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    completed_at TIMESTAMPTZ,
    archived_at TIMESTAMPTZ,

    -- Constraints
    CONSTRAINT chk_savings_goals_name_length
        CHECK (char_length(btrim(name)) BETWEEN 1 AND 80),
    CONSTRAINT chk_savings_goals_description_length
        CHECK (description IS NULL OR char_length(btrim(description)) <= 500),
    CONSTRAINT chk_savings_goals_target_amount_positive
        CHECK (target_amount > 0 AND target_amount <= 1000000000000),
    CONSTRAINT chk_savings_goals_status_valid
        CHECK (status IN ('active', 'paused', 'completed', 'archived')),
    CONSTRAINT chk_savings_goals_icon_non_empty
        CHECK (char_length(btrim(icon)) BETWEEN 1 AND 50),
    CONSTRAINT chk_savings_goals_color_format
        CHECK (color ~ '^#[0-9A-Fa-f]{6}$'),
    CONSTRAINT chk_savings_goals_completed_timestamp
        CHECK (
            (status = 'completed' AND completed_at IS NOT NULL) OR
            (status IN ('active', 'paused') AND completed_at IS NULL) OR
            (status = 'archived')
        ),
    CONSTRAINT chk_savings_goals_archived_timestamp
        CHECK (
            (status = 'archived' AND archived_at IS NOT NULL) OR
            (status <> 'archived' AND archived_at IS NULL)
        ),

    -- Composite Unique for child foreign key ownership verification
    CONSTRAINT uq_savings_goals_id_user UNIQUE (id, user_id)
);

COMMENT ON TABLE public.savings_goals IS
'User-scoped personal savings goals with target amounts in integer paise and lifecycle statuses.';
COMMENT ON COLUMN public.savings_goals.target_amount IS
'Target savings amount in integer minor currency units (paise).';

-- Prevent duplicate unarchived goal names per user (case-insensitive, trimmed)
CREATE UNIQUE INDEX IF NOT EXISTS uq_savings_goals_unarchived_user_normalized_name
    ON public.savings_goals (user_id, lower(btrim(name)))
    WHERE status <> 'archived';

-- Performance index for listing a user's goals by status and creation order
CREATE INDEX IF NOT EXISTS idx_savings_goals_user_status_created
    ON public.savings_goals (user_id, status, created_at DESC);

-- Apply reusable updated_at trigger
DROP TRIGGER IF EXISTS trg_savings_goals_updated_at ON public.savings_goals;
CREATE TRIGGER trg_savings_goals_updated_at
    BEFORE UPDATE ON public.savings_goals
    FOR EACH ROW
    EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 3. SAVINGS GOAL ENTRIES TABLE (AUDITABLE CONTRIBUTION & WITHDRAWAL HISTORY)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.savings_goal_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
    goal_id UUID NOT NULL,
    entry_type TEXT NOT NULL,
    amount BIGINT NOT NULL,
    entry_date DATE NOT NULL DEFAULT CURRENT_DATE,
    note TEXT,
    transfer_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    -- Constraints
    CONSTRAINT chk_savings_goal_entries_type_valid
        CHECK (entry_type IN ('contribution', 'withdrawal')),
    CONSTRAINT chk_savings_goal_entries_amount_positive
        CHECK (amount > 0 AND amount <= 1000000000000),
    CONSTRAINT chk_savings_goal_entries_note_length
        CHECK (note IS NULL OR char_length(btrim(note)) <= 500),

    -- Composite Foreign Keys enforcing multi-tenant ownership isolation & 1:1 amount match.
    -- Note: Under PostgreSQL default MATCH SIMPLE semantics, when transfer_id IS NULL
    -- (earmarked entry), fk_savings_goal_entries_transfer_ownership is not checked.
    -- When transfer_id IS NOT NULL, INITIALLY IMMEDIATE ensures PostgreSQL's C-level
    -- RI trigger (which uses GetLatestSnapshot()) immediately blocks concurrent
    -- DELETE or amount UPDATE on the referenced transfer at statement completion.
    CONSTRAINT fk_savings_goal_entries_goal_ownership
        FOREIGN KEY (goal_id, user_id)
        REFERENCES public.savings_goals(id, user_id)
        ON DELETE NO ACTION
        DEFERRABLE INITIALLY DEFERRED,

    CONSTRAINT fk_savings_goal_entries_transfer_ownership
        FOREIGN KEY (transfer_id, user_id, amount)
        REFERENCES public.transfers(id, user_id, amount)
        ON DELETE NO ACTION
        ON UPDATE NO ACTION
        DEFERRABLE INITIALLY IMMEDIATE
);

COMMENT ON TABLE public.savings_goal_entries IS
'Auditable contribution and withdrawal tracking records for savings goals. Does not alter ledger account balances.';
COMMENT ON COLUMN public.savings_goal_entries.amount IS
'Positive contribution or withdrawal amount in integer minor currency units (paise).';
COMMENT ON COLUMN public.savings_goal_entries.transfer_id IS
'Optional 1:1 user-recorded reference to an existing asset-to-asset transfer in public.transfers of equal amount. Goals are account-independent; transfer_id is an informational audit reference only and does not prove or execute fund movement into or out of a goal.';

-- Prevent associating the same transfer more than once per user (also guarantees per-goal uniqueness)
CREATE UNIQUE INDEX IF NOT EXISTS uq_savings_goal_entries_user_transfer
    ON public.savings_goal_entries (user_id, transfer_id)
    WHERE transfer_id IS NOT NULL;

-- Performance indexes for contribution history pagination and balance aggregation
CREATE INDEX IF NOT EXISTS idx_savings_goal_entries_goal_date_created
    ON public.savings_goal_entries (goal_id, entry_date DESC, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_savings_goal_entries_user_goal_type
    ON public.savings_goal_entries (user_id, goal_id, entry_type)
    INCLUDE (amount, entry_date);

-- ------------------------------------------------------------------------------
-- 4. SAVINGS GOALS INTEGRITY & LIFECYCLE TRIGGER
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_savings_goal_integrity()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        -- Allow cascade deletion when the owning auth.users record is being removed;
        -- clean up dependent entries first so immediate/deferred FKs never block cascade order.
        IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = OLD.user_id) THEN
            DELETE FROM public.savings_goal_entries
            WHERE user_id = OLD.user_id
              AND goal_id = OLD.id;
            RETURN OLD;
        END IF;

        -- Prevent deleting goals that contain contribution or withdrawal history
        IF EXISTS (
            SELECT 1
            FROM public.savings_goal_entries
            WHERE goal_id = OLD.id
            LIMIT 1
        ) THEN
            RAISE EXCEPTION
                'Coinsight Error: Savings goal "%" cannot be deleted because it has contribution or withdrawal history. Archive the goal instead.',
                OLD.name
                USING ERRCODE = '23514';
        END IF;

        RETURN OLD;
    END IF;

    -- Normalize text fields on INSERT and UPDATE
    IF NEW.name IS NOT NULL THEN
        NEW.name := btrim(NEW.name);
    END IF;

    IF NEW.description IS NOT NULL THEN
        NEW.description := NULLIF(btrim(NEW.description), '');
    END IF;

    IF NEW.icon IS NOT NULL THEN
        NEW.icon := btrim(NEW.icon);
    END IF;

    IF NEW.color IS NOT NULL THEN
        NEW.color := btrim(NEW.color);
    END IF;

    IF TG_OP = 'UPDATE' THEN
        IF (OLD.id IS DISTINCT FROM NEW.id) OR (OLD.user_id IS DISTINCT FROM NEW.user_id) THEN
            RAISE EXCEPTION 'Coinsight Error: Savings goal identifier and user ownership are immutable.'
                USING ERRCODE = '23514';
        END IF;
    END IF;

    -- Maintain lifecycle timestamps unambiguously across all status transitions
    IF NEW.status IN ('active', 'paused') THEN
        NEW.completed_at := NULL;
        NEW.archived_at := NULL;
    ELSIF NEW.status = 'completed' THEN
        IF TG_OP = 'UPDATE' AND OLD.status = 'completed' AND OLD.completed_at IS NOT NULL THEN
            NEW.completed_at := OLD.completed_at;
        ELSE
            NEW.completed_at := COALESCE(NEW.completed_at, now());
        END IF;
        NEW.archived_at := NULL;
    ELSIF NEW.status = 'archived' THEN
        IF TG_OP = 'UPDATE' AND OLD.status IN ('completed', 'archived') THEN
            NEW.completed_at := OLD.completed_at;
        ELSE
            NEW.completed_at := NULL;
        END IF;

        IF TG_OP = 'UPDATE' AND OLD.status = 'archived' AND OLD.archived_at IS NOT NULL THEN
            NEW.archived_at := OLD.archived_at;
        ELSE
            NEW.archived_at := COALESCE(NEW.archived_at, now());
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.enforce_savings_goal_integrity() IS
'Enforces ownership immutability, unambiguous lifecycle timestamp transitions, and prevents deleting savings goals with historical entries.';

REVOKE EXECUTE ON FUNCTION public.enforce_savings_goal_integrity() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.enforce_savings_goal_integrity() FROM anon;

DROP TRIGGER IF EXISTS trg_savings_goals_enforce_integrity ON public.savings_goals;
CREATE TRIGGER trg_savings_goals_enforce_integrity
    BEFORE INSERT OR UPDATE OR DELETE ON public.savings_goals
    FOR EACH ROW
    EXECUTE FUNCTION public.enforce_savings_goal_integrity();

-- ------------------------------------------------------------------------------
-- 5. CONCURRENCY-SAFE SAVINGS GOAL ENTRY INTEGRITY & OVER-WITHDRAWAL GUARD
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_savings_goal_entry_integrity()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_goal_status TEXT;
    v_goal_name TEXT;
    v_current_saved NUMERIC;
    v_transfer_amount BIGINT;
    v_from_account_type TEXT;
    v_to_account_type TEXT;
BEGIN
    IF TG_OP = 'UPDATE' THEN
        RAISE EXCEPTION
            'Coinsight Error: Historical savings goal entries are immutable to preserve audit history. Record an offsetting contribution or withdrawal entry for adjustments.'
            USING ERRCODE = '23514';
    END IF;

    IF TG_OP = 'DELETE' THEN
        -- Allow cascade deletion only when the owning auth.users record is being removed
        IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = OLD.user_id) THEN
            RETURN OLD;
        END IF;

        RAISE EXCEPTION
            'Coinsight Error: Historical savings goal entries cannot be deleted. Record an offsetting withdrawal or contribution entry to adjust the goal balance.'
            USING ERRCODE = '23514';
    END IF;

    -- Normalize optional note
    IF NEW.note IS NOT NULL THEN
        NEW.note := NULLIF(btrim(NEW.note), '');
    END IF;

    IF NEW.entry_date IS NULL THEN
        NEW.entry_date := CURRENT_DATE;
    END IF;

    -- Acquire a row-level exclusive lock (FOR UPDATE) on the parent savings_goals row.
    -- This serializes concurrent contribution/withdrawal inserts on the same goal
    -- so two concurrent withdrawals cannot race and drive the saved balance negative.
    SELECT status, name
    INTO v_goal_status, v_goal_name
    FROM public.savings_goals
    WHERE id = NEW.goal_id
      AND user_id = NEW.user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION
            'Coinsight Error: Savings goal % does not exist or does not belong to you.',
            NEW.goal_id
            USING ERRCODE = '23503';
    END IF;

    IF v_goal_status = 'archived' THEN
        RAISE EXCEPTION
            'Coinsight Error: Cannot record a % on archived savings goal "%". Resume the goal to active first.',
            NEW.entry_type,
            v_goal_name
            USING ERRCODE = '23514';
    END IF;

    IF v_goal_status = 'paused' THEN
        RAISE EXCEPTION
            'Coinsight Error: Savings goal "%" is currently paused. Resume the goal before recording a %.',
            v_goal_name,
            NEW.entry_type
            USING ERRCODE = '23514';
    END IF;

    IF v_goal_status = 'completed' THEN
        RAISE EXCEPTION
            'Coinsight Error: Savings goal "%" is marked as completed. Resume the goal before recording another %.',
            v_goal_name,
            NEW.entry_type
            USING ERRCODE = '23514';
    END IF;

    -- Verify linked transfer ownership, asset-to-asset account types, and exact 1:1 amount match
    IF NEW.transfer_id IS NOT NULL THEN
        SELECT
            t.amount,
            fa.account_type,
            ta.account_type
        INTO
            v_transfer_amount,
            v_from_account_type,
            v_to_account_type
        FROM public.transfers t
        JOIN public.accounts fa ON fa.id = t.from_account_id AND fa.user_id = t.user_id
        JOIN public.accounts ta ON ta.id = t.to_account_id AND ta.user_id = t.user_id
        WHERE t.id = NEW.transfer_id
          AND t.user_id = NEW.user_id
        FOR SHARE OF t;

        IF NOT FOUND THEN
            RAISE EXCEPTION
                'Coinsight Error: Associated transfer % does not exist or does not belong to you.',
                NEW.transfer_id
                USING ERRCODE = '23503';
        END IF;

        IF v_from_account_type = 'credit_card' OR v_to_account_type = 'credit_card' THEN
            RAISE EXCEPTION
                'Coinsight Error: Transfers involving credit card liability accounts cannot be associated with savings goals. Only asset-to-asset transfers (bank, wallet, cash) are eligible.'
                USING ERRCODE = '23514';
        END IF;

        IF NEW.amount <> v_transfer_amount THEN
            RAISE EXCEPTION
                'Coinsight Error: Entry amount (% paise) must match the associated transfer amount (% paise).',
                NEW.amount,
                v_transfer_amount
                USING ERRCODE = '23514';
        END IF;
    END IF;

    -- Enforce non-negative saved balance on withdrawal under the FOR UPDATE goal lock
    -- Uses exact PostgreSQL NUMERIC aggregation without narrowing SUM(BIGINT) back to BIGINT.
    IF NEW.entry_type = 'withdrawal' THEN
        SELECT COALESCE(
            SUM(
                CASE
                    WHEN entry_type = 'contribution' THEN amount
                    WHEN entry_type = 'withdrawal' THEN -amount
                    ELSE 0
                END
            ),
            0::NUMERIC
        )
        INTO v_current_saved
        FROM public.savings_goal_entries
        WHERE goal_id = NEW.goal_id
          AND user_id = NEW.user_id;

        IF NEW.amount::NUMERIC > v_current_saved THEN
            RAISE EXCEPTION
                'Coinsight Error: Withdrawal amount (% paise) exceeds the current saved amount (% paise) for goal "%".',
                NEW.amount,
                v_current_saved,
                v_goal_name
                USING ERRCODE = '23514';
        END IF;
    END IF;

    -- Touch parent goal updated_at timestamp
    UPDATE public.savings_goals
    SET updated_at = now()
    WHERE id = NEW.goal_id
      AND user_id = NEW.user_id;

    RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.enforce_savings_goal_entry_integrity() IS
'Serializes goal balance mutations via FOR UPDATE lock on public.savings_goals, blocks negative balances on withdrawal using NUMERIC aggregation, validates 1:1 asset transfer associations, and enforces append-only entry history.';

REVOKE EXECUTE ON FUNCTION public.enforce_savings_goal_entry_integrity() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.enforce_savings_goal_entry_integrity() FROM anon;

DROP TRIGGER IF EXISTS trg_savings_goal_entries_enforce_integrity ON public.savings_goal_entries;
CREATE TRIGGER trg_savings_goal_entries_enforce_integrity
    BEFORE INSERT OR UPDATE OR DELETE ON public.savings_goal_entries
    FOR EACH ROW
    EXECUTE FUNCTION public.enforce_savings_goal_entry_integrity();

-- ------------------------------------------------------------------------------
-- 6. ROW LEVEL SECURITY (RLS) POLICIES & PERMISSIONS
-- ------------------------------------------------------------------------------
ALTER TABLE public.savings_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.savings_goal_entries ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.savings_goals FROM PUBLIC;
REVOKE ALL ON TABLE public.savings_goals FROM anon;
REVOKE ALL ON TABLE public.savings_goal_entries FROM PUBLIC;
REVOKE ALL ON TABLE public.savings_goal_entries FROM anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.savings_goals TO authenticated;
GRANT SELECT, INSERT ON TABLE public.savings_goal_entries TO authenticated;

-- savings_goals policies
DROP POLICY IF EXISTS "savings_goals_select_own" ON public.savings_goals;
CREATE POLICY "savings_goals_select_own"
    ON public.savings_goals
    FOR SELECT
    TO authenticated
    USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "savings_goals_insert_own" ON public.savings_goals;
CREATE POLICY "savings_goals_insert_own"
    ON public.savings_goals
    FOR INSERT
    TO authenticated
    WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "savings_goals_update_own" ON public.savings_goals;
CREATE POLICY "savings_goals_update_own"
    ON public.savings_goals
    FOR UPDATE
    TO authenticated
    USING (user_id = (SELECT auth.uid()))
    WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "savings_goals_delete_own" ON public.savings_goals;
CREATE POLICY "savings_goals_delete_own"
    ON public.savings_goals
    FOR DELETE
    TO authenticated
    USING (user_id = (SELECT auth.uid()));

-- savings_goal_entries policies (append-only: SELECT and INSERT for authenticated owner)
DROP POLICY IF EXISTS "savings_goal_entries_select_own" ON public.savings_goal_entries;
CREATE POLICY "savings_goal_entries_select_own"
    ON public.savings_goal_entries
    FOR SELECT
    TO authenticated
    USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "savings_goal_entries_insert_own" ON public.savings_goal_entries;
CREATE POLICY "savings_goal_entries_insert_own"
    ON public.savings_goal_entries
    FOR INSERT
    TO authenticated
    WITH CHECK (user_id = (SELECT auth.uid()));

COMMIT;

-- Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';
