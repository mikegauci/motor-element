create table public.staff_sessions (
  id uuid primary key,
  user_id uuid not null references auth.users on delete cascade,
  verified_at timestamptz not null,
  last_seen timestamptz not null default now(),
  revoked_at timestamptz,
  device text
);
create index staff_sessions_user on public.staff_sessions(user_id, last_seen desc);
create table public.security_events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  actor uuid,
  event text not null,
  target text,
  success boolean not null default true
);
create index security_events_latest on public.security_events(created_at desc);
alter table public.staff_sessions enable row level security;
alter table public.security_events enable row level security;
revoke all on public.staff_sessions, public.security_events from public, anon, authenticated;
grant select,insert,update on public.staff_sessions to service_role;
grant select,insert on public.security_events to service_role;

-- Never let a background refresh or a replayed token reset the inactivity clock.
create function public.open_staff_session(sid uuid, uid uuid, verified timestamptz, device_name text)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  if verified is null or verified < now() - interval '2 minutes' or verified > now() + interval '30 seconds' then
    return false;
  end if;
  insert into public.staff_sessions as s(id,user_id,verified_at,device)
    values (sid,uid,verified,left(device_name,120))
    on conflict(id) do update set verified_at=excluded.verified_at,last_seen=now()
    where s.revoked_at is null and s.user_id=uid and s.verified_at < excluded.verified_at;
  if not found then return false; end if;
  insert into public.security_events(actor,event) values(uid,'MFA verified');
  return true;
end $$;
revoke all on function public.open_staff_session from public,anon,authenticated;
grant execute on function public.open_staff_session to service_role;

create schema if not exists private;
grant usage on schema private to authenticated;
create function private.active_staff() returns boolean language sql stable security definer set search_path = '' as $$
  select (auth.jwt()->>'aal')='aal2' and exists(
    select 1 from public.staff_sessions s
      join auth.sessions a on s.id=a.id and s.user_id=a.user_id
      join auth.users u on u.id=s.user_id
    where s.user_id=auth.uid() and s.id::text=auth.jwt()->>'session_id'
      and u.raw_app_meta_data->>'role'='admin'
      and s.revoked_at is null and s.last_seen > now()-interval '30 minutes'
  );
$$;
revoke all on function private.active_staff from public,anon;
grant execute on function private.active_staff to authenticated;

-- Tighten only existing admin branches, leaving public catalogue reads alone.
do $$
declare p record;
begin
  for p in select * from pg_policies where schemaname in ('public','storage')
    and (qual like '%app_metadata%admin%' or with_check like '%app_metadata%admin%')
  loop
    execute format('alter policy %I on %I.%I %s %s',p.policyname,p.schemaname,p.tablename,
      case when p.qual is null then '' else 'using (('||p.qual||') and (select private.active_staff()))' end,
      case when p.with_check is null then '' else 'with check (('||p.with_check||') and (select private.active_staff()))' end);
  end loop;
end $$;

create function private.record_staff_change() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (new.raw_app_meta_data->>'role') is distinct from (old.raw_app_meta_data->>'role') then
    update public.staff_sessions set revoked_at=now() where user_id=new.id and revoked_at is null;
    insert into public.security_events(actor,event,target) values(auth.uid(),'Role changed',new.id::text);
  end if;
  return new;
end $$;
revoke all on function private.record_staff_change from public,anon,authenticated;
create trigger record_staff_change after update of raw_app_meta_data on auth.users
for each row execute function private.record_staff_change();

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('private-artwork','private-artwork',false,52428800,array['image/png','image/jpeg','image/webp','image/gif']);

-- Bounded sweep of expired uploads only. Never delete storage metadata directly.
create function public.abandoned_artwork()
returns table(path text) language sql stable security invoker set search_path = '' as $$
  select o.name from storage.objects o
  where o.bucket_id='private-artwork' and o.created_at < now()-interval '45 days'
    and o.name ~ '^(prints|text|designer|designs|designer-references|customer-photos)/[0-9-]+/[0-9a-f-]{36}\.(png|webp|gif|jpg|jpeg)$'
    and not exists(select 1 from public.order_items i where strpos(to_jsonb(i)::text,split_part(o.name,'/',3))>0)
    and not exists(select 1 from public.saved_designs d where d.expires_at>now() and strpos(d.snapshot::text,split_part(o.name,'/',3))>0)
  order by o.created_at limit 50;
$$;
revoke all on function public.abandoned_artwork from public,anon,authenticated;
grant execute on function public.abandoned_artwork to service_role;
