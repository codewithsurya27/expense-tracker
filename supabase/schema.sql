-- Run this once in Supabase: SQL Editor -> New query -> paste -> Run.
-- Every table holds only the signed-in user's rows (Row Level Security).

create table if not exists public.categories (
  id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  icon text not null,
  color text not null,
  type text not null check (type in ('expense', 'income')),
  sort_order int not null default 0,
  is_archived boolean not null default false,
  created_at timestamptz not null,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, id)
);

create table if not exists public.expenses (
  id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  amount_minor bigint not null,
  currency text not null default 'INR',
  category_id uuid not null,
  note text default '',
  local_date date not null,
  occurred_at timestamptz not null,
  payment_method text not null default 'cash',
  recurring_id uuid,
  created_at timestamptz not null,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, id)
);

create table if not exists public.budgets (
  id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid,
  period text not null default 'monthly',
  amount_minor bigint not null,
  currency text not null default 'INR',
  start_month text not null,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, id)
);

create table if not exists public.recurring_rules (
  id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  amount_minor bigint not null,
  currency text not null default 'INR',
  category_id uuid not null,
  note text default '',
  payment_method text not null default 'cash',
  frequency text not null check (frequency in ('daily', 'weekly', 'monthly', 'yearly')),
  next_run_date date not null,
  end_date date,
  is_active boolean not null default true,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (user_id, id)
);

-- Only the owner can read or write their rows.
alter table public.categories enable row level security;
alter table public.expenses enable row level security;
alter table public.budgets enable row level security;
alter table public.recurring_rules enable row level security;

create policy "own categories" on public.categories for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own expenses" on public.expenses for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own budgets" on public.budgets for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own recurring" on public.recurring_rules for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create index if not exists idx_expenses_user_updated on public.expenses(user_id, updated_at);
create index if not exists idx_categories_user_updated on public.categories(user_id, updated_at);
create index if not exists idx_budgets_user_updated on public.budgets(user_id, updated_at);
create index if not exists idx_recurring_user_updated on public.recurring_rules(user_id, updated_at);
