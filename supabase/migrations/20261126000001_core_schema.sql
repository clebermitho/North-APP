-- North — schema principal (Fase 1: treino, dieta, água, peso)
-- Todas as tabelas têm user_id + RLS "só vejo minhas linhas".

create schema if not exists private;

-- ---------------------------------------------------------------------------
-- Perfil e metas
-- ---------------------------------------------------------------------------
create table public.profiles (
  user_id                uuid primary key references auth.users (id) on delete cascade,
  display_name           text,
  height_cm              numeric(5, 1),
  kcal_target            integer  not null default 3200 check (kcal_target between 1000 and 8000),
  protein_target_g       integer  not null default 140  check (protein_target_g between 20 and 500),
  water_target_ml        integer  not null default 3000 check (water_target_ml between 500 and 10000),
  meal_interval_min      integer  not null default 180  check (meal_interval_min between 60 and 600),
  program_start_date     date     not null default current_date,
  adaptation_weeks       smallint not null default 2    check (adaptation_weeks between 0 and 12),
  weigh_in_weekday       smallint not null default 1    check (weigh_in_weekday between 0 and 6), -- 0 = domingo
  kcal_target_updated_at timestamptz not null default now(),
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

-- Histórico de mudanças da meta calórica (regra de ajuste semanal)
create table public.kcal_adjustments (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  old_kcal   integer not null,
  new_kcal   integer not null,
  reason     text,
  created_at timestamptz not null default now()
);
create index kcal_adjustments_user_idx on public.kcal_adjustments (user_id, created_at desc);

create function private.profiles_before_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  if new.kcal_target is distinct from old.kcal_target then
    new.kcal_target_updated_at := now();
  end if;
  return new;
end;
$$;

create trigger profiles_before_update
before update on public.profiles
for each row execute function private.profiles_before_update();

-- ---------------------------------------------------------------------------
-- Treino
-- ---------------------------------------------------------------------------
create table public.exercises (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name                text not null check (length(trim(name)) > 0),
  muscle_group        text not null check (muscle_group in (
                        'peito', 'costas', 'ombros', 'biceps', 'triceps', 'antebraco',
                        'quadriceps', 'posterior', 'gluteos', 'panturrilha', 'abdomen', 'corpo_todo')),
  equipment           text check (equipment in ('barra', 'halteres', 'maquina', 'polia', 'peso_corporal', 'outro')),
  weight_increment_kg numeric(4, 2) not null default 2.5 check (weight_increment_kg > 0),
  notes               text,
  archived            boolean not null default false,
  created_at          timestamptz not null default now()
);
create index exercises_user_idx on public.exercises (user_id, name);

-- Treinos da fila (Sup A → Inf A → Sup B → Inf B)
create table public.workout_templates (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name           text not null check (length(trim(name)) > 0),
  short_name     text not null check (length(trim(short_name)) between 1 and 12),
  queue_position integer not null default 0,
  is_active      boolean not null default true,
  created_at     timestamptz not null default now()
);
create index workout_templates_user_idx on public.workout_templates (user_id, queue_position);

create table public.template_exercises (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  template_id  uuid not null references public.workout_templates (id) on delete cascade,
  exercise_id  uuid not null references public.exercises (id) on delete cascade,
  position     integer  not null default 0,
  target_sets  smallint not null default 3   check (target_sets between 1 and 10),
  reps_min     smallint not null default 6   check (reps_min between 1 and 50),
  reps_max     smallint not null default 10  check (reps_max between 1 and 50),
  rest_seconds smallint not null default 120 check (rest_seconds between 0 and 900),
  notes        text,
  check (reps_max >= reps_min)
);
create index template_exercises_template_idx on public.template_exercises (template_id, position);
create index template_exercises_exercise_idx on public.template_exercises (exercise_id);
create index template_exercises_user_idx on public.template_exercises (user_id);

create table public.workout_sessions (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  template_id   uuid references public.workout_templates (id) on delete set null,
  template_name text not null,
  status        text not null default 'in_progress' check (status in ('in_progress', 'completed')),
  started_at    timestamptz not null default now(),
  finished_at   timestamptz,
  notes         text
);
create index workout_sessions_user_idx on public.workout_sessions (user_id, started_at desc);
create index workout_sessions_template_idx on public.workout_sessions (template_id);
-- No máximo um treino em andamento por vez
create unique index workout_sessions_one_open on public.workout_sessions (user_id) where status = 'in_progress';

-- Estrutura do treino do dia (copiada do modelo; pode ser ajustada sem mexer no modelo)
create table public.session_exercises (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  session_id   uuid not null references public.workout_sessions (id) on delete cascade,
  exercise_id  uuid not null references public.exercises (id) on delete restrict,
  position     integer  not null default 0,
  target_sets  smallint not null default 3,
  reps_min     smallint not null default 6,
  reps_max     smallint not null default 10,
  rest_seconds smallint not null default 120
);
create index session_exercises_session_idx on public.session_exercises (session_id, position);
create index session_exercises_exercise_idx on public.session_exercises (exercise_id);
create index session_exercises_user_idx on public.session_exercises (user_id);

create table public.session_sets (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null default auth.uid() references auth.users (id) on delete cascade,
  session_id          uuid not null references public.workout_sessions (id) on delete cascade,
  session_exercise_id uuid not null references public.session_exercises (id) on delete cascade,
  exercise_id         uuid not null references public.exercises (id) on delete restrict,
  set_number          smallint not null check (set_number between 1 and 30),
  weight_kg           numeric(6, 2) not null default 0 check (weight_kg >= 0),
  reps                smallint not null check (reps between 0 and 100),
  rir                 smallint check (rir between 0 and 10),
  is_warmup           boolean not null default false,
  completed_at        timestamptz not null default now()
);
create index session_sets_session_idx on public.session_sets (session_id);
create index session_sets_session_exercise_idx on public.session_sets (session_exercise_id, set_number);
create index session_sets_exercise_idx on public.session_sets (exercise_id, completed_at desc);
create index session_sets_user_idx on public.session_sets (user_id);

-- ---------------------------------------------------------------------------
-- Dieta
-- ---------------------------------------------------------------------------
create table public.foods (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name             text not null check (length(trim(name)) > 0),
  unit             text not null default 'g' check (unit in ('g', 'ml')),
  serving_g        numeric(7, 1) not null default 100 check (serving_g > 0),  -- porção padrão
  serving_label    text,                                                      -- "1 ovo", "1 concha"
  kcal_100         numeric(6, 1) not null check (kcal_100 >= 0),
  protein_100      numeric(5, 1) not null default 0 check (protein_100 >= 0),
  carbs_100        numeric(5, 1) not null default 0 check (carbs_100 >= 0),
  fat_100          numeric(5, 1) not null default 0 check (fat_100 >= 0),
  -- Fase 2 (custo): preço pago por uma embalagem de package_g gramas/ml
  price_brl        numeric(8, 2) check (price_brl >= 0),
  package_g        numeric(8, 1) check (package_g > 0),
  is_favorite      boolean not null default false,
  archived         boolean not null default false,
  created_at       timestamptz not null default now()
);
create index foods_user_idx on public.foods (user_id, name);

create table public.saved_meals (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name       text not null check (length(trim(name)) > 0),
  position   integer not null default 0,
  created_at timestamptz not null default now()
);
create index saved_meals_user_idx on public.saved_meals (user_id, position);

create table public.saved_meal_items (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  saved_meal_id uuid not null references public.saved_meals (id) on delete cascade,
  food_id       uuid not null references public.foods (id) on delete cascade,
  quantity_g    numeric(7, 1) not null check (quantity_g > 0),
  position      integer not null default 0
);
create index saved_meal_items_meal_idx on public.saved_meal_items (saved_meal_id, position);
create index saved_meal_items_food_idx on public.saved_meal_items (food_id);
create index saved_meal_items_user_idx on public.saved_meal_items (user_id);

-- Registro do que foi comido. Guarda uma "foto" dos valores nutricionais no momento,
-- para o histórico não mudar se o alimento for editado depois.
create table public.food_logs (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  log_date      date not null,
  logged_at     timestamptz not null default now(),
  entry_group   uuid not null default gen_random_uuid(),  -- itens registrados juntos (uma refeição)
  meal_name     text,
  saved_meal_id uuid references public.saved_meals (id) on delete set null,
  food_id       uuid references public.foods (id) on delete set null,
  food_name     text not null,
  quantity_g    numeric(7, 1) not null check (quantity_g > 0),
  kcal          numeric(7, 1) not null default 0,
  protein_g     numeric(6, 1) not null default 0,
  carbs_g       numeric(6, 1) not null default 0,
  fat_g         numeric(6, 1) not null default 0
);
create index food_logs_user_date_idx on public.food_logs (user_id, log_date, logged_at);
create index food_logs_food_idx on public.food_logs (food_id);
create index food_logs_saved_meal_idx on public.food_logs (saved_meal_id);

create table public.water_logs (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  log_date  date not null,
  amount_ml integer not null check (amount_ml between 1 and 5000),
  logged_at timestamptz not null default now()
);
create index water_logs_user_date_idx on public.water_logs (user_id, log_date);

-- ---------------------------------------------------------------------------
-- Peso
-- ---------------------------------------------------------------------------
create table public.body_weights (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  measured_on date not null,
  weight_kg   numeric(5, 2) not null check (weight_kg between 20 and 300),
  fasted      boolean not null default true,
  notes       text,
  created_at  timestamptz not null default now(),
  unique (user_id, measured_on)
);

-- ---------------------------------------------------------------------------
-- RLS: cada usuário só enxerga e altera as próprias linhas
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles', 'kcal_adjustments', 'exercises', 'workout_templates', 'template_exercises',
    'workout_sessions', 'session_exercises', 'session_sets', 'foods', 'saved_meals',
    'saved_meal_items', 'food_logs', 'water_logs', 'body_weights'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "own rows" on public.%I for all to authenticated '
      'using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end;
$$;

-- O perfil é criado pelo gatilho de cadastro; o app não apaga perfis.
revoke delete on public.profiles from anon, authenticated;
