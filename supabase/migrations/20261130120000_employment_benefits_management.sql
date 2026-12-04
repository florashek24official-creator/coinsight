-- ==============================================================================
-- Coinsight — Employment & Benefits Management Module
-- Migration: 20261130120000_employment_benefits_management.sql
--
-- Features:
-- 1. Employment profiles & recurring monthly salary structures with revisions.
-- 2. Configurable earnings, statutory & custom deductions, and employer benefits.
-- 3. Automatic salary period generation with calendar & leap-year payday rules.
-- 4. Monthly salary component overrides with complete audit history.
-- 5. Atomic salary payments integrated with transactions & account_balances.
-- 6. Auditable compensating salary payment reversals.
-- 7. EPF subsystem (employee/employer contributions, interest, withdrawals).
-- 8. Standalone & period-linked bonus and incentive tracking.
-- 9. Comprehensive RLS policies and atomic SECURITY DEFINER RPCs.
-- ==============================================================================

-- Enable pgcrypto for SHA-256 digest calculation if not present
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- ------------------------------------------------------------------------------
-- 1. ENUMS AND CUSTOM TYPES
-- ------------------------------------------------------------------------------

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'employment_status') THEN
        CREATE TYPE public.employment_status AS ENUM (
            'active',
            'terminated',
            'resigned',
            'on_leave'
        );
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'payday_type') THEN
        CREATE TYPE public.payday_type AS ENUM (
            'fixed_day',
            'last_day'
        );
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'payday_weekend_handling') THEN
        CREATE TYPE public.payday_weekend_handling AS ENUM (
            'exact',
            'before',
            'after'
        );
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'salary_component_type') THEN
        CREATE TYPE public.salary_component_type AS ENUM (
            'earning',
            'deduction',
            'employer_benefit'
        );
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'salary_component_category') THEN
        CREATE TYPE public.salary_component_category AS ENUM (
            'basic',
            'hra',
            'special_allowance',
            'conveyance',
            'medical',
            'performance_bonus',
            'festival_bonus',
            'incentives',
            'arrears',
            'custom_earning',
            'employee_epf',
            'tds',
            'professional_tax',
            'insurance',
            'custom_deduction',
            'employer_epf',
            'employer_eps',
            'gratuity',
            'custom_benefit'
        );
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'salary_period_status') THEN
        CREATE TYPE public.salary_period_status AS ENUM (
            'scheduled',
            'generated',
            'pending_confirmation',
            'partially_paid',
            'paid',
            'overdue',
            'skipped',
            'cancelled'
        );
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'bonus_type') THEN
        CREATE TYPE public.bonus_type AS ENUM (
            'annual',
            'performance',
            'festival',
            'joining',
            'retention',
            'commission',
            'incentive',
            'arrears',
            'custom'
        );
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'bonus_status') THEN
        CREATE TYPE public.bonus_status AS ENUM (
            'pending',
            'paid',
            'cancelled'
        );
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'epf_contribution_status') THEN
        CREATE TYPE public.epf_contribution_status AS ENUM (
            'expected',
            'verified',
            'deposited'
        );
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'epf_withdrawal_status') THEN
        CREATE TYPE public.epf_withdrawal_status AS ENUM (
            'pending',
            'approved',
            'settled',
            'rejected'
        );
    END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 2. EMPLOYMENT PROFILES TABLE
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.employment_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    company_name TEXT NOT NULL CHECK (char_length(trim(company_name)) > 0),
    designation TEXT NOT NULL CHECK (char_length(trim(designation)) > 0),
    employment_type TEXT NOT NULL DEFAULT 'full_time' CHECK (employment_type IN ('full_time', 'part_time', 'contract', 'internship')),
    start_date DATE NOT NULL,
    end_date DATE,
    status public.employment_status NOT NULL DEFAULT 'active',
    default_receiving_account_id UUID REFERENCES public.accounts(id) ON DELETE SET NULL,
    currency TEXT NOT NULL DEFAULT 'INR' CHECK (char_length(currency) = 3),
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT chk_employment_profile_dates CHECK (end_date IS NULL OR end_date >= start_date)
);

CREATE INDEX IF NOT EXISTS idx_employment_profiles_user_status
    ON public.employment_profiles (user_id, status);

-- ------------------------------------------------------------------------------
-- 3. SALARY STRUCTURES TABLE (Revision History)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.salary_structures (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    employment_profile_id UUID NOT NULL REFERENCES public.employment_profiles(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    effective_from DATE NOT NULL,
    effective_to DATE,
    payday_type public.payday_type NOT NULL DEFAULT 'fixed_day',
    payday_day SMALLINT NOT NULL DEFAULT 1 CHECK (payday_day >= 1 AND payday_day <= 31),
    weekend_handling public.payday_weekend_handling NOT NULL DEFAULT 'before',
    receiving_account_id UUID REFERENCES public.accounts(id) ON DELETE SET NULL,
    ctc_annual_paise BIGINT NOT NULL DEFAULT 0 CHECK (ctc_annual_paise >= 0),
    gross_monthly_paise BIGINT NOT NULL DEFAULT 0 CHECK (gross_monthly_paise >= 0),
    net_monthly_paise BIGINT NOT NULL DEFAULT 0 CHECK (net_monthly_paise >= 0),
    is_active BOOLEAN NOT NULL DEFAULT true,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT chk_salary_structure_dates CHECK (effective_to IS NULL OR effective_to >= effective_from)
);

CREATE INDEX IF NOT EXISTS idx_salary_structures_profile_dates
    ON public.salary_structures (employment_profile_id, effective_from);

-- ------------------------------------------------------------------------------
-- 4. SALARY STRUCTURE COMPONENTS TABLE
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.salary_structure_components (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    salary_structure_id UUID NOT NULL REFERENCES public.salary_structures(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    component_type public.salary_component_type NOT NULL,
    component_category public.salary_component_category NOT NULL,
    name TEXT NOT NULL CHECK (char_length(trim(name)) > 0),
    monthly_amount_paise BIGINT NOT NULL DEFAULT 0 CHECK (monthly_amount_paise >= 0),
    is_taxable BOOLEAN NOT NULL DEFAULT true,
    display_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_structure_components_structure
    ON public.salary_structure_components (salary_structure_id, display_order);

-- ------------------------------------------------------------------------------
-- 5. SALARY PERIODS TABLE (Monthly Records)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.salary_periods (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    employment_profile_id UUID NOT NULL REFERENCES public.employment_profiles(id) ON DELETE CASCADE,
    salary_structure_id UUID REFERENCES public.salary_structures(id) ON DELETE SET NULL,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    period_month TEXT NOT NULL,
    expected_payday DATE NOT NULL,
    actual_payday DATE,
    receiving_account_id UUID REFERENCES public.accounts(id) ON DELETE SET NULL,
    
    -- Original baseline amounts from structure at generation time
    base_gross_paise BIGINT NOT NULL DEFAULT 0 CHECK (base_gross_paise >= 0),
    base_deductions_paise BIGINT NOT NULL DEFAULT 0 CHECK (base_deductions_paise >= 0),
    base_net_paise BIGINT NOT NULL DEFAULT 0 CHECK (base_net_paise >= 0),
    
    -- Current effective amounts (after any monthly overrides)
    gross_salary_paise BIGINT NOT NULL DEFAULT 0 CHECK (gross_salary_paise >= 0),
    total_deductions_paise BIGINT NOT NULL DEFAULT 0 CHECK (total_deductions_paise >= 0),
    net_salary_paise BIGINT NOT NULL DEFAULT 0 CHECK (net_salary_paise >= 0),
    total_paid_paise BIGINT NOT NULL DEFAULT 0 CHECK (total_paid_paise >= 0),
    outstanding_paise BIGINT GENERATED ALWAYS AS (GREATEST(net_salary_paise - total_paid_paise, 0)) STORED,
    
    status public.salary_period_status NOT NULL DEFAULT 'generated',
    is_overridden BOOLEAN NOT NULL DEFAULT false,
    override_reason TEXT,
    skip_reason TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT uq_salary_period_profile_month UNIQUE (employment_profile_id, period_month),
    CONSTRAINT chk_salary_period_month_format CHECK (period_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$')
);

CREATE INDEX IF NOT EXISTS idx_salary_periods_user_month
    ON public.salary_periods (user_id, period_month);

CREATE INDEX IF NOT EXISTS idx_salary_periods_profile_status
    ON public.salary_periods (employment_profile_id, status);

-- ------------------------------------------------------------------------------
-- 6. SALARY PERIOD COMPONENTS TABLE (Monthly Breakdown)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.salary_period_components (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    salary_period_id UUID NOT NULL REFERENCES public.salary_periods(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    component_type public.salary_component_type NOT NULL,
    component_category public.salary_component_category NOT NULL,
    name TEXT NOT NULL CHECK (char_length(trim(name)) > 0),
    original_amount_paise BIGINT NOT NULL DEFAULT 0 CHECK (original_amount_paise >= 0),
    effective_amount_paise BIGINT NOT NULL DEFAULT 0 CHECK (effective_amount_paise >= 0),
    is_overridden BOOLEAN NOT NULL DEFAULT false,
    override_reason TEXT,
    display_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_period_components_period
    ON public.salary_period_components (salary_period_id, display_order);

-- ------------------------------------------------------------------------------
-- 7. SALARY ADJUSTMENTS TABLE (Audit Trail)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.salary_adjustments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    salary_period_id UUID NOT NULL REFERENCES public.salary_periods(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    component_id UUID REFERENCES public.salary_period_components(id) ON DELETE SET NULL,
    component_name TEXT NOT NULL,
    previous_amount_paise BIGINT NOT NULL,
    new_amount_paise BIGINT NOT NULL,
    adjustment_reason TEXT NOT NULL CHECK (char_length(trim(adjustment_reason)) > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_salary_adjustments_period
    ON public.salary_adjustments (salary_period_id, created_at DESC);

-- ------------------------------------------------------------------------------
-- 8. SALARY PAYMENTS TABLE (Bank Integration)
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.salary_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    salary_period_id UUID NOT NULL REFERENCES public.salary_periods(id) ON DELETE RESTRICT,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    account_id UUID NOT NULL REFERENCES public.accounts(id) ON DELETE RESTRICT,
    transaction_id UUID NOT NULL REFERENCES public.transactions(id) ON DELETE RESTRICT,
    amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
    payment_date DATE NOT NULL,
    payment_method TEXT NOT NULL DEFAULT 'bank_transfer',
    is_reversed BOOLEAN NOT NULL DEFAULT false,
    reversal_reason TEXT,
    reversal_payment_id UUID REFERENCES public.salary_payments(id) ON DELETE RESTRICT,
    reversal_transaction_id UUID REFERENCES public.transactions(id) ON DELETE RESTRICT,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_salary_payments_period
    ON public.salary_payments (salary_period_id, is_reversed);

CREATE INDEX IF NOT EXISTS idx_salary_payments_tx
    ON public.salary_payments (transaction_id);

-- ------------------------------------------------------------------------------
-- 9. SALARY PAYMENT IDEMPOTENCY TABLE
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.salary_payment_idempotency (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    idempotency_key TEXT NOT NULL,
    salary_period_id UUID NOT NULL REFERENCES public.salary_periods(id) ON DELETE CASCADE,
    account_id UUID NOT NULL,
    amount_paise BIGINT NOT NULL,
    request_hash BYTEA NOT NULL,
    response_payload JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT uq_salary_payment_idempotency UNIQUE (user_id, idempotency_key)
);

-- ------------------------------------------------------------------------------
-- 10. SALARY BONUSES TABLE
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.salary_bonuses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    employment_profile_id UUID NOT NULL REFERENCES public.employment_profiles(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    salary_period_id UUID REFERENCES public.salary_periods(id) ON DELETE SET NULL,
    bonus_type public.bonus_type NOT NULL,
    title TEXT NOT NULL CHECK (char_length(trim(title)) > 0),
    amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
    expected_date DATE NOT NULL,
    actual_payment_date DATE,
    status public.bonus_status NOT NULL DEFAULT 'pending',
    receiving_account_id UUID REFERENCES public.accounts(id) ON DELETE SET NULL,
    transaction_id UUID REFERENCES public.transactions(id) ON DELETE RESTRICT,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_salary_bonuses_profile
    ON public.salary_bonuses (employment_profile_id, status);

-- ------------------------------------------------------------------------------
-- 11. EPF ACCOUNTS TABLE
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.epf_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    employment_profile_id UUID REFERENCES public.employment_profiles(id) ON DELETE SET NULL,
    uan TEXT CHECK (uan IS NULL OR uan ~ '^[0-9]{12}$'),
    epf_number TEXT,
    establishment_name TEXT NOT NULL CHECK (char_length(trim(establishment_name)) > 0),
    opening_employee_balance_paise BIGINT NOT NULL DEFAULT 0 CHECK (opening_employee_balance_paise >= 0),
    opening_employer_balance_paise BIGINT NOT NULL DEFAULT 0 CHECK (opening_employer_balance_paise >= 0),
    opening_balance_date DATE NOT NULL DEFAULT CURRENT_DATE,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_epf_accounts_user
    ON public.epf_accounts (user_id, is_active);

-- ------------------------------------------------------------------------------
-- 12. EPF CONTRIBUTIONS TABLE
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.epf_contributions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    epf_account_id UUID NOT NULL REFERENCES public.epf_accounts(id) ON DELETE CASCADE,
    salary_period_id UUID REFERENCES public.salary_periods(id) ON DELETE SET NULL,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    contribution_month TEXT NOT NULL CHECK (contribution_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
    employee_share_paise BIGINT NOT NULL DEFAULT 0 CHECK (employee_share_paise >= 0),
    employer_share_paise BIGINT NOT NULL DEFAULT 0 CHECK (employer_share_paise >= 0),
    vpf_share_paise BIGINT NOT NULL DEFAULT 0 CHECK (vpf_share_paise >= 0),
    eps_share_paise BIGINT NOT NULL DEFAULT 0 CHECK (eps_share_paise >= 0),
    total_contribution_paise BIGINT GENERATED ALWAYS AS (employee_share_paise + employer_share_paise + vpf_share_paise) STORED,
    deposit_date DATE,
    status public.epf_contribution_status NOT NULL DEFAULT 'expected',
    verified_at TIMESTAMPTZ,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT uq_epf_contribution_month UNIQUE (epf_account_id, contribution_month)
);

CREATE INDEX IF NOT EXISTS idx_epf_contributions_account
    ON public.epf_contributions (epf_account_id, contribution_month DESC);

-- ------------------------------------------------------------------------------
-- 13. EPF WITHDRAWALS TABLE
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.epf_withdrawals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    epf_account_id UUID NOT NULL REFERENCES public.epf_accounts(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    withdrawal_date DATE NOT NULL,
    amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
    purpose TEXT NOT NULL CHECK (char_length(trim(purpose)) > 0),
    status public.epf_withdrawal_status NOT NULL DEFAULT 'approved',
    credited_to_account_id UUID REFERENCES public.accounts(id) ON DELETE SET NULL,
    transaction_id UUID REFERENCES public.transactions(id) ON DELETE SET NULL,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------------------------
-- 14. EPF INTEREST TABLE
-- ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.epf_interest (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    epf_account_id UUID NOT NULL REFERENCES public.epf_accounts(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    financial_year TEXT NOT NULL CHECK (financial_year ~ '^[0-9]{4}-[0-9]{4}$'),
    interest_rate_percent NUMERIC(5,2) NOT NULL CHECK (interest_rate_percent >= 0 AND interest_rate_percent <= 100),
    employee_interest_paise BIGINT NOT NULL DEFAULT 0 CHECK (employee_interest_paise >= 0),
    employer_interest_paise BIGINT NOT NULL DEFAULT 0 CHECK (employer_interest_paise >= 0),
    credit_date DATE NOT NULL,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT uq_epf_interest_year UNIQUE (epf_account_id, financial_year)
);

-- ------------------------------------------------------------------------------
-- 15. PROTECTIVE TRIGGERS FOR FINANCIAL INTEGRITY
-- ------------------------------------------------------------------------------

-- Trigger 1: Prevent mutation of confirmed salary payments
CREATE OR REPLACE FUNCTION public.prevent_salary_payment_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Confirmed salary payments are permanent financial records and cannot be deleted. Use compensating reversal.'
            USING ERRCODE = '23503';
    END IF;

    IF TG_OP = 'UPDATE' THEN
        -- Allow updating only is_reversed, reversal metadata, notes, and updated_at
        IF (OLD.amount_paise <> NEW.amount_paise OR
            OLD.salary_period_id <> NEW.salary_period_id OR
            OLD.account_id <> NEW.account_id OR
            OLD.transaction_id <> NEW.transaction_id OR
            OLD.payment_date <> NEW.payment_date) THEN
            RAISE EXCEPTION 'Immutable fields of salary payment record cannot be updated.'
                USING ERRCODE = '23514';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_salary_payment_mutation ON public.salary_payments;
CREATE TRIGGER trg_prevent_salary_payment_mutation
    BEFORE UPDATE OR DELETE ON public.salary_payments
    FOR EACH ROW
    EXECUTE FUNCTION public.prevent_salary_payment_mutation();

-- Trigger 2: Prevent deletion of salary period if confirmed payments exist
CREATE OR REPLACE FUNCTION public.prevent_salary_period_deletion_with_payments()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_payment_count INT;
BEGIN
    SELECT COUNT(*) INTO v_payment_count
    FROM public.salary_payments
    WHERE salary_period_id = OLD.id
      AND is_reversed = FALSE;

    IF v_payment_count > 0 THEN
        RAISE EXCEPTION 'Cannot delete salary period with confirmed unreversed payments.'
            USING ERRCODE = '23503';
    END IF;

    RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_salary_period_deletion ON public.salary_periods;
CREATE TRIGGER trg_prevent_salary_period_deletion
    BEFORE DELETE ON public.salary_periods
    FOR EACH ROW
    EXECUTE FUNCTION public.prevent_salary_period_deletion_with_payments();

-- ------------------------------------------------------------------------------
-- 16. VIEWS FOR EMPLOYMENT & BENEFITS
-- ------------------------------------------------------------------------------

-- View 1: EPF Account Summaries
CREATE OR REPLACE VIEW public.epf_account_summaries
WITH (security_invoker = true)
AS
SELECT
    ea.id AS epf_account_id,
    ea.user_id,
    ea.employment_profile_id,
    ea.establishment_name,
    ea.uan,
    ea.epf_number,
    ea.opening_employee_balance_paise,
    ea.opening_employer_balance_paise,
    ea.opening_balance_date,
    ea.is_active,
    
    -- Contributions breakdown
    COALESCE(SUM(ec.employee_share_paise), 0)::BIGINT AS total_employee_contributions_paise,
    COALESCE(SUM(ec.employer_share_paise), 0)::BIGINT AS total_employer_contributions_paise,
    COALESCE(SUM(ec.vpf_share_paise), 0)::BIGINT AS total_vpf_contributions_paise,
    COALESCE(SUM(ec.eps_share_paise), 0)::BIGINT AS total_eps_contributions_paise,
    
    -- Verified contributions only
    COALESCE(SUM(CASE WHEN ec.status = 'verified' OR ec.status = 'deposited' THEN ec.employee_share_paise ELSE 0 END), 0)::BIGINT AS verified_employee_contributions_paise,
    COALESCE(SUM(CASE WHEN ec.status = 'verified' OR ec.status = 'deposited' THEN ec.employer_share_paise ELSE 0 END), 0)::BIGINT AS verified_employer_contributions_paise,
    
    -- Interest
    COALESCE(ei.total_employee_interest_paise, 0)::BIGINT AS total_employee_interest_paise,
    COALESCE(ei.total_employer_interest_paise, 0)::BIGINT AS total_employer_interest_paise,
    
    -- Withdrawals
    COALESCE(ew.total_withdrawals_paise, 0)::BIGINT AS total_withdrawals_paise,
    
    -- Current balances (Opening + Contributions + Interest - Withdrawals)
    (
        ea.opening_employee_balance_paise +
        COALESCE(SUM(ec.employee_share_paise), 0) +
        COALESCE(SUM(ec.vpf_share_paise), 0) +
        COALESCE(ei.total_employee_interest_paise, 0)
    )::BIGINT AS estimated_employee_balance_paise,
    
    (
        ea.opening_employer_balance_paise +
        COALESCE(SUM(ec.employer_share_paise), 0) +
        COALESCE(ei.total_employer_interest_paise, 0)
    )::BIGINT AS estimated_employer_balance_paise,
    
    (
        ea.opening_employee_balance_paise +
        ea.opening_employer_balance_paise +
        COALESCE(SUM(ec.total_contribution_paise), 0) +
        COALESCE(ei.total_employee_interest_paise, 0) +
        COALESCE(ei.total_employer_interest_paise, 0) -
        COALESCE(ew.total_withdrawals_paise, 0)
    )::BIGINT AS total_current_balance_paise,
    
    (
        ea.opening_employee_balance_paise +
        ea.opening_employer_balance_paise +
        COALESCE(SUM(CASE WHEN ec.status = 'verified' OR ec.status = 'deposited' THEN ec.total_contribution_paise ELSE 0 END), 0) +
        COALESCE(ei.total_employee_interest_paise, 0) +
        COALESCE(ei.total_employer_interest_paise, 0) -
        COALESCE(ew.total_withdrawals_paise, 0)
    )::BIGINT AS verified_current_balance_paise
FROM public.epf_accounts ea
LEFT JOIN public.epf_contributions ec ON ec.epf_account_id = ea.id
LEFT JOIN (
    SELECT
        epf_account_id,
        COALESCE(SUM(employee_interest_paise), 0)::BIGINT AS total_employee_interest_paise,
        COALESCE(SUM(employer_interest_paise), 0)::BIGINT AS total_employer_interest_paise
    FROM public.epf_interest
    GROUP BY epf_account_id
) ei ON ei.epf_account_id = ea.id
LEFT JOIN (
    SELECT
        epf_account_id,
        COALESCE(SUM(amount_paise), 0)::BIGINT AS total_withdrawals_paise
    FROM public.epf_withdrawals
    WHERE status = 'settled' OR status = 'approved'
    GROUP BY epf_account_id
) ew ON ew.epf_account_id = ea.id
GROUP BY
    ea.id, ea.user_id, ea.employment_profile_id, ea.establishment_name, ea.uan, ea.epf_number,
    ea.opening_employee_balance_paise, ea.opening_employer_balance_paise, ea.opening_balance_date, ea.is_active,
    ei.total_employee_interest_paise, ei.total_employer_interest_paise, ew.total_withdrawals_paise;

-- View 2: Salary Period Summaries
CREATE OR REPLACE VIEW public.salary_period_summaries
WITH (security_invoker = true)
AS
SELECT
    sp.id AS salary_period_id,
    sp.employment_profile_id,
    sp.salary_structure_id,
    sp.user_id,
    sp.period_month,
    sp.expected_payday,
    sp.actual_payday,
    sp.receiving_account_id,
    a.name AS receiving_account_name,
    ep.company_name,
    ep.designation,
    sp.base_gross_paise,
    sp.base_deductions_paise,
    sp.base_net_paise,
    sp.gross_salary_paise,
    sp.total_deductions_paise,
    sp.net_salary_paise,
    sp.total_paid_paise,
    sp.outstanding_paise,
    sp.status,
    sp.is_overridden,
    sp.override_reason,
    sp.skip_reason,
    sp.notes,
    sp.created_at,
    sp.updated_at,
    (CURRENT_DATE > sp.expected_payday AND sp.outstanding_paise > 0 AND sp.status NOT IN ('paid', 'skipped', 'cancelled')) AS is_overdue,
    COALESCE(p_count.payment_count, 0) AS payment_count
FROM public.salary_periods sp
JOIN public.employment_profiles ep ON ep.id = sp.employment_profile_id
LEFT JOIN public.accounts a ON a.id = sp.receiving_account_id
LEFT JOIN (
    SELECT salary_period_id, COUNT(*) AS payment_count
    FROM public.salary_payments
    WHERE is_reversed = FALSE
    GROUP BY salary_period_id
) p_count ON p_count.salary_period_id = sp.id;

-- ------------------------------------------------------------------------------
-- 17. ROW LEVEL SECURITY (RLS) POLICIES
-- ------------------------------------------------------------------------------

ALTER TABLE public.employment_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.salary_structures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.salary_structure_components ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.salary_periods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.salary_period_components ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.salary_adjustments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.salary_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.salary_payment_idempotency ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.salary_bonuses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.epf_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.epf_contributions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.epf_withdrawals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.epf_interest ENABLE ROW LEVEL SECURITY;

-- employment_profiles
DROP POLICY IF EXISTS "Users can manage own employment profiles" ON public.employment_profiles;
CREATE POLICY "Users can manage own employment profiles"
    ON public.employment_profiles FOR ALL
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- salary_structures
DROP POLICY IF EXISTS "Users can manage own salary structures" ON public.salary_structures;
CREATE POLICY "Users can manage own salary structures"
    ON public.salary_structures FOR ALL
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- salary_structure_components
DROP POLICY IF EXISTS "Users can manage own salary structure components" ON public.salary_structure_components;
CREATE POLICY "Users can manage own salary structure components"
    ON public.salary_structure_components FOR ALL
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- salary_periods
DROP POLICY IF EXISTS "Users can view own salary periods" ON public.salary_periods;
CREATE POLICY "Users can view own salary periods"
    ON public.salary_periods FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own salary periods" ON public.salary_periods;
CREATE POLICY "Users can update own salary periods"
    ON public.salary_periods FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- Direct INSERT/DELETE on salary_periods restricted to RPCs
DROP POLICY IF EXISTS "Users can insert own salary periods via RPC" ON public.salary_periods;
CREATE POLICY "Users can insert own salary periods via RPC"
    ON public.salary_periods FOR INSERT
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete undisbursed salary periods" ON public.salary_periods;
CREATE POLICY "Users can delete undisbursed salary periods"
    ON public.salary_periods FOR DELETE
    USING (auth.uid() = user_id);

-- salary_period_components
DROP POLICY IF EXISTS "Users can manage own salary period components" ON public.salary_period_components;
CREATE POLICY "Users can manage own salary period components"
    ON public.salary_period_components FOR ALL
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- salary_adjustments
DROP POLICY IF EXISTS "Users can view own salary adjustments" ON public.salary_adjustments;
CREATE POLICY "Users can view own salary adjustments"
    ON public.salary_adjustments FOR SELECT
    USING (auth.uid() = user_id);

-- salary_payments (Read-only under RLS; mutations through SECURITY DEFINER RPCs)
DROP POLICY IF EXISTS "Users can view own salary payments" ON public.salary_payments;
CREATE POLICY "Users can view own salary payments"
    ON public.salary_payments FOR SELECT
    USING (auth.uid() = user_id);

-- salary_payment_idempotency
DROP POLICY IF EXISTS "Users can view own payment idempotency" ON public.salary_payment_idempotency;
CREATE POLICY "Users can view own payment idempotency"
    ON public.salary_payment_idempotency FOR SELECT
    USING (auth.uid() = user_id);

-- salary_bonuses
DROP POLICY IF EXISTS "Users can manage own salary bonuses" ON public.salary_bonuses;
CREATE POLICY "Users can manage own salary bonuses"
    ON public.salary_bonuses FOR ALL
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- epf_accounts
DROP POLICY IF EXISTS "Users can manage own epf accounts" ON public.epf_accounts;
CREATE POLICY "Users can manage own epf accounts"
    ON public.epf_accounts FOR ALL
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- epf_contributions
DROP POLICY IF EXISTS "Users can manage own epf contributions" ON public.epf_contributions;
CREATE POLICY "Users can manage own epf contributions"
    ON public.epf_contributions FOR ALL
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- epf_withdrawals
DROP POLICY IF EXISTS "Users can manage own epf withdrawals" ON public.epf_withdrawals;
CREATE POLICY "Users can manage own epf withdrawals"
    ON public.epf_withdrawals FOR ALL
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- epf_interest
DROP POLICY IF EXISTS "Users can manage own epf interest" ON public.epf_interest;
CREATE POLICY "Users can manage own epf interest"
    ON public.epf_interest FOR ALL
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- Revoke direct DML on sensitive financial ledger tables
REVOKE INSERT, UPDATE, DELETE ON public.salary_payments FROM authenticated, anon, PUBLIC;
REVOKE INSERT, UPDATE, DELETE ON public.salary_payment_idempotency FROM authenticated, anon, PUBLIC;

-- ------------------------------------------------------------------------------
-- 18. ATOMIC SECURITY DEFINER RPC FUNCTIONS
-- ------------------------------------------------------------------------------

-- Helper function: Compute actual payday according to weekend rules
CREATE OR REPLACE FUNCTION public.fn_compute_payday(
    p_year INT,
    p_month INT,
    p_payday_type public.payday_type,
    p_payday_day INT,
    p_weekend_handling public.payday_weekend_handling
)
RETURNS DATE
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
    v_base_date DATE;
    v_days_in_month INT;
    v_dow INT;
BEGIN
    -- Determine number of days in this month
    v_days_in_month := EXTRACT(DAY FROM (make_date(p_year, p_month, 1) + INTERVAL '1 month - 1 day'));

    IF p_payday_type = 'last_day' THEN
        v_base_date := make_date(p_year, p_month, v_days_in_month);
    ELSE
        -- Fixed day: clamp to days in month (handles Feb 28/29, April 30, etc.)
        v_base_date := make_date(p_year, p_month, LEAST(p_payday_day, v_days_in_month));
    END IF;

    -- Apply weekend handling (Sunday = 0, Saturday = 6 in PostgreSQL)
    v_dow := EXTRACT(DOW FROM v_base_date);

    IF p_weekend_handling = 'before' THEN
        IF v_dow = 0 THEN -- Sunday -> move to Friday (-2)
            v_base_date := v_base_date - 2;
        ELSIF v_dow = 6 THEN -- Saturday -> move to Friday (-1)
            v_base_date := v_base_date - 1;
        END IF;
    ELSIF p_weekend_handling = 'after' THEN
        IF v_dow = 0 THEN -- Sunday -> move to Monday (+1)
            v_base_date := v_base_date + 1;
        ELSIF v_dow = 6 THEN -- Saturday -> move to Monday (+2)
            v_base_date := v_base_date + 2;
        END IF;
    END IF;

    RETURN v_base_date;
END;
$$;

-- RPC 1: Create Employment Profile with Initial Salary Structure
CREATE OR REPLACE FUNCTION public.rpc_create_employment_profile(
    p_company_name TEXT,
    p_designation TEXT,
    p_employment_type TEXT,
    p_start_date DATE,
    p_end_date DATE,
    p_receiving_account_id UUID,
    p_payday_type public.payday_type,
    p_payday_day INT,
    p_weekend_handling public.payday_weekend_handling,
    p_ctc_annual_paise BIGINT,
    p_components JSONB, -- array of {type, category, name, monthly_amount_paise, is_taxable}
    p_epf_establishment_name TEXT,
    p_epf_uan TEXT,
    p_epf_number TEXT,
    p_notes TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
#variable_conflict use_variable
DECLARE
    v_user_id UUID;
    v_profile_id UUID;
    v_structure_id UUID;
    v_epf_account_id UUID := NULL;
    v_comp JSONB;
    v_gross_monthly BIGINT := 0;
    v_deductions_monthly BIGINT := 0;
    v_net_monthly BIGINT := 0;
    v_order INT := 0;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
    END IF;

    -- Calculate gross and deductions from components
    FOR v_comp IN SELECT * FROM jsonb_array_elements(p_components) LOOP
        IF (v_comp->>'type')::TEXT = 'earning' THEN
            v_gross_monthly := v_gross_monthly + (v_comp->>'monthly_amount_paise')::BIGINT;
        ELSIF (v_comp->>'type')::TEXT = 'deduction' THEN
            v_deductions_monthly := v_deductions_monthly + (v_comp->>'monthly_amount_paise')::BIGINT;
        END IF;
    END LOOP;

    v_net_monthly := GREATEST(v_gross_monthly - v_deductions_monthly, 0);

    -- 1. Create Employment Profile
    INSERT INTO public.employment_profiles (
        user_id, company_name, designation, employment_type, start_date, end_date,
        default_receiving_account_id, currency, notes
    ) VALUES (
        v_user_id, trim(p_company_name), trim(p_designation), p_employment_type,
        p_start_date, p_end_date, p_receiving_account_id, 'INR', p_notes
    ) RETURNING id INTO v_profile_id;

    -- 2. Create Salary Structure
    INSERT INTO public.salary_structures (
        employment_profile_id, user_id, effective_from, effective_to, payday_type,
        payday_day, weekend_handling, receiving_account_id, ctc_annual_paise,
        gross_monthly_paise, net_monthly_paise, is_active
    ) VALUES (
        v_profile_id, v_user_id, p_start_date, NULL, p_payday_type,
        p_payday_day, p_weekend_handling, p_receiving_account_id, p_ctc_annual_paise,
        v_gross_monthly, v_net_monthly, true
    ) RETURNING id INTO v_structure_id;

    -- 3. Insert Salary Structure Components
    FOR v_comp IN SELECT * FROM jsonb_array_elements(p_components) LOOP
        v_order := v_order + 1;
        INSERT INTO public.salary_structure_components (
            salary_structure_id, user_id, component_type, component_category,
            name, monthly_amount_paise, is_taxable, display_order
        ) VALUES (
            v_structure_id, v_user_id,
            (v_comp->>'type')::public.salary_component_type,
            (v_comp->>'category')::public.salary_component_category,
            trim(v_comp->>'name'),
            (v_comp->>'monthly_amount_paise')::BIGINT,
            COALESCE((v_comp->>'is_taxable')::BOOLEAN, true),
            v_order
        );
    END LOOP;

    -- 4. Create EPF Account if details provided
    IF p_epf_establishment_name IS NOT NULL AND trim(p_epf_establishment_name) <> '' THEN
        INSERT INTO public.epf_accounts (
            user_id, employment_profile_id, establishment_name, uan, epf_number
        ) VALUES (
            v_user_id, v_profile_id, trim(p_epf_establishment_name),
            NULLIF(trim(p_epf_uan), ''), NULLIF(trim(p_epf_number), '')
        ) RETURNING id INTO v_epf_account_id;
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'profile_id', v_profile_id,
        'structure_id', v_structure_id,
        'epf_account_id', v_epf_account_id
    );
END;
$$;

-- RPC 2: Revise Salary Structure
CREATE OR REPLACE FUNCTION public.rpc_revise_salary_structure(
    p_profile_id UUID,
    p_effective_from DATE,
    p_payday_type public.payday_type,
    p_payday_day INT,
    p_weekend_handling public.payday_weekend_handling,
    p_receiving_account_id UUID,
    p_ctc_annual_paise BIGINT,
    p_components JSONB,
    p_notes TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
#variable_conflict use_variable
DECLARE
    v_user_id UUID;
    v_structure_id UUID;
    v_comp JSONB;
    v_gross_monthly BIGINT := 0;
    v_deductions_monthly BIGINT := 0;
    v_net_monthly BIGINT := 0;
    v_order INT := 0;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
    END IF;

    -- Verify profile ownership
    IF NOT EXISTS (SELECT 1 FROM public.employment_profiles WHERE id = p_profile_id AND user_id = v_user_id) THEN
        RAISE EXCEPTION 'Employment profile not found or unauthorized.' USING ERRCODE = '23503';
    END IF;

    -- Close previous active structure
    UPDATE public.salary_structures
    SET effective_to = p_effective_from - 1,
        is_active = false,
        updated_at = now()
    WHERE employment_profile_id = p_profile_id
      AND user_id = v_user_id
      AND is_active = true
      AND (effective_to IS NULL OR effective_to >= p_effective_from);

    -- Calculate new gross and deductions
    FOR v_comp IN SELECT * FROM jsonb_array_elements(p_components) LOOP
        IF (v_comp->>'type')::TEXT = 'earning' THEN
            v_gross_monthly := v_gross_monthly + (v_comp->>'monthly_amount_paise')::BIGINT;
        ELSIF (v_comp->>'type')::TEXT = 'deduction' THEN
            v_deductions_monthly := v_deductions_monthly + (v_comp->>'monthly_amount_paise')::BIGINT;
        END IF;
    END LOOP;

    v_net_monthly := GREATEST(v_gross_monthly - v_deductions_monthly, 0);

    -- Insert new structure version
    INSERT INTO public.salary_structures (
        employment_profile_id, user_id, effective_from, effective_to, payday_type,
        payday_day, weekend_handling, receiving_account_id, ctc_annual_paise,
        gross_monthly_paise, net_monthly_paise, is_active, notes
    ) VALUES (
        p_profile_id, v_user_id, p_effective_from, NULL, p_payday_type,
        p_payday_day, p_weekend_handling, p_receiving_account_id, p_ctc_annual_paise,
        v_gross_monthly, v_net_monthly, true, p_notes
    ) RETURNING id INTO v_structure_id;

    -- Insert components
    FOR v_comp IN SELECT * FROM jsonb_array_elements(p_components) LOOP
        v_order := v_order + 1;
        INSERT INTO public.salary_structure_components (
            salary_structure_id, user_id, component_type, component_category,
            name, monthly_amount_paise, is_taxable, display_order
        ) VALUES (
            v_structure_id, v_user_id,
            (v_comp->>'type')::public.salary_component_type,
            (v_comp->>'category')::public.salary_component_category,
            trim(v_comp->>'name'),
            (v_comp->>'monthly_amount_paise')::BIGINT,
            COALESCE((v_comp->>'is_taxable')::BOOLEAN, true),
            v_order
        );
    END LOOP;

    RETURN jsonb_build_object(
        'success', true,
        'structure_id', v_structure_id
    );
END;
$$;

-- RPC 3: Generate Monthly Salary Period (Idempotent)
CREATE OR REPLACE FUNCTION public.rpc_generate_salary_period(
    p_profile_id UUID,
    p_period_month TEXT -- 'YYYY-MM'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
#variable_conflict use_variable
DECLARE
    v_user_id UUID;
    v_profile RECORD;
    v_structure RECORD;
    v_period_id UUID;
    v_year INT;
    v_month INT;
    v_payday DATE;
    v_comp RECORD;
    v_epf_account RECORD;
    v_emp_pf BIGINT := 0;
    v_empr_pf BIGINT := 0;
    v_vpf BIGINT := 0;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
    END IF;

    -- Validate format
    IF p_period_month !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' THEN
        RAISE EXCEPTION 'Invalid period month format. Expected YYYY-MM.' USING ERRCODE = '22023';
    END IF;

    -- Check if already exists
    SELECT id INTO v_period_id
    FROM public.salary_periods
    WHERE employment_profile_id = p_profile_id
      AND period_month = p_period_month;

    IF v_period_id IS NOT NULL THEN
        RETURN jsonb_build_object(
            'success', true,
            'period_id', v_period_id,
            'message', 'Salary period already exists'
        );
    END IF;

    -- Fetch profile
    SELECT * INTO v_profile
    FROM public.employment_profiles
    WHERE id = p_profile_id AND user_id = v_user_id;

    IF v_profile IS NULL THEN
        RAISE EXCEPTION 'Employment profile not found.' USING ERRCODE = '23503';
    END IF;

    v_year := SPLIT_PART(p_period_month, '-', 1)::INT;
    v_month := SPLIT_PART(p_period_month, '-', 2)::INT;

    -- Check profile start/end date
    IF make_date(v_year, v_month, 1) < date_trunc('month', v_profile.start_date)::DATE THEN
        RAISE EXCEPTION 'Period month precedes employment start date.' USING ERRCODE = '23514';
    END IF;

    IF v_profile.end_date IS NOT NULL AND make_date(v_year, v_month, 1) > v_profile.end_date THEN
        RAISE EXCEPTION 'Period month succeeds employment termination date.' USING ERRCODE = '23514';
    END IF;

    -- Find active structure for this month
    SELECT * INTO v_structure
    FROM public.salary_structures
    WHERE employment_profile_id = p_profile_id
      AND effective_from <= make_date(v_year, v_month, 28)
      AND (effective_to IS NULL OR effective_to >= make_date(v_year, v_month, 1))
    ORDER BY effective_from DESC
    LIMIT 1;

    IF v_structure IS NULL THEN
        RAISE EXCEPTION 'No active salary structure found for this month.' USING ERRCODE = '23503';
    END IF;

    -- Compute payday
    v_payday := public.fn_compute_payday(
        v_year,
        v_month,
        v_structure.payday_type,
        v_structure.payday_day,
        v_structure.weekend_handling
    );

    -- Insert Salary Period
    INSERT INTO public.salary_periods (
        employment_profile_id, salary_structure_id, user_id, period_month,
        expected_payday, actual_payday, receiving_account_id,
        base_gross_paise, base_deductions_paise, base_net_paise,
        gross_salary_paise, total_deductions_paise, net_salary_paise,
        total_paid_paise, status
    ) VALUES (
        p_profile_id, v_structure.id, v_user_id, p_period_month,
        v_payday, NULL, v_structure.receiving_account_id,
        v_structure.gross_monthly_paise, v_structure.deductions_monthly_paise, v_structure.net_monthly_paise,
        v_structure.gross_monthly_paise, v_structure.deductions_monthly_paise, v_structure.net_monthly_paise,
        0, 'generated'
    ) RETURNING id INTO v_period_id;

    -- Snapshot components
    FOR v_comp IN
        SELECT * FROM public.salary_structure_components
        WHERE salary_structure_id = v_structure.id
        ORDER BY display_order ASC
    LOOP
        INSERT INTO public.salary_period_components (
            salary_period_id, user_id, component_type, component_category,
            name, original_amount_paise, effective_amount_paise, is_overridden, display_order
        ) VALUES (
            v_period_id, v_user_id, v_comp.component_type, v_comp.component_category,
            v_comp.name, v_comp.monthly_amount_paise, v_comp.monthly_amount_paise, false, v_comp.display_order
        );

        IF v_comp.component_category = 'employee_epf' THEN
            v_emp_pf := v_comp.monthly_amount_paise;
        ELSIF v_comp.component_category = 'employer_epf' THEN
            v_empr_pf := v_comp.monthly_amount_paise;
        END IF;
    END LOOP;

    -- If EPF account exists, register expected EPF contribution
    SELECT * INTO v_epf_account
    FROM public.epf_accounts
    WHERE employment_profile_id = p_profile_id AND user_id = v_user_id AND is_active = true
    LIMIT 1;

    IF v_epf_account IS NOT NULL AND (v_emp_pf > 0 OR v_empr_pf > 0) THEN
        INSERT INTO public.epf_contributions (
            epf_account_id, salary_period_id, user_id, contribution_month,
            employee_share_paise, employer_share_paise, vpf_share_paise, status
        ) VALUES (
            v_epf_account.id, v_period_id, v_user_id, p_period_month,
            v_emp_pf, v_empr_pf, 0, 'expected'
        ) ON CONFLICT (epf_account_id, contribution_month) DO NOTHING;
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'period_id', v_period_id
    );
END;
$$;

-- RPC 4: Override Salary Period Components
CREATE OR REPLACE FUNCTION public.rpc_override_salary_period(
    p_period_id UUID,
    p_components JSONB, -- array of {id, effective_amount_paise, is_overridden}
    p_reason TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
#variable_conflict use_variable
DECLARE
    v_user_id UUID;
    v_period RECORD;
    v_comp JSONB;
    v_comp_id UUID;
    v_new_amount BIGINT;
    v_old_amount BIGINT;
    v_comp_name TEXT;
    v_new_gross BIGINT := 0;
    v_new_deductions BIGINT := 0;
    v_new_net BIGINT := 0;
    v_emp_pf BIGINT := 0;
    v_empr_pf BIGINT := 0;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
    END IF;

    IF p_reason IS NULL OR trim(p_reason) = '' THEN
        RAISE EXCEPTION 'Adjustment reason is mandatory for salary overrides.' USING ERRCODE = '23514';
    END IF;

    -- Lock and verify period
    SELECT * INTO v_period
    FROM public.salary_periods
    WHERE id = p_period_id AND user_id = v_user_id
    FOR UPDATE;

    IF v_period IS NULL THEN
        RAISE EXCEPTION 'Salary period not found.' USING ERRCODE = '23503';
    END IF;

    -- Update individual components
    FOR v_comp IN SELECT * FROM jsonb_array_elements(p_components) LOOP
        v_comp_id := (v_comp->>'id')::UUID;
        v_new_amount := (v_comp->>'effective_amount_paise')::BIGINT;

        SELECT effective_amount_paise, name INTO v_old_amount, v_comp_name
        FROM public.salary_period_components
        WHERE id = v_comp_id AND salary_period_id = p_period_id;

        IF v_old_amount IS NOT NULL AND v_old_amount <> v_new_amount THEN
            -- Record adjustment audit log
            INSERT INTO public.salary_adjustments (
                salary_period_id, user_id, component_id, component_name,
                previous_amount_paise, new_amount_paise, adjustment_reason
            ) VALUES (
                p_period_id, v_user_id, v_comp_id, v_comp_name,
                v_old_amount, v_new_amount, trim(p_reason)
            );

            UPDATE public.salary_period_components
            SET effective_amount_paise = v_new_amount,
                is_overridden = true,
                override_reason = trim(p_reason),
                updated_at = now()
            WHERE id = v_comp_id;
        END IF;
    END LOOP;

    -- Recalculate totals from components
    SELECT
        COALESCE(SUM(CASE WHEN component_type = 'earning' THEN effective_amount_paise ELSE 0 END), 0)::BIGINT,
        COALESCE(SUM(CASE WHEN component_type = 'deduction' THEN effective_amount_paise ELSE 0 END), 0)::BIGINT,
        COALESCE(SUM(CASE WHEN component_category = 'employee_epf' THEN effective_amount_paise ELSE 0 END), 0)::BIGINT,
        COALESCE(SUM(CASE WHEN component_category = 'employer_epf' THEN effective_amount_paise ELSE 0 END), 0)::BIGINT
    INTO v_new_gross, v_new_deductions, v_emp_pf, v_empr_pf
    FROM public.salary_period_components
    WHERE salary_period_id = p_period_id;

    v_new_net := GREATEST(v_new_gross - v_new_deductions, 0);

    -- Check if total_paid would now exceed net
    IF v_period.total_paid_paise > v_new_net THEN
        RAISE EXCEPTION 'Overridden net salary (% paise) cannot be less than already paid amount (% paise).'
            , v_new_net, v_period.total_paid_paise
            USING ERRCODE = '23514';
    END IF;

    -- Update salary period
    UPDATE public.salary_periods
    SET gross_salary_paise = v_new_gross,
        total_deductions_paise = v_new_deductions,
        net_salary_paise = v_new_net,
        is_overridden = true,
        override_reason = trim(p_reason),
        status = CASE
            WHEN v_period.total_paid_paise = v_new_net AND v_new_net > 0 THEN 'paid'
            WHEN v_period.total_paid_paise > 0 THEN 'partially_paid'
            ELSE v_period.status
        END,
        updated_at = now()
    WHERE id = p_period_id;

    -- Sync expected EPF contribution if not yet deposited
    UPDATE public.epf_contributions
    SET employee_share_paise = v_emp_pf,
        employer_share_paise = v_empr_pf,
        updated_at = now()
    WHERE salary_period_id = p_period_id
      AND status = 'expected';

    RETURN jsonb_build_object(
        'success', true,
        'new_gross_paise', v_new_gross,
        'new_deductions_paise', v_new_deductions,
        'new_net_paise', v_new_net
    );
END;
$$;

-- RPC 5: Record Salary Payment (Atomic & Idempotent)
CREATE OR REPLACE FUNCTION public.rpc_record_salary_payment(
    p_period_id UUID,
    p_account_id UUID,
    p_amount_paise BIGINT,
    p_payment_date DATE,
    p_payment_method TEXT,
    p_idempotency_key TEXT,
    p_notes TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
#variable_conflict use_variable
DECLARE
    v_user_id UUID;
    v_period RECORD;
    v_existing_idemp RECORD;
    v_req_hash BYTEA;
    v_category_id UUID;
    v_tx_id UUID;
    v_payment_id UUID;
    v_new_total_paid BIGINT;
    v_new_status public.salary_period_status;
    v_company_name TEXT;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
    END IF;

    IF p_amount_paise <= 0 THEN
        RAISE EXCEPTION 'Payment amount must be greater than zero.' USING ERRCODE = '22003';
    END IF;

    -- Compute idempotency request hash
    v_req_hash := extensions.digest(
        p_period_id::TEXT || '|' || p_account_id::TEXT || '|' || p_amount_paise::TEXT || '|' || p_payment_date::TEXT,
        'sha256'
    );

    -- Check idempotency
    IF p_idempotency_key IS NOT NULL AND trim(p_idempotency_key) <> '' THEN
        SELECT * INTO v_existing_idemp
        FROM public.salary_payment_idempotency
        WHERE user_id = v_user_id AND idempotency_key = trim(p_idempotency_key);

        IF v_existing_idemp IS NOT NULL THEN
            IF v_existing_idemp.request_hash = v_req_hash THEN
                RETURN v_existing_idemp.response_payload;
            ELSE
                RAISE EXCEPTION 'Idempotency key reused with mismatched request parameters.'
                    USING ERRCODE = '23505';
            END IF;
        END IF;
    END IF;

    -- Lock and verify period
    SELECT sp.*, ep.company_name INTO v_period
    FROM public.salary_periods sp
    JOIN public.employment_profiles ep ON ep.id = sp.employment_profile_id
    WHERE sp.id = p_period_id AND sp.user_id = v_user_id
    FOR UPDATE;

    IF v_period IS NULL THEN
        RAISE EXCEPTION 'Salary period not found.' USING ERRCODE = '23503';
    END IF;

    -- Verify account ownership
    IF NOT EXISTS (SELECT 1 FROM public.accounts WHERE id = p_account_id AND user_id = v_user_id) THEN
        RAISE EXCEPTION 'Receiving bank account not found or unauthorized.' USING ERRCODE = '23503';
    END IF;

    -- Prevent overpayment beyond outstanding net salary
    IF p_amount_paise > v_period.outstanding_paise THEN
        RAISE EXCEPTION 'Payment amount (% paise) exceeds outstanding net salary (% paise).'
            , p_amount_paise, v_period.outstanding_paise
            USING ERRCODE = '22003';
    END IF;

    -- Locate 'Salary' category (with fallback to default income category)
    SELECT c.id INTO v_category_id
    FROM public.categories c
    WHERE c.user_id = v_user_id
      AND c.type = 'income'
      AND LOWER(c.name) = 'salary'
    LIMIT 1;

    IF v_category_id IS NULL THEN
        SELECT c.id INTO v_category_id
        FROM public.categories c
        WHERE c.user_id = v_user_id
          AND c.type = 'income'
        ORDER BY c.is_default DESC, c.created_at ASC
        LIMIT 1;
    END IF;

    -- 1. Create Income Transaction
    INSERT INTO public.transactions (
        user_id, account_id, category_id, type, amount,
        description, transaction_date, notes, source
    ) VALUES (
        v_user_id, p_account_id, v_category_id, 'income', p_amount_paise,
        'Salary credit: ' || v_period.company_name || ' (' || v_period.period_month || ')',
        p_payment_date, p_notes, 'manual'
    ) RETURNING id INTO v_tx_id;

    -- 2. Insert Salary Payment Record
    INSERT INTO public.salary_payments (
        salary_period_id, user_id, account_id, transaction_id,
        amount_paise, payment_date, payment_method, notes
    ) VALUES (
        p_period_id, v_user_id, p_account_id, v_tx_id,
        p_amount_paise, p_payment_date, COALESCE(p_payment_method, 'bank_transfer'), p_notes
    ) RETURNING id INTO v_payment_id;

    -- 3. Update Period Paid Amount & Status
    v_new_total_paid := v_period.total_paid_paise + p_amount_paise;
    IF v_new_total_paid >= v_period.net_salary_paise THEN
        v_new_status := 'paid';
    ELSE
        v_new_status := 'partially_paid';
    END IF;

    UPDATE public.salary_periods
    SET total_paid_paise = v_new_total_paid,
        actual_payday = COALESCE(actual_payday, p_payment_date),
        status = v_new_status,
        updated_at = now()
    WHERE id = p_period_id;

    -- Store idempotency record if key provided
    IF p_idempotency_key IS NOT NULL AND trim(p_idempotency_key) <> '' THEN
        INSERT INTO public.salary_payment_idempotency (
            user_id, idempotency_key, salary_period_id, account_id,
            amount_paise, request_hash, response_payload
        ) VALUES (
            v_user_id, trim(p_idempotency_key), p_period_id, p_account_id,
            p_amount_paise, v_req_hash,
            jsonb_build_object(
                'success', true,
                'payment_id', v_payment_id,
                'transaction_id', v_tx_id,
                'status', v_new_status,
                'total_paid_paise', v_new_total_paid
            )
        );
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'payment_id', v_payment_id,
        'transaction_id', v_tx_id,
        'status', v_new_status,
        'total_paid_paise', v_new_total_paid
    );
END;
$$;

-- RPC 6: Reverse Salary Payment (Compensating Ledger Reversal)
CREATE OR REPLACE FUNCTION public.rpc_reverse_salary_payment(
    p_payment_id UUID,
    p_reason TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
#variable_conflict use_variable
DECLARE
    v_user_id UUID;
    v_payment RECORD;
    v_period RECORD;
    v_comp_tx_id UUID;
    v_rev_payment_id UUID;
    v_new_total_paid BIGINT;
    v_new_status public.salary_period_status;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
    END IF;

    IF p_reason IS NULL OR trim(p_reason) = '' THEN
        RAISE EXCEPTION 'Reversal reason is mandatory for auditable payment reversals.' USING ERRCODE = '23514';
    END IF;

    -- Lock and verify payment
    SELECT * INTO v_payment
    FROM public.salary_payments
    WHERE id = p_payment_id AND user_id = v_user_id
    FOR UPDATE;

    IF v_payment IS NULL THEN
        RAISE EXCEPTION 'Salary payment not found.' USING ERRCODE = '23503';
    END IF;

    IF v_payment.is_reversed THEN
        RAISE EXCEPTION 'Salary payment has already been reversed.' USING ERRCODE = '23514';
    END IF;

    -- Lock and verify period
    SELECT * INTO v_period
    FROM public.salary_periods
    WHERE id = v_payment.salary_period_id AND user_id = v_user_id
    FOR UPDATE;

    -- 1. Create Compensating Expense Transaction (offsets the original income transaction)
    INSERT INTO public.transactions (
        user_id, account_id, category_id, type, amount,
        description, transaction_date, notes, source, reversal_of_transaction_id
    ) VALUES (
        v_user_id, v_payment.account_id, NULL, 'expense', v_payment.amount_paise,
        'Salary payment reversal: ' || trim(p_reason),
        CURRENT_DATE, p_reason, 'manual', v_payment.transaction_id
    ) RETURNING id INTO v_comp_tx_id;

    -- 2. Mark original payment as reversed
    UPDATE public.salary_payments
    SET is_reversed = true,
        reversal_reason = trim(p_reason),
        reversal_transaction_id = v_comp_tx_id,
        updated_at = now()
    WHERE id = p_payment_id;

    -- 3. Calculate new total paid & status
    v_new_total_paid := GREATEST(v_period.total_paid_paise - v_payment.amount_paise, 0);

    IF v_new_total_paid = 0 THEN
        IF CURRENT_DATE > v_period.expected_payday THEN
            v_new_status := 'overdue';
        ELSE
            v_new_status := 'generated';
        END IF;
    ELSIF v_new_total_paid < v_period.net_salary_paise THEN
        v_new_status := 'partially_paid';
    ELSE
        v_new_status := 'paid';
    END IF;

    UPDATE public.salary_periods
    SET total_paid_paise = v_new_total_paid,
        status = v_new_status,
        updated_at = now()
    WHERE id = v_period.id;

    RETURN jsonb_build_object(
        'success', true,
        'reversal_transaction_id', v_comp_tx_id,
        'restored_total_paid_paise', v_new_total_paid,
        'status', v_new_status
    );
END;
$$;

-- RPC 7: Skip Salary Period
CREATE OR REPLACE FUNCTION public.rpc_skip_salary_period(
    p_period_id UUID,
    p_reason TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
#variable_conflict use_variable
DECLARE
    v_user_id UUID;
    v_period RECORD;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
    END IF;

    IF p_reason IS NULL OR trim(p_reason) = '' THEN
        RAISE EXCEPTION 'Skip reason is mandatory.' USING ERRCODE = '23514';
    END IF;

    SELECT * INTO v_period
    FROM public.salary_periods
    WHERE id = p_period_id AND user_id = v_user_id
    FOR UPDATE;

    IF v_period IS NULL THEN
        RAISE EXCEPTION 'Salary period not found.' USING ERRCODE = '23503';
    END IF;

    IF v_period.total_paid_paise > 0 THEN
        RAISE EXCEPTION 'Cannot skip a salary period that has confirmed payments.' USING ERRCODE = '23514';
    END IF;

    UPDATE public.salary_periods
    SET status = 'skipped',
        skip_reason = trim(p_reason),
        updated_at = now()
    WHERE id = p_period_id;

    RETURN jsonb_build_object('success', true);
END;
$$;

-- RPC 8: Record Standalone Bonus Payment
CREATE OR REPLACE FUNCTION public.rpc_record_bonus_payment(
    p_bonus_id UUID,
    p_account_id UUID,
    p_payment_date DATE,
    p_notes TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
#variable_conflict use_variable
DECLARE
    v_user_id UUID;
    v_bonus RECORD;
    v_category_id UUID;
    v_tx_id UUID;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
    END IF;

    -- Lock and verify bonus
    SELECT * INTO v_bonus
    FROM public.salary_bonuses
    WHERE id = p_bonus_id AND user_id = v_user_id
    FOR UPDATE;

    IF v_bonus IS NULL THEN
        RAISE EXCEPTION 'Bonus record not found.' USING ERRCODE = '23503';
    END IF;

    IF v_bonus.status = 'paid' THEN
        RAISE EXCEPTION 'Bonus has already been confirmed as paid.' USING ERRCODE = '23514';
    END IF;

    -- Verify account ownership
    IF NOT EXISTS (SELECT 1 FROM public.accounts WHERE id = p_account_id AND user_id = v_user_id) THEN
        RAISE EXCEPTION 'Receiving bank account not found or unauthorized.' USING ERRCODE = '23503';
    END IF;

    -- Locate 'Salary' / 'Bonus' category (with fallback to default income category)
    SELECT c.id INTO v_category_id
    FROM public.categories c
    WHERE c.user_id = v_user_id
      AND c.type = 'income'
      AND LOWER(c.name) IN ('bonus', 'salary')
    ORDER BY CASE WHEN LOWER(c.name) = 'bonus' THEN 1 ELSE 2 END
    LIMIT 1;

    IF v_category_id IS NULL THEN
        SELECT c.id INTO v_category_id
        FROM public.categories c
        WHERE c.user_id = v_user_id
          AND c.type = 'income'
        ORDER BY c.is_default DESC, c.created_at ASC
        LIMIT 1;
    END IF;

    -- Create Income Transaction
    INSERT INTO public.transactions (
        user_id, account_id, category_id, type, amount,
        description, transaction_date, notes, source
    ) VALUES (
        v_user_id, p_account_id, v_category_id, 'income', v_bonus.amount_paise,
        'Bonus credit: ' || v_bonus.title,
        p_payment_date, p_notes, 'manual'
    ) RETURNING id INTO v_tx_id;

    -- Update Bonus Record
    UPDATE public.salary_bonuses
    SET status = 'paid',
        actual_payment_date = p_payment_date,
        receiving_account_id = p_account_id,
        transaction_id = v_tx_id,
        updated_at = now()
    WHERE id = p_bonus_id;

    RETURN jsonb_build_object(
        'success', true,
        'bonus_id', p_bonus_id,
        'transaction_id', v_tx_id
    );
END;
$$;

-- RPC 9: Record EPF Contribution
CREATE OR REPLACE FUNCTION public.rpc_record_epf_contribution(
    p_epf_account_id UUID,
    p_month TEXT,
    p_employee_share_paise BIGINT,
    p_employer_share_paise BIGINT,
    p_vpf_share_paise BIGINT,
    p_eps_share_paise BIGINT,
    p_deposit_date DATE,
    p_status public.epf_contribution_status,
    p_notes TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
#variable_conflict use_variable
DECLARE
    v_user_id UUID;
    v_contrib_id UUID;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.epf_accounts WHERE id = p_epf_account_id AND user_id = v_user_id) THEN
        RAISE EXCEPTION 'EPF account not found or unauthorized.' USING ERRCODE = '23503';
    END IF;

    INSERT INTO public.epf_contributions (
        epf_account_id, user_id, contribution_month,
        employee_share_paise, employer_share_paise, vpf_share_paise, eps_share_paise,
        deposit_date, status, verified_at, notes
    ) VALUES (
        p_epf_account_id, v_user_id, p_month,
        p_employee_share_paise, p_employer_share_paise, p_vpf_share_paise, p_eps_share_paise,
        p_deposit_date, p_status,
        CASE WHEN p_status IN ('verified', 'deposited') THEN now() ELSE NULL END,
        p_notes
    )
    ON CONFLICT (epf_account_id, contribution_month) DO UPDATE
    SET employee_share_paise = EXCLUDED.employee_share_paise,
        employer_share_paise = EXCLUDED.employer_share_paise,
        vpf_share_paise = EXCLUDED.vpf_share_paise,
        eps_share_paise = EXCLUDED.eps_share_paise,
        deposit_date = EXCLUDED.deposit_date,
        status = EXCLUDED.status,
        verified_at = CASE WHEN EXCLUDED.status IN ('verified', 'deposited') THEN now() ELSE epf_contributions.verified_at END,
        notes = EXCLUDED.notes,
        updated_at = now()
    RETURNING id INTO v_contrib_id;

    RETURN jsonb_build_object('success', true, 'contribution_id', v_contrib_id);
END;
$$;

-- RPC 10: Record EPF Withdrawal
CREATE OR REPLACE FUNCTION public.rpc_record_epf_withdrawal(
    p_epf_account_id UUID,
    p_withdrawal_date DATE,
    p_amount_paise BIGINT,
    p_purpose TEXT,
    p_credited_to_account_id UUID,
    p_notes TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
#variable_conflict use_variable
DECLARE
    v_user_id UUID;
    v_tx_id UUID := NULL;
    v_withdrawal_id UUID;
    v_category_id UUID;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'Authentication required.' USING ERRCODE = '42501';
    END IF;

    IF p_amount_paise <= 0 THEN
        RAISE EXCEPTION 'Withdrawal amount must be greater than zero.' USING ERRCODE = '22003';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.epf_accounts WHERE id = p_epf_account_id AND user_id = v_user_id) THEN
        RAISE EXCEPTION 'EPF account not found or unauthorized.' USING ERRCODE = '23503';
    END IF;

    -- If deposited to bank account, record income transaction
    IF p_credited_to_account_id IS NOT NULL THEN
        IF NOT EXISTS (SELECT 1 FROM public.accounts WHERE id = p_credited_to_account_id AND user_id = v_user_id) THEN
            RAISE EXCEPTION 'Credited bank account not found or unauthorized.' USING ERRCODE = '23503';
        END IF;

        -- Locate Income category (with fallback)
        SELECT c.id INTO v_category_id
        FROM public.categories c
        WHERE c.user_id = v_user_id AND c.type = 'income'
        ORDER BY c.is_default DESC, c.created_at ASC
        LIMIT 1;

        INSERT INTO public.transactions (
            user_id, account_id, category_id, type, amount,
            description, transaction_date, notes, source
        ) VALUES (
            v_user_id, p_credited_to_account_id, v_category_id, 'income', p_amount_paise,
            'EPF Withdrawal: ' || trim(p_purpose),
            p_withdrawal_date, p_notes, 'manual'
        ) RETURNING id INTO v_tx_id;
    END IF;

    INSERT INTO public.epf_withdrawals (
        epf_account_id, user_id, withdrawal_date, amount_paise,
        purpose, status, credited_to_account_id, transaction_id, notes
    ) VALUES (
        p_epf_account_id, v_user_id, p_withdrawal_date, p_amount_paise,
        trim(p_purpose), 'settled', p_credited_to_account_id, v_tx_id, p_notes
    ) RETURNING id INTO v_withdrawal_id;

    RETURN jsonb_build_object(
        'success', true,
        'withdrawal_id', v_withdrawal_id,
        'transaction_id', v_tx_id
    );
END;
$$;
