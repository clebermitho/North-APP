import { addDays, daysBetween, toISODate } from '../dates'

export interface WeighIn {
  measured_on: string
  weight_kg: number
}

/** Direção desejada do peso, derivada do objetivo. */
export type WeightDirection = 'ganho' | 'perda' | 'manter'

export function directionFor(goal: string | null | undefined): WeightDirection {
  if (goal === 'emagrecer') return 'perda'
  if (goal === 'saude' || goal === 'recomposicao') return 'manter'
  return 'ganho'
}

export type WeightRuleStatus =
  | { kind: 'no_data' }
  | { kind: 'waiting'; daysLeft: number; baseline: WeighIn }
  | { kind: 'on_track'; gainKg: number; from: WeighIn; to: WeighIn }
  | { kind: 'suggest_change'; gainKg: number; from: WeighIn; to: WeighIn; suggestedKcal: number; delta: number; reason: string }

export const MIN_GAIN_KG = 0.25
export const MIN_LOSS_KG = 0.4
export const MAX_LOSS_KG = 2
export const MAINTAIN_BAND_KG = 1
export const WINDOW_DAYS = 14
export const KCAL_STEP = 200
export const KCAL_STEP_CUT = 150
/** Tolerância para pesagens feitas 1–3 dias antes do ajuste ainda servirem de base. */
const BASELINE_TOLERANCE_DAYS = 3

/**
 * Regra de ajuste: compara a pesagem mais recente com a de ~2 semanas antes,
 * considerando só pesagens feitas depois da última mudança de meta calórica.
 * Se não subiu ≥ 0,25 kg, sugere +200 kcal.
 */
export function weightRule(
  entries: WeighIn[],
  kcalTarget: number,
  kcalUpdatedAt: string,
  direction: WeightDirection = 'ganho',
  kcalFloor = 1200,
): WeightRuleStatus {
  if (entries.length === 0) return { kind: 'no_data' }

  const adjustDate = toISODate(new Date(kcalUpdatedAt))
  const earliestBaseline = addDays(adjustDate, -BASELINE_TOLERANCE_DAYS)
  const sorted = [...entries]
    .filter((e) => e.measured_on >= earliestBaseline)
    .sort((a, b) => a.measured_on.localeCompare(b.measured_on))

  if (sorted.length === 0) return { kind: 'no_data' }

  const latest = sorted[sorted.length - 1]
  const baseline = sorted[0]
  // Base: a pesagem mais recente que esteja a pelo menos ~2 semanas da última
  // (13 dias de tolerância para quem pesa num dia diferente do combinado).
  const candidates = sorted.filter((e) => daysBetween(e.measured_on, latest.measured_on) >= WINDOW_DAYS - 1)
  const from = candidates[candidates.length - 1]

  if (!from) {
    const daysLeft = WINDOW_DAYS - daysBetween(baseline.measured_on, latest.measured_on)
    return { kind: 'waiting', daysLeft: Math.max(1, daysLeft), baseline }
  }

  const gainKg = round2(latest.weight_kg - from.weight_kg)
  const ok = { kind: 'on_track' as const, gainKg, from, to: latest }
  const change = (delta: number, reason: string): WeightRuleStatus => ({
    kind: 'suggest_change', gainKg, from, to: latest, delta, reason,
    suggestedKcal: Math.max(kcalFloor, kcalTarget + delta),
  })

  if (direction === 'ganho') {
    return gainKg >= MIN_GAIN_KG ? ok : change(KCAL_STEP, `o peso não subiu ${MIN_GAIN_KG.toString().replace('.', ',')} kg em 2 semanas`)
  }
  if (direction === 'perda') {
    if (gainKg > -MIN_LOSS_KG) return change(-KCAL_STEP_CUT, `o peso não caiu ${MIN_LOSS_KG.toString().replace('.', ',')} kg em 2 semanas`)
    if (gainKg < -MAX_LOSS_KG) return change(KCAL_STEP_CUT, 'você está perdendo peso rápido demais (risco de perder músculo)')
    return ok
  }
  if (gainKg > MAINTAIN_BAND_KG) return change(-KCAL_STEP_CUT, 'o peso subiu mais de 1 kg em 2 semanas')
  if (gainKg < -MAINTAIN_BAND_KG) return change(KCAL_STEP_CUT, 'o peso caiu mais de 1 kg em 2 semanas')
  return ok
}

function round2(n: number): number {
  return Math.round(n * 100) / 100
}

/** Variação média semanal entre a primeira e a última pesagem. */
export function weeklyRate(entries: WeighIn[]): number | null {
  if (entries.length < 2) return null
  const sorted = [...entries].sort((a, b) => a.measured_on.localeCompare(b.measured_on))
  const first = sorted[0]
  const last = sorted[sorted.length - 1]
  const days = daysBetween(first.measured_on, last.measured_on)
  if (days < 6) return null
  return round2(((last.weight_kg - first.weight_kg) / days) * 7)
}
