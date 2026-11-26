import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase, unwrap } from '../lib/supabase'
import type {
  Exercise, LastPerformanceRow, SessionExercise, SessionSet, TemplateExercise, WorkoutSession, WorkoutTemplate,
} from '../lib/types'

export type TemplateWithExercises = WorkoutTemplate & { template_exercises: TemplateExercise[] }
export type SessionFull = WorkoutSession & { session_exercises: SessionExercise[]; session_sets: SessionSet[] }
export type SessionSummary = WorkoutSession & { session_sets: { count: number }[] }

// ------------------------------------------------------------------ leitura

export function useTemplates() {
  return useQuery({
    queryKey: ['templates'],
    queryFn: async () => {
      const rows = unwrap<TemplateWithExercises[]>(
        await supabase
          .from('workout_templates')
          .select('*, template_exercises(*, exercise:exercises(*))')
          .order('queue_position')
          .order('position', { referencedTable: 'template_exercises' }),
      )
      return rows
    },
  })
}

export function useExercises() {
  return useQuery({
    queryKey: ['exercises'],
    queryFn: async () => unwrap<Exercise[]>(await supabase.from('exercises').select('*').order('name')),
  })
}

/** Treino em andamento (se houver). */
export function useOpenSession() {
  return useQuery({
    queryKey: ['openSession'],
    queryFn: async () =>
      unwrap<WorkoutSession | null>(
        await supabase.from('workout_sessions').select('*').eq('status', 'in_progress').maybeSingle(),
      ),
  })
}

/** Últimos treinos concluídos (o primeiro define a posição da fila). */
export function useRecentSessions(limit = 30) {
  return useQuery({
    queryKey: ['sessions', 'recent', limit],
    queryFn: async () =>
      unwrap<SessionSummary[]>(
        await supabase
          .from('workout_sessions')
          .select('*, session_sets(count)')
          .eq('status', 'completed')
          .order('started_at', { ascending: false })
          .limit(limit),
      ),
  })
}

export function useSession(id: string | undefined) {
  return useQuery({
    queryKey: ['session', id],
    enabled: Boolean(id),
    queryFn: async () =>
      unwrap<SessionFull>(
        await supabase
          .from('workout_sessions')
          .select('*, session_exercises(*, exercise:exercises(*)), session_sets(*)')
          .eq('id', id!)
          .order('position', { referencedTable: 'session_exercises' })
          .single(),
      ),
  })
}

/** Séries da última vez de cada exercício (excluindo a sessão atual). */
export function useLastPerformance(exerciseIds: string[], excludeSession?: string) {
  const key = [...exerciseIds].sort().join(',')
  return useQuery({
    queryKey: ['lastPerformance', key, excludeSession],
    enabled: exerciseIds.length > 0,
    queryFn: async () => {
      const rows = unwrap<LastPerformanceRow[]>(
        await supabase.rpc('last_performance', { p_exercise_ids: exerciseIds, p_exclude_session: excludeSession ?? null }),
      )
      const map = new Map<string, LastPerformanceRow[]>()
      for (const r of rows) {
        const list = map.get(r.exercise_id) ?? []
        list.push({ ...r, weight_kg: Number(r.weight_kg) })
        map.set(r.exercise_id, list)
      }
      return map
    },
  })
}

export interface ExerciseHistoryEntry {
  session_id: string
  started_at: string
  template_name: string
  sets: { set_number: number; weight_kg: number; reps: number }[]
}

export function useExerciseHistory(exerciseId: string | undefined) {
  return useQuery({
    queryKey: ['exerciseHistory', exerciseId],
    enabled: Boolean(exerciseId),
    queryFn: async () => {
      const rows = unwrap<(SessionSet & { session: WorkoutSession })[]>(
        await supabase
          .from('session_sets')
          .select('*, session:workout_sessions!inner(*)')
          .eq('exercise_id', exerciseId!)
          .eq('is_warmup', false)
          .eq('session.status', 'completed')
          .order('completed_at', { ascending: false })
          .limit(400),
      )
      const map = new Map<string, ExerciseHistoryEntry>()
      for (const r of rows) {
        let e = map.get(r.session_id)
        if (!e) {
          e = { session_id: r.session_id, started_at: r.session.started_at, template_name: r.session.template_name, sets: [] }
          map.set(r.session_id, e)
        }
        e.sets.push({ set_number: r.set_number, weight_kg: Number(r.weight_kg), reps: r.reps })
      }
      const list = [...map.values()].sort((a, b) => b.started_at.localeCompare(a.started_at))
      list.forEach((e) => e.sets.sort((a, b) => a.set_number - b.set_number))
      return list
    },
  })
}

// ------------------------------------------------------------------ escrita

function useInvalidateWorkout() {
  const qc = useQueryClient()
  return (sessionId?: string) => {
    qc.invalidateQueries({ queryKey: ['openSession'] })
    qc.invalidateQueries({ queryKey: ['sessions'] })
    qc.invalidateQueries({ queryKey: ['lastPerformance'] })
    qc.invalidateQueries({ queryKey: ['exerciseHistory'] })
    if (sessionId) qc.invalidateQueries({ queryKey: ['session', sessionId] })
  }
}

export function useStartWorkout() {
  const invalidate = useInvalidateWorkout()
  return useMutation({
    mutationFn: async (templateId: string) =>
      unwrap<string>(await supabase.rpc('start_workout', { p_template_id: templateId })),
    onSuccess: () => invalidate(),
  })
}

export function useFinishWorkout() {
  const invalidate = useInvalidateWorkout()
  return useMutation({
    mutationFn: async ({ id, notes }: { id: string; notes?: string }) =>
      unwrap(
        await supabase
          .from('workout_sessions')
          .update({ status: 'completed', finished_at: new Date().toISOString(), notes: notes || null })
          .eq('id', id),
      ),
    onSuccess: (_d, v) => invalidate(v.id),
  })
}

export function useDiscardWorkout() {
  const invalidate = useInvalidateWorkout()
  return useMutation({
    mutationFn: async (id: string) => unwrap(await supabase.from('workout_sessions').delete().eq('id', id)),
    onSuccess: () => invalidate(),
  })
}

/** Salvar série: atualização otimista para o toque parecer instantâneo. */
export function useSaveSet(sessionId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (s: Omit<SessionSet, 'id' | 'completed_at' | 'rir' | 'is_warmup'> & { id?: string }) => {
      if (s.id && !s.id.startsWith('tmp-')) {
        return unwrap<SessionSet>(
          await supabase.from('session_sets').update({ weight_kg: s.weight_kg, reps: s.reps }).eq('id', s.id).select('*').single(),
        )
      }
      const { id: _ignored, ...row } = s
      void _ignored
      return unwrap<SessionSet>(await supabase.from('session_sets').insert(row).select('*').single())
    },
    onMutate: async (s) => {
      await qc.cancelQueries({ queryKey: ['session', sessionId] })
      const prev = qc.getQueryData<SessionFull>(['session', sessionId])
      if (prev) {
        const tmp: SessionSet = {
          ...s, id: s.id ?? `tmp-${crypto.randomUUID()}`, rir: null, is_warmup: false, completed_at: new Date().toISOString(),
        }
        const exists = prev.session_sets.some((x) => x.id === tmp.id)
        qc.setQueryData<SessionFull>(['session', sessionId], {
          ...prev,
          session_sets: exists ? prev.session_sets.map((x) => (x.id === tmp.id ? tmp : x)) : [...prev.session_sets, tmp],
        })
      }
      return { prev }
    },
    onError: (_e, _v, ctx) => ctx?.prev && qc.setQueryData(['session', sessionId], ctx.prev),
    onSettled: () => qc.invalidateQueries({ queryKey: ['session', sessionId] }),
  })
}

export function useDeleteSet(sessionId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => unwrap(await supabase.from('session_sets').delete().eq('id', id)),
    onMutate: async (id) => {
      const prev = qc.getQueryData<SessionFull>(['session', sessionId])
      if (prev) qc.setQueryData<SessionFull>(['session', sessionId], { ...prev, session_sets: prev.session_sets.filter((s) => s.id !== id) })
      return { prev }
    },
    onError: (_e, _v, ctx) => ctx?.prev && qc.setQueryData(['session', sessionId], ctx.prev),
    onSettled: () => qc.invalidateQueries({ queryKey: ['session', sessionId] }),
  })
}

export function useAddSessionExercise(sessionId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (v: { exercise_id: string; position: number }) =>
      unwrap(await supabase.from('session_exercises').insert({ session_id: sessionId, ...v, target_sets: 3, reps_min: 6, reps_max: 10, rest_seconds: 120 })),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['session', sessionId] }),
  })
}

export function useRemoveSessionExercise(sessionId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => unwrap(await supabase.from('session_exercises').delete().eq('id', id)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['session', sessionId] }),
  })
}

export function useMoveSessionExercise(sessionId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (rows: { id: string; position: number }[]) => {
      await Promise.all(rows.map((r) => supabase.from('session_exercises').update({ position: r.position }).eq('id', r.id)))
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['session', sessionId] }),
  })
}

// ------------------------------------------------------------------ programa (modelos e exercícios)

function useInvalidateProgram() {
  const qc = useQueryClient()
  return () => {
    qc.invalidateQueries({ queryKey: ['templates'] })
    qc.invalidateQueries({ queryKey: ['exercises'] })
  }
}

export function useSaveTemplate() {
  const invalidate = useInvalidateProgram()
  return useMutation({
    mutationFn: async (t: Partial<WorkoutTemplate> & { id?: string }) => {
      if (t.id) return unwrap(await supabase.from('workout_templates').update(t).eq('id', t.id))
      return unwrap(await supabase.from('workout_templates').insert(t))
    },
    onSuccess: invalidate,
  })
}

export function useDeleteTemplate() {
  const invalidate = useInvalidateProgram()
  return useMutation({
    mutationFn: async (id: string) => unwrap(await supabase.from('workout_templates').delete().eq('id', id)),
    onSuccess: invalidate,
  })
}

export function useReorder(table: 'workout_templates' | 'template_exercises', column: 'queue_position' | 'position') {
  const invalidate = useInvalidateProgram()
  return useMutation({
    mutationFn: async (ids: string[]) => {
      const results = await Promise.all(ids.map((id, i) => supabase.from(table).update({ [column]: i + 1 }).eq('id', id)))
      const err = results.find((r) => r.error)
      if (err?.error) throw new Error(err.error.message)
    },
    onSuccess: invalidate,
  })
}

export function useSaveTemplateExercise() {
  const invalidate = useInvalidateProgram()
  return useMutation({
    mutationFn: async (te: Partial<TemplateExercise> & { id?: string }) => {
      const { exercise: _e, ...row } = te
      void _e
      if (row.id) return unwrap(await supabase.from('template_exercises').update(row).eq('id', row.id))
      return unwrap(await supabase.from('template_exercises').insert(row))
    },
    onSuccess: invalidate,
  })
}

export function useDeleteTemplateExercise() {
  const invalidate = useInvalidateProgram()
  return useMutation({
    mutationFn: async (id: string) => unwrap(await supabase.from('template_exercises').delete().eq('id', id)),
    onSuccess: invalidate,
  })
}

export function useSaveExercise() {
  const invalidate = useInvalidateProgram()
  return useMutation({
    mutationFn: async (e: Partial<Exercise> & { id?: string }) => {
      if (e.id) return unwrap<Exercise>(await supabase.from('exercises').update(e).eq('id', e.id).select('*').single())
      return unwrap<Exercise>(await supabase.from('exercises').insert(e).select('*').single())
    },
    onSuccess: invalidate,
  })
}
