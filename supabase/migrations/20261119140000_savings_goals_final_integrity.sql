-- ==============================================================================
-- Coinsight — Production Database Architecture
-- Migration 11: Incremental Upgrade for Runtime-Aligned Table Locking,
--               Concurrent Linked Transfer Deletion Guard & Native BIGINT Counts
-- File: supabase/migrations/20261119140000_savings_goals_final_integrity.sql
-- ==============================================================================
-- Purpose:
-- Upgrades environments that already executed earlier versions of Migration 9
-- (20261119100000) and/or Migration 10 (20261119120000) by applying:
-- 1. Runtime-aligned table lock ordering (savings_goal_entries -> savings_goals -> transfers).
-- 2. uq_transfers_id_user_amount UNIQUE (id, user_id, amount) on public.transfers
--    and INITIALLY IMMEDIATE fk_savings_goal_entries_transfer_ownership
--    referencing (id, user_id, amount) so PostgreSQL's C-level RI trigger
--    (using GetLatestSnapshot()) immediately blocks concurrent transfer deletion
--    or amount mutation after lock waits.
-- 3. Linked transfer INSERT/UPDATE protection (trg_transfers_prevent_linked_mutation)
--    AND linked transfer DELETE protection (trg_transfers_prevent_linked_delete)
--    using SECURITY DEFINER with search_path = '' and PUBLIC/anon revocations.
-- 4. Native BIGINT COUNT() columns (removing ::INTEGER narrowing) alongside exact
--    NUMERIC sum columns in public.savings_goal_summaries and
--    public.savings_goal_monthly_totals (without DROP ... CASCADE).
-- 5. Unambiguous lifecycle timestamp constraints and trigger logic.
-- 6. Removal of redundant index uq_savings_goal_entries_goal_transfer.
-- 7. Hardened PUBLIC/anon privilege revocations on views and functions.
-- 8. Explicit documentation of transfer_id reference-only semantics.
-- ==============================================================================

BEGIN;

DO $$
BEGIN
    IF to_regclass('public.savings_goals') IS NULL OR to_regclass('public.savings_goal_entries') IS NULL THEN
        RAISE EXCEPTION
            'Coinsight Migration Preflight Error: Tables public.savings_goals and public.savings_goal_entries must exist before running 20261119140000_savings_goals_final_integrity.sql. Execute 20261119100000_savings_goals_management.sql first.'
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

-- 1. Document reference-only semantics on transfer_id
COMMENT ON COLUMN public.savings_goal_entries.transfer_id IS
'Optional 1:1 user-recorded reference to an existing asset-to-asset transfer in public.transfers of equal amount. Goals are account-independent; transfer_id is an informational audit reference only and does not prove or execute fund movement into or out of a goal.';

-- 2. Ensure composite unique on transfers(id, user_id, amount) and upgrade FK to INITIALLY IMMEDIATE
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

-- 3. Remove redundant index if present
DROP INDEX IF EXISTS public.uq_savings_goal_entries_goal_transfer;

-- 4. Normalize and tighten lifecycle timestamp constraints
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

REVOKE EXECUTE ON FUNCTION public.enforce_savings_goal_integrity() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.enforce_savings_goal_integrity() FROM anon;

DROP TRIGGER IF EXISTS trg_savings_goals_enforce_integrity ON public.savings_goals;
CREATE TRIGGER trg_savings_goals_enforce_integrity
    BEFORE INSERT OR UPDATE OR DELETE ON public.savings_goals
    FOR EACH ROW
    EXECUTE FUNCTION public.enforce_savings_goal_integrity();

-- 5. Linked transfer INSERT/UPDATE protection trigger on public.transfers
CREATE OR REPLACE FUNCTION public.prevent_linked_transfer_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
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

-- 6. Linked transfer DELETE protection trigger on public.transfers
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

-- 7. Recreate views with exact NUMERIC aggregate columns and native BIGINT counts (no ::INTEGER cast, no CASCADE)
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

COMMIT;

NOTIFY pgrst, 'reload schema';
