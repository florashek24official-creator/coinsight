    -- ==============================================================================
-- Coinsight — Production Database Architecture
-- Migration 13: Loans & Debts Management Module
-- File: supabase/migrations/20261130100000_loans_debts_management.sql
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- Financial Design & Accounting Architecture:
-- 1. Separation of Concerns:
--    - Loans and debts are tracked separately from ordinary income and expenses.
--    - Principal movements (disbursement, repayment, repayment_reversal) are recorded
--      in public.loan_principal_movements and directly adjust live account balances.
--      Principal movements are NEVER classified as income or expense.
--    - Actual interest paid or received is recorded through categorized entries in
--      the standard public.transactions ledger.
-- 2. Monetary Units:
--    - All amounts stored as integer minor units (paise) using BIGINT (10^12 limit).
-- 3. Double-Entry Account Attribution:
--    - Lent initial disbursement: Account outflow (cash decreases, asset created).
--    - Lent principal repayment: Account inflow (cash increases, asset decreases).
--    - Lent interest received: Account inflow, recorded in public.transactions as income.
--    - Borrowed initial disbursement: Account inflow (cash increases, liability created).
--    - Borrowed principal repayment: Account outflow (cash decreases, liability decreases).
--    - Borrowed interest paid: Account outflow, recorded in public.transactions as expense.
-- 4. Contractual vs Disbursed:
--    - Undisbursed loans represent contractual agreements, not cash movements.
--    - Undisbursed loans have zero account movements and zero net-worth impact.
-- 5. Audit & Immutability:
--    - Direct DML on principal movements and repayment ledgers is revoked from authenticated role.
--    - All financial operations execute via atomic SECURITY DEFINER RPCs with row-level locks.
--    - Repayment reversals are compensating, never destructive.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 0. PREREQUISITES & EXTENSIONS
-- ------------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- ------------------------------------------------------------------------------
-- 1. LOAN CONTACTS
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.loan_contacts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    email TEXT,
    phone TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT chk_loan_contacts_name_non_empty CHECK (length(trim(name)) > 0),
    CONSTRAINT uq_loan_contacts_id_user UNIQUE (id, user_id)
);

COMMENT ON TABLE public.loan_contacts IS 'Counterparties (people, entities) associated with loans and debts.';

CREATE UNIQUE INDEX IF NOT EXISTS uq_loan_contacts_user_normalized_name
    ON public.loan_contacts(user_id, lower(trim(name)));

CREATE INDEX IF NOT EXISTS idx_loan_contacts_user ON public.loan_contacts(user_id);

-- ------------------------------------------------------------------------------
-- 2. LOANS TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.loans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
    contact_id UUID NOT NULL,
    type TEXT NOT NULL,
    principal_amount BIGINT NOT NULL,
    interest_type TEXT NOT NULL DEFAULT 'none',
    interest_rate NUMERIC(7, 4) NOT NULL DEFAULT 0.0000,
    interest_period TEXT NOT NULL DEFAULT 'annual',
    fixed_interest_amount BIGINT NOT NULL DEFAULT 0,
    start_date DATE NOT NULL,
    due_date DATE,
    status TEXT NOT NULL DEFAULT 'active',
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    -- Constraints
    CONSTRAINT chk_loans_type_valid CHECK (type IN ('lent', 'borrowed')),
    CONSTRAINT chk_loans_principal_positive CHECK (principal_amount > 0 AND principal_amount <= 1000000000000),
    CONSTRAINT chk_loans_interest_type_valid CHECK (interest_type IN ('none', 'fixed', 'simple')),
    CONSTRAINT chk_loans_interest_rate_non_negative CHECK (interest_rate >= 0 AND interest_rate <= 1000),
    CONSTRAINT chk_loans_interest_period_valid CHECK (interest_period IN ('annual', 'monthly')),
    CONSTRAINT chk_loans_fixed_interest_non_negative CHECK (fixed_interest_amount >= 0 AND fixed_interest_amount <= 1000000000000),
    CONSTRAINT chk_loans_due_date_after_start CHECK (due_date IS NULL OR due_date >= start_date),
    CONSTRAINT chk_loans_status_valid CHECK (status IN ('active', 'partially_paid', 'settled', 'closed', 'cancelled')),

    -- Interest Type Integrity
    CONSTRAINT chk_loans_interest_rules CHECK (
        (interest_type = 'none' AND interest_rate = 0 AND fixed_interest_amount = 0) OR
        (interest_type = 'fixed' AND fixed_interest_amount >= 0 AND interest_rate = 0) OR
        (interest_type = 'simple' AND interest_rate > 0 AND fixed_interest_amount = 0)
    ),

    -- Composite Uniques
    CONSTRAINT uq_loans_id_user UNIQUE (id, user_id),

    -- Multi-tenant Contact Ownership
    CONSTRAINT fk_loans_contact_ownership
        FOREIGN KEY (contact_id, user_id)
        REFERENCES public.loan_contacts(id, user_id)
        ON DELETE RESTRICT
);

COMMENT ON TABLE public.loans IS 'Master loans tracking contractual agreements for lent and borrowed funds.';
COMMENT ON COLUMN public.loans.principal_amount IS 'Contractual principal in integer minor currency units (paise).';
COMMENT ON COLUMN public.loans.fixed_interest_amount IS 'Agreed total interest in paise for fixed-interest loans.';

CREATE INDEX IF NOT EXISTS idx_loans_user_status ON public.loans(user_id, status);
CREATE INDEX IF NOT EXISTS idx_loans_user_type ON public.loans(user_id, type);
CREATE INDEX IF NOT EXISTS idx_loans_contact ON public.loans(contact_id);

-- ------------------------------------------------------------------------------
-- 3. TRANSACTIONS TABLE EXTENSION (AUDIT LINEAGE RESTRICTION)
-- ------------------------------------------------------------------------------
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'transactions' AND column_name = 'reversal_of_transaction_id'
    ) THEN
        ALTER TABLE public.transactions
            ADD COLUMN reversal_of_transaction_id UUID REFERENCES public.transactions(id) ON DELETE RESTRICT;
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_transactions_reversal_of
    ON public.transactions (reversal_of_transaction_id)
    WHERE reversal_of_transaction_id IS NOT NULL;

-- ------------------------------------------------------------------------------
-- 4. LOAN DISBURSEMENTS TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.loan_disbursements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    loan_id UUID NOT NULL,
    user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
    account_id UUID NOT NULL,
    amount BIGINT NOT NULL,
    disbursement_date DATE NOT NULL,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT chk_loan_disbursements_amount_positive CHECK (amount > 0 AND amount <= 1000000000000),
    CONSTRAINT uq_loan_disbursements_loan UNIQUE (loan_id),

    CONSTRAINT fk_loan_disbursements_loan_ownership
        FOREIGN KEY (loan_id, user_id)
        REFERENCES public.loans(id, user_id)
        ON DELETE RESTRICT,

    CONSTRAINT fk_loan_disbursements_account_ownership
        FOREIGN KEY (account_id, user_id)
        REFERENCES public.accounts(id, user_id)
        ON DELETE RESTRICT
);

COMMENT ON TABLE public.loan_disbursements IS 'Records the actual disbursement event for a loan, linking the initial cash movement to an account.';

CREATE INDEX IF NOT EXISTS idx_loan_disbursements_user ON public.loan_disbursements(user_id);
CREATE INDEX IF NOT EXISTS idx_loan_disbursements_account ON public.loan_disbursements(account_id);

-- ------------------------------------------------------------------------------
-- 5. LOAN REPAYMENTS TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.loan_repayments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    loan_id UUID NOT NULL,
    user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
    account_id UUID NOT NULL,
    principal_amount BIGINT NOT NULL DEFAULT 0,
    interest_amount BIGINT NOT NULL DEFAULT 0,
    repayment_date DATE NOT NULL,
    notes TEXT,
    interest_transaction_id UUID REFERENCES public.transactions(id) ON DELETE RESTRICT,
    reversal_interest_transaction_id UUID REFERENCES public.transactions(id) ON DELETE RESTRICT,
    is_reversed BOOLEAN NOT NULL DEFAULT FALSE,
    reversed_at TIMESTAMPTZ,
    reversal_reason TEXT,
    idempotency_key TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT chk_loan_repayments_principal_non_negative CHECK (principal_amount >= 0 AND principal_amount <= 1000000000000),
    CONSTRAINT chk_loan_repayments_interest_non_negative CHECK (interest_amount >= 0 AND interest_amount <= 1000000000000),
    CONSTRAINT chk_loan_repayments_has_value CHECK (principal_amount > 0 OR interest_amount > 0),

    CONSTRAINT fk_loan_repayments_loan_ownership
        FOREIGN KEY (loan_id, user_id)
        REFERENCES public.loans(id, user_id)
        ON DELETE RESTRICT,

    CONSTRAINT fk_loan_repayments_account_ownership
        FOREIGN KEY (account_id, user_id)
        REFERENCES public.accounts(id, user_id)
        ON DELETE RESTRICT
);

COMMENT ON TABLE public.loan_repayments IS 'Repayment ledger entries detailing principal and interest components.';

CREATE INDEX IF NOT EXISTS idx_loan_repayments_loan ON public.loan_repayments(loan_id);
CREATE INDEX IF NOT EXISTS idx_loan_repayments_user ON public.loan_repayments(user_id);
CREATE INDEX IF NOT EXISTS idx_loan_repayments_account ON public.loan_repayments(account_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_loan_repayments_user_idempotency
    ON public.loan_repayments(user_id, idempotency_key)
    WHERE idempotency_key IS NOT NULL;

-- ------------------------------------------------------------------------------
-- 6. LOAN PRINCIPAL MOVEMENTS LEDGER (IMMUTABLE AUDIT TRAIL)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.loan_principal_movements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    loan_id UUID NOT NULL,
    user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
    account_id UUID NOT NULL,
    movement_type TEXT NOT NULL,
    direction TEXT NOT NULL,
    amount BIGINT NOT NULL,
    movement_date DATE NOT NULL,
    repayment_id UUID REFERENCES public.loan_repayments(id) ON DELETE RESTRICT,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT chk_loan_pm_type_valid CHECK (movement_type IN ('disbursement', 'repayment', 'repayment_reversal')),
    CONSTRAINT chk_loan_pm_direction_valid CHECK (direction IN ('inflow', 'outflow')),
    CONSTRAINT chk_loan_pm_amount_positive CHECK (amount > 0 AND amount <= 1000000000000),

    CONSTRAINT fk_loan_pm_loan_ownership
        FOREIGN KEY (loan_id, user_id)
        REFERENCES public.loans(id, user_id)
        ON DELETE RESTRICT,

    CONSTRAINT fk_loan_pm_account_ownership
        FOREIGN KEY (account_id, user_id)
        REFERENCES public.accounts(id, user_id)
        ON DELETE RESTRICT
);

COMMENT ON TABLE public.loan_principal_movements IS 'Immutable cash-flow movement ledger for loan principal disbursements, repayments, and compensating reversals.';

CREATE INDEX IF NOT EXISTS idx_loan_pm_loan ON public.loan_principal_movements(loan_id);
CREATE INDEX IF NOT EXISTS idx_loan_pm_user ON public.loan_principal_movements(user_id);
CREATE INDEX IF NOT EXISTS idx_loan_pm_account ON public.loan_principal_movements(account_id);

-- ------------------------------------------------------------------------------
-- 7. REPAYMENT IDEMPOTENCY TABLE (DIRECT STORED PAYLOAD DEDUPLICATION)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.loan_repayment_idempotency (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    idempotency_key TEXT NOT NULL,
    loan_id UUID NOT NULL,
    principal_amount BIGINT NOT NULL,
    interest_amount BIGINT NOT NULL,
    repayment_date DATE NOT NULL,
    account_id UUID NOT NULL,
    request_hash TEXT NOT NULL,
    repayment_id UUID REFERENCES public.loan_repayments(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT uq_loan_repayment_idempotency UNIQUE (user_id, idempotency_key),

    CONSTRAINT fk_loan_repayment_idempotency_loan
        FOREIGN KEY (loan_id, user_id)
        REFERENCES public.loans(id, user_id)
        ON DELETE RESTRICT,

    CONSTRAINT fk_loan_repayment_idempotency_account
        FOREIGN KEY (account_id, user_id)
        REFERENCES public.accounts(id, user_id)
        ON DELETE RESTRICT
);

COMMENT ON TABLE public.loan_repayment_idempotency IS 'Deduplication ledger storing semantic request fields for concurrent repayment serialization.';

-- ------------------------------------------------------------------------------
-- 8. INTEGRITY GUARDS & IMMUTABILITY TRIGGERS
-- ------------------------------------------------------------------------------

-- Guard 1: Prevent mutation of principal movements
CREATE OR REPLACE FUNCTION public.prevent_loan_principal_movement_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    RAISE EXCEPTION 'Coinsight Error: Direct modification or deletion of historical principal movements is strictly prohibited for financial audit integrity.'
        USING ERRCODE = '23514';
END;
$$;

DROP TRIGGER IF EXISTS trg_loan_pm_prevent_mutation ON public.loan_principal_movements;
CREATE TRIGGER trg_loan_pm_prevent_mutation
    BEFORE UPDATE OR DELETE ON public.loan_principal_movements
    FOR EACH ROW
    EXECUTE FUNCTION public.prevent_loan_principal_movement_mutation();

-- Guard 2: Prevent deletion or core modification of loan repayments
CREATE OR REPLACE FUNCTION public.prevent_direct_repayment_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Coinsight Error: Loan repayments cannot be deleted. Use rpc_reverse_loan_repayment to perform an auditable reversal.'
            USING ERRCODE = '23514';
    END IF;

    IF TG_OP = 'UPDATE' THEN
        IF (OLD.principal_amount IS DISTINCT FROM NEW.principal_amount) OR
           (OLD.interest_amount IS DISTINCT FROM NEW.interest_amount) OR
           (OLD.account_id IS DISTINCT FROM NEW.account_id) OR
           (OLD.repayment_date IS DISTINCT FROM NEW.repayment_date) OR
           (OLD.interest_transaction_id IS DISTINCT FROM NEW.interest_transaction_id) THEN
            RAISE EXCEPTION 'Coinsight Error: Financial values of a loan repayment are immutable and cannot be modified.'
                USING ERRCODE = '23514';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_loan_repayments_prevent_mutation ON public.loan_repayments;
CREATE TRIGGER trg_loan_repayments_prevent_mutation
    BEFORE UPDATE OR DELETE ON public.loan_repayments
    FOR EACH ROW
    EXECUTE FUNCTION public.prevent_direct_repayment_mutation();

-- Guard 3: Prevent deletion of transactions linked to loan interest or reversals
CREATE OR REPLACE FUNCTION public.prevent_loan_audit_tx_deletion()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM public.loan_repayments
        WHERE interest_transaction_id = OLD.id
           OR reversal_interest_transaction_id = OLD.id
        LIMIT 1
    ) THEN
        RAISE EXCEPTION 'Coinsight Error: Cannot delete a transaction linked to loan interest or repayment reversal audit trail.'
            USING ERRCODE = '23514';
    END IF;

    IF OLD.reversal_of_transaction_id IS NOT NULL OR EXISTS (
        SELECT 1 FROM public.transactions
        WHERE reversal_of_transaction_id = OLD.id
        LIMIT 1
    ) THEN
        RAISE EXCEPTION 'Coinsight Error: Cannot delete a transaction that is part of a compensating reversal audit trail.'
            USING ERRCODE = '23514';
    END IF;

    RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_transactions_prevent_loan_audit_deletion ON public.transactions;
CREATE TRIGGER trg_transactions_prevent_loan_audit_deletion
    BEFORE DELETE ON public.transactions
    FOR EACH ROW
    EXECUTE FUNCTION public.prevent_loan_audit_tx_deletion();

-- Guard 4: Prevent modifying core financial fields of audit-linked transactions
CREATE OR REPLACE FUNCTION public.prevent_loan_linked_tx_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF (OLD.amount IS DISTINCT FROM NEW.amount) OR
       (OLD.account_id IS DISTINCT FROM NEW.account_id) OR
       (OLD.type IS DISTINCT FROM NEW.type) OR
       (OLD.reversal_of_transaction_id IS DISTINCT FROM NEW.reversal_of_transaction_id) THEN

        IF EXISTS (
            SELECT 1 FROM public.loan_repayments
            WHERE interest_transaction_id = OLD.id
               OR reversal_interest_transaction_id = OLD.id
            LIMIT 1
        ) OR OLD.reversal_of_transaction_id IS NOT NULL OR EXISTS (
            SELECT 1 FROM public.transactions
            WHERE reversal_of_transaction_id = OLD.id
            LIMIT 1
        ) THEN
            RAISE EXCEPTION 'Coinsight Error: Cannot modify amount, account, or type of a transaction linked to loan interest or reversal audit history.'
                USING ERRCODE = '23514';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_transactions_prevent_loan_linked_mutation ON public.transactions;
CREATE TRIGGER trg_transactions_prevent_loan_linked_mutation
    BEFORE UPDATE OF amount, account_id, type, reversal_of_transaction_id ON public.transactions
    FOR EACH ROW
    EXECUTE FUNCTION public.prevent_loan_linked_tx_mutation();

-- Guard 5: Prevent deletion of loans with financial history
CREATE OR REPLACE FUNCTION public.prevent_loan_deletion_with_history()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM public.loan_principal_movements
        WHERE loan_id = OLD.id
        LIMIT 1
    ) OR EXISTS (
        SELECT 1 FROM public.loan_repayments
        WHERE loan_id = OLD.id
        LIMIT 1
    ) THEN
        RAISE EXCEPTION 'Coinsight Error: Cannot delete a loan with existing financial or ledger history. Settle or cancel the loan instead.'
            USING ERRCODE = '23514';
    END IF;

    RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_loans_prevent_deletion_with_history ON public.loans;
CREATE TRIGGER trg_loans_prevent_deletion_with_history
    BEFORE DELETE ON public.loans
    FOR EACH ROW
    EXECUTE FUNCTION public.prevent_loan_deletion_with_history();

-- Guard 6: Status transition integrity trigger
CREATE OR REPLACE FUNCTION public.check_loan_status_transition_integrity()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_total_disbursed       NUMERIC := 0;
    v_total_repaid          NUMERIC := 0;
    v_outstanding           NUMERIC := 0;
    v_effective_repay_count INTEGER := 0;
BEGIN
    SELECT 
        COALESCE(SUM(CASE WHEN movement_type = 'disbursement' THEN amount ELSE 0 END), 0),
        COALESCE(SUM(CASE 
            WHEN movement_type = 'repayment' THEN amount 
            WHEN movement_type = 'repayment_reversal' THEN -amount 
            ELSE 0 
        END), 0)
    INTO v_total_disbursed, v_total_repaid
    FROM public.loan_principal_movements
    WHERE loan_id = NEW.id;

    v_outstanding := GREATEST(0, v_total_disbursed - v_total_repaid);

    SELECT COUNT(*)
    INTO v_effective_repay_count
    FROM public.loan_repayments
    WHERE loan_id = NEW.id AND is_reversed = FALSE;

    -- Undisbursed loans cannot be marked settled
    IF v_total_disbursed = 0 AND NEW.status = 'settled' THEN
        RAISE EXCEPTION 'Coinsight Error: An undisbursed loan cannot be settled because no principal was disbursed.'
            USING ERRCODE = '23514';
    END IF;

    -- Cannot mark settled while balance remains
    IF NEW.status = 'settled' AND v_outstanding > 0 THEN
        RAISE EXCEPTION 'Coinsight Error: Cannot set loan status to settled while outstanding principal is % paise.', v_outstanding
            USING ERRCODE = '23514';
    END IF;

    -- Settled loans cannot be arbitrarily reopened with 0 balance
    IF OLD.status = 'settled' AND NEW.status IN ('active', 'partially_paid') AND v_outstanding = 0 THEN
        RAISE EXCEPTION 'Coinsight Error: Cannot reopen a settled loan with zero outstanding balance.'
            USING ERRCODE = '23514';
    END IF;

    -- Closed/Cancelled loans cannot accept repayments without formal reactivation
    IF OLD.status IN ('closed', 'cancelled') AND NEW.status NOT IN ('closed', 'cancelled') AND v_outstanding = 0 THEN
        RAISE EXCEPTION 'Coinsight Error: Cannot reactivate a closed/cancelled loan with zero balance.'
            USING ERRCODE = '23514';
    END IF;

    -- Status derivation rule when updated
    IF NEW.status IN ('active', 'partially_paid', 'settled') THEN
        IF v_outstanding = 0 AND v_total_disbursed > 0 THEN
            NEW.status := 'settled';
        ELSIF v_effective_repay_count > 0 AND v_outstanding > 0 THEN
            NEW.status := 'partially_paid';
        ELSIF v_effective_repay_count = 0 AND v_outstanding > 0 THEN
            NEW.status := 'active';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_check_loan_status_integrity ON public.loans;
CREATE TRIGGER trg_check_loan_status_integrity
    BEFORE UPDATE OF status ON public.loans
    FOR EACH ROW
    EXECUTE FUNCTION public.check_loan_status_transition_integrity();

-- ------------------------------------------------------------------------------
-- 9. ROW LEVEL SECURITY POLICIES
-- ------------------------------------------------------------------------------
ALTER TABLE public.loan_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loan_disbursements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loan_repayments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loan_principal_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loan_repayment_idempotency ENABLE ROW LEVEL SECURITY;

-- loan_contacts
CREATE POLICY "Users can view their own loan contacts"
    ON public.loan_contacts FOR SELECT TO authenticated
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own loan contacts"
    ON public.loan_contacts FOR INSERT TO authenticated
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own loan contacts"
    ON public.loan_contacts FOR UPDATE TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own loan contacts"
    ON public.loan_contacts FOR DELETE TO authenticated
    USING (auth.uid() = user_id);

-- loans
CREATE POLICY "Users can view their own loans"
    ON public.loans FOR SELECT TO authenticated
    USING (auth.uid() = user_id);

CREATE POLICY "Users can update permitted metadata on their own loans"
    ON public.loans FOR UPDATE TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- Read-only RLS for financial ledgers; mutations occur through SECURITY DEFINER RPCs
CREATE POLICY "Users can view their own loan disbursements"
    ON public.loan_disbursements FOR SELECT TO authenticated
    USING (auth.uid() = user_id);

CREATE POLICY "Users can view their own loan repayments"
    ON public.loan_repayments FOR SELECT TO authenticated
    USING (auth.uid() = user_id);

CREATE POLICY "Users can view their own loan principal movements"
    ON public.loan_principal_movements FOR SELECT TO authenticated
    USING (auth.uid() = user_id);

CREATE POLICY "Users can view their own loan repayment idempotency"
    ON public.loan_repayment_idempotency FOR SELECT TO authenticated
    USING (auth.uid() = user_id);

-- Revoke direct DML privileges from authenticated role on financial ledgers
REVOKE INSERT, UPDATE, DELETE ON TABLE public.loan_disbursements FROM authenticated, anon, PUBLIC;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.loan_repayments FROM authenticated, anon, PUBLIC;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.loan_principal_movements FROM authenticated, anon, PUBLIC;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.loan_repayment_idempotency FROM authenticated, anon, PUBLIC;

GRANT SELECT ON TABLE public.loan_disbursements TO authenticated;
GRANT SELECT ON TABLE public.loan_repayments TO authenticated;
GRANT SELECT ON TABLE public.loan_principal_movements TO authenticated;
GRANT SELECT ON TABLE public.loan_repayment_idempotency TO authenticated;
GRANT ALL ON TABLE public.loan_contacts TO authenticated;
GRANT SELECT, UPDATE ON TABLE public.loans TO authenticated;

-- ------------------------------------------------------------------------------
-- 10. DATABASE VIEWS
-- ------------------------------------------------------------------------------

-- 10A. Live Account Balances View incorporating Principal Movements
DROP VIEW IF EXISTS public.net_worth_summary CASCADE;
DROP VIEW IF EXISTS public.account_balances CASCADE;

CREATE OR REPLACE VIEW public.account_balances
WITH (security_invoker = true)
AS
WITH tx_summary AS (
    SELECT
        account_id,
        user_id,
        COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0)::NUMERIC AS total_income,
        COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0)::NUMERIC AS total_expense
    FROM public.transactions
    GROUP BY account_id, user_id
),
outgoing_summary AS (
    SELECT
        from_account_id AS account_id,
        user_id,
        COALESCE(SUM(amount), 0)::NUMERIC AS total_outgoing
    FROM public.transfers
    GROUP BY from_account_id, user_id
),
incoming_summary AS (
    SELECT
        to_account_id AS account_id,
        user_id,
        COALESCE(SUM(amount), 0)::NUMERIC AS total_incoming
    FROM public.transfers
    GROUP BY to_account_id, user_id
),
loan_pm_summary AS (
    SELECT
        account_id,
        user_id,
        COALESCE(SUM(CASE WHEN direction = 'inflow' THEN amount ELSE 0 END), 0)::NUMERIC AS total_loan_inflow,
        COALESCE(SUM(CASE WHEN direction = 'outflow' THEN amount ELSE 0 END), 0)::NUMERIC AS total_loan_outflow
    FROM public.loan_principal_movements
    GROUP BY account_id, user_id
)
SELECT
    a.id AS account_id,
    a.user_id,
    a.name AS account_name,
    a.account_type,
    a.currency,
    a.is_active,
    a.opening_balance,
    (
        a.opening_balance::NUMERIC
        + COALESCE(t.total_income, 0)
        - COALESCE(t.total_expense, 0)
        - COALESCE(outg.total_outgoing, 0)
        + COALESCE(inc.total_incoming, 0)
        + COALESCE(lpm.total_loan_inflow, 0)
        - COALESCE(lpm.total_loan_outflow, 0)
    )::TEXT AS current_balance,
    COALESCE(t.total_income, 0)::TEXT AS total_income,
    COALESCE(t.total_expense, 0)::TEXT AS total_expense,
    COALESCE(outg.total_outgoing, 0)::TEXT AS total_outgoing_transfers,
    COALESCE(inc.total_incoming, 0)::TEXT AS total_incoming_transfers,
    COALESCE(lpm.total_loan_inflow, 0)::TEXT AS total_loan_inflow,
    COALESCE(lpm.total_loan_outflow, 0)::TEXT AS total_loan_outflow,
    a.created_at,
    a.updated_at
FROM public.accounts a
LEFT JOIN tx_summary t ON t.account_id = a.id AND t.user_id = a.user_id
LEFT JOIN outgoing_summary outg ON outg.account_id = a.id AND outg.user_id = a.user_id
LEFT JOIN incoming_summary inc ON inc.account_id = a.id AND inc.user_id = a.user_id
LEFT JOIN loan_pm_summary lpm ON lpm.account_id = a.id AND lpm.user_id = a.user_id;

COMMENT ON VIEW public.account_balances IS 'Live account balances incorporating opening balance, transactions, transfers, and principal movements.';
GRANT SELECT ON TABLE public.account_balances TO authenticated;

-- 10B. Loan Summaries Database View
CREATE OR REPLACE VIEW public.loan_summaries
WITH (security_invoker = true)
AS
WITH pm_agg AS (
    SELECT
        loan_id,
        user_id,
        COALESCE(SUM(CASE WHEN movement_type = 'disbursement' THEN amount ELSE 0 END), 0)::NUMERIC AS total_disbursed,
        COALESCE(SUM(CASE 
            WHEN movement_type = 'repayment' THEN amount 
            WHEN movement_type = 'repayment_reversal' THEN -amount 
            ELSE 0 
        END), 0)::NUMERIC AS total_principal_repaid
    FROM public.loan_principal_movements
    GROUP BY loan_id, user_id
),
repay_agg AS (
    SELECT
        loan_id,
        user_id,
        COALESCE(SUM(CASE WHEN is_reversed = FALSE THEN interest_amount ELSE 0 END), 0)::NUMERIC AS total_interest_paid,
        COUNT(CASE WHEN is_reversed = FALSE THEN 1 ELSE NULL END)::INTEGER AS effective_repayment_count
    FROM public.loan_repayments
    GROUP BY loan_id, user_id
)
SELECT
    l.id AS loan_id,
    l.user_id,
    l.contact_id,
    c.name AS contact_name,
    c.email AS contact_email,
    c.phone AS contact_phone,
    l.type,
    l.principal_amount,
    l.interest_type,
    l.interest_rate,
    l.interest_period,
    l.fixed_interest_amount,
    l.start_date,
    l.due_date,
    l.status,
    l.notes,
    l.created_at,
    l.updated_at,
    COALESCE(pm.total_disbursed, 0)::BIGINT AS disbursed_principal,
    GREATEST(0, (l.principal_amount - COALESCE(pm.total_disbursed, 0)))::BIGINT AS undisbursed_principal,
    COALESCE(pm.total_principal_repaid, 0)::BIGINT AS total_repaid_principal,
    GREATEST(0, (COALESCE(pm.total_disbursed, 0) - COALESCE(pm.total_principal_repaid, 0)))::BIGINT AS outstanding_principal,
    COALESCE(ra.total_interest_paid, 0)::BIGINT AS total_interest_paid,
    COALESCE(ra.effective_repayment_count, 0) AS effective_repayment_count,
    (COALESCE(pm.total_disbursed, 0) > 0) AS is_disbursed,
    (l.due_date IS NOT NULL AND l.due_date < CURRENT_DATE AND l.status IN ('active', 'partially_paid') AND (COALESCE(pm.total_disbursed, 0) - COALESCE(pm.total_principal_repaid, 0)) > 0) AS is_overdue
FROM public.loans l
JOIN public.loan_contacts c ON c.id = l.contact_id AND c.user_id = l.user_id
LEFT JOIN pm_agg pm ON pm.loan_id = l.id AND pm.user_id = l.user_id
LEFT JOIN repay_agg ra ON ra.loan_id = l.id AND ra.user_id = l.user_id;

COMMENT ON VIEW public.loan_summaries IS 'Consolidated metrics for loans including disbursed, outstanding, repaid principal and interest.';
GRANT SELECT ON TABLE public.loan_summaries TO authenticated;

-- 10C. Net Worth Summary Database View incorporating Loan Assets and Liabilities
CREATE OR REPLACE VIEW public.net_worth_summary
WITH (security_invoker = true)
AS
WITH loan_totals AS (
    SELECT
        user_id,
        COALESCE(SUM(CASE WHEN type = 'lent' THEN outstanding_principal ELSE 0 END), 0)::NUMERIC AS total_lent_assets,
        COALESCE(SUM(CASE WHEN type = 'borrowed' THEN outstanding_principal ELSE 0 END), 0)::NUMERIC AS total_borrowed_liabilities
    FROM public.loan_summaries
    WHERE status IN ('active', 'partially_paid')
    GROUP BY user_id
)
SELECT
    p.id AS user_id,
    (
        COALESCE(SUM(CASE WHEN ab.current_balance::NUMERIC > 0 THEN ab.current_balance::NUMERIC ELSE 0 END), 0)
        + COALESCE(MAX(lt.total_lent_assets), 0)
    )::TEXT AS total_assets,
    (
        COALESCE(SUM(CASE WHEN ab.current_balance::NUMERIC < 0 THEN ABS(ab.current_balance::NUMERIC) ELSE 0 END), 0)
        + COALESCE(MAX(lt.total_borrowed_liabilities), 0)
    )::TEXT AS total_liabilities,
    (
        COALESCE(SUM(ab.current_balance::NUMERIC), 0)
        + COALESCE(MAX(lt.total_lent_assets), 0)
        - COALESCE(MAX(lt.total_borrowed_liabilities), 0)
    )::TEXT AS net_worth,
    COALESCE(COUNT(ab.account_id), 0)::INTEGER AS active_accounts_count,
    COALESCE(MAX(lt.total_lent_assets), 0)::TEXT AS lent_receivable_assets,
    COALESCE(MAX(lt.total_borrowed_liabilities), 0)::TEXT AS borrowed_debt_liabilities
FROM public.profiles p
LEFT JOIN public.account_balances ab ON ab.user_id = p.id AND ab.is_active = TRUE
LEFT JOIN loan_totals lt ON lt.user_id = p.id
GROUP BY p.id;

COMMENT ON VIEW public.net_worth_summary IS 'Total net worth combining liquid account balances and outstanding loan assets/liabilities.';
GRANT SELECT ON TABLE public.net_worth_summary TO authenticated;

-- ------------------------------------------------------------------------------
-- 11. FINANCIAL RPC: CREATE LOAN
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.rpc_create_loan(
    p_contact_id            UUID,
    p_type                  TEXT,
    p_principal_amount      BIGINT,
    p_interest_type         TEXT DEFAULT 'none',
    p_interest_rate         NUMERIC DEFAULT 0.0000,
    p_interest_period       TEXT DEFAULT 'annual',
    p_fixed_interest_amount BIGINT DEFAULT 0,
    p_start_date            DATE DEFAULT CURRENT_DATE,
    p_due_date              DATE DEFAULT NULL,
    p_account_id            UUID DEFAULT NULL,
    p_disburse_now          BOOLEAN DEFAULT FALSE,
    p_notes                 TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_user_id       UUID;
    v_loan_id       UUID;
    v_disb_id       UUID := NULL;
    v_pm_id         UUID := NULL;
    v_pm_direction  TEXT;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Coinsight Error: Unauthorized. User session not found.'
            USING ERRCODE = '28000';
    END IF;

    -- Validations
    IF p_contact_id IS NULL THEN
        RAISE EXCEPTION 'Coinsight Error: Contact ID is required.' USING ERRCODE = '23514';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM public.loan_contacts
        WHERE id = p_contact_id AND user_id = v_user_id
    ) THEN
        RAISE EXCEPTION 'Coinsight Error: Contact not found or does not belong to the user.' USING ERRCODE = '23514';
    END IF;

    IF p_type NOT IN ('lent', 'borrowed') THEN
        RAISE EXCEPTION 'Coinsight Error: Invalid loan type "%". Must be "lent" or "borrowed".', p_type USING ERRCODE = '23514';
    END IF;

    IF p_principal_amount <= 0 OR p_principal_amount > 1000000000000 THEN
        RAISE EXCEPTION 'Coinsight Error: Principal amount must be positive and within permissible limits.' USING ERRCODE = '23514';
    END IF;

    IF p_start_date IS NULL THEN
        RAISE EXCEPTION 'Coinsight Error: Start date is required.' USING ERRCODE = '23514';
    END IF;

    IF p_due_date IS NOT NULL AND p_due_date < p_start_date THEN
        RAISE EXCEPTION 'Coinsight Error: Due date cannot be earlier than start date.' USING ERRCODE = '23514';
    END IF;

    IF p_disburse_now AND p_account_id IS NULL THEN
        RAISE EXCEPTION 'Coinsight Error: An account must be selected when disbursing a loan.' USING ERRCODE = '23514';
    END IF;

    IF p_disburse_now THEN
        IF NOT EXISTS (
            SELECT 1 FROM public.accounts
            WHERE id = p_account_id AND user_id = v_user_id AND is_active = true
        ) THEN
            RAISE EXCEPTION 'Coinsight Error: Selected account not found or is inactive.' USING ERRCODE = '23514';
        END IF;
    END IF;

    -- Insert Loan
    INSERT INTO public.loans (
        user_id, contact_id, type, principal_amount,
        interest_type, interest_rate, interest_period,
        fixed_interest_amount, start_date, due_date,
        status, notes
    ) VALUES (
        v_user_id, p_contact_id, p_type, p_principal_amount,
        p_interest_type, p_interest_rate, p_interest_period,
        p_fixed_interest_amount, p_start_date, p_due_date,
        'active', p_notes
    ) RETURNING id INTO v_loan_id;

    -- Handle immediate disbursement
    IF p_disburse_now THEN
        INSERT INTO public.loan_disbursements (
            loan_id, user_id, account_id, amount,
            disbursement_date, notes
        ) VALUES (
            v_loan_id, v_user_id, p_account_id, p_principal_amount,
            p_start_date, COALESCE(p_notes, 'Initial loan disbursement')
        ) RETURNING id INTO v_disb_id;

        v_pm_direction := CASE WHEN p_type = 'lent' THEN 'outflow' ELSE 'inflow' END;

        INSERT INTO public.loan_principal_movements (
            loan_id, user_id, account_id, movement_type,
            direction, amount, movement_date, notes
        ) VALUES (
            v_loan_id, v_user_id, p_account_id, 'disbursement',
            v_pm_direction, p_principal_amount, p_start_date,
            'Initial loan disbursement'
        ) RETURNING id INTO v_pm_id;
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'loan_id', v_loan_id,
        'disbursement_id', v_disb_id,
        'principal_movement_id', v_pm_id,
        'is_disbursed', p_disburse_now
    );
END;
$$;

-- ------------------------------------------------------------------------------
-- 12. FINANCIAL RPC: DISBURSE LOAN
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.rpc_disburse_loan(
    p_loan_id           UUID,
    p_account_id        UUID,
    p_disbursement_date DATE DEFAULT CURRENT_DATE,
    p_notes             TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_user_id      UUID;
    v_loan         RECORD;
    v_disb_id      UUID;
    v_pm_id        UUID;
    v_pm_direction TEXT;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Coinsight Error: Unauthorized. User session not found.'
            USING ERRCODE = '28000';
    END IF;

    IF p_loan_id IS NULL THEN
        RAISE EXCEPTION 'Coinsight Error: Loan ID is required.' USING ERRCODE = '23514';
    END IF;

    IF p_account_id IS NULL THEN
        RAISE EXCEPTION 'Coinsight Error: Account ID is required.' USING ERRCODE = '23514';
    END IF;

    -- Lock loan
    SELECT * INTO v_loan
    FROM public.loans
    WHERE id = p_loan_id AND user_id = v_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Coinsight Error: Loan not found or does not belong to user.' USING ERRCODE = '23514';
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.loan_disbursements
        WHERE loan_id = p_loan_id
    ) THEN
        RAISE EXCEPTION 'Coinsight Error: Loan has already been disbursed.' USING ERRCODE = '23514';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM public.accounts
        WHERE id = p_account_id AND user_id = v_user_id AND is_active = true
    ) THEN
        RAISE EXCEPTION 'Coinsight Error: Selected account not found or is inactive.' USING ERRCODE = '23514';
    END IF;

    -- Record disbursement
    INSERT INTO public.loan_disbursements (
        loan_id, user_id, account_id, amount,
        disbursement_date, notes
    ) VALUES (
        p_loan_id, v_user_id, p_account_id, v_loan.principal_amount,
        COALESCE(p_disbursement_date, CURRENT_DATE),
        COALESCE(p_notes, 'Loan disbursement')
    ) RETURNING id INTO v_disb_id;

    v_pm_direction := CASE WHEN v_loan.type = 'lent' THEN 'outflow' ELSE 'inflow' END;

    INSERT INTO public.loan_principal_movements (
        loan_id, user_id, account_id, movement_type,
        direction, amount, movement_date, notes
    ) VALUES (
        p_loan_id, v_user_id, p_account_id, 'disbursement',
        v_pm_direction, v_loan.principal_amount,
        COALESCE(p_disbursement_date, CURRENT_DATE),
        COALESCE(p_notes, 'Loan disbursement')
    ) RETURNING id INTO v_pm_id;

    RETURN jsonb_build_object(
        'success', true,
        'loan_id', p_loan_id,
        'disbursement_id', v_disb_id,
        'principal_movement_id', v_pm_id
    );
END;
$$;

-- ------------------------------------------------------------------------------
-- 13. FINANCIAL RPC: RECORD REPAYMENT (ATOMIC & IDEMPOTENT)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.rpc_record_loan_repayment(
    p_loan_id          UUID,
    p_principal_amount BIGINT,
    p_interest_amount  BIGINT,
    p_repayment_date   DATE,
    p_account_id       UUID,
    p_notes            TEXT DEFAULT NULL,
    p_idempotency_key  TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_user_id           UUID;
    v_loan              RECORD;
    v_summary           RECORD;
    v_interest_tx_id    UUID := NULL;
    v_repayment_id      UUID := NULL;
    v_pm_id             UUID := NULL;
    v_remaining_balance BIGINT;
    v_new_status        TEXT;
    v_tx_type           TEXT;
    v_category_id       UUID;
    v_pm_direction      TEXT;
    v_canonical_json    TEXT;
    v_request_hash      TEXT;
    v_existing_req      RECORD;
    v_max_fixed_int     BIGINT;
    v_interest_paid     BIGINT;
    v_remaining_int     BIGINT;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Coinsight Error: Unauthorized. User session not found.'
            USING ERRCODE = '28000';
    END IF;

    IF p_loan_id IS NULL THEN
        RAISE EXCEPTION 'Coinsight Error: Loan ID is required.' USING ERRCODE = '23514';
    END IF;

    IF p_account_id IS NULL THEN
        RAISE EXCEPTION 'Coinsight Error: An account must be selected to record a repayment.' USING ERRCODE = '23514';
    END IF;

    IF p_principal_amount < 0 OR p_interest_amount < 0 THEN
        RAISE EXCEPTION 'Coinsight Error: Repayment amounts cannot be negative.' USING ERRCODE = '23514';
    END IF;

    IF p_principal_amount = 0 AND p_interest_amount = 0 THEN
        RAISE EXCEPTION 'Coinsight Error: Repayment must include a positive principal or interest amount.' USING ERRCODE = '23514';
    END IF;

    -- Canonical JSON encoding with sorted keys
    v_canonical_json := jsonb_build_object(
        'account_id', p_account_id::text,
        'interest_amount', p_interest_amount,
        'loan_id', p_loan_id::text,
        'principal_amount', p_principal_amount,
        'repayment_date', p_repayment_date::text
    )::text;

    -- Cryptographic hash using pgcrypto qualified digest
    BEGIN
        v_request_hash := encode(extensions.digest(v_canonical_json::bytea, 'sha256'), 'hex');
    EXCEPTION WHEN OTHERS THEN
        BEGIN
            v_request_hash := encode(public.digest(v_canonical_json::bytea, 'sha256'), 'hex');
        EXCEPTION WHEN OTHERS THEN
            v_request_hash := md5(v_canonical_json);
        END;
    END;

    -- Step 1: Idempotency reservation and deduplication lock
    IF p_idempotency_key IS NOT NULL AND trim(p_idempotency_key) <> '' THEN
        INSERT INTO public.loan_repayment_idempotency (
            user_id, idempotency_key, loan_id, principal_amount,
            interest_amount, repayment_date, account_id, request_hash
        ) VALUES (
            v_user_id, trim(p_idempotency_key), p_loan_id, p_principal_amount,
            p_interest_amount, p_repayment_date, p_account_id, v_request_hash
        )
        ON CONFLICT (user_id, idempotency_key) DO NOTHING;

        SELECT * INTO v_existing_req
        FROM public.loan_repayment_idempotency
        WHERE user_id = v_user_id AND idempotency_key = trim(p_idempotency_key)
        FOR UPDATE;

        IF FOUND THEN
            -- Direct stored semantic field comparison
            IF v_existing_req.loan_id <> p_loan_id OR
               v_existing_req.principal_amount <> p_principal_amount OR
               v_existing_req.interest_amount <> p_interest_amount OR
               v_existing_req.repayment_date <> p_repayment_date OR
               v_existing_req.account_id <> p_account_id OR
               v_existing_req.request_hash <> v_request_hash THEN
                RAISE EXCEPTION 'Coinsight Error: Idempotency conflict. A different repayment request was previously submitted with key "%".',
                    trim(p_idempotency_key)
                    USING ERRCODE = '23514';
            END IF;

            IF v_existing_req.repayment_id IS NOT NULL THEN
                RETURN jsonb_build_object(
                    'success', true,
                    'repayment_id', v_existing_req.repayment_id,
                    'idempotent', true,
                    'message', 'Repayment already processed successfully (idempotent response).'
                );
            END IF;
        END IF;
    END IF;

    -- Step 2: Lock the loan row to serialize concurrent transactions
    SELECT * INTO v_loan
    FROM public.loans
    WHERE id = p_loan_id AND user_id = v_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Coinsight Error: Loan not found or does not belong to user.' USING ERRCODE = '23514';
    END IF;

    IF v_loan.status IN ('settled', 'cancelled', 'closed') THEN
        RAISE EXCEPTION 'Coinsight Error: Cannot record a repayment against a % loan.', v_loan.status USING ERRCODE = '23514';
    END IF;

    -- Validate loan is disbursed
    SELECT * INTO v_summary
    FROM public.loan_summaries
    WHERE loan_id = p_loan_id;

    IF NOT v_summary.is_disbursed THEN
        RAISE EXCEPTION 'Coinsight Error: Cannot record a repayment on an undisbursed loan. Disburse the loan first.' USING ERRCODE = '23514';
    END IF;

    v_remaining_balance := v_summary.outstanding_principal;

    IF p_principal_amount > v_remaining_balance THEN
        RAISE EXCEPTION 'Coinsight Error: Principal repayment of % paise exceeds remaining balance of % paise.',
            p_principal_amount, v_remaining_balance
            USING ERRCODE = '23514';
    END IF;

    -- Enforce interest agreements
    IF v_loan.interest_type = 'none' AND p_interest_amount > 0 THEN
        RAISE EXCEPTION 'Coinsight Error: Cannot charge interest on an interest-free loan.' USING ERRCODE = '23514';
    END IF;

    IF v_loan.interest_type = 'fixed' AND p_interest_amount > 0 THEN
        v_max_fixed_int := COALESCE(v_loan.fixed_interest_amount, 0);
        SELECT COALESCE(SUM(interest_amount), 0)
        INTO v_interest_paid
        FROM public.loan_repayments
        WHERE loan_id = p_loan_id AND is_reversed = FALSE;

        v_remaining_int := GREATEST(0, v_max_fixed_int - v_interest_paid);
        IF p_interest_amount > v_remaining_int THEN
            RAISE EXCEPTION 'Coinsight Error: Interest repayment of % paise exceeds remaining agreed fixed interest of % paise.',
                p_interest_amount, v_remaining_int
                USING ERRCODE = '23514';
        END IF;
    END IF;

    -- Validate active account
    IF NOT EXISTS (
        SELECT 1 FROM public.accounts
        WHERE id = p_account_id AND user_id = v_user_id AND is_active = true
    ) THEN
        RAISE EXCEPTION 'Coinsight Error: Selected account not found or is inactive.' USING ERRCODE = '23514';
    END IF;

    -- Step 3: Record interest transaction if interest > 0
    IF p_interest_amount > 0 THEN
        IF v_loan.type = 'lent' THEN
            v_tx_type := 'income';
            SELECT id INTO v_category_id
            FROM public.categories
            WHERE user_id = v_user_id AND type = 'income' AND name ILIKE '%interest%'
            LIMIT 1;

            IF v_category_id IS NULL THEN
                SELECT id INTO v_category_id
                FROM public.categories
                WHERE user_id = v_user_id AND type = 'income'
                ORDER BY is_default DESC, created_at ASC
                LIMIT 1;
            END IF;
        ELSE
            v_tx_type := 'expense';
            SELECT id INTO v_category_id
            FROM public.categories
            WHERE user_id = v_user_id AND type = 'expense' AND name ILIKE '%interest%'
            LIMIT 1;

            IF v_category_id IS NULL THEN
                SELECT id INTO v_category_id
                FROM public.categories
                WHERE user_id = v_user_id AND type = 'expense'
                ORDER BY is_default DESC, created_at ASC
                LIMIT 1;
            END IF;
        END IF;

        INSERT INTO public.transactions (
            user_id, account_id, category_id, type, amount,
            transaction_date, description, notes, source
        ) VALUES (
            v_user_id,
            p_account_id,
            v_category_id,
            v_tx_type,
            p_interest_amount,
            p_repayment_date,
            'Loan Interest Repayment: ' || COALESCE(v_loan.notes, 'Loan'),
            p_notes,
            'manual'
        ) RETURNING id INTO v_interest_tx_id;
    END IF;

    -- Step 4: Record repayment record
    INSERT INTO public.loan_repayments (
        loan_id, user_id, account_id, principal_amount,
        interest_amount, repayment_date, notes,
        interest_transaction_id, idempotency_key
    ) VALUES (
        p_loan_id,
        v_user_id,
        p_account_id,
        p_principal_amount,
        p_interest_amount,
        p_repayment_date,
        p_notes,
        v_interest_tx_id,
        p_idempotency_key
    ) RETURNING id INTO v_repayment_id;

    -- Step 5: Record principal movement
    IF p_principal_amount > 0 THEN
        v_pm_direction := CASE WHEN v_loan.type = 'lent' THEN 'inflow' ELSE 'outflow' END;

        INSERT INTO public.loan_principal_movements (
            loan_id, user_id, account_id, movement_type,
            direction, amount, movement_date, repayment_id, notes
        ) VALUES (
            p_loan_id,
            v_user_id,
            p_account_id,
            'repayment',
            v_pm_direction,
            p_principal_amount,
            p_repayment_date,
            v_repayment_id,
            p_notes
        ) RETURNING id INTO v_pm_id;
    END IF;

    -- Step 6: Derive new status
    v_remaining_balance := v_remaining_balance - p_principal_amount;

    IF v_remaining_balance = 0 THEN
        v_new_status := 'settled';
    ELSIF p_principal_amount > 0 OR v_summary.total_repaid_principal > 0 THEN
        v_new_status := 'partially_paid';
    ELSE
        v_new_status := 'active';
    END IF;

    UPDATE public.loans
    SET status = v_new_status,
        updated_at = now()
    WHERE id = p_loan_id;

    -- Step 7: Associate repayment_id on idempotency reservation
    IF p_idempotency_key IS NOT NULL AND trim(p_idempotency_key) <> '' THEN
        UPDATE public.loan_repayment_idempotency
        SET repayment_id = v_repayment_id
        WHERE user_id = v_user_id AND idempotency_key = trim(p_idempotency_key);
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'repayment_id', v_repayment_id,
        'principal_movement_id', v_pm_id,
        'interest_transaction_id', v_interest_tx_id,
        'remaining_principal', v_remaining_balance,
        'new_status', v_new_status,
        'idempotent', false
    );
END;
$$;

-- ------------------------------------------------------------------------------
-- 14. FINANCIAL RPC: REVERSE REPAYMENT (COMPENSATING, AUDITABLE)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.rpc_reverse_loan_repayment(
    p_repayment_id UUID,
    p_reason       TEXT DEFAULT 'User initiated reversal'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_user_id             UUID;
    v_repay               RECORD;
    v_loan                RECORD;
    v_orig_tx             RECORD;
    v_compensating_tx_id  UUID := NULL;
    v_offsetting_pm_id    UUID := NULL;
    v_reversal_direction  TEXT;
    v_compensating_type   TEXT;
    v_effective_repay_cnt INTEGER;
    v_total_disbursed     NUMERIC;
    v_total_repaid        NUMERIC;
    v_remaining_balance   BIGINT;
    v_new_status          TEXT;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Coinsight Error: Unauthorized. User session not found.'
            USING ERRCODE = '28000';
    END IF;

    IF p_repayment_id IS NULL THEN
        RAISE EXCEPTION 'Coinsight Error: Repayment ID is required.' USING ERRCODE = '23514';
    END IF;

    -- Lock the repayment record
    SELECT * INTO v_repay
    FROM public.loan_repayments
    WHERE id = p_repayment_id AND user_id = v_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Coinsight Error: Repayment not found or does not belong to user.' USING ERRCODE = '23514';
    END IF;

    IF v_repay.is_reversed THEN
        RAISE EXCEPTION 'Coinsight Error: This repayment has already been reversed on % (Reason: %)',
            v_repay.reversed_at, v_repay.reversal_reason
            USING ERRCODE = '23514';
    END IF;

    -- Lock the loan record
    SELECT * INTO v_loan
    FROM public.loans
    WHERE id = v_repay.loan_id AND user_id = v_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Coinsight Error: Linked loan not found.' USING ERRCODE = '23514';
    END IF;

    -- Step 1: Compensating transaction for interest
    IF v_repay.interest_transaction_id IS NOT NULL THEN
        SELECT * INTO v_orig_tx
        FROM public.transactions
        WHERE id = v_repay.interest_transaction_id AND user_id = v_user_id;

        IF FOUND THEN
            v_compensating_type := CASE WHEN v_orig_tx.type = 'income' THEN 'expense' ELSE 'income' END;

            INSERT INTO public.transactions (
                user_id,
                account_id,
                category_id,
                type,
                amount,
                transaction_date,
                description,
                notes,
                source,
                reversal_of_transaction_id
            ) VALUES (
                v_user_id,
                v_orig_tx.account_id,
                v_orig_tx.category_id,
                v_compensating_type,
                v_orig_tx.amount,
                CURRENT_DATE,
                'Reversal of interest repayment: ' || COALESCE(p_reason, 'No reason provided'),
                p_reason,
                'manual',
                v_orig_tx.id
            ) RETURNING id INTO v_compensating_tx_id;
        END IF;
    END IF;

    -- Step 2: Offsetting principal movement
    IF v_repay.principal_amount > 0 THEN
        v_reversal_direction := CASE WHEN v_loan.type = 'lent' THEN 'outflow' ELSE 'inflow' END;

        INSERT INTO public.loan_principal_movements (
            loan_id,
            user_id,
            account_id,
            movement_type,
            direction,
            amount,
            movement_date,
            repayment_id,
            notes
        ) VALUES (
            v_repay.loan_id,
            v_user_id,
            v_repay.account_id,
            'repayment_reversal',
            v_reversal_direction,
            v_repay.principal_amount,
            CURRENT_DATE,
            p_repayment_id,
            'Compensating reversal: ' || COALESCE(p_reason, 'User initiated reversal')
        ) RETURNING id INTO v_offsetting_pm_id;
    END IF;

    -- Step 3: Mark repayment as reversed
    UPDATE public.loan_repayments
    SET is_reversed = TRUE,
        reversed_at = now(),
        reversal_reason = p_reason,
        reversal_interest_transaction_id = v_compensating_tx_id,
        updated_at = now()
    WHERE id = p_repayment_id;

    -- Step 4: Recompute status
    SELECT 
        COALESCE(SUM(CASE WHEN movement_type = 'disbursement' THEN amount ELSE 0 END), 0),
        COALESCE(SUM(CASE 
            WHEN movement_type = 'repayment' THEN amount 
            WHEN movement_type = 'repayment_reversal' THEN -amount 
            ELSE 0 
        END), 0)
    INTO v_total_disbursed, v_total_repaid
    FROM public.loan_principal_movements
    WHERE loan_id = v_repay.loan_id;

    v_remaining_balance := GREATEST(0, (v_total_disbursed - v_total_repaid)::BIGINT);

    SELECT COUNT(*)
    INTO v_effective_repay_cnt
    FROM public.loan_repayments
    WHERE loan_id = v_repay.loan_id AND is_reversed = FALSE;

    IF v_remaining_balance = 0 AND (v_effective_repay_cnt > 0 OR v_loan.principal_amount = 0) THEN
        v_new_status := 'settled';
    ELSIF v_effective_repay_cnt > 0 AND v_remaining_balance > 0 THEN
        v_new_status := 'partially_paid';
    ELSE
        v_new_status := 'active';
    END IF;

    UPDATE public.loans
    SET status = v_new_status,
        updated_at = now()
    WHERE id = v_repay.loan_id;

    RETURN jsonb_build_object(
        'success', true,
        'repayment_id', p_repayment_id,
        'compensating_transaction_id', v_compensating_tx_id,
        'offsetting_movement_id', v_offsetting_pm_id,
        'remaining_principal', v_remaining_balance,
        'new_status', v_new_status
    );
END;
$$;

-- ------------------------------------------------------------------------------
-- 15. FINANCIAL RPC: DELETE LOAN (UNDISBURSED ONLY)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.rpc_delete_loan(
    p_loan_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_user_id UUID;
    v_loan    RECORD;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Coinsight Error: Unauthorized. User session not found.'
            USING ERRCODE = '28000';
    END IF;

    SELECT * INTO v_loan
    FROM public.loans
    WHERE id = p_loan_id AND user_id = v_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Coinsight Error: Loan not found or does not belong to user.' USING ERRCODE = '23514';
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.loan_disbursements
        WHERE loan_id = p_loan_id
    ) OR EXISTS (
        SELECT 1 FROM public.loan_principal_movements
        WHERE loan_id = p_loan_id
    ) OR EXISTS (
        SELECT 1 FROM public.loan_repayments
        WHERE loan_id = p_loan_id
    ) THEN
        RAISE EXCEPTION 'Coinsight Error: Cannot delete a loan that has financial or ledger history. Only undisbursed loans can be deleted.'
            USING ERRCODE = '23514';
    END IF;

    DELETE FROM public.loans WHERE id = p_loan_id;

    RETURN jsonb_build_object(
        'success', true,
        'loan_id', p_loan_id,
        'message', 'Loan deleted successfully.'
    );
END;
$$;

-- ------------------------------------------------------------------------------
-- 16. FINANCIAL RPC: UPDATE LOAN METADATA
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.rpc_update_loan_metadata(
    p_loan_id  UUID,
    p_due_date DATE DEFAULT NULL,
    p_notes    TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_user_id UUID;
    v_loan    RECORD;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Coinsight Error: Unauthorized. User session not found.'
            USING ERRCODE = '28000';
    END IF;

    SELECT * INTO v_loan
    FROM public.loans
    WHERE id = p_loan_id AND user_id = v_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Coinsight Error: Loan not found.' USING ERRCODE = '23514';
    END IF;

    IF p_due_date IS NOT NULL AND p_due_date < v_loan.start_date THEN
        RAISE EXCEPTION 'Coinsight Error: Due date cannot be earlier than start date.' USING ERRCODE = '23514';
    END IF;

    UPDATE public.loans
    SET due_date = p_due_date,
        notes = p_notes,
        updated_at = now()
    WHERE id = p_loan_id;

    RETURN jsonb_build_object(
        'success', true,
        'loan_id', p_loan_id,
        'due_date', p_due_date,
        'notes', p_notes
    );
END;
$$;

-- ------------------------------------------------------------------------------
-- 17. EXECUTION PRIVILEGES & SCHEMA CACHE RELOAD
-- ------------------------------------------------------------------------------
GRANT EXECUTE ON FUNCTION public.rpc_create_loan TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_disburse_loan TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_record_loan_repayment TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_reverse_loan_repayment TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_delete_loan TO authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_update_loan_metadata TO authenticated;

NOTIFY pgrst, 'reload schema';
