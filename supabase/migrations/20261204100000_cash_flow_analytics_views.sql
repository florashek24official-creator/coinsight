-- ==============================================================================
-- Coinsight — Cash Flow Analytics Module
-- Migration: Read-Only Financial Reporting Views & Performance Indexes
-- File: supabase/migrations/20261204100000_cash_flow_analytics_views.sql
-- ==============================================================================
-- Architectural Guarantees:
-- 1. Zero write operations, zero duplicated ledger tables, zero SECURITY DEFINER.
-- 2. All views use `WITH (security_invoker = true)` so PostgreSQL evaluates
--    Row Level Security (RLS) policies under the authenticated user's session.
-- 3. Monetary aggregations use PostgreSQL NUMERIC and cast to TEXT at the view
--    boundary to prevent JavaScript IEEE-754 double-precision loss.
-- 4. Reversed transactions (both the original transaction and its compensating
--    reversal linked via `reversal_of_transaction_id`) and reversed loan
--    repayments (`is_reversed = true` + `repayment_reversal` principal movements)
--    are explicitly identified so analytics never double-count or retain voided
--    cash flows.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. PERFORMANCE INDEXES FOR ANALYTICS QUERIES
-- ------------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_loan_pm_user_date
    ON public.loan_principal_movements (user_id, movement_date DESC);

CREATE INDEX IF NOT EXISTS idx_loan_repayments_user_date
    ON public.loan_repayments (user_id, repayment_date DESC);

CREATE INDEX IF NOT EXISTS idx_salary_payments_user_date
    ON public.salary_payments (user_id, payment_date DESC);

-- ------------------------------------------------------------------------------
-- 2. UNIFIED READ-ONLY CASH FLOW LEDGER VIEW
-- ------------------------------------------------------------------------------
-- Combines:
--   a) public.transactions (operating inflows & outflows, excluding reversed pairs)
--   b) public.loan_principal_movements (financing inflows & outflows)
--   c) public.transfers (internal account transfers, excluded from consolidated net)
CREATE OR REPLACE VIEW public.cash_flow_ledger_entries
WITH (security_invoker = true)
AS
WITH reversed_tx_ids AS (
    -- Both sides of any compensating reversal pair
    SELECT t.id AS tx_id
    FROM public.transactions t
    WHERE t.reversal_of_transaction_id IS NOT NULL
    UNION
    SELECT t.reversal_of_transaction_id AS tx_id
    FROM public.transactions t
    WHERE t.reversal_of_transaction_id IS NOT NULL
),
reversed_repayment_ids AS (
    SELECT lr.id AS repayment_id
    FROM public.loan_repayments lr
    WHERE lr.is_reversed = TRUE
)
-- A. Operating Cash Flows from public.transactions
SELECT
    t.id AS entry_id,
    t.user_id,
    t.account_id,
    NULL::UUID AS counterparty_account_id,
    t.category_id,
    c.name AS category_name,
    t.transaction_date AS event_date,
    to_char(t.transaction_date, 'YYYY-MM') AS period_month,
    'operating'::TEXT AS cash_flow_class,
    CASE
        WHEN sp.id IS NOT NULL THEN 'salary'
        WHEN sb.id IS NOT NULL THEN 'bonus'
        WHEN ew.id IS NOT NULL THEN 'epf_withdrawal'
        WHEN lr_inc.id IS NOT NULL THEN 'interest_received'
        WHEN subp.id IS NOT NULL THEN 'subscription'
        WHEN lr_exp.id IS NOT NULL THEN 'interest_paid'
        WHEN t.type = 'income' THEN 'ordinary_income'
        ELSE 'ordinary_expense'
    END AS event_source,
    CASE WHEN t.type = 'income' THEN 'inflow' ELSE 'outflow' END AS direction,
    t.amount::BIGINT AS amount_paise,
    COALESCE(t.description, c.name, initcap(t.type)) AS description,
    t.merchant,
    'transaction'::TEXT AS source_table
FROM public.transactions t
LEFT JOIN reversed_tx_ids rtx ON rtx.tx_id = t.id
LEFT JOIN public.categories c ON c.id = t.category_id AND c.user_id = t.user_id
LEFT JOIN public.salary_payments sp ON sp.transaction_id = t.id AND sp.user_id = t.user_id AND sp.is_reversed = FALSE
LEFT JOIN public.salary_bonuses sb ON sb.transaction_id = t.id AND sb.user_id = t.user_id AND sb.status = 'paid'
LEFT JOIN public.epf_withdrawals ew ON ew.transaction_id = t.id AND ew.user_id = t.user_id AND ew.status = 'settled'
LEFT JOIN public.subscription_payments subp ON subp.transaction_id = t.id AND subp.user_id = t.user_id
LEFT JOIN public.loan_repayments lr_inc ON lr_inc.interest_transaction_id = t.id AND lr_inc.user_id = t.user_id AND lr_inc.is_reversed = FALSE AND t.type = 'income'
LEFT JOIN public.loan_repayments lr_exp ON lr_exp.interest_transaction_id = t.id AND lr_exp.user_id = t.user_id AND lr_exp.is_reversed = FALSE AND t.type = 'expense'
WHERE rtx.tx_id IS NULL

UNION ALL

-- B. Financing Cash Flows from public.loan_principal_movements
SELECT
    lpm.id AS entry_id,
    lpm.user_id,
    lpm.account_id,
    NULL::UUID AS counterparty_account_id,
    NULL::UUID AS category_id,
    NULL::TEXT AS category_name,
    lpm.movement_date AS event_date,
    to_char(lpm.movement_date, 'YYYY-MM') AS period_month,
    'financing'::TEXT AS cash_flow_class,
    CASE
        WHEN l.type = 'borrowed' AND lpm.movement_type = 'disbursement' THEN 'loan_principal_received'
        WHEN l.type = 'borrowed' AND lpm.movement_type = 'repayment' THEN 'loan_principal_repaid'
        WHEN l.type = 'lent' AND lpm.movement_type = 'disbursement' THEN 'loan_lent_disbursement'
        WHEN l.type = 'lent' AND lpm.movement_type = 'repayment' THEN 'loan_lent_recovered'
        ELSE 'loan_principal_adjustment'
    END AS event_source,
    lpm.direction,
    lpm.amount::BIGINT AS amount_paise,
    COALESCE(
        lpm.notes,
        CASE
            WHEN l.type = 'borrowed' AND lpm.movement_type = 'disbursement' THEN 'Loan received from ' || lc.name
            WHEN l.type = 'borrowed' AND lpm.movement_type = 'repayment' THEN 'Loan principal repaid to ' || lc.name
            WHEN l.type = 'lent' AND lpm.movement_type = 'disbursement' THEN 'Money lent to ' || lc.name
            ELSE 'Principal recovered from ' || lc.name
        END
    ) AS description,
    lc.name AS merchant,
    'loan_principal_movement'::TEXT AS source_table
FROM public.loan_principal_movements lpm
JOIN public.loans l ON l.id = lpm.loan_id AND l.user_id = lpm.user_id
JOIN public.loan_contacts lc ON lc.id = l.contact_id AND lc.user_id = l.user_id
LEFT JOIN reversed_repayment_ids rrep ON rrep.repayment_id = lpm.repayment_id
WHERE lpm.movement_type <> 'repayment_reversal'
  AND rrep.repayment_id IS NULL

UNION ALL

-- C. Internal Account Transfers from public.transfers
SELECT
    tr.id AS entry_id,
    tr.user_id,
    tr.from_account_id AS account_id,
    tr.to_account_id AS counterparty_account_id,
    NULL::UUID AS category_id,
    NULL::TEXT AS category_name,
    tr.transfer_date AS event_date,
    to_char(tr.transfer_date, 'YYYY-MM') AS period_month,
    'transfer'::TEXT AS cash_flow_class,
    'internal_transfer'::TEXT AS event_source,
    'outflow'::TEXT AS direction,
    tr.amount::BIGINT AS amount_paise,
    COALESCE(tr.description, 'Internal account transfer') AS description,
    NULL::TEXT AS merchant,
    'transfer'::TEXT AS source_table
FROM public.transfers tr;

COMMENT ON VIEW public.cash_flow_ledger_entries IS
'Read-only unified cash flow ledger classifying operating, financing, and internal transfer movements while excluding reversed pairs.';

REVOKE ALL ON TABLE public.cash_flow_ledger_entries FROM anon;
GRANT SELECT ON TABLE public.cash_flow_ledger_entries TO authenticated;

-- ------------------------------------------------------------------------------
-- 3. MONTHLY CASH FLOW TRENDS VIEW
-- ------------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.cash_flow_monthly_trends
WITH (security_invoker = true)
AS
SELECT
    user_id,
    period_month,
    COALESCE(SUM(CASE WHEN cash_flow_class = 'operating' AND direction = 'inflow' THEN amount_paise ELSE 0 END), 0)::TEXT AS operating_inflows_paise,
    COALESCE(SUM(CASE WHEN cash_flow_class = 'operating' AND direction = 'outflow' THEN amount_paise ELSE 0 END), 0)::TEXT AS operating_outflows_paise,
    COALESCE(SUM(CASE WHEN cash_flow_class = 'financing' AND direction = 'inflow' THEN amount_paise ELSE 0 END), 0)::TEXT AS financing_inflows_paise,
    COALESCE(SUM(CASE WHEN cash_flow_class = 'financing' AND direction = 'outflow' THEN amount_paise ELSE 0 END), 0)::TEXT AS financing_outflows_paise,
    COALESCE(SUM(CASE WHEN cash_flow_class IN ('operating', 'financing') AND direction = 'inflow' THEN amount_paise ELSE 0 END), 0)::TEXT AS total_inflows_paise,
    COALESCE(SUM(CASE WHEN cash_flow_class IN ('operating', 'financing') AND direction = 'outflow' THEN amount_paise ELSE 0 END), 0)::TEXT AS total_outflows_paise,
    (
        COALESCE(SUM(CASE WHEN cash_flow_class IN ('operating', 'financing') AND direction = 'inflow' THEN amount_paise ELSE 0 END), 0) -
        COALESCE(SUM(CASE WHEN cash_flow_class IN ('operating', 'financing') AND direction = 'outflow' THEN amount_paise ELSE 0 END), 0)
    )::TEXT AS net_cash_flow_paise
FROM public.cash_flow_ledger_entries
WHERE cash_flow_class IN ('operating', 'financing')
GROUP BY user_id, period_month;

COMMENT ON VIEW public.cash_flow_monthly_trends IS
'Monthly aggregated operating, financing, and consolidated net cash flows in integer paise (TEXT-encoded NUMERIC).';

REVOKE ALL ON TABLE public.cash_flow_monthly_trends FROM anon;
GRANT SELECT ON TABLE public.cash_flow_monthly_trends TO authenticated;

-- ------------------------------------------------------------------------------
-- 4. CATEGORY CASH FLOW SUMMARY VIEW
-- ------------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.cash_flow_category_summary
WITH (security_invoker = true)
AS
SELECT
    user_id,
    period_month,
    category_id,
    COALESCE(category_name, 'Uncategorized') AS category_name,
    direction,
    COUNT(*)::BIGINT AS transaction_count,
    COALESCE(SUM(amount_paise), 0)::TEXT AS total_amount_paise
FROM public.cash_flow_ledger_entries
WHERE cash_flow_class = 'operating'
GROUP BY user_id, period_month, category_id, COALESCE(category_name, 'Uncategorized'), direction;

COMMENT ON VIEW public.cash_flow_category_summary IS
'Monthly category-level operating cash flow totals excluding transfers, loan principal, and reversed transactions.';

REVOKE ALL ON TABLE public.cash_flow_category_summary FROM anon;
GRANT SELECT ON TABLE public.cash_flow_category_summary TO authenticated;

-- ------------------------------------------------------------------------------
-- 5. ACCOUNT CASH FLOW SUMMARY VIEW
-- ------------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.cash_flow_account_summary
WITH (security_invoker = true)
AS
SELECT
    ab.account_id,
    ab.user_id,
    ab.account_name,
    ab.account_type,
    ab.currency,
    ab.is_active,
    ab.opening_balance::TEXT AS opening_balance_paise,
    ab.current_balance AS current_balance_paise,
    ab.total_income AS total_operating_inflows_paise,
    ab.total_expense AS total_operating_outflows_paise,
    ab.total_incoming_transfers AS total_incoming_transfers_paise,
    ab.total_outgoing_transfers AS total_outgoing_transfers_paise,
    ab.total_loan_inflow AS total_financing_inflows_paise,
    ab.total_loan_outflow AS total_financing_outflows_paise
FROM public.account_balances ab;

COMMENT ON VIEW public.cash_flow_account_summary IS
'Account-level balance and cash movement summary anchored directly to public.account_balances.';

REVOKE ALL ON TABLE public.cash_flow_account_summary FROM anon;
GRANT SELECT ON TABLE public.cash_flow_account_summary TO authenticated;
