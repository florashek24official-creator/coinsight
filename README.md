# Coinsight

**A personal finance manager built to make money easier to understand and manage.**

[**Live Link → coinsight.itsshekinah.in**](https://coinsight.itsshekinah.in)

Coinsight is a personal finance management application that helps users track transactions, manage accounts, plan budgets, monitor savings goals, manage financial commitments, and understand their financial position through analytics and AI-powered assistance.

## Features

### Financial Management
- **Dashboard** — View financial summaries, account balances, income, expenses, and financial activity.
- **Accounts** — Manage bank accounts, cash, savings, and other financial accounts.
- **Transactions** — Record, search, filter, and manage income and expenses.
- **Transfers** — Track money movement between accounts.
- **Categories** — Organize transactions using customizable categories.

### Financial Planning
- **Budgets** — Set spending limits and monitor budget performance.
- **Savings Goals** — Create savings targets and track progress.
- **Subscriptions** — Monitor recurring subscriptions and upcoming payments.
- **Loans & Debts** — Track outstanding balances, repayments, and interest.
- **Employment & Benefits** — Manage employment details, salary structures, salary payments, deductions, and EPF information.

### Financial Insights
- **Cash Flow Analytics** — Understand income, expenses, cash movement, and financial trends.
- **Financial Reports** — Review financial activity across different periods.
- **AI Transaction Entry** — Extract transaction details using AI-assisted input.
- **Voice Transaction Entry** — Capture transaction details through voice input.

### AI-Powered Assistance
- **AI Product Assistant** — Get explanations of Coinsight features, workflows, and financial terminology, with contextual navigation guidance.
- **Personal Finance Intelligence Assistant** — Ask questions about your own financial data, including spending, budgets, savings goals, accounts, debts, salary, and cash flow.

AI responses are grounded in available application data. Financial calculations are handled by application logic rather than relying on the language model to calculate monetary totals.

## Technology Stack

| Area | Technologies |
|---|---|
| Frontend | Next.js, React, TypeScript |
| Styling | Tailwind CSS v4, shadcn/ui |
| Backend | Next.js App Router, Server Actions, API Routes |
| Database | Supabase PostgreSQL |
| Authentication | Supabase Auth, Supabase SSR |
| AI Integration | Groq API, OpenAI-compatible SDK |
| AI Models | GPT-OSS-20B, Whisper |
| Validation | Zod |
| State Management | Redux Toolkit |
| Deployment | Vercel |

## Architecture

Coinsight uses a modular application architecture:

- **Frontend:** Next.js App Router with reusable React components.
- **Backend:** Server Actions and API routes for application workflows.
- **Database:** Supabase PostgreSQL with migrations, Row Level Security, and controlled database functions.
- **Authentication:** Supabase Auth with server-side session handling.
- **AI:** Groq-powered assistance through authenticated server-side endpoints.
- **Financial calculations:** Deterministic application-side calculations using integer paise and BigInt where appropriate.

Financial data access is scoped to the authenticated user. AI assistants do not receive unrestricted database access.

## Getting Started

### Prerequisites

- Node.js (LTS recommended)
- npm
- A Supabase project
- A Groq API key for AI features

### Installation

Clone the repository:

```bash
git clone <your-repository-url>
cd coinsight
```

Install dependencies:

```bash
npm install
```

Create a `.env.local` file in the project root:

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key

GROQ_API_KEY=your_groq_api_key
```

Use the environment variable names expected by the current application configuration. Never expose server-side API keys through `NEXT_PUBLIC_` variables.

### Database Setup

1. Create a Supabase project.
2. Configure the Supabase URL and public key.
3. Review the SQL migration files in the project.
4. Apply the required migrations through the Supabase SQL Editor in the correct order.
5. Verify authentication, database policies, and required database functions.

Do not apply migrations blindly to an existing database. Review schema dependencies and migration order first.

### Run Locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Production Build

```bash
npm run build
```

## Project Structure

The application follows a modular Next.js structure. Exact folder names may evolve as the project develops.

```text
coinsight/
├── app/
│   ├── (auth)/
│   ├── (dashboard)/
│   ├── api/
│   └── ...
├── components/
├── lib/
│   ├── supabase/
│   ├── ai/
│   ├── calculations/
│   └── ...
├── store/
├── types/
├── supabase/
│   └── migrations/
├── public/
├── .env.local
└── package.json
```

## Financial Data Principles

Coinsight is designed around financial consistency and clear reporting:

- Monetary values are represented using integer paise to avoid floating-point precision errors.
- Internal transfers are not treated as consolidated income or expenses.
- Pending and reversed transactions are handled separately from confirmed transactions.
- Credit card purchases and bill payments must not be double-counted as expenses.
- Loan principal repayments are distinguished from interest expenses.
- Expected payments are not treated as completed transactions.
- Salary schedules are distinguished from confirmed salary payments.
- Financial summaries should reconcile with the underlying account and transaction records.

## AI Assistant Principles

- AI requests are processed through authenticated server-side endpoints.
- Personal financial data is retrieved through authorized application functions.
- The language model does not execute arbitrary SQL or directly modify financial records.
- Monetary calculations are performed by deterministic application logic.
- Responses should distinguish confirmed records from expected or scheduled activity.
- User financial data must remain isolated between accounts.

## Security

- Supabase Row Level Security protects user-specific financial data.
- Authentication is validated on server-side requests.
- Sensitive API keys remain server-side.
- Financial mutations are handled through controlled application workflows.
- AI assistants operate within defined permissions and data-access boundaries.

## Deployment

Coinsight is deployed at:

**https://coinsight.itsshekinah.in**

The application can be deployed using Vercel with the required environment variables and Supabase configuration.

## License

This project is currently maintained as a personal software project. Add a license file if you intend to distribute it under an open-source license.
