-- 0043: gym chat. Channels per gym (#general, #announcements, #staff and any
-- the owner adds) shared by members and staff in one place.
--
-- Who sees what:
--   audience 'everyone': staff and the gym's members; 'staff': staff only.
--   posting 'everyone': anyone who can see it; 'staff': only staff post
--   (announcements). Members of another gym see nothing.
-- The author's id, name and gym are set by the server, so nobody can post as
-- someone else or into another gym. Messages are soft-deleted through
-- delete_chat_message (the author, or the owner or a manager).
-- shortcut: no per-user rate limit; add one if a gym reports spam.

create table if not exists public.chat_channels (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name            text not null check (name ~ '^[a-z0-9][a-z0-9-]{0,39}$'),
  topic           text check (char_length(topic) <= 200),
  audience        text not null default 'everyone' check (audience in ('everyone', 'staff')),
  posting         text not null default 'everyone' check (posting in ('everyone', 'staff')),
  is_archived     boolean not null default false,
  created_by      uuid references auth.users(id) on delete set null,
  created_at      timestamptz not null default now(),
  unique (organization_id, name)
);

create table if not exists public.chat_messages (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  channel_id      uuid not null references public.chat_channels(id) on delete cascade,
  author_user_id  uuid references auth.users(id) on delete set null,
  author_name     text not null default '',
  author_is_staff boolean not null default false,
  body            text not null check (char_length(body) between 1 and 2000),
  created_at      timestamptz not null default now(),
  deleted_at      timestamptz
);
create index if not exists chat_messages_channel_idx on public.chat_messages (channel_id, created_at desc);

-- A signed-in member of this gym (not archived), or its staff.
create or replace function public.chat_in_gym(org uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select public.is_org_member(org) or exists (
    select 1 from public.members m
    where m.organization_id = org and m.user_id = auth.uid() and m.status <> 'archived'
  );
$$;

create or replace function public.chat_can_see(ch public.chat_channels)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select public.chat_in_gym(ch.organization_id)
     and (ch.audience = 'everyone' or public.is_org_member(ch.organization_id));
$$;

alter table public.chat_channels enable row level security;
alter table public.chat_messages enable row level security;

drop policy if exists "chat channels read" on public.chat_channels;
create policy "chat channels read" on public.chat_channels
  for select using (public.chat_can_see(chat_channels));

drop policy if exists "chat channels manage" on public.chat_channels;
create policy "chat channels manage" on public.chat_channels
  for all using (public.org_has_role(organization_id, 'owner', 'manager'))
  with check (public.org_has_role(organization_id, 'owner', 'manager'));

drop policy if exists "chat messages read" on public.chat_messages;
create policy "chat messages read" on public.chat_messages
  for select using (
    exists (select 1 from public.chat_channels c where c.id = chat_messages.channel_id and public.chat_can_see(c))
  );

drop policy if exists "chat messages post" on public.chat_messages;
create policy "chat messages post" on public.chat_messages
  for insert with check (
    author_user_id = auth.uid()
    and exists (
      select 1 from public.chat_channels c
      where c.id = chat_messages.channel_id
        and c.organization_id = chat_messages.organization_id
        and not c.is_archived
        and public.chat_can_see(c)
        and (c.posting = 'everyone' or public.is_org_member(c.organization_id))
    )
  );
-- No update or delete policy: edits are not allowed, removal goes through
-- delete_chat_message below.

-- Fills the author and gym from the session before the insert policy runs.
create or replace function public.chat_messages_stamp()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_org uuid;
begin
  select organization_id into v_org from public.chat_channels where id = new.channel_id;
  new.organization_id := v_org;
  new.author_user_id := auth.uid();
  new.author_is_staff := public.is_org_member(v_org);
  new.deleted_at := null;
  new.created_at := now();
  new.body := btrim(new.body);
  select coalesce(
    (select nullif(btrim(concat_ws(' ', s.name)), '') from public.staff s
      where s.organization_id = v_org and s.user_id = auth.uid() limit 1),
    (select nullif(btrim(concat_ws(' ', m.first_name, m.last_name)), '') from public.members m
      where m.organization_id = v_org and m.user_id = auth.uid() limit 1),
    case when new.author_is_staff then 'Staff' else 'Member' end
  ) into new.author_name;
  return new;
end;
$$;

drop trigger if exists chat_messages_stamp on public.chat_messages;
create trigger chat_messages_stamp before insert on public.chat_messages
  for each row execute function public.chat_messages_stamp();

create or replace function public.delete_chat_message(p_message_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.chat_messages;
begin
  select * into v_row from public.chat_messages where id = p_message_id;
  if v_row.id is null then
    raise exception 'That message no longer exists';
  end if;
  if v_row.author_user_id is distinct from auth.uid()
     and not public.org_has_role(v_row.organization_id, 'owner', 'manager') then
    raise exception 'Only the author, the owner or a manager can remove a message';
  end if;
  update public.chat_messages set deleted_at = now(), body = '[removed]' where id = p_message_id;
end;
$$;

-- #general, #announcements and #staff, once per gym. Safe to call again.
create or replace function public.ensure_chat_channels(p_organization_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.chat_in_gym(p_organization_id) then
    raise exception 'Not a member of this gym';
  end if;
  insert into public.chat_channels (organization_id, name, topic, audience, posting)
  values
    (p_organization_id, 'general', 'Everyone at the gym', 'everyone', 'everyone'),
    (p_organization_id, 'announcements', 'News from the gym', 'everyone', 'staff'),
    (p_organization_id, 'staff', 'Staff only', 'staff', 'everyone')
  on conflict (organization_id, name) do nothing;
end;
$$;

-- Signed-in only. Anonymous visitors get no chat at all (advisor test).
revoke all on public.chat_channels, public.chat_messages from anon;
revoke execute on function public.chat_in_gym(uuid) from public, anon;
revoke execute on function public.chat_can_see(public.chat_channels) from public, anon;
revoke execute on function public.chat_messages_stamp() from public, anon, authenticated;
revoke execute on function public.delete_chat_message(uuid) from public, anon;
revoke execute on function public.ensure_chat_channels(uuid) from public, anon;
grant execute on function public.chat_in_gym(uuid) to authenticated;
grant execute on function public.chat_can_see(public.chat_channels) to authenticated;
grant execute on function public.delete_chat_message(uuid) to authenticated;
grant execute on function public.ensure_chat_channels(uuid) to authenticated;

-- Live updates in the app, where Supabase Realtime exists.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.chat_messages;
    exception when duplicate_object then null;
    end;
  end if;
end;
$$;
