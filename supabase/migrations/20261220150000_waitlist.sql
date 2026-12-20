-- Emails left on movewiththrive.com before launch. Only the "waitlist" function and the Supabase dashboard can read or write them.
create table public.waitlist (
  email text primary key check (char_length(email) <= 254 and email = lower(email)),
  source text, -- where the visitor came from, e.g. "instagram" for /waitlist?from=instagram
  created_at timestamptz not null default now()
);

-- Recent sign-ups per visitor, to stop floods. IP addresses are scrambled first; rows go away after an hour, at the next sign-up.
create table public.waitlist_attempts (
  visitor text not null,
  created_at timestamptz not null default now()
);
create index on public.waitlist_attempts (visitor, created_at);

alter table public.waitlist enable row level security;
alter table public.waitlist_attempts enable row level security;
revoke all on public.waitlist, public.waitlist_attempts from anon, authenticated;
grant select, insert, update, delete on public.waitlist, public.waitlist_attempts to service_role;

-- Saves an email once. Returns false when this visitor has tried 20 times in the last hour.
create function public.join_waitlist(p_email text, p_source text, p_visitor text) returns boolean
language plpgsql set search_path = '' as $$
begin
  delete from public.waitlist_attempts where created_at < now() - interval '1 hour';
  if (select count(*) from public.waitlist_attempts where visitor = p_visitor) >= 20 then
    return false;
  end if;
  insert into public.waitlist_attempts (visitor) values (p_visitor);
  insert into public.waitlist (email, source) values (lower(p_email), p_source) on conflict (email) do nothing;
  return true;
end $$;
revoke execute on function public.join_waitlist(text, text, text) from public, anon, authenticated;
grant execute on function public.join_waitlist(text, text, text) to service_role;
