import type { WorkoutTemplate } from '../types'

/**
 * Sistema de fila: o próximo treino é o seguinte ao último concluído,
 * na ordem da fila — não importa o dia da semana nem quantos dias passaram.
 * Treino perdido não é compensado: a fila só anda quando você treina.
 */
export function nextTemplate(
  templates: WorkoutTemplate[],
  lastCompletedTemplateId: string | null | undefined,
): WorkoutTemplate | null {
  const queue = templates
    .filter((t) => t.is_active)
    .sort((a, b) => a.queue_position - b.queue_position)
  if (queue.length === 0) return null

  const idx = queue.findIndex((t) => t.id === lastCompletedTemplateId)
  if (idx === -1) {
    // Nunca treinou, ou o último treino foi removido/desativado da fila.
    // Se foi desativado, seguimos a partir da posição que ele ocupava.
    const last = templates.find((t) => t.id === lastCompletedTemplateId)
    if (last) {
      const after = queue.find((t) => t.queue_position > last.queue_position)
      return after ?? queue[0]
    }
    return queue[0]
  }
  return queue[(idx + 1) % queue.length]
}

/** A fila completa a partir do próximo treino (para mostrar "depois vem..."). */
export function upcomingQueue(
  templates: WorkoutTemplate[],
  lastCompletedTemplateId: string | null | undefined,
): WorkoutTemplate[] {
  const queue = templates
    .filter((t) => t.is_active)
    .sort((a, b) => a.queue_position - b.queue_position)
  const next = nextTemplate(templates, lastCompletedTemplateId)
  if (!next) return []
  const start = queue.findIndex((t) => t.id === next.id)
  return [...queue.slice(start), ...queue.slice(0, start)]
}
