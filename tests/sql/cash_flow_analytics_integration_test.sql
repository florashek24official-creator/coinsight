-- ==============================================================================
-- Coinsight — Cash Flow Analytics SQL Integration Test Suite
-- File: tests/sql/cash_flow_analytics_integration_test.sql
--
-- Execution: Run in Supabase Dashboard SQL Editor.
-- Safety: Wrapped in BEGIN ... ROLLBACK so zero real data is modified.
-- ==============================================================================

BEGIN;

DO $$
DECLARE
    v_user_a UUID := gen_random_uuid();
    v_user_b UUID := gen_random_uuid();
    v_acc_a1 UUID := gen_random_uuid();
    v_acc_a2 UUID := gen_random_uuid();
    v_cat_sal UUID := gen_random_uuid();
    v_cat_exp UUID := gen_random_uuid();
    v_tx_sal UUID := gen_random_uuid();
    v_tx_exp UUID := gen_random_uuid();
    v_tx_rev_orig UUID := gen_random_uuid();
    v_tx_rev_comp UUID := gen_random_uuid();
    v_contact UUID := gen_random_uuid();
    v_loan UUID := gen_random_uuid();
    v_monthly_row RECORD;
    v_acct_row RECORD;
    v_user_b_count INT;
BEGIN
    -- 1. Provision isolated test users in auth.users & profiles
    INSERT INTO auth.users (id, email) VALUES
        (v_user_a, 'cf_test_a_' || v_user_a::TEXT || '@example.com'),
        (v_user_b, 'cf_test_b_' || v_user_b::TEXT || '@example.com');

    INSERT INTO public.accounts (id, user_id, name, account_type, currency, opening_balance)
    VALUES
        (v_acc_a1, v_user_a, 'Test Bank', 'bank', 'INR', 1000000),
        (v_acc_a2, v_user_a, 'Test Wallet', 'wallet', 'INR', 200000);

    INSERT INTO public.categories (id, user_id, name, type)
    VALUES
        (v_cat_sal, v_user_a, 'Salary', 'income'),
        (v_cat_exp, v_user_a, 'Food', 'expense');

    -- 2. Insert operating transactions + compensating reversal pair
    INSERT INTO public.transactions (id, user_id, account_id, category_id, type, amount, transaction_date, description)
    VALUES
        (v_tx_sal, v_user_a, v_acc_a1, v_cat_sal, 'income', 5000000, '2026-12-01', 'Dec Salary'),
        (v_tx_exp, v_user_a, v_acc_a2, v_cat_exp, 'expense', 50000, '2026-12-02', 'Lunch'),
        (v_tx_rev_orig, v_user_a, v_acc_a1, v_cat_sal, 'income', 1000000, '2026-12-02', 'Wrong credit');

    INSERT INTO public.transactions (id, user_id, account_id, category_id, type, amount, transaction_date, description, reversal_of_transaction_id)
    VALUES
        (v_tx_rev_comp, v_user_a, v_acc_a1, NULL, 'expense', 1000000, '2026-12-02', 'Reversal', v_tx_rev_orig);

    -- 3. Insert internal transfer (excluded from consolidated net)
    INSERT INTO public.transfers (user_id, from_account_id, to_account_id, currency, amount, transfer_date, description)
    VALUES (v_user_a, v_acc_a1, v_acc_a2, 'INR', 100000, '2026-12-03', 'Topup');

    -- 4. Insert financing loan principal movement
    INSERT INTO public.loan_contacts (id, user_id, name) VALUES (v_contact, v_user_a, 'Test Lender');
    INSERT INTO public.loans (id, user_id, contact_id, type, principal_amount, start_date)
    VALUES (v_loan, v_user_a, v_contact, 'borrowed', 2000000, '2026-12-01');
    INSERT INTO public.loan_principal_movements (loan_id, user_id, account_id, movement_type, direction, amount, movement_date)
    VALUES (v_loan, v_user_a, v_acc_a1, 'disbursement', 'inflow', 2000000, '2026-12-01');

    -- 5. Verify cash_flow_monthly_trends as User A
    PERFORM set_config('request.jwt.claim.sub', v_user_a::TEXT, true);
    PERFORM set_config('role', 'authenticated', true);

    SELECT * INTO v_monthly_row
    FROM public.cash_flow_monthly_trends
    WHERE period_month = '2026-12';

    ASSERT v_monthly_row.operating_inflows_paise = '5000000',
        format('Expected operating_inflows 5000000, got %s', v_monthly_row.operating_inflows_paise);
    ASSERT v_monthly_row.operating_outflows_paise = '50000',
        format('Expected operating_outflows 50000, got %s', v_monthly_row.operating_outflows_paise);
    ASSERT v_monthly_row.financing_inflows_paise = '2000000',
        format('Expected financing_inflows 2000000, got %s', v_monthly_row.financing_inflows_paise);
    ASSERT v_monthly_row.net_cash_flow_paise = '6950000',
        format('Expected net_cash_flow 6950000, got %s', v_monthly_row.net_cash_flow_paise);

    -- 6. Verify account_balances reconciliation
    SELECT * INTO v_acct_row FROM public.cash_flow_account_summary WHERE account_id = v_acc_a1;
    ASSERT v_acct_row.current_balance_paise = '7900000',
        format('Expected Bank balance 7900000, got %s', v_acct_row.current_balance_paise);

    -- 7. Verify RLS isolation as User B (must see 0 rows)
    PERFORM set_config('request.jwt.claim.sub', v_user_b::TEXT, true);
    SELECT COUNT(*) INTO v_user_b_count FROM public.cash_flow_ledger_entries;
    ASSERT v_user_b_count = 0, format('RLS isolation failed: User B saw %s rows', v_user_b_count);

    RAISE NOTICE 'ALL CASH FLOW ANALYTICS SQL INTEGRATION ASSERTIONS PASSED.';
END $$;

ROLLBACK;
