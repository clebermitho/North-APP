import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useOpenSession, useRecentSessions, useStartWorkout, useTemplates, type TemplateWithExercises } from './useWorkout'
import { nextTemplate, upcomingQueue } from '../lib/logic/queue'
import { useToast } from '../components/Toast'
import { useProfile, useUpdateProfile } from './useProfile'
import { todayISO } from '../lib/dates'

/** Estado da fila: próximo treino, último concluído e treino em andamento. */
export function useQueue() {
  const templates = useTemplates()
  const recent = useRecentSessions()
  const open = useOpenSession()

  return useMemo(() => {
    const list = templates.data ?? []
    const last = recent.data?.[0] ?? null
    const next = nextTemplate(list, last?.template_id) as TemplateWithExercises | null
    return {
      isLoading: templates.isLoading || recent.isLoading || open.isLoading,
      error: templates.error ?? recent.error ?? open.error,
      templates: list,
      next,
      upcoming: upcomingQueue(list, last?.template_id) as TemplateWithExercises[],
      last,
      recent: recent.data ?? [],
      open: open.data ?? null,
    }
  }, [templates.data, templates.isLoading, templates.error, recent.data, recent.isLoading, recent.error, open.data, open.isLoading, open.error])
}

/** Inicia um treino (ou retoma o que estiver aberto) e abre a tela da sessão. */
export function useBeginWorkout() {
  const start = useStartWorkout()
  const { data: profile } = useProfile()
  const updateProfile = useUpdateProfile()
  const navigate = useNavigate()
  const toast = useToast()
  return {
    pending: start.isPending,
    begin: (templateId: string) =>
      start.mutate(templateId, {
        onSuccess: (id) => {
          // Primeiro treino: é aqui que o programa (e a adaptação) começa a contar
          if (profile && !profile.program_start_date) {
            updateProfile.mutate({ program_start_date: todayISO() })
            toast('Programa iniciado! Bom primeiro treino 💪')
          }
          navigate(`/treino/sessao/${id}`)
        },
        onError: (e) => toast(`Erro ao iniciar: ${e.message}`, { error: true }),
      }),
  }
}

export function estimateMinutes(t: TemplateWithExercises): number {
  // séries × (descanso + ~45 s de execução) + ~10 min de aquecimento
  const seconds = t.template_exercises.reduce((acc, te) => acc + te.target_sets * (te.rest_seconds + 45), 0) + 600
  return Math.round(seconds / 60 / 5) * 5
}
