import { addDays, daysBetween, toISODate } from '../dates'

export interface WeighIn {
  measured_on: string
  weight_kg: number
}

export type WeightRuleStatus =
  | { kind: 'no_data' }
  | { kind: 'waiting'; daysLeft: number; baseline: WeighIn }
  | { kind: 'on_track'; gainKg: number; from: WeighIn; to: WeighIn }
  | { kind: 'suggest_increase'; gainKg: number; from: WeighIn; to: WeighIn; suggestedKcal: number }

export const MIN_GAIN_KG = 0.25
export const WINDOW_DAYS = 14
export const KCAL_STEP = 200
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
  if (gainKg >= MIN_GAIN_KG) return { kind: 'on_track', gainKg, from, to: latest }
  return { kind: 'suggest_increase', gainKg, from, to: latest, suggestedKcal: kcalTarget + KCAL_STEP }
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
