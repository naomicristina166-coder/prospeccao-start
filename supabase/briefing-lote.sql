-- Empresas ainda sem briefing da marca (prévias pedidas primeiro), pro robô completar toda manhã.
create or replace function public.start_leads_sem_briefing(p_key text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not public.start_check_key(p_key) then raise exception 'chave inválida'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'data', data - 'proposal' - 'notes')) from (
    select id, data from public.start_leads
     where coalesce(data->'marca'->>'status', '') not in ('pronto', 'pedido', 'erro')
       and coalesce(data->>'stage', '') not in ('Fechado', 'Fechou', 'Perdido', 'Não agora')
     order by (data->'preview'->>'status' = 'pedida') desc nulls last, updated_at desc
     limit 8) t), '[]'::jsonb);
end $$;
revoke all on function public.start_leads_sem_briefing(text) from public;
grant execute on function public.start_leads_sem_briefing(text) to anon, authenticated;
