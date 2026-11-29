-- Prospecção Start — tabelas dentro do projeto Supabase do CriaHub.
-- Tudo com prefixo start_ e trancado: só e-mails da lista start_membros acessam.
-- Não altera nenhuma tabela do CriaHub.

create table if not exists public.start_membros (
  email text primary key
);
alter table public.start_membros enable row level security; -- sem regras: ninguém lê pelo app

create or replace function public.start_is_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.start_membros m where lower(m.email) = lower(auth.jwt() ->> 'email'));
$$;
revoke all on function public.start_is_member() from public;
grant execute on function public.start_is_member() to authenticated;

create table if not exists public.start_leads (
  id text primary key default gen_random_uuid()::text,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create table if not exists public.start_clientes (
  id text primary key default gen_random_uuid()::text,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create table if not exists public.start_pagamentos (
  id text primary key default gen_random_uuid()::text,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.start_leads enable row level security;
alter table public.start_clientes enable row level security;
alter table public.start_pagamentos enable row level security;

drop policy if exists "start_equipe" on public.start_leads;
drop policy if exists "start_equipe" on public.start_clientes;
drop policy if exists "start_equipe" on public.start_pagamentos;
create policy "start_equipe" on public.start_leads for all to authenticated using (public.start_is_member()) with check (public.start_is_member());
create policy "start_equipe" on public.start_clientes for all to authenticated using (public.start_is_member()) with check (public.start_is_member());
create policy "start_equipe" on public.start_pagamentos for all to authenticated using (public.start_is_member()) with check (public.start_is_member());

revoke all on public.start_leads, public.start_clientes, public.start_pagamentos from anon;

do $$ begin
  alter publication supabase_realtime add table public.start_leads, public.start_clientes, public.start_pagamentos;
exception when others then null; end $$;

-- Quem pode entrar (adicione o e-mail da sócia aqui):
insert into public.start_membros (email) values ('naomicristinacontato@gmail.com') on conflict do nothing;
