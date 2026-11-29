-- Prévias: o Claude lê as prévias pedidas e grava o link quando fica pronta.
-- Usa a mesma chave do robô (start_config, k = 'robo'), que não fica neste repositório.
create or replace function public.start_pending_previews(p_key text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not public.start_check_key(p_key) then raise exception 'chave inválida'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'data', data)) from public.start_leads where data->'preview'->>'status' = 'pedida'), '[]'::jsonb);
end $$;

create or replace function public.start_set_preview(p_key text, p_id text, p_url text) returns text
language plpgsql security definer set search_path = public as $$
begin
  if not public.start_check_key(p_key) then raise exception 'chave inválida'; end if;
  if p_url !~ '^https://' then raise exception 'link inválido'; end if;
  update public.start_leads
     set data = jsonb_set(data, '{preview}', coalesce(data->'preview', '{}'::jsonb) || jsonb_build_object('status', 'pronta', 'url', p_url, 'readyAt', (extract(epoch from now()) * 1000)::bigint)),
         updated_at = now()
   where id = p_id;
  return case when found then 'ok' else 'não achei' end;
end $$;

revoke all on function public.start_pending_previews(text) from public;
revoke all on function public.start_set_preview(text, text, text) from public;
grant execute on function public.start_pending_previews(text) to anon, authenticated;
grant execute on function public.start_set_preview(text, text, text) to anon, authenticated;
