export const DDL = `
-- Holo schema (mirrors src/db/schema.ts). Applied idempotently at startup.
create table if not exists expenses (
  id integer primary key autoincrement,
  amount_minor integer not null check (amount_minor > 0),
  currency text not null check (currency in ('INR', 'USD')),
  captured_rate integer,
  amount_inr_minor integer,
  category text not null,
  paid_by text not null,
  date text not null,
  description text,
  created_at text not null default (unixepoch()),
  updated_at text not null default (unixepoch()),
  check (currency != 'USD' or (captured_rate is not null and amount_inr_minor is not null))
);

create table if not exists loans (
  id integer primary key autoincrement,
  name text not null,
  principal_minor integer not null check (principal_minor > 0),
  currency text not null check (currency in ('INR', 'USD')),
  annual_rate_bps integer not null check (annual_rate_bps >= 0),
  tenure_months integer not null check (tenure_months > 0),
  start_date text not null,
  paid_by text not null,
  created_at text not null default (unixepoch()),
  updated_at text not null default (unixepoch())
);

create table if not exists prepayments (
  id integer primary key autoincrement,
  loan_id integer not null references loans(id) on delete cascade,
  amount_minor integer not null check (amount_minor > 0),
  currency text not null check (currency in ('INR', 'USD')),
  date text not null,
  created_at text not null default (unixepoch()),
  updated_at text not null default (unixepoch())
);

create table if not exists investments (
  id integer primary key autoincrement,
  name text,
  current_value_minor integer not null check (current_value_minor >= 0),
  currency text not null check (currency in ('INR', 'USD')),
  type text not null check (type in ('stock','mutual_fund','etf','fixed_deposit','ppf','epf','cash','rsu','espp','other')),
  sip_amount_minor integer,
  sip_day_of_month integer check (sip_day_of_month is null or sip_day_of_month between 1 and 28),
  expected_return_bps integer check (expected_return_bps is null or expected_return_bps >= 0),
  grant_price_minor integer,
  shares real,
  start_date text not null,
  paid_by text not null,
  notes text,
  created_at text not null default (unixepoch()),
  updated_at text not null default (unixepoch()),
  check ((sip_amount_minor is null) = (sip_day_of_month is null))
);

create table if not exists exchange_rates (
  id integer primary key check (id = 1),
  rate_bps integer not null,
  source text not null default 'manual' check (source in ('manual', 'frankfurter')),
  updated_at text not null default (unixepoch())
);

insert or ignore into exchange_rates (id, rate_bps, source) values (1, 830000, 'manual');`;
