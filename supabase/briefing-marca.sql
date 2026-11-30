-- Briefing da marca: a Start pede no app (marca.status = 'pedido'),
-- o robô (Claude) lê os pedidos e grava o briefing pronto + a identidade visual.
-- Usa a mesma chave do robô (start_config, k = 'robo'), que não fica neste repositório.
create or replace function public.start_pending_brand(p_key text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not public.start_check_key(p_key) then raise exception 'chave inválida'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'data', data - 'proposal' - 'notes'))
    from (select id, data from public.start_leads where data->'marca'->>'status' = 'pedido'
          order by (data->'marca'->>'pedidoEm') asc limit 10) t), '[]'::jsonb);
end $$;

create or replace function public.start_set_brand(p_key text, p_id text, p_marca jsonb, p_ident jsonb default '{}'::jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare st text;
begin
  if not public.start_check_key(p_key) then raise exception 'chave inválida'; end if;
  if jsonb_typeof(p_marca) <> 'object' or length(p_marca::text) > 12000 then raise exception 'briefing inválido'; end if;
  if jsonb_typeof(coalesce(p_ident, '{}'::jsonb)) <> 'object' or length(coalesce(p_ident, '{}'::jsonb)::text) > 4000 then raise exception 'identidade inválida'; end if;
  st := case when p_marca->>'status' = 'erro' then 'erro' else 'pronto' end;
  update public.start_leads
     set data = jsonb_set(
                  case when coalesce(p_ident, '{}'::jsonb) = '{}'::jsonb then data
                       else jsonb_set(data, '{identidade}', coalesce(data->'identidade', '{}'::jsonb) || p_ident || jsonb_build_object('checadoEm', (extract(epoch from now()) * 1000)::bigint)) end,
                  '{marca}',
                  coalesce(data->'marca', '{}'::jsonb) || p_marca || jsonb_build_object('status', st, 'prontoEm', (extract(epoch from now()) * 1000)::bigint)),
         updated_at = now()
   where id = p_id;
  return case when found then 'ok' else 'não achei' end;
end $$;

revoke all on function public.start_pending_brand(text) from public;
revoke all on function public.start_set_brand(text, text, jsonb, jsonb) from public;
grant execute on function public.start_pending_brand(text) to anon, authenticated;
grant execute on function public.start_set_brand(text, text, jsonb, jsonb) to anon, authenticated;
