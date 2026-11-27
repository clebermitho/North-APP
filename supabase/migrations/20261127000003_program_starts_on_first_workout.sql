-- O programa (e a fase de adaptação) começa no primeiro treino, não no cadastro.
-- program_start_date nulo = programa ainda não começou; o app preenche ao iniciar o 1º treino.

alter table public.profiles
  alter column program_start_date drop not null,
  alter column program_start_date drop default;

-- Quem ainda não concluiu nenhum treino volta para "não começou"
update public.profiles p
set program_start_date = null
where not exists (
  select 1 from public.workout_sessions s
  where s.user_id = p.user_id and s.status = 'completed'
);
