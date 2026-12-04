/**
 * Coinsight Database Types
 *
 * Source: SQL Schema (supabase/migrations/20261103100000_initial_schema.sql,
 *                   supabase/migrations/20261103100100_functions_triggers_views.sql,
 *                   supabase/migrations/20261103100200_rls_policies.sql)
 *
 * IMPORTANT NOTICE:
 * These types were manually constructed to mirror the reviewed PostgreSQL schema.
 * They have NOT been generated via `supabase gen types` against a live database,
 * as per the project requirement to avoid local Docker / Supabase CLI environments.
 *
 * PRECISION NOTE:
 * - Table columns (`opening_balance`, `credit_limit`, `amount`) are stored as BIGINT
 *   (integer minor currency units up to 10^12) and map to TypeScript `number`.
 * - Aggregate calculations in `account_balances` view are calculated in PostgreSQL `NUMERIC`
 *   and cast explicitly to `TEXT` in the view to prevent JavaScript double-precision
 *   floating point loss during PostgREST JSON serialization. They are typed as `string`.
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type AccountType = 'cash' | 'bank' | 'wallet' | 'credit_card';
export type CategoryType = 'income' | 'expense';
export type TransactionType = 'income' | 'expense';
export type TransactionSource = 'manual' | 'ai' | 'receipt';
export type MonthlyIncomeRange =
  | 'below_20k'
  | '20k_40k'
  | '40k_60k'
  | '60k_100k'
  | 'above_100k'
  | 'prefer_not_to_say';
export type FinancialGoalKey =
  | 'track_expenses'
  | 'build_savings'
  | 'control_spending'
  | 'manage_subscriptions'
  | 'understand_spending'
  | 'track_debt'
  | 'plan_budgets';

export type SavingsGoalStatus = 'active' | 'paused' | 'completed' | 'archived';
export type SavingsGoalEntryType = 'contribution' | 'withdrawal';

export type SubscriptionStatus =
  | 'active'
  | 'trial'
  | 'paused'
  | 'cancelled'
  | 'expired';

export type BillingFrequency =
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'quarterly'
  | 'half_yearly'
  | 'yearly'
  | 'custom';

export type CustomIntervalUnit = 'days' | 'weeks' | 'months' | 'years';
export type ReminderDaysBefore = 0 | 1 | 3 | 7;
export type LoanType = 'lent' | 'borrowed';
export type LoanInterestType = 'none' | 'fixed' | 'simple';
export type LoanInterestPeriod = 'annual' | 'monthly';
export type LoanStatus = 'active' | 'partially_paid' | 'settled' | 'closed' | 'cancelled';
export type LoanPrincipalMovementType = 'disbursement' | 'repayment' | 'repayment_reversal';
export type LoanPrincipalMovementDirection = 'inflow' | 'outflow';

export type EmploymentStatus = 'active' | 'terminated' | 'resigned' | 'on_leave';
export type PaydayType = 'fixed_day' | 'last_day';
export type PaydayWeekendHandling = 'exact' | 'before' | 'after';
export type SalaryComponentType = 'earning' | 'deduction' | 'employer_benefit';
export type SalaryComponentCategory =
  | 'basic'
  | 'hra'
  | 'special_allowance'
  | 'conveyance'
  | 'medical'
  | 'performance_bonus'
  | 'festival_bonus'
  | 'incentives'
  | 'arrears'
  | 'custom_earning'
  | 'employee_epf'
  | 'tds'
  | 'professional_tax'
  | 'insurance'
  | 'custom_deduction'
  | 'employer_epf'
  | 'employer_eps'
  | 'gratuity'
  | 'custom_benefit';
export type SalaryPeriodStatus =
  | 'scheduled'
  | 'generated'
  | 'pending_confirmation'
  | 'partially_paid'
  | 'paid'
  | 'overdue'
  | 'skipped'
  | 'cancelled';
export type BonusType =
  | 'annual'
  | 'performance'
  | 'festival'
  | 'joining'
  | 'retention'
  | 'commission'
  | 'incentive'
  | 'arrears'
  | 'custom';
export type BonusStatus = 'pending' | 'paid' | 'cancelled';
export type EpfContributionStatus = 'expected' | 'verified' | 'deposited';
export type EpfWithdrawalStatus = 'pending' | 'approved' | 'settled' | 'rejected';

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string | null;
          avatar_url: string | null;
          currency: string;
          timezone: string;
          country_code: string | null;
          monthly_income_range: MonthlyIncomeRange | null;
          salary_credit_day: number | null;
          onboarding_completed: boolean;
          onboarding_completed_at: string | null;
          onboarding_step: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name?: string | null;
          avatar_url?: string | null;
          currency?: string;
          timezone?: string;
          country_code?: string | null;
          monthly_income_range?: MonthlyIncomeRange | null;
          salary_credit_day?: number | null;
          onboarding_completed?: boolean;
          onboarding_completed_at?: string | null;
          onboarding_step?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string | null;
          avatar_url?: string | null;
          currency?: string;
          timezone?: string;
          country_code?: string | null;
          monthly_income_range?: MonthlyIncomeRange | null;
          salary_credit_day?: number | null;
          onboarding_completed?: boolean;
          onboarding_completed_at?: string | null;
          onboarding_step?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };

      user_financial_goals: {
        Row: {
          id: string;
          user_id: string;
          goal_key: FinancialGoalKey;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          goal_key: FinancialGoalKey;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          goal_key?: FinancialGoalKey;
          created_at?: string;
        };
        Relationships: [];
      };

      accounts: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          account_type: AccountType;
          currency: string;
          opening_balance: number;
          credit_limit: number | null;
          institution_name: string | null;
          institution: string | null;
          notes: string | null;
          account_number_last_four: string | null;
          color: string | null;
          icon: string | null;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          name: string;
          account_type: AccountType;
          currency?: string;
          opening_balance?: number;
          credit_limit?: number | null;
          institution_name?: string | null;
          institution?: string | null;
          notes?: string | null;
          account_number_last_four?: string | null;
          color?: string | null;
          icon?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          account_type?: AccountType;
          currency?: string;
          opening_balance?: number;
          credit_limit?: number | null;
          institution_name?: string | null;
          institution?: string | null;
          notes?: string | null;
          account_number_last_four?: string | null;
          color?: string | null;
          icon?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'accounts_user_id_fkey';
            columns: ['user_id'];
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };

      categories: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          type: CategoryType;
          icon: string | null;
          color: string | null;
          is_default: boolean;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          name: string;
          type: CategoryType;
          icon?: string | null;
          color?: string | null;
          is_default?: boolean;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          type?: CategoryType;
          icon?: string | null;
          color?: string | null;
          is_default?: boolean;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'categories_user_id_fkey';
            columns: ['user_id'];
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };

      transactions: {
        Row: {
          id: string;
          user_id: string;
          account_id: string;
          category_id: string | null;
          type: TransactionType;
          amount: number;
          description: string | null;
          merchant: string | null;
          transaction_date: string;
          notes: string | null;
          source: TransactionSource;
          receipt_path: string | null;
          reversal_of_transaction_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          account_id: string;
          category_id?: string | null;
          type: TransactionType;
          amount: number;
          description?: string | null;
          merchant?: string | null;
          transaction_date?: string;
          notes?: string | null;
          source?: TransactionSource;
          receipt_path?: string | null;
          reversal_of_transaction_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          account_id?: string;
          category_id?: string | null;
          type?: TransactionType;
          amount?: number;
          description?: string | null;
          merchant?: string | null;
          transaction_date?: string;
          notes?: string | null;
          source?: TransactionSource;
          receipt_path?: string | null;
          reversal_of_transaction_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'fk_transactions_account_ownership';
            columns: ['account_id', 'user_id'];
            referencedRelation: 'accounts';
            referencedColumns: ['id', 'user_id'];
          },
          {
            foreignKeyName: 'fk_transactions_category_ownership_type';
            columns: ['category_id', 'user_id', 'type'];
            referencedRelation: 'categories';
            referencedColumns: ['id', 'user_id', 'type'];
          },
        ];
      };

      transfers: {
        Row: {
          id: string;
          user_id: string;
          from_account_id: string;
          to_account_id: string;
          currency: string;
          amount: number;
          transfer_date: string;
          description: string | null;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          from_account_id: string;
          to_account_id: string;
          currency: string;
          amount: number;
          transfer_date?: string;
          description?: string | null;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          from_account_id?: string;
          to_account_id?: string;
          currency?: string;
          amount?: number;
          transfer_date?: string;
          description?: string | null;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'fk_transfers_from_account_currency';
            columns: ['from_account_id', 'user_id', 'currency'];
            referencedRelation: 'accounts';
            referencedColumns: ['id', 'user_id', 'currency'];
          },
          {
            foreignKeyName: 'fk_transfers_to_account_currency';
            columns: ['to_account_id', 'user_id', 'currency'];
            referencedRelation: 'accounts';
            referencedColumns: ['id', 'user_id', 'currency'];
          },
        ];
      };

      budgets: {
        Row: {
          id: string;
          user_id: string;
          category_id: string;
          amount: number;
          period_start: string;
          period_end: string;
          category_type: 'expense';
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          category_id: string;
          amount: number;
          period_start: string;
          period_end: string;
          category_type?: 'expense';
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          category_id?: string;
          amount?: number;
          period_start?: string;
          period_end?: string;
          category_type?: 'expense';
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'fk_budgets_category_ownership';
            columns: ['category_id', 'user_id', 'category_type'];
            referencedRelation: 'categories';
            referencedColumns: ['id', 'user_id', 'type'];
          },
        ];
      };

      savings_goals: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          description: string | null;
          target_amount: number;
          target_date: string | null;
          icon: string;
          color: string;
          status: SavingsGoalStatus;
          created_at: string;
          updated_at: string;
          completed_at: string | null;
          archived_at: string | null;
        };
        Insert: {
          id?: string;
          user_id?: string;
          name: string;
          description?: string | null;
          target_amount: number;
          target_date?: string | null;
          icon?: string;
          color?: string;
          status?: SavingsGoalStatus;
          created_at?: string;
          updated_at?: string;
          completed_at?: string | null;
          archived_at?: string | null;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          description?: string | null;
          target_amount?: number;
          target_date?: string | null;
          icon?: string;
          color?: string;
          status?: SavingsGoalStatus;
          created_at?: string;
          updated_at?: string;
          completed_at?: string | null;
          archived_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'savings_goals_user_id_fkey';
            columns: ['user_id'];
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };

      savings_goal_entries: {
        Row: {
          id: string;
          user_id: string;
          goal_id: string;
          entry_type: SavingsGoalEntryType;
          amount: number;
          entry_date: string;
          note: string | null;
          transfer_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          goal_id: string;
          entry_type: SavingsGoalEntryType;
          amount: number;
          entry_date?: string;
          note?: string | null;
          transfer_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          goal_id?: string;
          entry_type?: SavingsGoalEntryType;
          amount?: number;
          entry_date?: string;
          note?: string | null;
          transfer_id?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'fk_savings_goal_entries_goal_ownership';
            columns: ['goal_id', 'user_id'];
            referencedRelation: 'savings_goals';
            referencedColumns: ['id', 'user_id'];
          },
          {
            foreignKeyName: 'fk_savings_goal_entries_transfer_ownership';
            columns: ['transfer_id', 'user_id', 'amount'];
            referencedRelation: 'transfers';
            referencedColumns: ['id', 'user_id', 'amount'];
          },
        ];
      };

      subscriptions: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          provider: string | null;
          category_id: string | null;
          category_type: 'expense';
          account_id: string | null;
          description: string | null;
          amount: number;
          currency: string;
          billing_frequency: BillingFrequency;
          billing_interval: number;
          custom_interval_unit: CustomIntervalUnit | null;
          anchor_day: number | null;
          billing_start_date: string;
          next_billing_date: string;
          trial_start_date: string | null;
          trial_end_date: string | null;
          reminder_days_before: ReminderDaysBefore | null;
          status: SubscriptionStatus;
          is_archived: boolean;
          paused_at: string | null;
          cancelled_at: string | null;
          expired_at: string | null;
          archived_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          name: string;
          provider?: string | null;
          category_id?: string | null;
          category_type?: 'expense';
          account_id?: string | null;
          description?: string | null;
          amount: number;
          currency?: string;
          billing_frequency: BillingFrequency;
          billing_interval?: number;
          custom_interval_unit?: CustomIntervalUnit | null;
          anchor_day?: number | null;
          billing_start_date: string;
          next_billing_date: string;
          trial_start_date?: string | null;
          trial_end_date?: string | null;
          reminder_days_before?: ReminderDaysBefore | null;
          status?: SubscriptionStatus;
          is_archived?: boolean;
          paused_at?: string | null;
          cancelled_at?: string | null;
          expired_at?: string | null;
          archived_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          provider?: string | null;
          category_id?: string | null;
          category_type?: 'expense';
          account_id?: string | null;
          description?: string | null;
          amount?: number;
          currency?: string;
          billing_frequency?: BillingFrequency;
          billing_interval?: number;
          custom_interval_unit?: CustomIntervalUnit | null;
          anchor_day?: number | null;
          billing_start_date?: string;
          next_billing_date?: string;
          trial_start_date?: string | null;
          trial_end_date?: string | null;
          reminder_days_before?: ReminderDaysBefore | null;
          status?: SubscriptionStatus;
          is_archived?: boolean;
          paused_at?: string | null;
          cancelled_at?: string | null;
          expired_at?: string | null;
          archived_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'fk_subscriptions_category_ownership';
            columns: ['category_id', 'user_id', 'category_type'];
            referencedRelation: 'categories';
            referencedColumns: ['id', 'user_id', 'type'];
          },
          {
            foreignKeyName: 'fk_subscriptions_account_ownership';
            columns: ['account_id', 'user_id'];
            referencedRelation: 'accounts';
            referencedColumns: ['id', 'user_id'];
          },
        ];
      };

      subscription_payments: {
        Row: {
          id: string;
          user_id: string;
          subscription_id: string;
          transaction_id: string;
          account_id: string;
          transaction_type: 'expense';
          amount: number;
          paid_date: string;
          billing_period_date: string;
          note: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          subscription_id: string;
          transaction_id: string;
          account_id?: string;
          transaction_type?: 'expense';
          amount: number;
          paid_date?: string;
          billing_period_date: string;
          note?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          subscription_id?: string;
          transaction_id?: string;
          account_id?: string;
          transaction_type?: 'expense';
          amount?: number;
          paid_date?: string;
          billing_period_date?: string;
          note?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'fk_subscription_payments_subscription_ownership';
            columns: ['subscription_id', 'user_id'];
            referencedRelation: 'subscriptions';
            referencedColumns: ['id', 'user_id'];
          },
          {
            foreignKeyName: 'fk_subscription_payments_transaction_ownership';
            columns: [
              'transaction_id',
              'user_id',
              'account_id',
              'transaction_type',
              'amount',
            ];
            referencedRelation: 'transactions';
            referencedColumns: ['id', 'user_id', 'account_id', 'type', 'amount'];
          },
        ];
      };
          loan_contacts: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          email: string | null;
          phone: string | null;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          name: string;
          email?: string | null;
          phone?: string | null;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          email?: string | null;
          phone?: string | null;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'loan_contacts_user_id_fkey';
            columns: ['user_id'];
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };

      loans: {
        Row: {
          id: string;
          user_id: string;
          contact_id: string;
          type: LoanType;
          principal_amount: number;
          interest_type: LoanInterestType;
          interest_rate: number;
          interest_period: LoanInterestPeriod;
          fixed_interest_amount: number;
          start_date: string;
          due_date: string | null;
          status: LoanStatus;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          contact_id: string;
          type: LoanType;
          principal_amount: number;
          interest_type?: LoanInterestType;
          interest_rate?: number;
          interest_period?: LoanInterestPeriod;
          fixed_interest_amount?: number;
          start_date: string;
          due_date?: string | null;
          status?: LoanStatus;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          contact_id?: string;
          type?: LoanType;
          principal_amount?: number;
          interest_type?: LoanInterestType;
          interest_rate?: number;
          interest_period?: LoanInterestPeriod;
          fixed_interest_amount?: number;
          start_date?: string;
          due_date?: string | null;
          status?: LoanStatus;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'fk_loans_contact_ownership';
            columns: ['contact_id', 'user_id'];
            referencedRelation: 'loan_contacts';
            referencedColumns: ['id', 'user_id'];
          },
        ];
      };

      loan_disbursements: {
        Row: {
          id: string;
          loan_id: string;
          user_id: string;
          account_id: string;
          amount: number;
          disbursement_date: string;
          notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          loan_id: string;
          user_id?: string;
          account_id: string;
          amount: number;
          disbursement_date: string;
          notes?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          loan_id?: string;
          user_id?: string;
          account_id?: string;
          amount?: number;
          disbursement_date?: string;
          notes?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'fk_loan_disbursements_loan_ownership';
            columns: ['loan_id', 'user_id'];
            referencedRelation: 'loans';
            referencedColumns: ['id', 'user_id'];
          },
          {
            foreignKeyName: 'fk_loan_disbursements_account_ownership';
            columns: ['account_id', 'user_id'];
            referencedRelation: 'accounts';
            referencedColumns: ['id', 'user_id'];
          },
        ];
      };

      loan_repayments: {
        Row: {
          id: string;
          loan_id: string;
          user_id: string;
          account_id: string;
          principal_amount: number;
          interest_amount: number;
          repayment_date: string;
          notes: string | null;
          interest_transaction_id: string | null;
          reversal_interest_transaction_id: string | null;
          is_reversed: boolean;
          reversed_at: string | null;
          reversal_reason: string | null;
          idempotency_key: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          loan_id: string;
          user_id?: string;
          account_id: string;
          principal_amount?: number;
          interest_amount?: number;
          repayment_date: string;
          notes?: string | null;
          interest_transaction_id?: string | null;
          reversal_interest_transaction_id?: string | null;
          is_reversed?: boolean;
          reversed_at?: string | null;
          reversal_reason?: string | null;
          idempotency_key?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          loan_id?: string;
          user_id?: string;
          account_id?: string;
          principal_amount?: number;
          interest_amount?: number;
          repayment_date?: string;
          notes?: string | null;
          interest_transaction_id?: string | null;
          reversal_interest_transaction_id?: string | null;
          is_reversed?: boolean;
          reversed_at?: string | null;
          reversal_reason?: string | null;
          idempotency_key?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'fk_loan_repayments_loan_ownership';
            columns: ['loan_id', 'user_id'];
            referencedRelation: 'loans';
            referencedColumns: ['id', 'user_id'];
          },
          {
            foreignKeyName: 'fk_loan_repayments_account_ownership';
            columns: ['account_id', 'user_id'];
            referencedRelation: 'accounts';
            referencedColumns: ['id', 'user_id'];
          },
        ];
      };

      loan_principal_movements: {
        Row: {
          id: string;
          loan_id: string;
          user_id: string;
          account_id: string;
          movement_type: LoanPrincipalMovementType;
          direction: LoanPrincipalMovementDirection;
          amount: number;
          movement_date: string;
          repayment_id: string | null;
          notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          loan_id: string;
          user_id?: string;
          account_id: string;
          movement_type: LoanPrincipalMovementType;
          direction: LoanPrincipalMovementDirection;
          amount: number;
          movement_date: string;
          repayment_id?: string | null;
          notes?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          loan_id?: string;
          user_id?: string;
          account_id?: string;
          movement_type?: LoanPrincipalMovementType;
          direction?: LoanPrincipalMovementDirection;
          amount?: number;
          movement_date?: string;
          repayment_id?: string | null;
          notes?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'fk_loan_pm_loan_ownership';
            columns: ['loan_id', 'user_id'];
            referencedRelation: 'loans';
            referencedColumns: ['id', 'user_id'];
          },
          {
            foreignKeyName: 'fk_loan_pm_account_ownership';
            columns: ['account_id', 'user_id'];
            referencedRelation: 'accounts';
            referencedColumns: ['id', 'user_id'];
          },
        ];
      };

      loan_repayment_idempotency: {
        Row: {
          id: string;
          user_id: string;
          idempotency_key: string;
          loan_id: string;
          principal_amount: number;
          interest_amount: number;
          repayment_date: string;
          account_id: string;
          request_hash: string;
          repayment_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          idempotency_key: string;
          loan_id: string;
          principal_amount: number;
          interest_amount: number;
          repayment_date: string;
          account_id: string;
          request_hash: string;
          repayment_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          idempotency_key?: string;
          loan_id?: string;
          principal_amount?: number;
          interest_amount?: number;
          repayment_date?: string;
          account_id?: string;
          request_hash?: string;
          repayment_id?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };

      employment_profiles: {
        Row: {
          id: string;
          user_id: string;
          company_name: string;
          designation: string;
          employment_type: string;
          start_date: string;
          end_date: string | null;
          status: EmploymentStatus;
          default_receiving_account_id: string | null;
          currency: string;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          company_name: string;
          designation: string;
          employment_type?: string;
          start_date: string;
          end_date?: string | null;
          status?: EmploymentStatus;
          default_receiving_account_id?: string | null;
          currency?: string;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          company_name?: string;
          designation?: string;
          employment_type?: string;
          start_date?: string;
          end_date?: string | null;
          status?: EmploymentStatus;
          default_receiving_account_id?: string | null;
          currency?: string;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };

      salary_structures: {
        Row: {
          id: string;
          employment_profile_id: string;
          user_id: string;
          effective_from: string;
          effective_to: string | null;
          payday_type: PaydayType;
          payday_day: number;
          weekend_handling: PaydayWeekendHandling;
          receiving_account_id: string | null;
          ctc_annual_paise: number;
          gross_monthly_paise: number;
          net_monthly_paise: number;
          is_active: boolean;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          employment_profile_id: string;
          user_id?: string;
          effective_from: string;
          effective_to?: string | null;
          payday_type?: PaydayType;
          payday_day?: number;
          weekend_handling?: PaydayWeekendHandling;
          receiving_account_id?: string | null;
          ctc_annual_paise?: number;
          gross_monthly_paise?: number;
          net_monthly_paise?: number;
          is_active?: boolean;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          employment_profile_id?: string;
          user_id?: string;
          effective_from?: string;
          effective_to?: string | null;
          payday_type?: PaydayType;
          payday_day?: number;
          weekend_handling?: PaydayWeekendHandling;
          receiving_account_id?: string | null;
          ctc_annual_paise?: number;
          gross_monthly_paise?: number;
          net_monthly_paise?: number;
          is_active?: boolean;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };

      salary_structure_components: {
        Row: {
          id: string;
          salary_structure_id: string;
          user_id: string;
          component_type: SalaryComponentType;
          component_category: SalaryComponentCategory;
          name: string;
          monthly_amount_paise: number;
          is_taxable: boolean;
          display_order: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          salary_structure_id: string;
          user_id?: string;
          component_type: SalaryComponentType;
          component_category: SalaryComponentCategory;
          name: string;
          monthly_amount_paise?: number;
          is_taxable?: boolean;
          display_order?: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          salary_structure_id?: string;
          user_id?: string;
          component_type?: SalaryComponentType;
          component_category?: SalaryComponentCategory;
          name?: string;
          monthly_amount_paise?: number;
          is_taxable?: boolean;
          display_order?: number;
          created_at?: string;
        };
        Relationships: [];
      };

      salary_periods: {
        Row: {
          id: string;
          employment_profile_id: string;
          salary_structure_id: string | null;
          user_id: string;
          period_month: string;
          expected_payday: string;
          actual_payday: string | null;
          receiving_account_id: string | null;
          base_gross_paise: number;
          base_deductions_paise: number;
          base_net_paise: number;
          gross_salary_paise: number;
          total_deductions_paise: number;
          net_salary_paise: number;
          total_paid_paise: number;
          outstanding_paise: number;
          status: SalaryPeriodStatus;
          is_overridden: boolean;
          override_reason: string | null;
          skip_reason: string | null;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          employment_profile_id: string;
          salary_structure_id?: string | null;
          user_id?: string;
          period_month: string;
          expected_payday: string;
          actual_payday?: string | null;
          receiving_account_id?: string | null;
          base_gross_paise?: number;
          base_deductions_paise?: number;
          base_net_paise?: number;
          gross_salary_paise?: number;
          total_deductions_paise?: number;
          net_salary_paise?: number;
          total_paid_paise?: number;
          status?: SalaryPeriodStatus;
          is_overridden?: boolean;
          override_reason?: string | null;
          skip_reason?: string | null;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          employment_profile_id?: string;
          salary_structure_id?: string | null;
          user_id?: string;
          period_month?: string;
          expected_payday?: string;
          actual_payday?: string | null;
          receiving_account_id?: string | null;
          base_gross_paise?: number;
          base_deductions_paise?: number;
          base_net_paise?: number;
          gross_salary_paise?: number;
          total_deductions_paise?: number;
          net_salary_paise?: number;
          total_paid_paise?: number;
          status?: SalaryPeriodStatus;
          is_overridden?: boolean;
          override_reason?: string | null;
          skip_reason?: string | null;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };

      salary_period_components: {
        Row: {
          id: string;
          salary_period_id: string;
          user_id: string;
          component_type: SalaryComponentType;
          component_category: SalaryComponentCategory;
          name: string;
          original_amount_paise: number;
          effective_amount_paise: number;
          is_overridden: boolean;
          override_reason: string | null;
          display_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          salary_period_id: string;
          user_id?: string;
          component_type: SalaryComponentType;
          component_category: SalaryComponentCategory;
          name: string;
          original_amount_paise?: number;
          effective_amount_paise?: number;
          is_overridden?: boolean;
          override_reason?: string | null;
          display_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          salary_period_id?: string;
          user_id?: string;
          component_type?: SalaryComponentType;
          component_category?: SalaryComponentCategory;
          name?: string;
          original_amount_paise?: number;
          effective_amount_paise?: number;
          is_overridden?: boolean;
          override_reason?: string | null;
          display_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };

      salary_adjustments: {
        Row: {
          id: string;
          salary_period_id: string;
          user_id: string;
          component_id: string | null;
          component_name: string;
          previous_amount_paise: number;
          new_amount_paise: number;
          adjustment_reason: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          salary_period_id: string;
          user_id?: string;
          component_id?: string | null;
          component_name: string;
          previous_amount_paise: number;
          new_amount_paise: number;
          adjustment_reason: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          salary_period_id?: string;
          user_id?: string;
          component_id?: string | null;
          component_name?: string;
          previous_amount_paise?: number;
          new_amount_paise?: number;
          adjustment_reason?: string;
          created_at?: string;
        };
        Relationships: [];
      };

      salary_payments: {
        Row: {
          id: string;
          salary_period_id: string;
          user_id: string;
          account_id: string;
          transaction_id: string;
          amount_paise: number;
          payment_date: string;
          payment_method: string;
          is_reversed: boolean;
          reversal_reason: string | null;
          reversal_payment_id: string | null;
          reversal_transaction_id: string | null;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          salary_period_id: string;
          user_id?: string;
          account_id: string;
          transaction_id: string;
          amount_paise: number;
          payment_date: string;
          payment_method?: string;
          is_reversed?: boolean;
          reversal_reason?: string | null;
          reversal_payment_id?: string | null;
          reversal_transaction_id?: string | null;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          salary_period_id?: string;
          user_id?: string;
          account_id?: string;
          transaction_id?: string;
          amount_paise?: number;
          payment_date?: string;
          payment_method?: string;
          is_reversed?: boolean;
          reversal_reason?: string | null;
          reversal_payment_id?: string | null;
          reversal_transaction_id?: string | null;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };

      salary_payment_idempotency: {
        Row: {
          id: string;
          user_id: string;
          idempotency_key: string;
          salary_period_id: string;
          account_id: string;
          amount_paise: number;
          request_hash: string;
          response_payload: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          idempotency_key: string;
          salary_period_id: string;
          account_id: string;
          amount_paise: number;
          request_hash: string;
          response_payload?: Json | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          idempotency_key?: string;
          salary_period_id?: string;
          account_id?: string;
          amount_paise?: number;
          request_hash?: string;
          response_payload?: Json | null;
          created_at?: string;
        };
        Relationships: [];
      };

      salary_bonuses: {
        Row: {
          id: string;
          employment_profile_id: string;
          user_id: string;
          salary_period_id: string | null;
          bonus_type: BonusType;
          title: string;
          amount_paise: number;
          expected_date: string;
          actual_payment_date: string | null;
          status: BonusStatus;
          receiving_account_id: string | null;
          transaction_id: string | null;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          employment_profile_id: string;
          user_id?: string;
          salary_period_id?: string | null;
          bonus_type: BonusType;
          title: string;
          amount_paise: number;
          expected_date: string;
          actual_payment_date?: string | null;
          status?: BonusStatus;
          receiving_account_id?: string | null;
          transaction_id?: string | null;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          employment_profile_id?: string;
          user_id?: string;
          salary_period_id?: string | null;
          bonus_type?: BonusType;
          title?: string;
          amount_paise?: number;
          expected_date?: string;
          actual_payment_date?: string | null;
          status?: BonusStatus;
          receiving_account_id?: string | null;
          transaction_id?: string | null;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };

      epf_accounts: {
        Row: {
          id: string;
          user_id: string;
          employment_profile_id: string | null;
          uan: string | null;
          epf_number: string | null;
          establishment_name: string;
          opening_employee_balance_paise: number;
          opening_employer_balance_paise: number;
          opening_balance_date: string;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          employment_profile_id?: string | null;
          uan?: string | null;
          epf_number?: string | null;
          establishment_name: string;
          opening_employee_balance_paise?: number;
          opening_employer_balance_paise?: number;
          opening_balance_date?: string;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          employment_profile_id?: string | null;
          uan?: string | null;
          epf_number?: string | null;
          establishment_name?: string;
          opening_employee_balance_paise?: number;
          opening_employer_balance_paise?: number;
          opening_balance_date?: string;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };

      epf_contributions: {
        Row: {
          id: string;
          epf_account_id: string;
          salary_period_id: string | null;
          user_id: string;
          contribution_month: string;
          employee_share_paise: number;
          employer_share_paise: number;
          vpf_share_paise: number;
          eps_share_paise: number;
          total_contribution_paise: number;
          deposit_date: string | null;
          status: EpfContributionStatus;
          verified_at: string | null;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          epf_account_id: string;
          salary_period_id?: string | null;
          user_id?: string;
          contribution_month: string;
          employee_share_paise?: number;
          employer_share_paise?: number;
          vpf_share_paise?: number;
          eps_share_paise?: number;
          deposit_date?: string | null;
          status?: EpfContributionStatus;
          verified_at?: string | null;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          epf_account_id?: string;
          salary_period_id?: string | null;
          user_id?: string;
          contribution_month?: string;
          employee_share_paise?: number;
          employer_share_paise?: number;
          vpf_share_paise?: number;
          eps_share_paise?: number;
          deposit_date?: string | null;
          status?: EpfContributionStatus;
          verified_at?: string | null;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };

      epf_withdrawals: {
        Row: {
          id: string;
          epf_account_id: string;
          user_id: string;
          withdrawal_date: string;
          amount_paise: number;
          purpose: string;
          status: EpfWithdrawalStatus;
          credited_to_account_id: string | null;
          transaction_id: string | null;
          notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          epf_account_id: string;
          user_id?: string;
          withdrawal_date: string;
          amount_paise: number;
          purpose: string;
          status?: EpfWithdrawalStatus;
          credited_to_account_id?: string | null;
          transaction_id?: string | null;
          notes?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          epf_account_id?: string;
          user_id?: string;
          withdrawal_date?: string;
          amount_paise?: number;
          purpose?: string;
          status?: EpfWithdrawalStatus;
          credited_to_account_id?: string | null;
          transaction_id?: string | null;
          notes?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };

      epf_interest: {
        Row: {
          id: string;
          epf_account_id: string;
          user_id: string;
          financial_year: string;
          interest_rate_percent: number;
          employee_interest_paise: number;
          employer_interest_paise: number;
          credit_date: string;
          notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          epf_account_id: string;
          user_id?: string;
          financial_year: string;
          interest_rate_percent: number;
          employee_interest_paise?: number;
          employer_interest_paise?: number;
          credit_date: string;
          notes?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          epf_account_id?: string;
          user_id?: string;
          financial_year?: string;
          interest_rate_percent?: number;
          employee_interest_paise?: number;
          employer_interest_paise?: number;
          credit_date?: string;
          notes?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };  
    };

    Views: {
      account_balances: {
        Row: {
          account_id: string;
          user_id: string;
          account_name: string;
          account_type: AccountType;
          currency: string;
          is_active: boolean;
          opening_balance: number;
          current_balance: string;
          total_income: string;
          total_expense: string;
          total_outgoing_transfers: string;
          total_incoming_transfers: string;
          institution: string | null;
          notes: string | null;
          credit_limit: number | null;
          has_activity: boolean;
          transaction_count: number;
          created_at: string;
          updated_at: string;
        };
        Relationships: [
          {
            foreignKeyName: 'account_balances_account_id_fkey';
            columns: ['account_id'];
            referencedRelation: 'accounts';
            referencedColumns: ['id'];
          },
        ];
      };
      net_worth_summary: {
        Row: {
          user_id: string;
          total_assets: string;
          total_liabilities: string;
          net_worth: string;
          active_accounts_count: number;
        };
        Relationships: [];
      };
        loan_summaries: {
        Row: {
          loan_id: string;
          user_id: string;
          contact_id: string;
          contact_name: string;
          contact_email: string | null;
          contact_phone: string | null;
          type: LoanType;
          principal_amount: number;
          interest_type: LoanInterestType;
          interest_rate: number;
          interest_period: LoanInterestPeriod;
          fixed_interest_amount: number;
          start_date: string;
          due_date: string | null;
          status: LoanStatus;
          notes: string | null;
          created_at: string;
          updated_at: string;
          disbursed_principal: number;
          undisbursed_principal: number;
          total_repaid_principal: number;
          outstanding_principal: number;
          total_interest_paid: number;
          effective_repayment_count: number;
          is_disbursed: boolean;
          is_overdue: boolean;
        };
        Relationships: [];
      };
      savings_goal_summaries: {
        Row: {
          goal_id: string;
          user_id: string;
          total_contributions_paise: string | number;
          total_withdrawals_paise: string | number;
          saved_amount_paise: string | number;
          contribution_count: number | string;
          withdrawal_count: number | string;
          total_entries_count: number | string;
          earliest_entry_date: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'savings_goal_summaries_goal_id_fkey';
            columns: ['goal_id'];
            referencedRelation: 'savings_goals';
            referencedColumns: ['id'];
          },
        ];
      };
      savings_goal_monthly_totals: {
        Row: {
          user_id: string;
          goal_id: string;
          month_key: string;
          contributions_paise: string | number;
          withdrawals_paise: string | number;
          entry_count: number | string;
        };
        Relationships: [
          {
            foreignKeyName: 'savings_goal_monthly_totals_goal_id_fkey';
            columns: ['goal_id'];
            referencedRelation: 'savings_goals';
            referencedColumns: ['id'];
          },
        ];
      };
      subscription_payment_summaries: {
        Row: {
          subscription_id: string;
          user_id: string;
          total_paid_paise: string | number;
          payment_count: number | string;
          last_paid_date: string | null;
          last_billing_period_date: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'subscription_payment_summaries_subscription_id_fkey';
            columns: ['subscription_id'];
            referencedRelation: 'subscriptions';
            referencedColumns: ['id'];
          },
        ];
      };
         epf_account_summaries: {
        Row: {
          epf_account_id: string;
          user_id: string;
          employment_profile_id: string | null;
          establishment_name: string;
          uan: string | null;
          epf_number: string | null;
          opening_employee_balance_paise: number;
          opening_employer_balance_paise: number;
          opening_balance_date: string;
          is_active: boolean;
          total_employee_contributions_paise: number;
          total_employer_contributions_paise: number;
          total_vpf_contributions_paise: number;
          total_eps_contributions_paise: number;
          verified_employee_contributions_paise: number;
          verified_employer_contributions_paise: number;
          total_employee_interest_paise: number;
          total_employer_interest_paise: number;
          total_withdrawals_paise: number;
          estimated_employee_balance_paise: number;
          estimated_employer_balance_paise: number;
          total_current_balance_paise: number;
          verified_current_balance_paise: number;
        };
        Relationships: [];
      };

      salary_period_summaries: {
        Row: {
          salary_period_id: string;
          employment_profile_id: string;
          salary_structure_id: string | null;
          user_id: string;
          period_month: string;
          expected_payday: string;
          actual_payday: string | null;
          receiving_account_id: string | null;
          receiving_account_name: string | null;
          company_name: string;
          designation: string;
          base_gross_paise: number;
          base_deductions_paise: number;
          base_net_paise: number;
          gross_salary_paise: number;
          total_deductions_paise: number;
          net_salary_paise: number;
          total_paid_paise: number;
          outstanding_paise: number;
          status: SalaryPeriodStatus;
          is_overridden: boolean;
          override_reason: string | null;
          skip_reason: string | null;
          notes: string | null;
          created_at: string;
          updated_at: string;
          is_overdue: boolean;
          payment_count: number;
        };
        Relationships: [];
      };
    };

    Functions: {
      init_default_categories: {
        Args: Record<PropertyKey, never>;
        Returns: void;
      };
      complete_onboarding: {
        Args: {
          p_goal_keys?: string[];
        };
        Returns: void;
      };
        rpc_create_loan: {
        Args: {
          p_contact_id: string;
          p_type: string;
          p_principal_amount: number;
          p_interest_type?: string;
          p_interest_rate?: number;
          p_interest_period?: string;
          p_fixed_interest_amount?: number;
          p_start_date?: string;
          p_due_date?: string | null;
          p_account_id?: string | null;
          p_disburse_now?: boolean;
          p_notes?: string | null;
        };
        Returns: Json;
      };
      rpc_disburse_loan: {
        Args: {
          p_loan_id: string;
          p_account_id: string;
          p_disbursement_date?: string;
          p_notes?: string | null;
        };
        Returns: Json;
      };
      rpc_record_loan_repayment: {
        Args: {
          p_loan_id: string;
          p_principal_amount: number;
          p_interest_amount: number;
          p_repayment_date: string;
          p_account_id: string;
          p_notes?: string | null;
          p_idempotency_key?: string | null;
        };
        Returns: Json;
      };
      rpc_reverse_loan_repayment: {
        Args: {
          p_repayment_id: string;
          p_reason?: string;
        };
        Returns: Json;
      };
      rpc_delete_loan: {
        Args: {
          p_loan_id: string;
        };
        Returns: Json;
      };
      rpc_update_loan_metadata: {
        Args: {
          p_loan_id: string;
          p_due_date?: string | null;
          p_notes?: string | null;
        };
        Returns: Json;
      };
      rpc_create_employment_profile: {
        Args: {
          p_company_name: string;
          p_designation: string;
          p_employment_type: string;
          p_start_date: string;
          p_end_date?: string | null;
          p_receiving_account_id?: string | null;
          p_payday_type: PaydayType;
          p_payday_day: number;
          p_weekend_handling: PaydayWeekendHandling;
          p_ctc_annual_paise: number;
          p_components: Json;
          p_epf_establishment_name?: string | null;
          p_epf_uan?: string | null;
          p_epf_number?: string | null;
          p_notes?: string | null;
        };
        Returns: Json;
      };
      rpc_revise_salary_structure: {
        Args: {
          p_profile_id: string;
          p_effective_from: string;
          p_payday_type: PaydayType;
          p_payday_day: number;
          p_weekend_handling: PaydayWeekendHandling;
          p_receiving_account_id?: string | null;
          p_ctc_annual_paise: number;
          p_components: Json;
          p_notes?: string | null;
        };
        Returns: Json;
      };
      rpc_generate_salary_period: {
        Args: {
          p_profile_id: string;
          p_period_month: string;
        };
        Returns: Json;
      };
      rpc_override_salary_period: {
        Args: {
          p_period_id: string;
          p_components: Json;
          p_reason: string;
        };
        Returns: Json;
      };
      rpc_record_salary_payment: {
        Args: {
          p_period_id: string;
          p_account_id: string;
          p_amount_paise: number;
          p_payment_date: string;
          p_payment_method?: string;
          p_idempotency_key?: string | null;
          p_notes?: string | null;
        };
        Returns: Json;
      };
      rpc_reverse_salary_payment: {
        Args: {
          p_payment_id: string;
          p_reason: string;
        };
        Returns: Json;
      };
      rpc_skip_salary_period: {
        Args: {
          p_period_id: string;
          p_reason: string;
        };
        Returns: Json;
      };
      rpc_record_bonus_payment: {
        Args: {
          p_bonus_id: string;
          p_account_id: string;
          p_payment_date: string;
          p_notes?: string | null;
        };
        Returns: Json;
      };
      rpc_record_epf_contribution: {
        Args: {
          p_epf_account_id: string;
          p_month: string;
          p_employee_share_paise: number;
          p_employer_share_paise: number;
          p_vpf_share_paise?: number;
          p_eps_share_paise?: number;
          p_deposit_date?: string | null;
          p_status: EpfContributionStatus;
          p_notes?: string | null;
        };
        Returns: Json;
      };
      rpc_record_epf_withdrawal: {
        Args: {
          p_epf_account_id: string;
          p_withdrawal_date: string;
          p_amount_paise: number;
          p_purpose: string;
          p_credited_to_account_id?: string | null;
          p_notes?: string | null;
        };
        Returns: Json;
      };
    };

    Enums: Record<string, never>;
  };
}

export type Profile = Database['public']['Tables']['profiles']['Row'];
export type ProfileInsert = Database['public']['Tables']['profiles']['Insert'];
export type ProfileUpdate = Database['public']['Tables']['profiles']['Update'];
export type UserFinancialGoal = Database['public']['Tables']['user_financial_goals']['Row'];
export type UserFinancialGoalInsert = Database['public']['Tables']['user_financial_goals']['Insert'];


export type AccountBalance = Database['public']['Views']['account_balances']['Row'];
export type NetWorthSummary = Database['public']['Views']['net_worth_summary']['Row'];
export type Account = Database['public']['Tables']['accounts']['Row'];
export type AccountInsert = Database['public']['Tables']['accounts']['Insert'];
export type AccountUpdate = Database['public']['Tables']['accounts']['Update'];
export type Transaction = Database['public']['Tables']['transactions']['Row'];
export type TransactionInsert = Database['public']['Tables']['transactions']['Insert'];
export type TransactionUpdate = Database['public']['Tables']['transactions']['Update'];
export type Category = Database['public']['Tables']['categories']['Row'];
export type CategoryInsert = Database['public']['Tables']['categories']['Insert'];
export type CategoryUpdate = Database['public']['Tables']['categories']['Update'];
export type Budget = Database['public']['Tables']['budgets']['Row'];
export type BudgetInsert = Database['public']['Tables']['budgets']['Insert'];
export type BudgetUpdate = Database['public']['Tables']['budgets']['Update'];
export type Transfer = Database['public']['Tables']['transfers']['Row'];
export type TransferInsert = Database['public']['Tables']['transfers']['Insert'];
export type TransferUpdate = Database['public']['Tables']['transfers']['Update'];
export type SavingsGoal = Database['public']['Tables']['savings_goals']['Row'];
export type SavingsGoalInsert = Database['public']['Tables']['savings_goals']['Insert'];
export type SavingsGoalUpdate = Database['public']['Tables']['savings_goals']['Update'];
export type SavingsGoalEntry = Database['public']['Tables']['savings_goal_entries']['Row'];
export type SavingsGoalEntryInsert = Database['public']['Tables']['savings_goal_entries']['Insert'];
export type SavingsGoalEntryUpdate = Database['public']['Tables']['savings_goal_entries']['Update'];
export type SavingsGoalSummary = Database['public']['Views']['savings_goal_summaries']['Row'];
export type SavingsGoalMonthlyTotal = Database['public']['Views']['savings_goal_monthly_totals']['Row'];
export type Subscription = Database['public']['Tables']['subscriptions']['Row'];
export type SubscriptionInsert = Database['public']['Tables']['subscriptions']['Insert'];
export type SubscriptionUpdate = Database['public']['Tables']['subscriptions']['Update'];
export type SubscriptionPayment = Database['public']['Tables']['subscription_payments']['Row'];
export type SubscriptionPaymentInsert = Database['public']['Tables']['subscription_payments']['Insert'];
export type SubscriptionPaymentUpdate = Database['public']['Tables']['subscription_payments']['Update'];
export type SubscriptionPaymentSummary = Database['public']['Views']['subscription_payment_summaries']['Row'];

export type LoanContact = Database['public']['Tables']['loan_contacts']['Row'];
export type LoanContactInsert = Database['public']['Tables']['loan_contacts']['Insert'];
export type LoanContactUpdate = Database['public']['Tables']['loan_contacts']['Update'];

export type Loan = Database['public']['Tables']['loans']['Row'];
export type LoanInsert = Database['public']['Tables']['loans']['Insert'];
export type LoanUpdate = Database['public']['Tables']['loans']['Update'];

export type LoanDisbursement = Database['public']['Tables']['loan_disbursements']['Row'];
export type LoanDisbursementInsert = Database['public']['Tables']['loan_disbursements']['Insert'];
export type LoanDisbursementUpdate = Database['public']['Tables']['loan_disbursements']['Update'];

export type LoanRepayment = Database['public']['Tables']['loan_repayments']['Row'];
export type LoanRepaymentInsert = Database['public']['Tables']['loan_repayments']['Insert'];
export type LoanRepaymentUpdate = Database['public']['Tables']['loan_repayments']['Update'];

export type LoanPrincipalMovement = Database['public']['Tables']['loan_principal_movements']['Row'];
export type LoanPrincipalMovementInsert = Database['public']['Tables']['loan_principal_movements']['Insert'];
export type LoanPrincipalMovementUpdate = Database['public']['Tables']['loan_principal_movements']['Update'];

export type LoanRepaymentIdempotency = Database['public']['Tables']['loan_repayment_idempotency']['Row'];
export type LoanRepaymentIdempotencyInsert = Database['public']['Tables']['loan_repayment_idempotency']['Insert'];

export type LoanSummary = Database['public']['Views']['loan_summaries']['Row'];

export type EmploymentProfile = Database['public']['Tables']['employment_profiles']['Row'];
export type EmploymentProfileInsert = Database['public']['Tables']['employment_profiles']['Insert'];
export type EmploymentProfileUpdate = Database['public']['Tables']['employment_profiles']['Update'];

export type SalaryStructure = Database['public']['Tables']['salary_structures']['Row'];
export type SalaryStructureInsert = Database['public']['Tables']['salary_structures']['Insert'];
export type SalaryStructureUpdate = Database['public']['Tables']['salary_structures']['Update'];

export type SalaryStructureComponent = Database['public']['Tables']['salary_structure_components']['Row'];
export type SalaryStructureComponentInsert = Database['public']['Tables']['salary_structure_components']['Insert'];
export type SalaryStructureComponentUpdate = Database['public']['Tables']['salary_structure_components']['Update'];

export type SalaryPeriod = Database['public']['Tables']['salary_periods']['Row'];
export type SalaryPeriodInsert = Database['public']['Tables']['salary_periods']['Insert'];
export type SalaryPeriodUpdate = Database['public']['Tables']['salary_periods']['Update'];

export type SalaryPeriodComponent = Database['public']['Tables']['salary_period_components']['Row'];
export type SalaryPeriodComponentInsert = Database['public']['Tables']['salary_period_components']['Insert'];
export type SalaryPeriodComponentUpdate = Database['public']['Tables']['salary_period_components']['Update'];

export type SalaryAdjustment = Database['public']['Tables']['salary_adjustments']['Row'];
export type SalaryAdjustmentInsert = Database['public']['Tables']['salary_adjustments']['Insert'];

export type SalaryPayment = Database['public']['Tables']['salary_payments']['Row'];
export type SalaryPaymentInsert = Database['public']['Tables']['salary_payments']['Insert'];

export type SalaryPaymentIdempotency = Database['public']['Tables']['salary_payment_idempotency']['Row'];
export type SalaryPaymentIdempotencyInsert = Database['public']['Tables']['salary_payment_idempotency']['Insert'];

export type SalaryBonus = Database['public']['Tables']['salary_bonuses']['Row'];
export type SalaryBonusInsert = Database['public']['Tables']['salary_bonuses']['Insert'];
export type SalaryBonusUpdate = Database['public']['Tables']['salary_bonuses']['Update'];

export type EpfAccount = Database['public']['Tables']['epf_accounts']['Row'];
export type EpfAccountInsert = Database['public']['Tables']['epf_accounts']['Insert'];
export type EpfAccountUpdate = Database['public']['Tables']['epf_accounts']['Update'];

export type EpfContribution = Database['public']['Tables']['epf_contributions']['Row'];
export type EpfContributionInsert = Database['public']['Tables']['epf_contributions']['Insert'];
export type EpfContributionUpdate = Database['public']['Tables']['epf_contributions']['Update'];

export type EpfWithdrawal = Database['public']['Tables']['epf_withdrawals']['Row'];
export type EpfWithdrawalInsert = Database['public']['Tables']['epf_withdrawals']['Insert'];

export type EpfInterest = Database['public']['Tables']['epf_interest']['Row'];
export type EpfInterestInsert = Database['public']['Tables']['epf_interest']['Insert'];

export type EpfAccountSummary = Database['public']['Views']['epf_account_summaries']['Row'];
export type SalaryPeriodSummary = Database['public']['Views']['salary_period_summaries']['Row'];
