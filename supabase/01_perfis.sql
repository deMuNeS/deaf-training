-- Perfis: o nome de usuário de cada conta.
-- Como usar: no Supabase, abra "SQL Editor", cole este arquivo inteiro e clique em "Run".
-- Pode rodar de novo sem problema (não apaga nada).

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- 3 a 20 caracteres: letras minúsculas, números e _ (tudo minúsculo: "Ana" e "ana" seriam o mesmo nome)
  constraint profiles_username_format check (username ~ '^[a-z0-9_]{3,20}$')
);

-- Regras de segurança (RLS): o nome é público (vai aparecer nos rankings),
-- mas cada pessoa só cria e muda o próprio perfil.
alter table public.profiles enable row level security;

drop policy if exists "perfis: todos veem" on public.profiles;
create policy "perfis: todos veem" on public.profiles
  for select using (true);

drop policy if exists "perfis: cada um cria o seu" on public.profiles;
create policy "perfis: cada um cria o seu" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);

drop policy if exists "perfis: cada um muda o seu" on public.profiles;
create policy "perfis: cada um muda o seu" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

grant select on public.profiles to anon, authenticated;
grant insert, update on public.profiles to authenticated;

-- Guarda quando o nome foi trocado pela última vez
create or replace function public.profiles_touch()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.profiles_touch();
