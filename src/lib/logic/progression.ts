import { addDays, daysBetween } from '../dates'

export interface PerformedSet {
  weight_kg: number
  reps: number
}

export interface ProgressionInput {
  lastSets: PerformedSet[]
  targetSets: number
  repsMax: number
  incrementKg: number
}

export interface ProgressionResult {
  /** Fechou todas as séries no topo da faixa → subir a carga. */
  increase: boolean
  /** Carga sugerida para hoje (null se não há histórico). */
  suggestedWeight: number | null
}

/**
 * Regra de progressão: se na última vez todas as séries válidas (pelo menos
 * a quantidade alvo) bateram o topo da faixa de reps, sugere subir a carga
 * pelo incremento do exercício. Caso contrário, repete a carga.
 */
export function progression({ lastSets, targetSets, repsMax, incrementKg }: ProgressionInput): ProgressionResult {
  if (lastSets.length === 0) return { increase: false, suggestedWeight: null }

  const topWeight = Math.max(...lastSets.map((s) => s.weight_kg))
  const allAtTop = lastSets.length >= targetSets && lastSets.every((s) => s.reps >= repsMax)

  if (allAtTop && topWeight > 0) {
    return { increase: true, suggestedWeight: roundTo(topWeight + incrementKg, 0.25) }
  }
  return { increase: false, suggestedWeight: topWeight }
}

function roundTo(n: number, step: number): number {
  return Math.round(n / step) * step
}

/** 1RM estimado (Epley) — usado para o gráfico de evolução de cada exercício. */
export function estimated1RM(weight: number, reps: number): number {
  if (reps <= 0 || weight <= 0) return 0
  if (reps === 1) return weight
  return weight * (1 + reps / 30)
}

export interface AdaptationInfo {
  /** O programa já começou (houve o primeiro treino). */
  started: boolean
  /** Está dentro da fase de adaptação agora. */
  active: boolean
  week: number
  totalWeeks: number
  endsOn: string | null
}

/**
 * Fase de adaptação: primeiras N semanas desde o início do programa.
 * Sem data de início = programa ainda não começou (começa no primeiro treino).
 */
export function adaptationPhase(programStart: string | null, weeks: number, today: string): AdaptationInfo {
  if (!programStart) {
    return { started: false, active: false, week: 0, totalWeeks: weeks, endsOn: null }
  }
  const elapsed = daysBetween(programStart, today)
  return {
    started: true,
    active: weeks > 0 && elapsed >= 0 && elapsed < weeks * 7,
    week: Math.floor(Math.max(0, elapsed) / 7) + 1,
    totalWeeks: weeks,
    endsOn: addDays(programStart, weeks * 7),
  }
}

/** Reps "sobrando" (RIR) recomendadas para o momento do programa. */
export function targetRIR(adaptation: AdaptationInfo): string {
  // O primeiro treino já é da fase de adaptação
  const inAdaptation = adaptation.active || (!adaptation.started && adaptation.totalWeeks > 0)
  return inAdaptation ? '3' : '1–2'
}
