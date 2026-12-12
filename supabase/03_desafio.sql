-- Desafio do dia: 7 perguntas de música e cultura por dia, iguais para todo mundo.
-- Cada pergunta aceita várias respostas certas, e as que pouca gente deu valem mais.
-- Como usar: no Supabase, abra "SQL Editor", cole este arquivo inteiro e clique em "Run".
-- Depois rode o 04_desafio_perguntas.sql (as perguntas e o dicionário).
-- Pode rodar de novo sem problema (não apaga nada).

-- ---------------------------------------------------------------- tabelas

-- As perguntas
create table if not exists public.challenge_prompts (
  id text primary key,
  text_en text not null,
  text_pt text not null,
  active boolean not null default true
);

-- O dicionário: as respostas já conferidas de cada pergunta, certas ou erradas.
-- fame: o quanto a resposta é conhecida, de 1 (só fã ou especialista) a 5 (quase todo mundo).
-- Enquanto pouca gente jogou, ela é o palpite de quantos pontos a resposta vale.
create table if not exists public.challenge_entries (
  id bigint generated always as identity primary key,
  prompt_id text not null references public.challenge_prompts (id) on delete cascade,
  name_en text not null,
  name_pt text not null,
  fame smallint not null default 3 check (fame between 1 and 5),
  valid boolean not null default true,
  source text not null default 'seed', -- seed (do arquivo), llm (conferida pelo Claude) ou admin
  created_at timestamptz not null default now(),
  unique (prompt_id, name_en)
);

-- Jeitos de escrever cada resposta (sem acento, minúsculo, sem pontuação), para achar no dicionário
create table if not exists public.challenge_aliases (
  prompt_id text not null references public.challenge_prompts (id) on delete cascade,
  norm text not null,
  entry_id bigint not null references public.challenge_entries (id) on delete cascade,
  primary key (prompt_id, norm)
);

-- As 7 perguntas de cada dia, escolhidas na primeira visita do dia
create table if not exists public.challenge_days (
  day date not null,
  slot smallint not null check (slot between 0 and 6),
  prompt_id text not null references public.challenge_prompts (id),
  primary key (day, slot)
);

-- Cada resposta de cada pessoa. A hora em que a pergunta apareceu é anotada pelo servidor,
-- então não dá para ganhar tempo mexendo no navegador.
-- status: open (na tela), answered (respondida), late (acabou o tempo), skipped (pulada)
create table if not exists public.challenge_plays (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  slot smallint not null check (slot between 0 and 6),
  prompt_id text not null references public.challenge_prompts (id),
  served_at timestamptz not null default now(),
  answered_at timestamptz,
  raw text,
  norm text,
  status text not null default 'open' check (status in ('open', 'answered', 'late', 'skipped')),
  primary key (user_id, day, slot)
);

-- Suspeitas de trapaça. Quem tem duas ou mais no dia sai do ranking público daquele dia,
-- sem aviso e sem perder nada, até alguém revisar.
create table if not exists public.challenge_flags (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  reason text not null,
  created_at timestamptz not null default now()
);

create index if not exists challenge_plays_day on public.challenge_plays (day, slot);
create index if not exists challenge_flags_day on public.challenge_flags (day, user_id);

-- Ninguém lê nem escreve nessas tabelas direto: só pelas funções abaixo e pela função
-- do servidor que confere as respostas (supabase/functions/desafio-resposta).
alter table public.challenge_prompts enable row level security;
alter table public.challenge_entries enable row level security;
alter table public.challenge_aliases enable row level security;
alter table public.challenge_days enable row level security;
alter table public.challenge_plays enable row level security;
alter table public.challenge_flags enable row level security;
revoke all on public.challenge_prompts, public.challenge_entries, public.challenge_aliases,
  public.challenge_days, public.challenge_plays, public.challenge_flags from anon, authenticated;

-- ---------------------------------------------------------------- o dia e as perguntas dele

-- O desafio muda à meia-noite do horário de Brasília
create or replace function public.challenge_today()
returns date language sql stable set search_path = '' as $$
  select (now() at time zone 'America/Sao_Paulo')::date
$$;

-- Escolhe as 7 perguntas do dia na primeira visita: primeiro as que nunca saíram
-- (ou saíram há mais tempo), sorteadas pela data, para todo mundo receber as mesmas.
create or replace function public.challenge_ensure_day(d date)
returns void language sql security definer set search_path = '' as $$
  insert into public.challenge_days (day, slot, prompt_id)
  select d, (s.rn - 1)::smallint, s.id
  from (
    select p.id, row_number() over (order by u.last nulls first, md5(p.id || d::text)) as rn
    from public.challenge_prompts p
    left join lateral (
      select max(cd.day) as last from public.challenge_days cd where cd.prompt_id = p.id and cd.day < d
    ) u on true
    where p.active
  ) s
  where s.rn <= 7 and not exists (select 1 from public.challenge_days x where x.day = d)
  on conflict do nothing
$$;

-- ---------------------------------------------------------------- pontos

-- Faixa de raridade de uma resposta certa, de 1 (quase todo mundo deu) a 6 (quase ninguém).
-- same: quantas OUTRAS pessoas deram a mesma resposta; others: quantas outras acertaram.
-- No começo do dia vale mais o palpite do dicionário (fame); com mais gente jogando,
-- passam a valer as respostas de verdade.
create or replace function public.challenge_tier(same bigint, others bigint, fame smallint)
returns smallint language sql immutable set search_path = '' as $$
  select (case
    when s.share >= 0.30 then 1
    when s.share >= 0.15 then 2
    when s.share >= 0.07 then 3
    when s.share >= 0.03 then 4
    when s.share >= 0.01 then 5
    else 6
  end)::smallint
  from (
    select (same + 20 * (array[0.012, 0.04, 0.09, 0.18, 0.35])[fame::int]) / (others + 20) as share
  ) s
$$;

-- Pontos de cada faixa
create or replace function public.challenge_tier_points(tier smallint)
returns int language sql immutable set search_path = '' as $$
  select coalesce((array[10, 25, 45, 65, 85, 100])[tier::int], 0)
$$;

-- Todas as respostas do dia com faixa e pontos. Muda ao longo do dia, conforme mais gente joga.
create or replace function public.challenge_scored(d date)
returns table (user_id uuid, slot smallint, entry_id bigint, valid boolean, tier smallint, points int)
language sql stable security definer set search_path = '' as $$
  with a as (
    select p.user_id as uid, p.slot as sl, e.id as eid, e.valid as ok, e.fame as fm
    from public.challenge_plays p
    join public.challenge_aliases al on al.prompt_id = p.prompt_id and al.norm = p.norm
    join public.challenge_entries e on e.id = al.entry_id
    where p.day = d and p.status = 'answered'
  ),
  same as (select a.sl, a.eid, count(*) as n from a where a.ok group by a.sl, a.eid),
  total as (select a.sl, count(*) as n from a where a.ok group by a.sl),
  t as (
    select a.*, case when a.ok then public.challenge_tier(s.n - 1, tt.n - 1, a.fm) end as tr
    from a
    left join same s on s.sl = a.sl and s.eid = a.eid
    left join total tt on tt.sl = a.sl
  )
  select t.uid, t.sl, t.eid, t.ok, t.tr, public.challenge_tier_points(t.tr) from t
$$;

-- As respostas certas mais dadas numa pergunta do dia (até 5), com a porcentagem
create or replace function public.challenge_top(d date, p_slot smallint)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('name_en', t.name_en, 'name_pt', t.name_pt, 'share', t.share)
    order by t.n desc, t.name_en), '[]'::jsonb)
  from (
    select e.name_en, e.name_pt, count(*) as n, round(100.0 * count(*) / sum(count(*)) over ()) as share
    from public.challenge_plays p
    join public.challenge_aliases al on al.prompt_id = p.prompt_id and al.norm = p.norm
    join public.challenge_entries e on e.id = al.entry_id and e.valid
    where p.day = d and p.slot = p_slot and p.status = 'answered'
    group by e.id, e.name_en, e.name_pt
    order by n desc, e.name_en
    limit 5
  ) t
$$;

-- As jogadas de uma pessoa num dia, prontas para a tela
create or replace function public.challenge_plays_json(uid uuid, d date)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'slot', p.slot,
    'status', p.status,
    'text_en', pr.text_en,
    'text_pt', pr.text_pt,
    'raw', p.raw,
    'checked', e.id is not null,
    'valid', e.valid,
    'name_en', e.name_en,
    'name_pt', e.name_pt,
    'tier', s.tier,
    'points', coalesce(s.points, 0),
    'seconds_left', case when p.status = 'open'
      then greatest(0, 25 - extract(epoch from now() - p.served_at)) end,
    'top', case when p.status <> 'open' then public.challenge_top(d, p.slot) end
  ) order by p.slot), '[]'::jsonb)
  from public.challenge_plays p
  join public.challenge_prompts pr on pr.id = p.prompt_id
  left join public.challenge_aliases al on al.prompt_id = p.prompt_id and al.norm = p.norm
  left join public.challenge_entries e on e.id = al.entry_id
  left join public.challenge_scored(d) s on s.user_id = p.user_id and s.slot = p.slot
  where p.user_id = uid and p.day = d
$$;

-- Fecha as perguntas que passaram do tempo (25 segundos e uma folga para a internet)
create or replace function public.challenge_close_late(uid uuid, d date)
returns void language sql security definer set search_path = '' as $$
  update public.challenge_plays set status = 'late'
  where user_id = uid and day = d and status = 'open' and now() > served_at + interval '28 seconds'
$$;

-- Anota a resposta que chegou (chamada só pela função do servidor). O tempo é conferido
-- pelo relógio do banco, e a linha fica travada para a mesma resposta não contar duas vezes.
create or replace function public.challenge_record_answer(uid uuid, p_slot int, p_raw text, p_norm text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  d date := public.challenge_today();
  play public.challenge_plays;
  elapsed numeric;
begin
  select * into play from public.challenge_plays p
  where p.user_id = uid and p.day = d and p.slot = p_slot
  for update;
  if not found or play.status <> 'open' then
    return jsonb_build_object('ok', false, 'day', d);
  end if;
  elapsed := extract(epoch from now() - play.served_at);
  if elapsed > 28 then
    update public.challenge_plays set status = 'late' where user_id = uid and day = d and slot = p_slot;
    return jsonb_build_object('ok', false, 'day', d);
  end if;
  update public.challenge_plays
  set status = 'answered', answered_at = now(), raw = p_raw, norm = p_norm
  where user_id = uid and day = d and slot = p_slot;
  -- Ninguém lê a pergunta e digita uma resposta em menos de um segundo
  if elapsed < 0.8 then
    insert into public.challenge_flags (user_id, day, reason)
    values (uid, d, format('resposta em %s s', round(elapsed, 2)));
  end if;
  return jsonb_build_object('ok', true, 'day', d, 'prompt_id', play.prompt_id);
end;
$$;

-- ---------------------------------------------------------------- o que o site chama

-- Como está o desafio de hoje para quem está logado
create or replace function public.challenge_status()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  d date := public.challenge_today();
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  perform public.challenge_ensure_day(d);
  perform public.challenge_close_late(uid, d);
  return jsonb_build_object(
    'day', d,
    'number', (select count(distinct cd.day) from public.challenge_days cd where cd.day <= d),
    'total', (select count(*) from public.challenge_days cd where cd.day = d),
    'plays', public.challenge_plays_json(uid, d)
  );
end;
$$;

-- Mostra uma pergunta e começa a contar o tempo. Uma de cada vez, na ordem.
-- Abrir de novo a mesma pergunta não zera o tempo.
create or replace function public.challenge_start(p_slot int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  d date := public.challenge_today();
  pid text;
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  perform public.challenge_ensure_day(d);
  perform public.challenge_close_late(uid, d);
  -- Quem já foi para a próxima desistiu da anterior: se o tempo dela acabou, fecha
  update public.challenge_plays set status = 'late'
  where user_id = uid and day = d and status = 'open' and slot <> p_slot
    and now() > served_at + interval '25 seconds';
  select cd.prompt_id into pid from public.challenge_days cd where cd.day = d and cd.slot = p_slot;
  if pid is null then raise exception 'no_such_question'; end if;
  if exists (
    select 1 from public.challenge_plays p
    where p.user_id = uid and p.day = d and p.status = 'open' and p.slot <> p_slot
  ) or (
    select count(*) from public.challenge_plays p where p.user_id = uid and p.day = d and p.slot < p_slot
  ) < p_slot then
    raise exception 'out_of_order';
  end if;
  insert into public.challenge_plays (user_id, day, slot, prompt_id)
  values (uid, d, p_slot, pid)
  on conflict do nothing;
  return public.challenge_status();
end;
$$;

-- Pula a pergunta que está na tela (vale 0). Se o tempo já acabou, conta como "acabou o tempo".
create or replace function public.challenge_skip(p_slot int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  update public.challenge_plays
  set status = case when now() > served_at + interval '25 seconds' then 'late' else 'skipped' end,
    answered_at = now()
  where user_id = uid and day = public.challenge_today() and slot = p_slot and status = 'open';
  return public.challenge_status();
end;
$$;

-- Ranking do dia: os 20 primeiros e a posição de quem pediu.
-- Só aparece quem tem nome de usuário. Quem está sob suspeita no dia só vê a si mesmo.
create or replace function public.challenge_ranking()
returns jsonb language sql stable security definer set search_path = '' as $$
  with d as (select public.challenge_today() as day),
  totals as (
    select s.user_id, sum(s.points)::int as points
    from d, public.challenge_scored(d.day) s
    group by s.user_id
  ),
  shown as (
    select t.user_id, t.points, pf.username
    from totals t
    join public.profiles pf on pf.id = t.user_id
    where t.user_id = auth.uid() or (
      select count(*) from public.challenge_flags f, d
      where f.user_id = t.user_id and f.day = d.day
    ) < 2
  ),
  ranked as (
    select shown.*, rank() over (order by shown.points desc) as pos from shown
  )
  select jsonb_build_object(
    'players', (select count(*) from ranked),
    'top', coalesce((
      select jsonb_agg(jsonb_build_object('pos', r.pos, 'username', r.username, 'points', r.points,
        'me', r.user_id = auth.uid()) order by r.pos, r.username)
      from (select * from ranked order by pos, username limit 20) r
    ), '[]'::jsonb),
    'me', (select jsonb_build_object('pos', r.pos, 'points', r.points) from ranked r where r.user_id = auth.uid())
  )
$$;

-- ---------------------------------------------------------------- permissões

-- As funções internas só rodam por dentro das outras e pela função do servidor
revoke execute on function public.challenge_ensure_day(date), public.challenge_scored(date),
  public.challenge_top(date, smallint), public.challenge_plays_json(uuid, date),
  public.challenge_close_late(uuid, date), public.challenge_record_answer(uuid, int, text, text)
  from public, anon, authenticated;
grant execute on function public.challenge_plays_json(uuid, date), public.challenge_close_late(uuid, date),
  public.challenge_record_answer(uuid, int, text, text)
  to service_role;

-- O que o site chama: só para quem está logado
revoke execute on function public.challenge_status(), public.challenge_start(int),
  public.challenge_skip(int), public.challenge_ranking()
  from public, anon;
grant execute on function public.challenge_status(), public.challenge_start(int),
  public.challenge_skip(int), public.challenge_ranking()
  to authenticated;
