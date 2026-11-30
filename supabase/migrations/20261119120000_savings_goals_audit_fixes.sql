-- ==============================================================================
-- Coinsight — Production Database Architecture
-- Migration 10: Savings Goals Audit Fixes — Runtime-Aligned Table Locking,
--               Concurrent Linked Transfer Guard, NUMERIC Aggregates & Indexes
-- File: supabase/migrations/20261119120000_savings_goals_audit_fixes.sql
-- ==============================================================================
-- Audit Fixes Included:
-- 1. Runtime-Aligned Table-Lock Order:
--    - An INSERT INTO public.savings_goal_entries acquires table-level locks in
--      the order:
--        1) public.savings_goal_entries (ROW EXCLUSIVE at statement startup)
--        2) public.savings_goals (ROW SHARE -> ROW EXCLUSIVE in trigger)
--        3) public.transfers (ROW SHARE in trigger)
--    - This migration acquires SHARE ROW EXCLUSIVE table locks in that exact
--      order (savings_goal_entries -> savings_goals -> transfers) to prevent
--      table-lock cycles with in-flight entry insertions.
--    - Because ALTER TABLE ... DROP/ADD CONSTRAINT upgrades to ACCESS EXCLUSIVE,
--      executing during a brief write-maintenance window is recommended.
-- 2. Concurrent Linked Transfer Immutability & Deletion Synchronization:
--    - Adds uq_transfers_id_user_amount UNIQUE (id, user_id, amount) on
--      public.transfers and upgrades fk_savings_goal_entries_transfer_ownership
--      to reference (id, user_id, amount) with ON DELETE NO ACTION ON UPDATE
--      NO ACTION DEFERRABLE INITIALLY IMMEDIATE.
--    - Because INITIALLY IMMEDIATE invokes PostgreSQL's C-level RI trigger
--      (which calls GetLatestSnapshot()) at the end of the DELETE/UPDATE
--      statement, a concurrent DELETE or amount UPDATE that waited on an
--      in-flight entry INSERT is immediately rejected at statement completion
--      even when the command's initial ActiveSnapshot predated the commit.
--    - prevent_linked_transfer_mutation() fires BEFORE INSERT OR UPDATE on
--      public.transfers, blocking both invariant column edits and same-ID
--      DELETE + re-INSERT replacement attacks.
--    - prevent_linked_transfer_deletion() fires BEFORE DELETE on
--      public.transfers, blocking standalone deletion while cleaning up
--      dependent entries during auth.users cascade deletion.
-- 3. Completed Goal Protection & Unambiguous Lifecycle Timestamps:
--    - Blocks contributions and withdrawals when a goal's status is 'completed'
--      (in addition to 'paused' and 'archived') at the PostgreSQL trigger level.
--    - Preserves completed_at when transitioning completed -> archived.
-- 4. Exact NUMERIC Monetary Aggregation & Native BIGINT Counts:
--    - Uses PostgreSQL NUMERIC for withdrawal balance verification (v_current_saved)
--      and in public.savings_goal_summaries / public.savings_goal_monthly_totals,
--      with native BIGINT COUNT() expressions (no ::INTEGER or ::BIGINT narrowing).
-- 5. Index Hygiene & Hardened View Permissions:
--    - Drops redundant uq_savings_goal_entries_goal_transfer.
--    - Revokes all view privileges from PUBLIC and anon before granting SELECT
--      to authenticated.
-- ==============================================================================

BEGIN;

-- ------------------------------------------------------------------------------
-- 1. PREFLIGHT TABLE EXISTENCE CHECK & RUNTIME-ALIGNED TABLE LOCKING
-- ------------------------------------------------------------------------------
DO $$
BEGIN
    IF to_regclass('public.savings_goals') IS NULL OR to_regclass('public.savings_goal_entries') IS NULL THEN
        RAISE EXCEPTION
            'Coinsight Migration Preflight Error: Tables public.savings_goals and public.savings_goal_entries must exist before running 20261119120000_savings_goals_audit_fixes.sql. Execute 20261119100000_savings_goals_management.sql first.'
            USING ERRCODE = '42P01';
    END IF;
END $$;

-- Lock tables in the exact table-level lock acquisition order of an entry insertion:
-- 1. public.savings_goal_entries (acquired first at INSERT statement startup)
-- 2. public.savings_goals (acquired second inside enforce_savings_goal_entry_integrity)
-- 3. public.transfers (acquired third inside enforce_savings_goal_entry_integrity)
LOCK TABLE
    public.savings_goal_entries,
    public.savings_goals,
    public.transfers
IN SHARE ROW EXCLUSIVE MODE;

-- ------------------------------------------------------------------------------
-- 2. PREFLIGHT DATA INTEGRITY CHECKS (UNDER TABLE LOCKS)
-- ------------------------------------------------------------------------------
DO $$
DECLARE
    v_mismatch RECORD;
    v_cc_transfer RECORD;
BEGIN
    -- 2a. Check for any existing transfer-linked entries whose amount does not match the transfer amount
    SELECT
        e.id AS entry_id,
        e.goal_id,
        e.amount AS entry_amount,
        t.id AS transfer_id,
        t.amount AS transfer_amount
    INTO v_mismatch
    FROM public.savings_goal_entries e
    JOIN public.transfers t ON t.id = e.transfer_id AND t.user_id = e.user_id
    WHERE e.transfer_id IS NOT NULL
      AND e.amount <> t.amount
    LIMIT 1;

    IF FOUND THEN
        RAISE EXCEPTION
            'Coinsight Migration Preflight Error: Savings goal entry % has amount (% paise) that does not match linked transfer % amount (% paise).',
            v_mismatch.entry_id,
            v_mismatch.entry_amount,
            v_mismatch.transfer_id,
            v_mismatch.transfer_amount
            USING ERRCODE = '23514';
    END IF;

    -- 2b. Check for any existing transfer-linked entries referencing credit_card accounts
    SELECT
        e.id AS entry_id,
        t.id AS transfer_id
    INTO v_cc_transfer
    FROM public.savings_goal_entries e
    JOIN public.transfers t ON t.id = e.transfer_id AND t.user_id = e.user_id
    JOIN public.accounts fa ON fa.id = t.from_account_id AND fa.user_id = t.user_id
    JOIN public.accounts ta ON ta.id = t.to_account_id AND ta.user_id = t.user_id
    WHERE e.transfer_id IS NOT NULL
      AND (fa.account_type = 'credit_card' OR ta.account_type = 'credit_card')
    LIMIT 1;

    IF FOUND THEN
        RAISE EXCEPTION
            'Coinsight Migration Preflight Error: Savings goal entry % is linked to transfer % involving a credit_card liability account.',
            v_cc_transfer.entry_id,
            v_cc_transfer.transfer_id
            USING ERRCODE = '23514';
    END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 3. ENSURE COMPOSITE UNIQUE ON TRANSFERS & INITIALLY IMMEDIATE COMPOSITE FK
-- ------------------------------------------------------------------------------
DO $$
BEGIN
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

ALTER TABLE public.savings_goal_entries
    DROP CONSTRAINT IF EXISTS fk_savings_goal_entries_transfer_ownership;

ALTER TABLE public.savings_goal_entries
    ADD CONSTRAINT fk_savings_goal_entries_transfer_ownership
    FOREIGN KEY (transfer_id, user_id, amount)
    REFERENCES public.transfers(id, user_id, amount)
    ON DELETE NO ACTION
    ON UPDATE NO ACTION
    DEFERRABLE INITIALLY IMMEDIATE;

-- ------------------------------------------------------------------------------
-- 4. UNAMBIGUOUS LIFECYCLE TIMESTAMP CONSTRAINTS & TRIGGER ON SAVINGS_GOALS
-- ------------------------------------------------------------------------------
UPDATE public.savings_goals
SET completed_at = NULL,
    archived_at = NULL
WHERE status IN ('active', 'paused')
  AND (completed_at IS NOT NULL OR archived_at IS NOT NULL);

UPDATE public.savings_goals
SET completed_at = COALESCE(completed_at, updated_at, now()),
    archived_at = NULL
WHERE status = 'completed'
  AND (completed_at IS NULL OR archived_at IS NOT NULL);

UPDATE public.savings_goals
SET archived_at = COALESCE(archived_at, updated_at, now())
WHERE status = 'archived'
  AND archived_at IS NULL;

ALTER TABLE public.savings_goals
    DROP CONSTRAINT IF EXISTS chk_savings_goals_completed_timestamp;

ALTER TABLE public.savings_goals
    ADD CONSTRAINT chk_savings_goals_completed_timestamp
    CHECK (
        (status = 'completed' AND completed_at IS NOT NULL) OR
        (status IN ('active', 'paused') AND completed_at IS NULL) OR
        (status = 'archived')
    );

ALTER TABLE public.savings_goals
    DROP CONSTRAINT IF EXISTS chk_savings_goals_archived_timestamp;

ALTER TABLE public.savings_goals
    ADD CONSTRAINT chk_savings_goals_archived_timestamp
    CHECK (
        (status = 'archived' AND archived_at IS NOT NULL) OR
        (status <> 'archived' AND archived_at IS NULL)
    );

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
-- 5. PROTECT LINKED TRANSFERS FROM INVARIANT-BREAKING UPDATE, DELETE & REPLACEMENT
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.prevent_linked_transfer_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    -- On INSERT: block re-inserting a transfer with an ID that is already referenced
    -- by a savings goal entry (guards against same-transaction DELETE + INSERT replacement
    -- even if constraints were manually set to DEFERRED).
    IF TG_OP = 'INSERT' THEN
        IF EXISTS (
            SELECT 1
            FROM public.savings_goal_entries e
            WHERE e.transfer_id = NEW.id
            LIMIT 1
        ) THEN
            RAISE EXCEPTION
                'Coinsight Error: Transfer % is associated with a savings goal entry and cannot be replaced or re-inserted.',
                NEW.id
                USING ERRCODE = '23514';
        END IF;

        RETURN NEW;
    END IF;

    -- On UPDATE: block modifying invariant columns on a linked transfer
    IF (OLD.id IS DISTINCT FROM NEW.id)
       OR (OLD.user_id IS DISTINCT FROM NEW.user_id)
       OR (OLD.amount IS DISTINCT FROM NEW.amount)
       OR (OLD.from_account_id IS DISTINCT FROM NEW.from_account_id)
       OR (OLD.to_account_id IS DISTINCT FROM NEW.to_account_id)
       OR (OLD.currency IS DISTINCT FROM NEW.currency)
    THEN
        IF EXISTS (
            SELECT 1
            FROM public.savings_goal_entries e
            WHERE e.user_id = OLD.user_id
              AND e.transfer_id = OLD.id
            LIMIT 1
        ) THEN
            RAISE EXCEPTION
                'Coinsight Error: Transfer % is associated with a savings goal entry and cannot have its amount, source account, destination account, currency, or ownership modified.',
                OLD.id
                USING ERRCODE = '23514';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.prevent_linked_transfer_mutation() IS
'Prevents modifying amount, accounts, currency, or ownership on a linked transfer or re-inserting a replacement transfer with a linked transfer ID.';

REVOKE EXECUTE ON FUNCTION public.prevent_linked_transfer_mutation() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.prevent_linked_transfer_mutation() FROM anon;

DROP TRIGGER IF EXISTS trg_transfers_prevent_linked_mutation ON public.transfers;
CREATE TRIGGER trg_transfers_prevent_linked_mutation
    BEFORE INSERT OR UPDATE OF id, user_id, amount, from_account_id, to_account_id, currency ON public.transfers
    FOR EACH ROW
    EXECUTE FUNCTION public.prevent_linked_transfer_mutation();

-- Prevent standalone deletion of a transfer referenced by a savings goal entry
CREATE OR REPLACE FUNCTION public.prevent_linked_transfer_deletion()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    -- Permit cascade deletion when the owning auth.users record is being removed;
    -- clean up dependent entries referencing OLD.id first so INITIALLY IMMEDIATE
    -- fk_savings_goal_entries_transfer_ownership succeeds regardless of cascade order.
    IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = OLD.user_id) THEN
        DELETE FROM public.savings_goal_entries
        WHERE user_id = OLD.user_id
          AND transfer_id = OLD.id;
        RETURN OLD;
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.savings_goal_entries e
        WHERE e.user_id = OLD.user_id
          AND e.transfer_id = OLD.id
        LIMIT 1
    ) THEN
        RAISE EXCEPTION
            'Coinsight Error: Transfer % is associated with a savings goal entry and cannot be deleted.',
            OLD.id
            USING ERRCODE = '23514';
    END IF;

    RETURN OLD;
END;
$$;

COMMENT ON FUNCTION public.prevent_linked_transfer_deletion() IS
'Prevents standalone deletion of a transfer referenced by public.savings_goal_entries while allowing auth.users cascade deletion and ordinary deletion of unlinked transfers.';

REVOKE EXECUTE ON FUNCTION public.prevent_linked_transfer_deletion() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.prevent_linked_transfer_deletion() FROM anon;

DROP TRIGGER IF EXISTS trg_transfers_prevent_linked_delete ON public.transfers;
CREATE TRIGGER trg_transfers_prevent_linked_delete
    BEFORE DELETE ON public.transfers
    FOR EACH ROW
    EXECUTE FUNCTION public.prevent_linked_transfer_deletion();

COMMENT ON COLUMN public.savings_goal_entries.transfer_id IS
'Optional 1:1 user-recorded reference to an existing asset-to-asset transfer in public.transfers of equal amount. Goals are account-independent; transfer_id is an informational audit reference only and does not prove or execute fund movement into or out of a goal.';

-- ------------------------------------------------------------------------------
-- 6. UPDATED CONCURRENCY-SAFE ENTRY TRIGGER WITH NUMERIC AGGREGATION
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

    -- Strictly require status = 'active' for both contributions and withdrawals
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
'Serializes goal balance mutations via FOR UPDATE lock on public.savings_goals, blocks entries on paused/completed/archived goals, validates 1:1 asset transfer associations, blocks negative balances on withdrawal using exact NUMERIC totals, and enforces append-only entry history.';

REVOKE EXECUTE ON FUNCTION public.enforce_savings_goal_entry_integrity() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.enforce_savings_goal_entry_integrity() FROM anon;

DROP TRIGGER IF EXISTS trg_savings_goal_entries_enforce_integrity ON public.savings_goal_entries;
CREATE TRIGGER trg_savings_goal_entries_enforce_integrity
    BEFORE INSERT OR UPDATE OR DELETE ON public.savings_goal_entries
    FOR EACH ROW
    EXECUTE FUNCTION public.enforce_savings_goal_entry_integrity();

-- ------------------------------------------------------------------------------
-- 7. DATABASE-SIDE NUMERIC AGGREGATION VIEWS (SECURITY INVOKER)
-- ------------------------------------------------------------------------------
DROP VIEW IF EXISTS public.savings_goal_summaries;
CREATE VIEW public.savings_goal_summaries
WITH (security_invoker = true)
AS
SELECT
    g.id AS goal_id,
    g.user_id,
    COALESCE(
        SUM(CASE WHEN e.entry_type = 'contribution' THEN e.amount ELSE 0 END),
        0::NUMERIC
    ) AS total_contributions_paise,
    COALESCE(
        SUM(CASE WHEN e.entry_type = 'withdrawal' THEN e.amount ELSE 0 END),
        0::NUMERIC
    ) AS total_withdrawals_paise,
    GREATEST(
        COALESCE(
            SUM(
                CASE
                    WHEN e.entry_type = 'contribution' THEN e.amount
                    WHEN e.entry_type = 'withdrawal' THEN -e.amount
                    ELSE 0
                END
            ),
            0::NUMERIC
        ),
        0::NUMERIC
    ) AS saved_amount_paise,
    COUNT(e.id) FILTER (WHERE e.entry_type = 'contribution') AS contribution_count,
    COUNT(e.id) FILTER (WHERE e.entry_type = 'withdrawal') AS withdrawal_count,
    COUNT(e.id) AS total_entries_count,
    MIN(e.entry_date) AS earliest_entry_date
FROM public.savings_goals g
LEFT JOIN public.savings_goal_entries e
    ON e.goal_id = g.id
   AND e.user_id = g.user_id
GROUP BY g.id, g.user_id;

COMMENT ON VIEW public.savings_goal_summaries IS
'Security invoker view providing database-side exact NUMERIC aggregated contribution/withdrawal totals and native BIGINT counts per savings goal.';

DROP VIEW IF EXISTS public.savings_goal_monthly_totals;
CREATE VIEW public.savings_goal_monthly_totals
WITH (security_invoker = true)
AS
SELECT
    e.user_id,
    e.goal_id,
    to_char(e.entry_date, 'YYYY-MM') AS month_key,
    COALESCE(
        SUM(CASE WHEN e.entry_type = 'contribution' THEN e.amount ELSE 0 END),
        0::NUMERIC
    ) AS contributions_paise,
    COALESCE(
        SUM(CASE WHEN e.entry_type = 'withdrawal' THEN e.amount ELSE 0 END),
        0::NUMERIC
    ) AS withdrawals_paise,
    COUNT(e.id) AS entry_count
FROM public.savings_goal_entries e
GROUP BY e.user_id, e.goal_id, to_char(e.entry_date, 'YYYY-MM');

COMMENT ON VIEW public.savings_goal_monthly_totals IS
'Security invoker view providing monthly exact NUMERIC aggregated contribution/withdrawal totals and native BIGINT counts per savings goal.';

REVOKE ALL ON TABLE public.savings_goal_summaries FROM PUBLIC;
REVOKE ALL ON TABLE public.savings_goal_summaries FROM anon;
GRANT SELECT ON TABLE public.savings_goal_summaries TO authenticated;

REVOKE ALL ON TABLE public.savings_goal_monthly_totals FROM PUBLIC;
REVOKE ALL ON TABLE public.savings_goal_monthly_totals FROM anon;
GRANT SELECT ON TABLE public.savings_goal_monthly_totals TO authenticated;

-- ------------------------------------------------------------------------------
-- 8. INDEX HYGIENE & STABLE DATABASE-LEVEL PAGINATION INDEXES
-- ------------------------------------------------------------------------------
DROP INDEX IF EXISTS public.uq_savings_goal_entries_goal_transfer;

CREATE INDEX IF NOT EXISTS idx_savings_goal_entries_pagination
    ON public.savings_goal_entries (user_id, goal_id, entry_date DESC, created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_savings_goal_entries_pagination_by_type
    ON public.savings_goal_entries (user_id, goal_id, entry_type, entry_date DESC, created_at DESC, id DESC);

COMMIT;

-- Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';
