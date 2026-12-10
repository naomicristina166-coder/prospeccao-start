-- Prévias automáticas: o robô da manhã faz a prévia cinematográfica de cada empresa que já tem briefing.
-- Rodar UMA vez no SQL Editor do Supabase. Usa a mesma chave do robô (start_config, k = 'robo').
create or replace function public.start_leads_sem_previa(p_key text, p_limit int default 15) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not public.start_check_key(p_key) then raise exception 'chave inválida'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'data', data - 'proposal' - 'notes')) from (
    select id, data from public.start_leads
     where data->'marca'->>'status' = 'pronto'
       and coalesce(data->'preview'->>'url', '') = ''
       and coalesce(data->>'stage', '') not in ('Fechado', 'Fechou', 'Perdido', 'Não agora')
     order by updated_at desc
     limit least(greatest(p_limit, 1), 30)) t), '[]'::jsonb);
end $$;
revoke all on function public.start_leads_sem_previa(text, int) from public;
grant execute on function public.start_leads_sem_previa(text, int) to anon, authenticated;
