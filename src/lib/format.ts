const nf0 = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 })
const nf1 = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 })
const nf2 = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 })
const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

export const fmt0 = (n: number) => nf0.format(n)
export const fmt1 = (n: number) => nf1.format(n)
export const fmt2 = (n: number) => nf2.format(n)
export const fmtBRL = (n: number) => brl.format(n)

export function fmtKg(n: number): string {
  return `${nf2.format(n)} kg`
}

/** Aceita "42,5" ou "42.5". */
export function parseDecimal(s: string): number | null {
  const n = Number(s.replace(',', '.').trim())
  return s.trim() !== '' && Number.isFinite(n) ? n : null
}

export function fmtDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds))
  const m = Math.floor(s / 60)
  const r = s % 60
  return `${m}:${String(r).padStart(2, '0')}`
}

export function fmtMinutes(totalMin: number): string {
  const m = Math.round(totalMin)
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  const r = m % 60
  return r ? `${h} h ${r} min` : `${h} h`
}

/** "40 kg × 10, 10, 9" ou "40 kg × 10 · 42,5 kg × 8". */
export function summarizeSets(sets: { weight_kg: number; reps: number }[]): string {
  const groups: { w: number; reps: number[] }[] = []
  for (const s of sets) {
    const g = groups.at(-1)
    if (g && g.w === s.weight_kg) g.reps.push(s.reps)
    else groups.push({ w: s.weight_kg, reps: [s.reps] })
  }
  return groups.map((g) => `${fmtKg(g.w)} × ${g.reps.join(', ')}`).join(' · ')
}
