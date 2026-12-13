-- Contracts portal: production schema for Supabase (Postgres + Auth + Storage).
-- Run once in the Supabase SQL editor. Mirrors src/types.ts.
-- Roles: admin (everything), legal (edit contracts, decisions, notes), ap (read contracts, run invoice checks).
-- New sign-ups have no role and see nothing until an admin assigns one.

create type app_role as enum ('admin', 'ap', 'legal');
create type entity_type as enum ('Facility', 'Dialysis', 'Home Care', 'Hospice', 'Corporate');
create type contract_status as enum ('draft', 'under_review', 'active', 'expired', 'terminated');
create type renewal_decision as enum ('renew', 'renegotiate', 'terminate');
create type check_result as enum ('match', 'mismatch', 'no_contract');

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  email text not null,
  full_name text not null default '',
  role app_role            -- null until an admin grants access
);

create table settings (key text primary key, value text not null);

create or replace function current_role_is(variadic roles app_role[]) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = any(roles));
$$;

create table facilities (
  id uuid primary key default gen_random_uuid(),
  code text unique,
  name text not null,
  city text, state text, region text,
  entity_type entity_type not null default 'Facility'
);

create table service_lines (
  id uuid primary key default gen_random_uuid(),
  facility_id uuid not null references facilities on delete cascade,
  line_type text not null,          -- SNF, ALF, IRF, Memory Care...
  beds int
);

create table vendors (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  category text,
  contact_name text, contact_email text, phone text,
  aliases text[] not null default '{}'  -- old spellings merged into this vendor
);

-- Contract groups and types, e.g. Maintenance > Trash. Fields lists the type-specific fields.
create table contract_types (
  name text primary key,
  group_name text not null,
  required boolean not null default false,
  fields text[] not null default '{}'
);

create table contracts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  contract_type text not null default 'service',  -- service | physician | transfer | other
  category text not null references contract_types(name) on update cascade,
  vendor_id uuid not null references vendors,
  counterparty_signer text,
  status contract_status not null default 'draft',
  effective_date date not null,
  expiry_date date,
  auto_renew boolean not null default false,
  renewal_term_months int,
  notice_days int,
  has_cost boolean not null default true,
  document_path text,               -- path in the 'contracts' storage bucket
  document_name text,
  legal_owner text,
  summary text not null default '',
  attributes jsonb not null default '{}',
  is_master boolean not null default false,
  decision renewal_decision,
  decision_owner text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table contract_scopes (
  id uuid primary key default gen_random_uuid(),
  contract_id uuid not null references contracts on delete cascade,
  facility_id uuid not null references facilities on delete cascade,
  service_line_id uuid references service_lines on delete set null
);

create table price_terms (
  id uuid primary key default gen_random_uuid(),
  contract_id uuid not null references contracts on delete cascade,
  facility_id uuid references facilities,   -- null = every covered facility
  description text not null,
  rate numeric(14,4) not null,
  unit text not null,
  frequency text not null,
  expected_quantity numeric not null default 1,
  monthly_cap numeric(14,2),
  escalator_pct numeric(6,3) not null default 0,
  start_date date not null
);

create table contract_notes (
  id uuid primary key default gen_random_uuid(),
  contract_id uuid not null references contracts on delete cascade,
  author text not null,
  body text not null,
  created_at timestamptz not null default now()
);

create table invoice_checks (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references vendors,
  facility_id uuid not null references facilities,
  invoice_number text not null,
  invoice_date date not null,
  lines jsonb not null,
  billed_total numeric(14,2) not null,
  expected_total numeric(14,2) not null,
  variance numeric(14,2) not null,
  result check_result not null,
  issues text[] not null default '{}',
  checked_by text not null,
  created_at timestamptz not null default now()
);

create index on contract_scopes (facility_id);
create index on contract_scopes (contract_id);
create index on price_terms (contract_id);
create index on contracts (vendor_id);
create index on contracts (expiry_date);
create index on invoice_checks (vendor_id, facility_id);

-- Row-level security: every signed-in staff member can read; writes depend on role.
alter table profiles enable row level security;
alter table settings enable row level security;
alter table facilities enable row level security;
alter table service_lines enable row level security;
alter table vendors enable row level security;
alter table contract_types enable row level security;
alter table contracts enable row level security;
alter table contract_scopes enable row level security;
alter table price_terms enable row level security;
alter table contract_notes enable row level security;
alter table invoice_checks enable row level security;

create policy "staff read settings" on settings for select using (current_role_is('admin','ap','legal'));
create policy "admin writes settings" on settings for all using (current_role_is('admin')) with check (current_role_is('admin'));
create policy "read own profile" on profiles for select using (id = auth.uid() or current_role_is('admin'));
create policy "admin manages profiles" on profiles for all using (current_role_is('admin')) with check (current_role_is('admin'));

do $$
declare t text;
begin
  foreach t in array array['facilities','service_lines','vendors','contract_types','contracts','contract_scopes','price_terms','contract_notes','invoice_checks'] loop
    execute format('create policy "staff read" on %I for select using (current_role_is(''admin'',''ap'',''legal''))', t);
  end loop;
  foreach t in array array['facilities','service_lines','contract_types'] loop
    execute format('create policy "admin writes" on %I for all using (current_role_is(''admin'')) with check (current_role_is(''admin''))', t);
  end loop;
  foreach t in array array['vendors','contracts','contract_scopes','price_terms'] loop
    execute format('create policy "legal writes" on %I for all using (current_role_is(''admin'',''legal'')) with check (current_role_is(''admin'',''legal''))', t);
  end loop;
end $$;

create policy "staff add notes" on contract_notes for insert with check (current_role_is('admin','ap','legal'));
create policy "ap records checks" on invoice_checks for insert with check (current_role_is('admin','ap'));

-- Signed contract PDFs: private bucket, readable by staff, writable by admin and legal.
insert into storage.buckets (id, name, public) values ('contracts', 'contracts', false) on conflict do nothing;
create policy "staff read documents" on storage.objects for select using (bucket_id = 'contracts' and current_role_is('admin','ap','legal'));
create policy "legal uploads documents" on storage.objects for insert with check (bucket_id = 'contracts' and current_role_is('admin','legal'));
create policy "legal removes documents" on storage.objects for delete using (bucket_id = 'contracts' and current_role_is('admin','legal'));

-- New sign-ups get a profile with the lowest-privilege role; an admin promotes them.
-- Roles granted ahead of sign-up: when this email signs up, the profile gets this role.
create table pending_roles (email text primary key, role app_role not null);
alter table pending_roles enable row level security;
create policy "admin manages pending roles" on pending_roles for all using (current_role_is('admin')) with check (current_role_is('admin'));

create or replace function handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, email, full_name, role)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', ''),
          (select role from pending_roles where lower(email) = lower(new.email)));
  delete from pending_roles where lower(email) = lower(new.email);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

-- Grants: signed-in users reach tables only through the RLS policies above; anonymous visitors get nothing.
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke execute on all functions in schema public from anon, public;
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on function current_role_is(app_role[]) to authenticated;
revoke execute on function handle_new_user() from authenticated;
