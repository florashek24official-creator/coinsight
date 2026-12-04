-- Fix missing deductions_monthly_paise column on salary_structures
-- and ensure rpc_generate_salary_period computes deductions reliably.

ALTER TABLE public.salary_structures
    ADD COLUMN IF NOT EXISTS deductions_monthly_paise BIGINT NOT NULL DEFAULT 0
    CHECK (deductions_monthly_paise >= 0);

-- Backfill existing salary_structures rows from deduction components (or gross - net)
UPDATE public.salary_structures s
SET deductions_monthly_paise = COALESCE(
    (
        SELECT SUM(c.monthly_amount_paise)
        FROM public.salary_structure_components c
        WHERE c.salary_structure_id = s.id
          AND c.component_type = 'deduction'
    ),
    GREATEST(0, s.gross_monthly_paise - s.net_monthly_paise)
)
WHERE s.deductions_monthly_paise = 0
  AND s.gross_monthly_paise >= s.net_monthly_paise;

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
    v_deductions BIGINT := 0;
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

    -- Compute deductions from components or gross - net
    SELECT COALESCE(SUM(c.monthly_amount_paise), GREATEST(0, v_structure.gross_monthly_paise - v_structure.net_monthly_paise))
    INTO v_deductions
    FROM public.salary_structure_components c
    WHERE c.salary_structure_id = v_structure.id
      AND c.component_type = 'deduction';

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
        v_structure.gross_monthly_paise, v_deductions, v_structure.net_monthly_paise,
        v_structure.gross_monthly_paise, v_deductions, v_structure.net_monthly_paise,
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
            employee_contribution_paise, employer_contribution_paise, vpf_contribution_paise,
            status
        ) VALUES (
            v_epf_account.id, v_period_id, v_user_id, p_period_month,
            v_emp_pf, v_empr_pf, v_vpf,
            'expected'
        );
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'period_id', v_period_id,
        'expected_payday', v_payday,
        'gross_paise', v_structure.gross_monthly_paise,
        'deductions_paise', v_deductions,
        'net_paise', v_structure.net_monthly_paise
    );
END;
$$;
