create table public.todos (
  id bigint generated always as identity primary key,
  title text not null
);

alter table public.todos enable row level security;

create policy "Anyone can read todos"
  on public.todos
  for select
  to anon
  using (true);

grant select on public.todos to anon;

insert into public.todos (title)
values ('Supabase connection test');
