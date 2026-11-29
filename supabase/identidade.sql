-- Identidade visual: o robô grava logo, cores, fontes, estilo e fotos da marca no lead.
-- Usa a mesma chave do robô (start_config, k = 'robo'), que não fica neste repositório.
create or replace function public.start_set_identity(p_key text, p_id text, p_ident jsonb) returns text
language plpgsql security definer set search_path = public as $$
begin
  if not public.start_check_key(p_key) then raise exception 'chave inválida'; end if;
  if jsonb_typeof(p_ident) <> 'object' or length(p_ident::text) > 4000 then raise exception 'identidade inválida'; end if;
  update public.start_leads
     set data = jsonb_set(data, '{identidade}', coalesce(data->'identidade', '{}'::jsonb) || p_ident || jsonb_build_object('checadoEm', (extract(epoch from now()) * 1000)::bigint)),
         updated_at = now()
   where id = p_id;
  return case when found then 'ok' else 'não achei' end;
end $$;
revoke all on function public.start_set_identity(text, text, jsonb) from public;
grant execute on function public.start_set_identity(text, text, jsonb) to anon, authenticated;

-- Empresas que ainda não têm identidade visual (prévias pedidas primeiro), pro robô completar.
create or replace function public.start_leads_sem_identidade(p_key text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not public.start_check_key(p_key) then raise exception 'chave inválida'; end if;
  return coalesce((select jsonb_agg(x) from (
    select jsonb_build_object('id', id, 'name', data->>'name', 'city', data->>'city', 'ig', data->>'ig', 'site', data->>'site', 'src', data->>'src', 'previa', data->'preview'->>'status') as x
      from public.start_leads
     where coalesce(data->'identidade'->>'checadoEm', '') = ''
       and coalesce(data->>'stage', '') not in ('Fechou', 'Não agora')
     order by (data->'preview'->>'status' = 'pedida') desc nulls last, updated_at desc
     limit 8) t), '[]'::jsonb);
end $$;
revoke all on function public.start_leads_sem_identidade(text) from public;
grant execute on function public.start_leads_sem_identidade(text) to anon, authenticated;
