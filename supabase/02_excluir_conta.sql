-- Excluir a própria conta (botão em Configurações → Privacidade e segurança → Excluir conta).
-- O site não pode apagar um usuário sozinho: esta função roda com permissão do banco,
-- mas só apaga quem está chamando (auth.uid()). O perfil (@nome) some junto (on delete cascade).
-- Como usar: Supabase → SQL Editor → New query → cole tudo → Run.

create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

-- Só quem está conectado pode chamar
revoke all on function public.delete_own_account() from public, anon;
grant execute on function public.delete_own_account() to authenticated;
