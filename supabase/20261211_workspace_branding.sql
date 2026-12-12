-- Visitor branding only. Apply before deploying the matching application code.
-- Do not expose godwit_private through the Supabase Data API.
begin;

create schema if not exists godwit_private;
revoke all on schema godwit_private from public;
grant usage on schema godwit_private to anon, authenticated;

create or replace function godwit_private.workspace_branding_for_campaign(target_token text)
returns table (name text, logo_url text, primary_color text, accent_color text)
language sql stable security definer
set search_path = ''
as $$
  select w.name, w.logo_url, w.primary_color, w.accent_color
  from public.qr_campaigns qc
  join public.workspaces w on w.id = qc.workspace_id
  where qc.token = target_token and qc.is_active
  limit 1;
$$;

create or replace function godwit_private.workspace_branding_for_poll(target_poll_id bigint)
returns table (name text, logo_url text, primary_color text, accent_color text)
language sql stable security definer
set search_path = ''
as $$
  select w.name, w.logo_url, w.primary_color, w.accent_color
  from public.polls p
  join public.workspaces w on w.id = p.workspace_id
  where p.id = target_poll_id and coalesce(p.status, 'active') in ('active', 'closed')
  limit 1;
$$;

revoke all on function godwit_private.workspace_branding_for_campaign(text) from public;
revoke all on function godwit_private.workspace_branding_for_poll(bigint) from public;
grant execute on function godwit_private.workspace_branding_for_campaign(text) to anon, authenticated;
grant execute on function godwit_private.workspace_branding_for_poll(bigint) to anon, authenticated;

create or replace function public.get_public_workspace_branding(target_token text)
returns table (name text, logo_url text, primary_color text, accent_color text)
language sql stable security invoker
set search_path = ''
as $$
  select * from godwit_private.workspace_branding_for_campaign(target_token);
$$;

create or replace function public.get_public_workspace_branding_by_poll(target_poll_id bigint)
returns table (name text, logo_url text, primary_color text, accent_color text)
language sql stable security invoker
set search_path = ''
as $$
  select * from godwit_private.workspace_branding_for_poll(target_poll_id);
$$;

revoke all on function public.get_public_workspace_branding(text) from public;
revoke all on function public.get_public_workspace_branding_by_poll(bigint) from public;
grant execute on function public.get_public_workspace_branding(text) to anon, authenticated;
grant execute on function public.get_public_workspace_branding_by_poll(bigint) to anon, authenticated;

notify pgrst, 'reload schema';
commit;
