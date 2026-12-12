begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

insert into auth.users (id, email) values
  ('11111111-1111-4111-8111-111111111111', 'branding-owner@example.com'),
  ('22222222-2222-4222-8222-222222222222', 'branding-editor@example.com'),
  ('33333333-3333-4333-8333-333333333333', 'branding-outsider@example.com');
insert into public.workspaces (id, owner_id, name, logo_url, primary_color, accent_color)
values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111',
        'Test business', 'https://example.com/logo.png', '#123456', '#abcdef');
insert into public.workspace_members (workspace_id, user_id, name, role) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111', 'Owner', 'owner'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '22222222-2222-4222-8222-222222222222', 'Editor', 'editor');
insert into public.qr_campaigns (workspace_id, name, token, is_active) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Active', 'branding-test-active', true),
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Inactive', 'branding-test-inactive', false);
insert into public.polls (id, workspace_id, creator_id, question, answers, status) values
  (91827364501, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111', 'Test?', '["Yes","No"]'::jsonb, 'active'),
  (91827364502, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111', 'Draft?', '["Yes","No"]'::jsonb, 'draft');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}';
select results_eq($$update public.workspaces set primary_color = '#654321' where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' returning primary_color$$,
  $$values ('#654321'::text)$$, 'owner can update branding');

set local request.jwt.claims = '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}';
select is_empty($$update public.workspaces set primary_color = '#000000' returning 1$$, 'editor cannot update workspace');
set local request.jwt.claims = '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}';
select is_empty($$select 1 from public.workspaces where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'$$, 'outsider cannot read workspace');
select is_empty($$update public.workspaces set primary_color = '#000000' returning 1$$, 'outsider cannot update workspace');

set local request.jwt.claims = '{"role":"anon"}';
set local role anon;
select results_eq($$select name, logo_url, primary_color, accent_color from public.get_public_workspace_branding('branding-test-active')$$,
  $$values ('Test business'::text, 'https://example.com/logo.png'::text, '#654321'::text, '#abcdef'::text)$$, 'active Egg exposes only branding');
select is_empty($$select * from public.get_public_workspace_branding('branding-test-inactive')$$, 'inactive Egg exposes nothing');
select is_empty($$select * from public.get_public_workspace_branding('branding-test-unknown')$$, 'unknown Egg exposes nothing');
select results_eq($$select name from public.get_public_workspace_branding_by_poll(91827364501)$$,
  $$values ('Test business'::text)$$, 'public poll exposes branding');
select is_empty($$select * from public.get_public_workspace_branding_by_poll(91827364502)$$, 'draft poll exposes nothing');
select * from finish();
rollback;
