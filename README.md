# Coinsight

**A personal finance management application to track, manage and understand your money.**

Coinsight brings your financial activities together in one place. Manage accounts, track income and expenses, plan budgets, monitor savings goals and gain insights into your financial habits.
Live Link → coinsight.itsshekinah.in
## Features

- **Dashboard** – Get an overview of your financial position, income, expenses and recent activity.
- **Accounts Management** – Manage bank accounts, savings accounts, cash and credit cards.
- **Transactions** – Record, organize, search and filter income and expenses.
- **Transfers** – Track money movement between your accounts.
- **Categories** – Organize transactions using customizable categories.
- **Budget Management** – Set spending limits and monitor budget utilization.
- **Savings Goals** – Create savings targets and track progress.
- **Subscriptions** – Keep track of recurring payments and subscriptions.
- **Loans & Debts** – Monitor borrowed money, lending and repayment activity.
- **Employment & Benefits** – Manage salary, bonuses, deductions and retirement contributions.
- **Cash Flow Analytics** – Understand income, expenses and changes in cash flow.
- **AI Transaction Entry** – Use natural language to prepare transaction entries.

## Technology Stack

| Category | Technologies |
|---|---|
| Framework | Next.js, React |
| Language | TypeScript |
| Styling | Tailwind CSS |
| UI Components | shadcn/ui |
| Database | Supabase PostgreSQL |
| Authentication | Supabase Auth |
| Backend | Next.js Server Actions, API Routes, Supabase RPC |
| AI Integration | Groq API |
| Version Control | Git |

## Getting Started

### Prerequisites

- Node.js
- npm, pnpm, yarn or bun
- Supabase project
- Groq API key (for AI-powered transaction entry)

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

### Environment Variables

Create a `.env.local` file in the project root:

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
GROQ_API_KEY=your_groq_api_key
```

Add any additional environment variables required by the existing application.

**Security:** Never expose private API keys using `NEXT_PUBLIC_` environment variables or commit `.env.local` to version control.

### Database Setup

1. Create a Supabase project.
2. Configure the required environment variables.
3. Apply the project's database migrations in the required order using the Supabase SQL Editor.
4. Configure authentication and the required Supabase policies.

Refer to the migration files in the repository for the actual database setup requirements.

### Run the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Project Structure

```text
coinsight/
├── public/
├── src/
│   ├── app/
│   ├── components/
│   ├── lib/
│   ├── hooks/
│   ├── services/
│   ├── stores/
│   └── types/
├── supabase/
├── .env.local
├── package.json
└── README.md
```

*The structure above is illustrative. Adjust it to match the actual repository.*

## Development

Start the development server:

```bash
npm run dev
```

Run TypeScript checks:

```bash
npx tsc --noEmit
```

Run linting:

```bash
npm run lint
```

Create a production build:

```bash
npm run build
```

## Deployment

Coinsight can be deployed on platforms that support Next.js, such as [Vercel](https://vercel.com/).

Configure the required environment variables and ensure the Supabase database is migrated before deployment.

## License

Add the appropriate license information before distributing this project.