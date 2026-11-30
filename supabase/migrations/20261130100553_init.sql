-- Unform persistence schema (v1).
--
-- Access model: the Next.js server talks to this database with the Supabase
-- secret (service_role) key, which bypasses RLS. RLS is enabled on every table
-- with NO policies, and table/function privileges are revoked from anon and
-- authenticated, so the publishable/anon key can read or write nothing.
-- Ownership of sessions is enforced by the server (signed session token)
-- before any query reaches this database.
--
-- All demo data is fictional. No payment details, addresses or voice
-- recordings are stored.

-- ------------------------------------------------------------------ products
create table public.products (
  id                text primary key check (id ~ '^[a-z0-9-]{3,40}$'),
  brand             text not null check (length(brand) > 0),
  model             text not null check (length(model) > 0),
  price_inr         integer not null check (price_inr >= 0),
  battery_mah       integer not null check (battery_mah > 0),
  rear_camera_mp    numeric(6, 2) not null check (rear_camera_mp > 0),
  front_camera_mp   numeric(6, 2) not null check (front_camera_mp > 0),
  ram_gb            integer not null check (ram_gb > 0),
  storage_gb        integer not null check (storage_gb > 0),
  chipset           text not null check (length(chipset) > 0),
  display           text not null check (length(display) > 0),
  refresh_rate_hz   integer not null check (refresh_rate_hz > 0),
  five_g            boolean not null,
  stock             integer not null check (stock >= 0),
  -- Qualitative demo tier 0-100 assigned from chipset class. NOT a benchmark.
  performance_score integer not null check (performance_score between 0 and 100),
  accent            text not null check (accent ~ '^#[0-9a-fA-F]{6}$'),
  is_demo           boolean not null default true check (is_demo),
  updated_at        timestamptz not null default now()
);

comment on table public.products is
  'Fictional demo catalog. Seeded from fixtures/products.json via supabase/seed.sql. Prices are not live retailer prices.';

-- ------------------------------------------------------------------ sessions
create table public.sessions (
  id         uuid primary key,
  revision   integer not null default 0 check (revision >= 0),
  state      jsonb not null check (jsonb_typeof(state) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index sessions_updated_at_idx on public.sessions (updated_at);

comment on table public.sessions is
  'Anonymous demo sessions. Server-side state only; access bound by a signed session token checked in the app.';

-- --------------------------------------------------------------------- turns
create table public.turns (
  session_id uuid not null references public.sessions (id) on delete cascade,
  turn_id    text not null check (length(turn_id) between 1 and 100),
  revision   integer not null check (revision >= 0),
  response   jsonb not null,
  created_at timestamptz not null default now(),
  constraint turns_session_turn_key unique (session_id, turn_id)
);

create index turns_created_at_idx on public.turns (created_at);

comment on table public.turns is
  'Per-turn idempotency record: a retried (session_id, turn_id) replays the stored response.';

-- -------------------------------------------------------------------- orders
create table public.orders (
  id              uuid primary key,
  session_id      uuid not null references public.sessions (id) on delete cascade,
  confirmation_id text not null unique check (length(confirmation_id) between 1 and 100),
  reference       text not null check (length(reference) between 1 and 100),
  -- Immutable snapshot of brand/model/price at confirmation time.
  lines           jsonb not null check (jsonb_typeof(lines) = 'array' and jsonb_array_length(lines) >= 1),
  total_inr       integer not null check (total_inr >= 0),
  status          text not null default 'simulated' check (status = 'simulated'),
  created_at      timestamptz not null default now()
);

create index orders_session_id_idx on public.orders (session_id);

comment on table public.orders is
  'Simulated orders only. No real transaction, payment detail or address is ever stored.';

-- Orders are append-only: block UPDATE so the line snapshot stays immutable.
-- (DELETE is allowed so session reset/retention can cascade.)
create function public.unform_orders_immutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'orders are immutable' using errcode = 'P0001';
end;
$$;

create trigger orders_immutable
  before update on public.orders
  for each row execute function public.unform_orders_immutable();

-- ----------------------------------------------------------- RLS + privileges
alter table public.products enable row level security;
alter table public.sessions enable row level security;
alter table public.turns    enable row level security;
alter table public.orders   enable row level security;

-- Intentionally no policies: anon/authenticated get zero rows even if a grant
-- were added later. service_role bypasses RLS.
revoke all on table public.products, public.sessions, public.turns, public.orders
  from public, anon, authenticated;

grant select, insert, update, delete on table public.products, public.sessions, public.turns, public.orders
  to service_role;

revoke all on function public.unform_orders_immutable() from public, anon, authenticated;

-- -------------------------------------------------------------- unform_commit
-- Single atomic write path for a turn (see src/repositories/contract.ts):
--   1. duplicate (session_id, turn_id)  -> {status:'duplicate_turn', response, revision, created_at}
--   2. unknown session                  -> {status:'not_found'}
--   3. stale expected revision          -> {status:'conflict', current_revision}
--   4. otherwise: state + revision+1, optional simulated order (idempotent on
--      confirmation_id), turn record    -> {status:'ok', revision, order, order_created}
-- Everything runs in the caller's transaction (one PostgREST request = one
-- transaction). The inner block is a savepoint so a concurrent duplicate turn
-- rolls back this call's session/order writes and replays the stored turn.
create function public.unform_commit(
  p_session_id        uuid,
  p_expected_revision integer,
  p_state             jsonb,
  p_turn_id           text,
  p_response          jsonb,
  p_order             jsonb default null
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_turn     public.turns%rowtype;
  v_order    public.orders%rowtype;
  v_revision integer;
  v_current  integer;
  v_created  boolean := false;
begin
  if p_state is null or jsonb_typeof(p_state) <> 'object' then
    raise exception 'p_state must be a json object' using errcode = '22023';
  end if;
  if p_order is not null and jsonb_typeof(p_order) <> 'object' then
    raise exception 'p_order must be a json object or null' using errcode = '22023';
  end if;

  -- 1. Replay a turn that was already committed.
  select * into v_turn from public.turns t
   where t.session_id = p_session_id and t.turn_id = p_turn_id;
  if found then
    return jsonb_build_object(
      'status', 'duplicate_turn',
      'response', v_turn.response,
      'revision', v_turn.revision,
      'created_at', v_turn.created_at);
  end if;

  begin
    -- 3. Optimistic revision check; also takes the row lock for this session.
    update public.sessions s
       set revision = s.revision + 1,
           state = p_state,
           updated_at = now()
     where s.id = p_session_id
       and s.revision = p_expected_revision
    returning s.revision into v_revision;

    if not found then
      select s.revision into v_current from public.sessions s where s.id = p_session_id;
      if not found then
        return jsonb_build_object('status', 'not_found');
      end if;
      -- A concurrent request may have committed this same turn meanwhile.
      select * into v_turn from public.turns t
       where t.session_id = p_session_id and t.turn_id = p_turn_id;
      if found then
        return jsonb_build_object(
          'status', 'duplicate_turn',
          'response', v_turn.response,
          'revision', v_turn.revision,
          'created_at', v_turn.created_at);
      end if;
      return jsonb_build_object('status', 'conflict', 'current_revision', v_current);
    end if;

    -- 4a. Simulated order, idempotent on confirmation_id.
    if p_order is not null then
      insert into public.orders (id, session_id, confirmation_id, reference, lines, total_inr, status, created_at)
      values (
        (p_order ->> 'id')::uuid,
        p_session_id,
        p_order ->> 'confirmationId',
        p_order ->> 'reference',
        p_order -> 'lines',
        (p_order ->> 'totalInr')::integer,
        'simulated',
        coalesce((p_order ->> 'createdAt')::timestamptz, now()))
      on conflict (confirmation_id) do nothing
      returning * into v_order;

      v_created := found;
      if not v_created then
        select * into v_order from public.orders o
         where o.confirmation_id = p_order ->> 'confirmationId';
        if v_order.session_id <> p_session_id then
          raise exception 'confirmation_id belongs to another session' using errcode = 'P0001';
        end if;
      end if;
    end if;

    -- 4b. Turn record (unique on session_id, turn_id).
    insert into public.turns (session_id, turn_id, revision, response)
    values (p_session_id, p_turn_id, v_revision, coalesce(p_response, 'null'::jsonb));

    return jsonb_build_object(
      'status', 'ok',
      'revision', v_revision,
      'order', case when p_order is null then null else to_jsonb(v_order) end,
      'order_created', v_created);
  exception
    when unique_violation then
      -- Concurrent duplicate of this turn committed first: savepoint rolled
      -- back our session/order writes; replay the stored turn instead.
      select * into v_turn from public.turns t
       where t.session_id = p_session_id and t.turn_id = p_turn_id;
      if found then
        return jsonb_build_object(
          'status', 'duplicate_turn',
          'response', v_turn.response,
          'revision', v_turn.revision,
          'created_at', v_turn.created_at);
      end if;
      raise;
  end;
end;
$$;

comment on function public.unform_commit(uuid, integer, jsonb, text, jsonb, jsonb) is
  'Atomic turn commit: revision check, turn idempotency, state write, optional idempotent simulated order.';

revoke all on function public.unform_commit(uuid, integer, jsonb, text, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.unform_commit(uuid, integer, jsonb, text, jsonb, jsonb) to service_role;

-- ------------------------------------------------------------------ retention
-- Deletes sessions (and, by cascade, their turns and simulated orders) that
-- have not been updated for p_days days. Returns the number of sessions
-- removed. Run manually from the SQL editor, or schedule with pg_cron:
--   select cron.schedule('unform-retention', '17 3 * * *', $$select public.unform_purge_sessions(14)$$);
create function public.unform_purge_sessions(p_days integer default 14)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_count integer;
begin
  if p_days is null or p_days < 0 then
    raise exception 'p_days must be >= 0' using errcode = '22023';
  end if;
  delete from public.sessions s
   where s.updated_at < now() - make_interval(days => p_days);
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.unform_purge_sessions(integer) from public, anon, authenticated;
grant execute on function public.unform_purge_sessions(integer) to service_role;
