-- A client-generated bearer capability addresses one encrypted vault.
-- The 256-bit encryption key stays on the device. No public table access.
create schema if not exists lumin_private;
revoke all on schema lumin_private from public, anon, authenticated;
create table lumin_private.snapshots (
  owner_hash bytea not null,
  slot smallint not null check (slot between 0 and 3),
  revision uuid not null default gen_random_uuid(),
  changed timestamptz not null default now(),
  payload text not null,
  primary key(owner_hash,slot)
);
alter table lumin_private.snapshots enable row level security;
revoke all on lumin_private.snapshots from public, anon, authenticated;
create or replace function lumin_private.exchange(token text, place integer,
  operation text, expected uuid, body text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  owner_id bytea;
  v uuid;
  stamp timestamptz;
  old_size integer;
  bytes integer;
  recent integer;
begin
  if token is null or token !~ '^[A-Za-z0-9_-]{43}$' or place is null or place not between 0 and 3
     or operation is null or operation not in ('read','write','inspect','remove') then
    raise exception 'Invalid request';
  end if;
  owner_id := sha256(convert_to(token,'UTF8'));
  if operation in ('write','remove') then
    perform pg_advisory_xact_lock(18372811);
  end if;
  select revision,changed,octet_length(payload) into v,stamp,old_size
    from lumin_private.snapshots where owner_hash=owner_id and slot=place;
  if operation='read' then
    return coalesce((select jsonb_build_object('revision',revision,'changed',changed,'body',payload)
       from lumin_private.snapshots where owner_hash=owner_id and slot=place),'{}'::jsonb);
  elsif operation='inspect' then
    return jsonb_build_object('revision',v,'changed',stamp);
  elsif expected is distinct from v then
    return '{"error":"conflict"}'::jsonb;
  elsif operation='remove' then
    delete from lumin_private.snapshots where owner_hash=owner_id and slot=place;
    return '{"removed":true}'::jsonb;
  end if;
  bytes := octet_length(body);
  if body is null or bytes<40 or bytes>(case when place=0 then 2000000 else 14000000 end)
     or body ~ '[^A-Za-z0-9+/=]' then return '{"error":"size"}'::jsonb; end if;
  if stamp>clock_timestamp()-interval '4 seconds' then return '{"error":"wait"}'::jsonb; end if;
  -- Stay below the free database allowance even if several large projects arrive at once.
  select count(*) into recent from lumin_private.snapshots where changed > now()-interval '1 minute';
  if recent>=50 then return '{"error":"wait"}'::jsonb; end if;
  if (select coalesce(sum(octet_length(payload)),0) from lumin_private.snapshots)
       +bytes-coalesce(old_size,0)>240000000
       or pg_database_size(current_database())>420000000 then
    return '{"error":"full"}'::jsonb;
  end if;
  insert into lumin_private.snapshots(owner_hash,slot,payload)
      values(owner_id,place,body)
    on conflict(owner_hash,slot) do update
      set payload=excluded.payload, revision=gen_random_uuid(), changed=now()
    returning revision,changed into v,stamp;
  return jsonb_build_object('revision',v,'changed',stamp);
end; $$;
revoke all on function lumin_private.exchange(text,integer,text,uuid,text) from public;
grant usage on schema lumin_private to anon;
grant execute on function lumin_private.exchange(text,integer,text,uuid,text) to anon;
create or replace function public.lumin_sync(token text,place integer,operation text,
   expected uuid default null,body text default null) returns jsonb
language sql security invoker set search_path='' as $$
  select lumin_private.exchange(token,place,operation,expected,body);
$$;
revoke all on function public.lumin_sync(text,integer,text,uuid,text) from public,authenticated;
grant execute on function public.lumin_sync(text,integer,text,uuid,text) to anon;
notify pgrst, 'reload schema';

