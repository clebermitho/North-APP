-- North — funções do app (RPC) e dados iniciais de cada usuário novo

-- ---------------------------------------------------------------------------
-- Treino: iniciar sessão a partir de um modelo da fila
-- Retorna a sessão em andamento, se já existir uma.
-- ---------------------------------------------------------------------------
create function public.start_workout(p_template_id uuid)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_session uuid;
  v_name    text;
begin
  select id into v_session
  from public.workout_sessions
  where user_id = (select auth.uid()) and status = 'in_progress';

  if v_session is not null then
    return v_session;
  end if;

  select name into v_name from public.workout_templates where id = p_template_id;
  if v_name is null then
    raise exception 'Treino não encontrado' using errcode = 'P0002';
  end if;

  insert into public.workout_sessions (template_id, template_name)
  values (p_template_id, v_name)
  returning id into v_session;

  insert into public.session_exercises (session_id, exercise_id, position, target_sets, reps_min, reps_max, rest_seconds)
  select v_session, te.exercise_id, te.position, te.target_sets, te.reps_min, te.reps_max, te.rest_seconds
  from public.template_exercises te
  where te.template_id = p_template_id;

  return v_session;
end;
$$;

-- ---------------------------------------------------------------------------
-- Treino: séries da última vez que cada exercício foi feito (treinos concluídos)
-- ---------------------------------------------------------------------------
create function public.last_performance(p_exercise_ids uuid[], p_exclude_session uuid default null)
returns table (
  exercise_id  uuid,
  session_id   uuid,
  performed_at timestamptz,
  set_number   smallint,
  weight_kg    numeric,
  reps         smallint,
  rir          smallint
)
language sql
stable
security invoker
set search_path = ''
as $$
  with last_session as (
    select distinct on (ss.exercise_id) ss.exercise_id, ss.session_id, ws.started_at
    from public.session_sets ss
    join public.workout_sessions ws on ws.id = ss.session_id
    where ss.exercise_id = any (p_exercise_ids)
      and ws.status = 'completed'
      and not ss.is_warmup
      and (p_exclude_session is null or ws.id <> p_exclude_session)
    order by ss.exercise_id, ws.started_at desc
  )
  select ss.exercise_id, ss.session_id, ls.started_at, ss.set_number, ss.weight_kg, ss.reps, ss.rir
  from last_session ls
  join public.session_sets ss on ss.session_id = ls.session_id and ss.exercise_id = ls.exercise_id
  where not ss.is_warmup
  order by ss.exercise_id, ss.set_number;
$$;

-- ---------------------------------------------------------------------------
-- Dieta: registrar uma refeição salva com 1 toque
-- ---------------------------------------------------------------------------
create function public.log_saved_meal(p_meal_id uuid, p_log_date date, p_factor numeric default 1)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_group uuid := gen_random_uuid();
  v_rows  integer;
begin
  if p_factor is null or p_factor <= 0 or p_factor > 10 then
    raise exception 'Fator inválido' using errcode = '22023';
  end if;

  insert into public.food_logs
    (log_date, entry_group, meal_name, saved_meal_id, food_id, food_name, quantity_g, kcal, protein_g, carbs_g, fat_g)
  select
    p_log_date, v_group, m.name, m.id, f.id, f.name,
    round(i.quantity_g * p_factor, 1),
    round(f.kcal_100    * i.quantity_g * p_factor / 100, 1),
    round(f.protein_100 * i.quantity_g * p_factor / 100, 1),
    round(f.carbs_100   * i.quantity_g * p_factor / 100, 1),
    round(f.fat_100     * i.quantity_g * p_factor / 100, 1)
  from public.saved_meals m
  join public.saved_meal_items i on i.saved_meal_id = m.id
  join public.foods f on f.id = i.food_id
  where m.id = p_meal_id;

  get diagnostics v_rows = row_count;
  if v_rows = 0 then
    raise exception 'Refeição vazia ou não encontrada' using errcode = 'P0002';
  end if;

  return v_group;
end;
$$;

revoke execute on function public.start_workout(uuid) from public, anon;
revoke execute on function public.last_performance(uuid[], uuid) from public, anon;
revoke execute on function public.log_saved_meal(uuid, date, numeric) from public, anon;
grant execute on function public.start_workout(uuid) to authenticated;
grant execute on function public.last_performance(uuid[], uuid) to authenticated;
grant execute on function public.log_saved_meal(uuid, date, numeric) to authenticated;

-- ---------------------------------------------------------------------------
-- Dados iniciais: programa Superior/Inferior, biblioteca de exercícios,
-- alimentos baratos (valores da tabela TACO, por 100 g) e refeições salvas.
-- Tudo é do usuário e pode ser editado no app.
-- ---------------------------------------------------------------------------
create function private.seed_user_defaults(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.exercises where user_id = p_user) then
    return; -- já semeado
  end if;

  -- Biblioteca de exercícios
  insert into public.exercises (user_id, name, muscle_group, equipment, weight_increment_kg)
  select p_user, v.name, v.grp, v.eq, v.inc
  from (values
    ('Supino reto com barra',          'peito',       'barra',         2.5),
    ('Supino reto com halteres',       'peito',       'halteres',      2.0),
    ('Supino inclinado com halteres',  'peito',       'halteres',      2.0),
    ('Crucifixo na máquina',           'peito',       'maquina',       5.0),
    ('Flexão de braço',                'peito',       'peso_corporal', 2.5),
    ('Remada curvada com barra',       'costas',      'barra',         2.5),
    ('Remada baixa no cabo',           'costas',      'polia',         2.5),
    ('Remada unilateral com halter',   'costas',      'halteres',      2.0),
    ('Remada cavalinho',               'costas',      'barra',         2.5),
    ('Puxada frontal aberta',          'costas',      'polia',         2.5),
    ('Puxada supinada',                'costas',      'polia',         2.5),
    ('Puxada com triângulo',           'costas',      'polia',         2.5),
    ('Barra fixa',                     'costas',      'peso_corporal', 2.5),
    ('Encolhimento com halteres',      'costas',      'halteres',      2.0),
    ('Desenvolvimento com halteres',   'ombros',      'halteres',      2.0),
    ('Desenvolvimento com barra',      'ombros',      'barra',         2.5),
    ('Desenvolvimento na máquina',     'ombros',      'maquina',       5.0),
    ('Elevação lateral com halteres',  'ombros',      'halteres',      1.0),
    ('Face pull',                      'ombros',      'polia',         2.5),
    ('Rosca direta com barra',         'biceps',      'barra',         2.0),
    ('Rosca alternada com halteres',   'biceps',      'halteres',      2.0),
    ('Rosca martelo',                  'biceps',      'halteres',      2.0),
    ('Rosca Scott',                    'biceps',      'barra',         2.0),
    ('Tríceps na polia com corda',     'triceps',     'polia',         2.5),
    ('Tríceps testa',                  'triceps',     'barra',         2.0),
    ('Tríceps francês com halter',     'triceps',     'halteres',      2.0),
    ('Mergulho nas paralelas',         'triceps',     'peso_corporal', 2.5),
    ('Agachamento livre',              'quadriceps',  'barra',         2.5),
    ('Leg press 45°',                  'quadriceps',  'maquina',      10.0),
    ('Hack squat',                     'quadriceps',  'maquina',      10.0),
    ('Agachamento búlgaro',            'quadriceps',  'halteres',      2.0),
    ('Cadeira extensora',              'quadriceps',  'maquina',       5.0),
    ('Stiff com barra',                'posterior',   'barra',         2.5),
    ('Levantamento terra',             'posterior',   'barra',         2.5),
    ('Mesa flexora',                   'posterior',   'maquina',       5.0),
    ('Cadeira flexora',                'posterior',   'maquina',       5.0),
    ('Elevação pélvica',               'gluteos',     'barra',         5.0),
    ('Cadeira abdutora',               'gluteos',     'maquina',       5.0),
    ('Panturrilha em pé',              'panturrilha', 'maquina',       5.0),
    ('Panturrilha sentado',            'panturrilha', 'maquina',       5.0),
    ('Abdominal na polia',             'abdomen',     'polia',         2.5),
    ('Abdominal infra',                'abdomen',     'peso_corporal', 2.5)
  ) as v (name, grp, eq, inc);

  -- Fila de treinos
  insert into public.workout_templates (user_id, name, short_name, queue_position)
  values
    (p_user, 'Superior A', 'Sup A', 1),
    (p_user, 'Inferior A', 'Inf A', 2),
    (p_user, 'Superior B', 'Sup B', 3),
    (p_user, 'Inferior B', 'Inf B', 4);

  insert into public.template_exercises
    (user_id, template_id, exercise_id, position, target_sets, reps_min, reps_max, rest_seconds)
  select p_user, t.id, e.id, v.pos, v.sets, v.rmin, v.rmax, v.rest
  from (values
    ('Sup A', 'Supino reto com barra',         1, 3,  6, 10, 150),
    ('Sup A', 'Remada curvada com barra',      2, 3,  6, 10, 150),
    ('Sup A', 'Desenvolvimento com halteres',  3, 2,  6, 10, 120),
    ('Sup A', 'Puxada frontal aberta',         4, 2,  6, 10, 120),
    ('Sup A', 'Rosca direta com barra',        5, 2,  6, 10,  90),
    ('Sup A', 'Tríceps na polia com corda',    6, 2,  6, 10,  90),
    ('Inf A', 'Agachamento livre',             1, 3,  6, 10, 180),
    ('Inf A', 'Stiff com barra',               2, 3,  6, 10, 150),
    ('Inf A', 'Leg press 45°',                 3, 2,  6, 10, 120),
    ('Inf A', 'Mesa flexora',                  4, 2,  6, 10,  90),
    ('Inf A', 'Panturrilha em pé',             5, 3,  8, 12,  60),
    ('Sup B', 'Supino inclinado com halteres', 1, 3,  6, 10, 150),
    ('Sup B', 'Remada baixa no cabo',          2, 3,  6, 10, 120),
    ('Sup B', 'Puxada supinada',               3, 2,  6, 10, 120),
    ('Sup B', 'Elevação lateral com halteres', 4, 3,  8, 12,  60),
    ('Sup B', 'Rosca alternada com halteres',  5, 2,  6, 10,  90),
    ('Sup B', 'Tríceps testa',                 6, 2,  6, 10,  90),
    ('Inf B', 'Levantamento terra',            1, 2,  6, 10, 180),
    ('Inf B', 'Agachamento búlgaro',           2, 2,  6, 10, 120),
    ('Inf B', 'Cadeira extensora',             3, 2,  6, 10,  90),
    ('Inf B', 'Cadeira flexora',               4, 2,  6, 10,  90),
    ('Inf B', 'Panturrilha sentado',           5, 3,  8, 12,  60),
    ('Inf B', 'Abdominal na polia',            6, 2, 10, 15,  60)
  ) as v (tpl, ex, pos, sets, rmin, rmax, rest)
  join public.workout_templates t on t.user_id = p_user and t.short_name = v.tpl
  join public.exercises e on e.user_id = p_user and e.name = v.ex;

  -- Alimentos (por 100 g ou 100 ml; base TACO / rótulos comuns)
  insert into public.foods
    (user_id, name, unit, serving_g, serving_label, kcal_100, protein_100, carbs_100, fat_100, is_favorite)
  select p_user, v.name, v.unit, v.serv, v.label, v.kcal, v.p, v.c, v.f, v.fav
  from (values
    ('Arroz branco cozido',            'g',  150, '1 escumadeira cheia', 128, 2.5, 28.1,  0.2, true),
    ('Feijão carioca cozido',          'g',  140, '1 concha',             76, 4.8, 13.6,  0.5, true),
    ('Ovo cozido',                     'g',   50, '1 ovo',               146, 13.3, 0.6,  9.5, true),
    ('Peito de frango grelhado',       'g',  120, '1 filé',              159, 32.0, 0.0,  2.5, true),
    ('Patinho moído refogado',         'g',  100, '1 porção',            219, 35.9, 0.0,  7.3, false),
    ('Fígado bovino grelhado',         'g',  100, '1 bife',              225, 29.9, 4.2,  9.0, false),
    ('Sardinha em lata (drenada)',     'g',   84, '1 lata',              208, 24.6, 0.0, 11.5, false),
    ('Banana prata',                   'g',   70, '1 banana',             98, 1.3, 26.0,  0.1, true),
    ('Aveia em flocos',                'g',   30, '3 colheres de sopa',  394, 13.9, 66.6, 8.5, true),
    ('Leite integral',                 'ml', 200, '1 copo',               61, 3.2,  4.7,  3.3, true),
    ('Leite em pó integral',           'g',   26, '2 colheres de sopa',  497, 25.4, 39.2, 26.9, false),
    ('Pão francês',                    'g',   50, '1 pão',               300, 8.0, 58.6,  3.1, true),
    ('Pasta de amendoim',              'g',   15, '1 colher de sopa',    588, 25.0, 20.0, 50.0, true),
    ('Macarrão cozido',                'g',  150, '1 prato raso',        157, 5.8, 30.9,  0.9, false),
    ('Cuscuz de milho cozido',         'g',  150, '1 fatia grande',      113, 2.2, 25.3,  0.7, false),
    ('Batata inglesa cozida',          'g',  150, '1 batata média',       52, 1.2, 11.9,  0.0, false),
    ('Batata doce cozida',             'g',  150, '1 batata média',       77, 0.6, 18.4,  0.1, false),
    ('Mandioca cozida',                'g',  150, '1 porção',            125, 0.6, 30.1,  0.3, false),
    ('Queijo muçarela',                'g',   30, '2 fatias',            330, 22.6, 3.0, 25.2, false),
    ('Óleo de soja',                   'ml',   8, '1 colher de sopa',    884, 0.0,  0.0, 100.0, false),
    ('Whey protein',                   'g',   30, '1 scoop',             400, 80.0, 8.0,  6.0, false)
  ) as v (name, unit, serv, label, kcal, p, c, f, fav);

  -- Refeições salvas (somam ~3.300 kcal e ~200 g de proteína no dia)
  insert into public.saved_meals (user_id, name, position)
  values
    (p_user, 'Café da manhã', 1),
    (p_user, 'Almoço',        2),
    (p_user, 'Vitamina',      3),
    (p_user, 'Jantar',        4),
    (p_user, 'Ceia',          5);

  insert into public.saved_meal_items (user_id, saved_meal_id, food_id, quantity_g, position)
  select p_user, m.id, f.id, v.qty, v.pos
  from (values
    ('Café da manhã', 'Pão francês',              100, 1),
    ('Café da manhã', 'Ovo cozido',               100, 2),
    ('Café da manhã', 'Leite integral',           300, 3),
    ('Café da manhã', 'Banana prata',              70, 4),
    ('Almoço',        'Arroz branco cozido',      250, 1),
    ('Almoço',        'Feijão carioca cozido',    140, 2),
    ('Almoço',        'Peito de frango grelhado', 150, 3),
    ('Almoço',        'Óleo de soja',               5, 4),
    ('Vitamina',      'Leite integral',           300, 1),
    ('Vitamina',      'Aveia em flocos',           40, 2),
    ('Vitamina',      'Banana prata',             140, 3),
    ('Vitamina',      'Pasta de amendoim',         30, 4),
    ('Vitamina',      'Leite em pó integral',      26, 5),
    ('Jantar',        'Macarrão cozido',          250, 1),
    ('Jantar',        'Patinho moído refogado',   120, 2),
    ('Jantar',        'Óleo de soja',               5, 3),
    ('Ceia',          'Ovo cozido',               100, 1),
    ('Ceia',          'Pão francês',               50, 2),
    ('Ceia',          'Leite integral',           200, 3)
  ) as v (meal, food, qty, pos)
  join public.saved_meals m on m.user_id = p_user and m.name = v.meal
  join public.foods f on f.user_id = p_user and f.name = v.food;
end;
$$;

-- Cadastro: cria o perfil e semeia os dados
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (user_id, display_name, height_cm)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)), 200)
  on conflict (user_id) do nothing;

  perform private.seed_user_defaults(new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function private.handle_new_user();

revoke all on function private.seed_user_defaults(uuid) from public;
revoke all on function private.handle_new_user() from public;
