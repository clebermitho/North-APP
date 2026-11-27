-- North — avaliação pública + plano personalizado no cadastro + exclusão de conta
--
-- Fluxo: a pessoa faz a avaliação sem conta; o app gera o plano (src/lib/assessment/plan.ts)
-- e envia junto com o cadastro (user_metadata). O gatilho de cadastro aplica o plano.
-- Quem já tem conta pode refazer a avaliação e aplicar via public.apply_my_plan().

-- ---------------------------------------------------------------------------
-- Perfil: objetivo e dados usados pela regra de peso
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column goal text not null default 'hipertrofia'
    check (goal in ('hipertrofia', 'emagrecer', 'recomposicao', 'saude', 'forca')),
  add column sex text check (sex in ('m', 'f')),
  add column birth_year smallint check (birth_year between 1900 and 2100);

-- ---------------------------------------------------------------------------
-- Avaliações (histórico de respostas e planos gerados)
-- ---------------------------------------------------------------------------
create table public.assessments (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null default auth.uid() references auth.users (id) on delete cascade,
  answers           jsonb not null default '{}'::jsonb,
  plan              jsonb not null,
  health_consent_at timestamptz,
  created_at        timestamptz not null default now()
);
create index assessments_user_idx on public.assessments (user_id, created_at desc);
alter table public.assessments enable row level security;
create policy "own rows" on public.assessments for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Aplica um plano: metas no perfil, fila de treinos nova, peso inicial
-- ---------------------------------------------------------------------------
create function private.apply_plan(p_user uuid, p_plan jsonb, p_answers jsonb, p_consent timestamptz)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  prof   jsonb := p_plan -> 'profile';
  t      jsonb;
  e      jsonb;
  v_tpl  uuid;
  v_ex   uuid;
  v_pos  integer := 0;
  v_epos integer;
begin
  if jsonb_typeof(p_plan -> 'templates') is distinct from 'array'
     or jsonb_array_length(p_plan -> 'templates') not between 1 and 7 then
    raise exception 'Plano inválido: treinos' using errcode = '22023';
  end if;
  if length(p_plan::text) > 60000 then
    raise exception 'Plano grande demais' using errcode = '22023';
  end if;

  update public.profiles set
    display_name      = coalesce(nullif(left(trim(prof ->> 'display_name'), 40), ''), display_name),
    height_cm         = coalesce((prof ->> 'height_cm')::numeric, height_cm),
    kcal_target       = coalesce((prof ->> 'kcal_target')::integer, kcal_target),
    protein_target_g  = coalesce((prof ->> 'protein_target_g')::integer, protein_target_g),
    water_target_ml   = coalesce((prof ->> 'water_target_ml')::integer, water_target_ml),
    meal_interval_min = coalesce((prof ->> 'meal_interval_min')::integer, meal_interval_min),
    adaptation_weeks  = coalesce((prof ->> 'adaptation_weeks')::smallint, adaptation_weeks),
    goal              = coalesce(prof ->> 'goal', goal),
    sex               = coalesce(prof ->> 'sex', sex),
    birth_year        = coalesce((prof ->> 'birth_year')::smallint, birth_year),
    program_start_date = null
  where user_id = p_user;

  -- Fila nova. O histórico de treinos continua (cada sessão guarda o nome do treino).
  delete from public.workout_templates where user_id = p_user;

  for t in select value from jsonb_array_elements(p_plan -> 'templates') loop
    v_pos := v_pos + 1;
    insert into public.workout_templates (user_id, name, short_name, queue_position)
    values (p_user, left(t ->> 'name', 60), left(coalesce(nullif(t ->> 'short_name', ''), 'T' || v_pos), 12), v_pos)
    returning id into v_tpl;

    v_epos := 0;
    for e in select value from jsonb_array_elements(coalesce(t -> 'exercises', '[]'::jsonb)) loop
      v_epos := v_epos + 1;
      exit when v_epos > 12;
      v_ex := null;
      select id into v_ex from public.exercises
      where user_id = p_user and lower(name) = lower(e ->> 'name')
      limit 1;
      if v_ex is null then
        insert into public.exercises (user_id, name, muscle_group, equipment, weight_increment_kg)
        values (p_user, left(e ->> 'name', 80), e ->> 'muscle_group', e ->> 'equipment',
                coalesce((e ->> 'increment')::numeric, 2.5))
        returning id into v_ex;
      else
        update public.exercises set archived = false where id = v_ex;
      end if;
      insert into public.template_exercises
        (user_id, template_id, exercise_id, position, target_sets, reps_min, reps_max, rest_seconds, notes)
      values (p_user, v_tpl, v_ex, v_epos,
              (e ->> 'sets')::smallint, (e ->> 'reps_min')::smallint, (e ->> 'reps_max')::smallint,
              (e ->> 'rest_seconds')::smallint, nullif(left(e ->> 'notes', 200), ''));
    end loop;
  end loop;

  if (p_plan ->> 'start_weight_kg') is not null and (p_plan ->> 'start_date') is not null then
    insert into public.body_weights (user_id, measured_on, weight_kg)
    values (p_user, (p_plan ->> 'start_date')::date, (p_plan ->> 'start_weight_kg')::numeric)
    on conflict (user_id, measured_on) do update set weight_kg = excluded.weight_kg;
  end if;

  insert into public.assessments (user_id, answers, plan, health_consent_at)
  values (p_user, coalesce(p_answers, '{}'::jsonb), p_plan, p_consent);
end;
$$;

-- Ajusta as quantidades das refeições padrão (feitas para ~3.300 kcal) à meta da pessoa
create function private.scale_default_meals(p_user uuid, p_kcal integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_factor numeric := greatest(0.5, least(1.6, coalesce(p_kcal, 3300)::numeric / 3300));
begin
  update public.saved_meal_items
  set quantity_g = greatest(5, round(quantity_g * v_factor / 5) * 5)
  where user_id = p_user;
end;
$$;

-- ---------------------------------------------------------------------------
-- Cadastro: perfil + dados padrão + plano da avaliação (se veio junto)
-- ---------------------------------------------------------------------------
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_plan jsonb := new.raw_user_meta_data -> 'plan';
begin
  insert into public.profiles (user_id, display_name, height_cm)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)), null)
  on conflict (user_id) do nothing;

  perform private.seed_user_defaults(new.id);

  if v_plan is not null then
    begin
      perform private.apply_plan(
        new.id, v_plan, new.raw_user_meta_data -> 'answers',
        nullif(new.raw_user_meta_data ->> 'health_consent_at', '')::timestamptz
      );
      perform private.scale_default_meals(new.id, (v_plan -> 'profile' ->> 'kcal_target')::integer);
    exception when others then
      -- Plano com problema não pode impedir o cadastro: fica o programa padrão
      raise warning 'apply_plan falhou para %: %', new.id, sqlerrm;
    end;
    -- O plano já foi salvo nas tabelas; tira do metadata para o token ficar leve
    update auth.users
    set raw_user_meta_data = raw_user_meta_data - 'plan' - 'answers'
    where id = new.id;
  end if;

  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- RPCs do app
-- ---------------------------------------------------------------------------
create function public.apply_my_plan(p_plan jsonb, p_answers jsonb default '{}'::jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'Não autenticado' using errcode = '42501';
  end if;
  perform private.apply_plan(v_uid, p_plan, p_answers, now());
end;
$$;

-- Exclui a conta e todos os dados (LGPD: direito de eliminação)
create function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'Não autenticado' using errcode = '42501';
  end if;
  -- As sessões de treino referenciam exercícios com "restrict": apagar antes
  delete from public.workout_sessions where user_id = v_uid;
  delete from auth.users where id = v_uid;
end;
$$;

revoke execute on function public.apply_my_plan(jsonb, jsonb) from public, anon;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.apply_my_plan(jsonb, jsonb) to authenticated;
grant execute on function public.delete_my_account() to authenticated;
revoke all on function private.apply_plan(uuid, jsonb, jsonb, timestamptz) from public;
revoke all on function private.scale_default_meals(uuid, integer) from public;
