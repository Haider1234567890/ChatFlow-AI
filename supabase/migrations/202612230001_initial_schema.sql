create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  is_platform_admin boolean not null default false,
  suspended_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.businesses (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  owner_id uuid not null references auth.users (id) on delete cascade,
  conversation_retention_days integer not null default 365 check (conversation_retention_days in (30, 90, 180, 365)),
  created_at timestamptz not null default now()
);

create table if not exists public.business_members (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'owner' check (role in ('owner', 'admin', 'member')),
  created_at timestamptz not null default now(),
  unique (business_id, user_id)
);

create table if not exists public.chatbots (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  description text not null default '',
  welcome_message text not null default 'Hi there! How can I help you today?',
  business_information text not null default '',
  system_prompt text not null default '',
  personality text not null default 'helpful',
  tone text not null default 'friendly',
  primary_color text not null default '#4169f5' check (primary_color ~ '^#[0-9A-Fa-f]{6}$'),
  allowed_origins text[] not null default '{}',
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.knowledge_sources (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  chatbot_id uuid not null references public.chatbots (id) on delete cascade,
  source_type text not null check (source_type in ('text', 'website', 'pdf')),
  title text not null check (char_length(title) between 1 and 240),
  source_url text,
  storage_path text,
  content text not null default '',
  status text not null default 'pending' check (status in ('pending', 'processing', 'ready', 'failed')),
  created_at timestamptz not null default now(),
  check (
    (source_type = 'website' and source_url is not null)
    or (source_type = 'pdf' and storage_path is not null)
    or source_type = 'text'
  )
);

create table if not exists public.faqs (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  chatbot_id uuid not null references public.chatbots (id) on delete cascade,
  question text not null check (char_length(question) between 1 and 1000),
  answer text not null check (char_length(answer) between 1 and 5000),
  created_at timestamptz not null default now()
);

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  chatbot_id uuid not null references public.chatbots (id) on delete cascade,
  status text not null default 'open' check (status in ('open', 'resolved')),
  is_test boolean not null default false,
  customer_email text check (customer_email is null or char_length(customer_email) <= 320),
  customer_name text check (customer_name is null or char_length(customer_name) <= 160),
  summary text check (summary is null or char_length(summary) <= 1000),
  origin text check (origin is null or char_length(origin) <= 2048),
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  is_test boolean not null default false,
  content text not null check (char_length(content) between 1 and 12000),
  created_at timestamptz not null default now()
);

create table if not exists public.customer_enquiries (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  customer_name text,
  customer_email text not null check (char_length(customer_email) <= 320),
  message text not null check (char_length(message) between 1 and 5000),
  status text not null default 'new' check (status in ('new', 'in_progress', 'resolved')),
  created_at timestamptz not null default now()
);

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null unique references public.businesses (id) on delete cascade,
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  plan text not null default 'starter' check (plan in ('starter', 'pro', 'business')),
  status text not null default 'inactive' check (status in ('inactive', 'trialing', 'active', 'past_due', 'canceled', 'incomplete')),
  current_period_start timestamptz,
  current_period_end timestamptz,
  stripe_event_created bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.monthly_usage (
  business_id uuid not null references public.businesses (id) on delete cascade,
  month_start date not null,
  messages_used integer not null default 0 check (messages_used >= 0),
  updated_at timestamptz not null default now(),
  primary key (business_id, month_start)
);

create table if not exists public.chat_rate_limits (
  key_hash text primary key,
  window_start timestamptz not null,
  requests integer not null default 0
);

create index if not exists business_members_user_idx on public.business_members (user_id);
create index if not exists chatbots_business_idx on public.chatbots (business_id, created_at desc);
create index if not exists knowledge_sources_bot_idx on public.knowledge_sources (chatbot_id, status);
create index if not exists faqs_bot_idx on public.faqs (chatbot_id);
create index if not exists conversations_business_idx on public.conversations (business_id, created_at desc);
create index if not exists messages_conversation_idx on public.messages (conversation_id, created_at);
create index if not exists enquiries_business_idx on public.customer_enquiries (business_id, created_at desc);

create or replace function public.is_business_member(target_business_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.business_members bm
    where bm.business_id = target_business_id
      and bm.user_id = (select auth.uid())
      and exists (
        select 1 from public.profiles p
        where p.id = bm.user_id and p.suspended_at is null
      )
  );
$$;

create or replace function public.is_business_owner(target_business_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.businesses b
    join public.profiles p on p.id = b.owner_id
    where b.id = target_business_id
      and b.owner_id = (select auth.uid())
      and p.suspended_at is null
  );
$$;

create or replace function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.is_platform_admin
      and p.suspended_at is null
  );
$$;

revoke all on function public.is_business_member(uuid) from public, anon;
revoke all on function public.is_business_owner(uuid) from public, anon;
revoke all on function public.is_platform_admin() from public, anon;
grant execute on function public.is_business_member(uuid) to authenticated, service_role;
grant execute on function public.is_business_owner(uuid) to authenticated, service_role;
grant execute on function public.is_platform_admin() to authenticated, service_role;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_business_id uuid;
  business_name text;
begin
  insert into public.profiles (id, full_name)
  values (new.id, nullif(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;

  business_name := left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'company_name'), ''), 'My business'), 120);
  insert into public.businesses (name, owner_id)
  values (business_name, new.id)
  returning id into new_business_id;

  insert into public.business_members (business_id, user_id, role)
  values (new_business_id, new.id, 'owner');

  insert into public.subscriptions (business_id, plan, status)
  values (new_business_id, 'starter', 'inactive');

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.reserve_chat_message(p_chatbot_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_business_id uuid;
  plan_name text;
  subscription_status text;
  message_limit integer;
  usage_count integer;
  current_month date := date_trunc('month', now() at time zone 'utc')::date;
begin
  if current_setting('request.jwt.claim.role', true) <> 'service_role' then
    raise exception 'not_authorized';
  end if;

  select c.business_id into target_business_id
  from public.chatbots c
  join public.businesses b on b.id = c.business_id
  join public.profiles p on p.id = b.owner_id
  where c.id = p_chatbot_id
    and c.is_published
    and p.suspended_at is null;

  if target_business_id is null then
    return jsonb_build_object('allowed', false, 'reason', 'not_found');
  end if;

  select s.plan, s.status into plan_name, subscription_status
  from public.subscriptions s
  where s.business_id = target_business_id;

  if subscription_status is null or subscription_status not in ('active', 'trialing') then
    return jsonb_build_object('allowed', false, 'reason', 'subscription_required');
  end if;

  plan_name := coalesce(plan_name, 'starter');
  message_limit := case plan_name
    when 'pro' then 2500
    when 'business' then 10000
    else 500
  end;

  insert into public.monthly_usage (business_id, month_start, messages_used)
  values (target_business_id, current_month, 0)
  on conflict (business_id, month_start) do nothing;

  select u.messages_used into usage_count
  from public.monthly_usage u
  where u.business_id = target_business_id and u.month_start = current_month
  for update;

  if usage_count >= message_limit then
    return jsonb_build_object('allowed', false, 'reason', 'limit_reached', 'used', usage_count, 'limit', message_limit);
  end if;

  update public.monthly_usage
  set messages_used = messages_used + 1, updated_at = now()
  where business_id = target_business_id and month_start = current_month;

  return jsonb_build_object('allowed', true, 'business_id', target_business_id, 'used', usage_count + 1, 'limit', message_limit, 'plan', plan_name);
end;
$$;

create or replace function public.consume_chat_rate_limit(p_key_hash text, p_max_requests integer, p_window_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_window timestamptz := date_trunc('minute', now());
  request_count integer;
begin
  if current_setting('request.jwt.claim.role', true) <> 'service_role'
    or p_key_hash !~ '^[a-f0-9]{64}$'
    or p_max_requests < 1
    or p_window_seconds < 1 then
    raise exception 'not_authorized_or_invalid';
  end if;

  insert into public.chat_rate_limits (key_hash, window_start, requests)
  values (p_key_hash, current_window, 0)
  on conflict (key_hash) do nothing;

  select r.requests, r.window_start into request_count, current_window
  from public.chat_rate_limits r
  where r.key_hash = p_key_hash
  for update;

  if now() - current_window >= make_interval(secs => p_window_seconds) then
    update public.chat_rate_limits
    set window_start = now(), requests = 1
    where key_hash = p_key_hash;
    return true;
  end if;

  if request_count >= p_max_requests then
    return false;
  end if;

  update public.chat_rate_limits
  set requests = requests + 1
  where key_hash = p_key_hash;
  return true;
end;
$$;

create or replace function public.refund_chat_message(p_business_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_month date := date_trunc('month', now() at time zone 'utc')::date;
begin
  if current_setting('request.jwt.claim.role', true) <> 'service_role' then
    raise exception 'not_authorized';
  end if;

  update public.monthly_usage
  set messages_used = greatest(messages_used - 1, 0), updated_at = now()
  where business_id = p_business_id and month_start = current_month;
end;
$$;

create or replace function public.purge_expired_conversations()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  deleted_count integer;
begin
  with expired as (
    delete from public.conversations c
    using public.businesses b
    where c.business_id = b.id
      and c.created_at < now() - make_interval(days => b.conversation_retention_days)
    returning c.id
  )
  select count(*) into deleted_count from expired;
  delete from public.chat_rate_limits
  where window_start < now() - interval '1 day';
  return deleted_count;
end;
$$;

create or replace function public.sync_stripe_subscription(
  p_business_id uuid,
  p_customer_id text,
  p_subscription_id text,
  p_plan text,
  p_status text,
  p_period_start timestamptz,
  p_period_end timestamptz,
  p_event_created bigint
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  updated_rows integer;
begin
  if current_setting('request.jwt.claim.role', true) <> 'service_role'
    or p_plan not in ('starter', 'pro', 'business')
    or p_status not in ('inactive', 'trialing', 'active', 'past_due', 'canceled', 'incomplete')
    or p_event_created < 0 then
    raise exception 'not_authorized_or_invalid';
  end if;

  insert into public.subscriptions (
    business_id, stripe_customer_id, stripe_subscription_id, plan, status,
    current_period_start, current_period_end, stripe_event_created, updated_at
  )
  values (
    p_business_id, p_customer_id, p_subscription_id, p_plan, p_status,
    p_period_start, p_period_end, p_event_created, now()
  )
  on conflict (business_id) do update set
    stripe_customer_id = excluded.stripe_customer_id,
    stripe_subscription_id = excluded.stripe_subscription_id,
    plan = excluded.plan,
    status = excluded.status,
    current_period_start = excluded.current_period_start,
    current_period_end = excluded.current_period_end,
    stripe_event_created = excluded.stripe_event_created,
    updated_at = now()
  where public.subscriptions.stripe_event_created <= excluded.stripe_event_created;

  get diagnostics updated_rows = row_count;
  return updated_rows > 0;
end;
$$;



create or replace function public.enforce_chatbot_plan_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  plan_name text;
  chatbot_limit integer;
  chatbot_count integer;
begin
  perform 1 from public.businesses b where b.id = new.business_id for update;

  select s.plan into plan_name
  from public.subscriptions s
  where s.business_id = new.business_id
    and s.status in ('active', 'trialing');

  plan_name := coalesce(plan_name, 'starter');
  chatbot_limit := case plan_name
    when 'pro' then 3
    when 'business' then 10
    else 1
  end;

  select count(*) into chatbot_count
  from public.chatbots c
  where c.business_id = new.business_id
    and (tg_op <> 'UPDATE' or c.id <> new.id);

  if chatbot_count >= chatbot_limit then
    raise exception 'chatbot_plan_limit_reached';
  end if;
  return new;
end;
$$;

drop trigger if exists chatbots_plan_limit on public.chatbots;
create trigger chatbots_plan_limit
  before insert or update of business_id on public.chatbots
  for each row execute function public.enforce_chatbot_plan_limit();

revoke all on function public.reserve_chat_message(uuid) from public, anon, authenticated;
grant execute on function public.reserve_chat_message(uuid) to service_role;
revoke all on function public.consume_chat_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_chat_rate_limit(text, integer, integer) to service_role;
revoke all on function public.refund_chat_message(uuid) from public, anon, authenticated;
grant execute on function public.refund_chat_message(uuid) to service_role;
revoke all on function public.purge_expired_conversations() from public, anon, authenticated;
grant execute on function public.purge_expired_conversations() to service_role;
revoke all on function public.sync_stripe_subscription(uuid, text, text, text, text, timestamptz, timestamptz, bigint) from public, anon, authenticated;
grant execute on function public.sync_stripe_subscription(uuid, text, text, text, text, timestamptz, timestamptz, bigint) to service_role;

alter table public.profiles enable row level security;
alter table public.businesses enable row level security;
alter table public.business_members enable row level security;
alter table public.chatbots enable row level security;
alter table public.knowledge_sources enable row level security;
alter table public.faqs enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.customer_enquiries enable row level security;
alter table public.subscriptions enable row level security;
alter table public.monthly_usage enable row level security;
alter table public.chat_rate_limits enable row level security;

create policy "Profiles are visible to their owner or platform admins"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_platform_admin()));
create policy "Users may update their own name"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));
create policy "Platform admins can update suspension state"
  on public.profiles for update to authenticated
  using ((select public.is_platform_admin()))
  with check ((select public.is_platform_admin()));
revoke update on public.profiles from authenticated;
grant update (full_name) on public.profiles to authenticated;
grant update (suspended_at) on public.profiles to authenticated;

create policy "Business members can view their businesses"
  on public.businesses for select to authenticated
  using ((select public.is_business_member(id)) or (select public.is_platform_admin()));
create policy "Owners can create a business for themselves"
  on public.businesses for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.suspended_at is null
    )
  );
create policy "Owners can update their business"
  on public.businesses for update to authenticated
  using ((select public.is_business_owner(id)))
  with check ((select public.is_business_owner(id)));

create policy "Members can view their memberships"
  on public.business_members for select to authenticated
  using ((select public.is_business_member(business_id)) or user_id = (select auth.uid()));
create policy "Owners can manage business memberships"
  on public.business_members for all to authenticated
  using ((select public.is_business_owner(business_id)))
  with check ((select public.is_business_owner(business_id)));

create policy "Members manage their assistants"
  on public.chatbots for all to authenticated
  using ((select public.is_business_member(business_id)) or (select public.is_platform_admin()))
  with check ((select public.is_business_member(business_id)) or (select public.is_platform_admin()));
create policy "Members manage their knowledge sources"
  on public.knowledge_sources for all to authenticated
  using ((select public.is_business_member(business_id)) or (select public.is_platform_admin()))
  with check ((select public.is_business_member(business_id)) or (select public.is_platform_admin()));
create policy "Members manage their FAQs"
  on public.faqs for all to authenticated
  using ((select public.is_business_member(business_id)) or (select public.is_platform_admin()))
  with check ((select public.is_business_member(business_id)) or (select public.is_platform_admin()));
create policy "Members manage their conversations"
  on public.conversations for all to authenticated
  using ((select public.is_business_member(business_id)) or (select public.is_platform_admin()))
  with check ((select public.is_business_member(business_id)) or (select public.is_platform_admin()));
create policy "Members read their messages"
  on public.messages for select to authenticated
  using ((select public.is_business_member(business_id)) or (select public.is_platform_admin()));
create policy "Members manage customer enquiries"
  on public.customer_enquiries for all to authenticated
  using ((select public.is_business_member(business_id)) or (select public.is_platform_admin()))
  with check ((select public.is_business_member(business_id)) or (select public.is_platform_admin()));
create policy "Members read subscription details"
  on public.subscriptions for select to authenticated
  using ((select public.is_business_member(business_id)) or (select public.is_platform_admin()));
create policy "Members read usage"
  on public.monthly_usage for select to authenticated
  using ((select public.is_business_member(business_id)) or (select public.is_platform_admin()));

create policy "Platform admins can view all businesses"
  on public.businesses for select to authenticated
  using ((select public.is_platform_admin()));
create policy "Platform admins can view all subscriptions"
  on public.subscriptions for select to authenticated
  using ((select public.is_platform_admin()));
create policy "Platform admins can view all usage"
  on public.monthly_usage for select to authenticated
  using ((select public.is_platform_admin()));
create policy "Platform admins can view all conversations"
  on public.conversations for select to authenticated
  using ((select public.is_platform_admin()));
create policy "Platform admins can view all messages"
  on public.messages for select to authenticated
  using ((select public.is_platform_admin()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('chatflow-knowledge', 'chatflow-knowledge', false, 20971520, array['application/pdf'])
on conflict (id) do update
set public = false, file_size_limit = 20971520, allowed_mime_types = array['application/pdf'];

create policy "Business members upload private knowledge files"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'chatflow-knowledge'
    and (select public.is_business_member(((storage.foldername(name))[1])::uuid))
  );
create policy "Business members read private knowledge files"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'chatflow-knowledge'
    and (select public.is_business_member(((storage.foldername(name))[1])::uuid))
  );
create policy "Business members delete private knowledge files"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'chatflow-knowledge'
    and (select public.is_business_member(((storage.foldername(name))[1])::uuid))
  );

grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on public.businesses, public.business_members, public.chatbots,
  public.knowledge_sources, public.faqs, public.conversations, public.customer_enquiries to authenticated;
grant select on public.messages, public.subscriptions, public.monthly_usage to authenticated;
grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.profiles to service_role;
grant select, insert, update, delete on public.businesses, public.business_members, public.chatbots,
  public.knowledge_sources, public.faqs, public.conversations, public.messages,
  public.customer_enquiries, public.subscriptions, public.monthly_usage, public.chat_rate_limits to service_role;
