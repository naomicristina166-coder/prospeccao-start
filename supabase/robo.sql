-- Funções usadas pela busca diária de empresas (tarefa agendada do Claude).
-- Protegidas por uma chave guardada só no banco (tabela start_config, sem acesso pelo app).
-- A chave NÃO fica neste repositório: é inserida direto no SQL Editor do Supabase.

create table if not exists public.start_config (k text primary key, v text not null);
alter table public.start_config enable row level security; -- sem regras: ninguém lê pelo app
revoke all on public.start_config from anon, authenticated;

create or replace function public.start_check_key(p_key text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.start_config where k = 'robo' and v = p_key);
$$;
revoke all on function public.start_check_key(text) from public, anon, authenticated;

create or replace function public.start_recent_leads(p_key text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not public.start_check_key(p_key) then raise exception 'chave inválida'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', data->>'name', 'ig', data->>'ig', 'wa', data->>'wa', 'city', data->>'city')) from public.start_leads), '[]'::jsonb);
end $$;

create or replace function public.start_add_leads(p_key text, p_rows jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not public.start_check_key(p_key) then raise exception 'chave inválida'; end if;
  if jsonb_array_length(p_rows) > 20 then raise exception 'no máximo 20 por vez'; end if;
  insert into public.start_leads (id, data)
    select x->>'id', x - 'id' from jsonb_array_elements(p_rows) x
    where coalesce(x->>'id', '') <> ''
  on conflict (id) do nothing;
  get diagnostics n = row_count;
  return 'ok ' || n;
end $$;

revoke all on function public.start_recent_leads(text) from public;
revoke all on function public.start_add_leads(text, jsonb) from public;
grant execute on function public.start_recent_leads(text) to anon, authenticated;
grant execute on function public.start_add_leads(text, jsonb) to anon, authenticated;
