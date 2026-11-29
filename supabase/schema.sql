-- Prospecção Start — banco de dados
-- Cole tudo isto no Supabase: SQL Editor → New query → Run.

create table if not exists public.leads (
  id text primary key default gen_random_uuid()::text,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create table if not exists public.clientes (
  id text primary key default gen_random_uuid()::text,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create table if not exists public.pagamentos (
  id text primary key default gen_random_uuid()::text,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Segurança: só quem está logado (usuárias criadas pela Naomi) lê e escreve.
alter table public.leads enable row level security;
alter table public.clientes enable row level security;
alter table public.pagamentos enable row level security;

drop policy if exists "equipe" on public.leads;
drop policy if exists "equipe" on public.clientes;
drop policy if exists "equipe" on public.pagamentos;
create policy "equipe" on public.leads for all to authenticated using (true) with check (true);
create policy "equipe" on public.clientes for all to authenticated using (true) with check (true);
create policy "equipe" on public.pagamentos for all to authenticated using (true) with check (true);

-- Atualização em tempo real entre os aparelhos.
alter publication supabase_realtime add table public.leads, public.clientes, public.pagamentos;
