-- Articles for movewiththrive.com/blog. Read by the "blog" function; edited in the Supabase dashboard. Photos are in the public "blog" storage bucket.
create table public.posts (
  slug text primary key check (slug ~ '^[a-z0-9-]+$'),
  title text not null,
  description text not null, -- shown in search results and under the title
  category text not null check (category in ('Training', 'Nutrition', 'Health')),
  format text not null, -- e.g. "Checklist"
  image text not null, -- file name in the "blog" bucket
  image_alt text not null,
  takeaways jsonb not null default '[]',
  body text not null, -- Markdown
  sources jsonb not null default '[]', -- [{ "title": "", "url": "" }]
  related jsonb not null default '[]', -- slugs
  published boolean not null default false,
  published_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.posts enable row level security;
revoke all on public.posts from anon, authenticated;
grant select, insert, update, delete on public.posts to service_role;

insert into storage.buckets (id, name, public) values ('blog', 'blog', true);
