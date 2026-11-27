import { CATALOG, type CatalogExercise, type PainArea, type Pattern } from './catalog'
import type { Answers, Focus, Plan, PlanExercise, PlanTemplate } from './types'
import { PARQ_KEYS } from './types'

// ---------------------------------------------------------------- nutrição

/** Taxa metabólica basal (Mifflin-St Jeor), em kcal/dia. */
export function bmr(a: Pick<Answers, 'sex' | 'weight_kg' | 'height_cm' | 'age'>): number {
  return 10 * a.weight_kg + 6.25 * a.height_cm - 5 * a.age + (a.sex === 'm' ? 5 : -161)
}

const ACTIVITY_FACTOR = { sedentario: 1.2, leve: 1.375, moderado: 1.55, intenso: 1.725 } as const

/** Gasto diário estimado: rotina + treinos da semana. */
export function tdee(a: Pick<Answers, 'sex' | 'weight_kg' | 'height_cm' | 'age' | 'activity' | 'days'>): number {
  const factor = Math.min(1.95, ACTIVITY_FACTOR[a.activity] + 0.035 * a.days)
  return bmr(a) * factor
}

export function bmiOf(weightKg: number, heightCm: number): number {
  const m = heightCm / 100
  return weightKg / (m * m)
}

export function bmiLabel(bmi: number): string {
  if (bmi < 18.5) return 'abaixo do ideal'
  if (bmi < 25) return 'adequado'
  if (bmi < 30) return 'sobrepeso'
  return 'obesidade'
}

const round = (n: number, step: number) => Math.round(n / step) * step

interface Targets {
  kcal: number
  strategy: string
  proteinPerKg: number
  protein: number
  water: number
  expected: string
}

export function nutritionTargets(a: Answers): Targets {
  const t = tdee(a)
  const bmi = bmiOf(a.weight_kg, a.height_cm)
  const floor = a.sex === 'm' ? 1500 : 1200
  let factor = 1
  let strategy = ''
  let expected = ''
  switch (a.goal) {
    case 'hipertrofia':
      // Base +10%; magro (IMC < 18,5) e "difícil ganhar peso" somam +5% cada
      factor = 1.1 + (bmi < 18.5 ? 0.05 : 0) + (a.gain_ease === 'dificil' ? 0.05 : 0) - (a.gain_ease === 'facil' ? 0.03 : 0)
      strategy = `Superávit de ~${Math.round((factor - 1) * 100)}% para ganhar massa com pouca gordura`
      expected = '+0,25 a 0,5 kg por semana'
      break
    case 'forca':
      factor = 1.05
      strategy = 'Leve superávit para sustentar cargas altas'
      expected = 'Peso estável ou subindo devagar'
      break
    case 'emagrecer':
      factor = (bmi >= 30 ? 0.75 : 0.8) + (a.gain_ease === 'dificil' ? 0.05 : 0)
      strategy = `Déficit de ~${Math.round((1 - factor) * 100)}% preservando a massa muscular`
      expected = '−0,4 a −0,8 kg por semana'
      break
    case 'recomposicao':
      factor = bmi >= 25 ? 0.9 : 1
      strategy = bmi >= 25 ? 'Déficit leve com proteína alta: perder gordura e ganhar músculo' : 'Calorias de manutenção com proteína alta'
      expected = 'Peso parecido, medidas e força mudando'
      break
    case 'saude':
      factor = 1
      strategy = 'Calorias de manutenção, foco em constância'
      expected = 'Peso estável'
      break
  }
  const pregnant = a.sex === 'f' && a.pregnant
  if (pregnant) {
    factor = Math.max(factor, 1)
    strategy = 'Sem déficit calórico durante a gestação (siga seu obstetra)'
  }
  const kcal = Math.max(floor, round(t * factor, 50))
  const proteinPerKg = { hipertrofia: 2.0, forca: 1.8, emagrecer: 2.2, recomposicao: 2.2, saude: 1.6 }[a.goal]
  // Em obesidade, a proteína é calculada pelo peso de referência (IMC 25), não pelo peso total
  const refWeight = bmi >= 30 ? 25 * (a.height_cm / 100) ** 2 : a.weight_kg
  const protein = Math.ceil((refWeight * proteinPerKg) / 5) * 5
  const water = Math.min(6000, round(a.weight_kg * 35 + 500, 250))
  return { kcal, strategy, proteinPerKg, protein, water, expected }
}

/** Intervalo entre refeições num dia de ~15 h entre a primeira e a última refeição. */
export function mealInterval(meals: number): number {
  return Math.min(300, Math.max(120, round((15 * 60) / Math.max(1, meals), 15)))
}

// ---------------------------------------------------------------- treino

type DayKind = 'full' | 'upper' | 'lower' | 'push' | 'pull' | 'legs'

interface DayDef {
  name: string
  short: string
  kind: DayKind
  focus: string
  /** Padrões em ordem de prioridade; o segundo número escolhe a variação (0 = A, 1 = B). */
  slots: [Pattern, number][]
}

const DAYS: Record<string, DayDef> = {
  fullA: { name: 'Corpo todo A', short: 'Full A', kind: 'full', focus: 'Agachamento, empurrar e puxar', slots: [['agachar', 0], ['empurrar_h', 0], ['puxar_h', 0], ['quadril', 0], ['ombro_lat', 0], ['biceps', 0], ['triceps', 0], ['core', 0]] },
  fullB: { name: 'Corpo todo B', short: 'Full B', kind: 'full', focus: 'Quadril, ombros e costas', slots: [['quadril', 1], ['empurrar_v', 0], ['puxar_v', 0], ['unilateral', 0], ['peito_iso', 0], ['triceps', 1], ['biceps', 1], ['panturrilha', 0]] },
  fullC: { name: 'Corpo todo C', short: 'Full C', kind: 'full', focus: 'Variações e pontos fracos', slots: [['agachar', 1], ['empurrar_h', 1], ['puxar_v', 1], ['gluteo', 0], ['ombro_post', 0], ['core', 1], ['panturrilha', 1]] },
  upperA: { name: 'Superior A', short: 'Sup A', kind: 'upper', focus: 'Peito, costas e ombros', slots: [['empurrar_h', 0], ['puxar_h', 0], ['empurrar_v', 0], ['puxar_v', 0], ['biceps', 0], ['triceps', 0], ['ombro_lat', 0]] },
  lowerA: { name: 'Inferior A', short: 'Inf A', kind: 'lower', focus: 'Quadríceps e posterior', slots: [['agachar', 0], ['quadril', 0], ['agachar', 1], ['post_iso', 0], ['panturrilha', 0], ['core', 0], ['quad_iso', 0]] },
  upperB: { name: 'Superior B', short: 'Sup B', kind: 'upper', focus: 'Variações de peito e costas', slots: [['empurrar_h', 1], ['puxar_v', 1], ['puxar_h', 1], ['ombro_lat', 0], ['triceps', 1], ['biceps', 1], ['ombro_post', 0]] },
  lowerB: { name: 'Inferior B', short: 'Inf B', kind: 'lower', focus: 'Glúteos e unilaterais', slots: [['quadril', 1], ['unilateral', 0], ['quad_iso', 0], ['post_iso', 1], ['panturrilha', 1], ['core', 1], ['gluteo', 0]] },
  push: { name: 'Empurrar', short: 'Push', kind: 'push', focus: 'Peito, ombros e tríceps', slots: [['empurrar_h', 0], ['empurrar_v', 0], ['empurrar_h', 1], ['ombro_lat', 0], ['triceps', 0], ['peito_iso', 0], ['triceps', 1]] },
  pull: { name: 'Puxar', short: 'Pull', kind: 'pull', focus: 'Costas e bíceps', slots: [['puxar_v', 0], ['puxar_h', 0], ['puxar_h', 1], ['ombro_post', 0], ['biceps', 0], ['biceps', 1], ['puxar_v', 1]] },
  legs: { name: 'Pernas', short: 'Legs', kind: 'legs', focus: 'Pernas completas', slots: [['agachar', 0], ['quadril', 0], ['unilateral', 0], ['quad_iso', 0], ['post_iso', 0], ['panturrilha', 0], ['core', 0]] },
  pushB: { name: 'Empurrar B', short: 'Push B', kind: 'push', focus: 'Peito, ombros e tríceps', slots: [['empurrar_h', 1], ['empurrar_v', 1], ['peito_iso', 0], ['ombro_lat', 0], ['triceps', 1], ['empurrar_h', 0], ['triceps', 0]] },
  pullB: { name: 'Puxar B', short: 'Pull B', kind: 'pull', focus: 'Costas e bíceps', slots: [['puxar_h', 1], ['puxar_v', 1], ['puxar_h', 0], ['ombro_post', 0], ['biceps', 1], ['biceps', 0], ['puxar_v', 0]] },
  legsB: { name: 'Pernas B', short: 'Legs B', kind: 'legs', focus: 'Glúteos e posterior', slots: [['quadril', 1], ['agachar', 1], ['gluteo', 0], ['post_iso', 1], ['quad_iso', 0], ['panturrilha', 1], ['core', 1]] },
}

export function chooseSplit(days: number, experience: Answers['experience']): { name: string; description: string; days: DayDef[] } {
  const d = Math.min(6, Math.max(2, Math.round(days)))
  if (d === 2) return { name: 'Corpo todo (A/B)', description: 'Dois treinos completos que se alternam: cada músculo é treinado 2x por semana.', days: [DAYS.fullA, DAYS.fullB] }
  if (d === 3) {
    if (experience === 'avancado') return { name: 'Empurrar / Puxar / Pernas', description: 'Cada treino foca um grupo, com volume alto por sessão.', days: [DAYS.push, DAYS.pull, DAYS.legs] }
    return { name: 'Corpo todo (A/B/C)', description: 'Três treinos completos: frequência alta, ideal para evoluir rápido no começo.', days: [DAYS.fullA, DAYS.fullB, DAYS.fullC] }
  }
  if (d === 4) return { name: 'Superior / Inferior', description: 'Alterna parte de cima e de baixo: cada músculo 2x por semana com treinos curtos.', days: [DAYS.upperA, DAYS.lowerA, DAYS.upperB, DAYS.lowerB] }
  if (d === 5) return { name: 'Superior / Inferior + Empurrar / Puxar / Pernas', description: 'Híbrido de 5 dias: volume alto com boa recuperação.', days: [DAYS.upperA, DAYS.lowerA, DAYS.push, DAYS.pull, DAYS.legs] }
  return { name: 'Empurrar / Puxar / Pernas (2x)', description: 'Seis treinos que se repetem: frequência e volume máximos.', days: [DAYS.push, DAYS.pull, DAYS.legs, DAYS.pushB, DAYS.pullB, DAYS.legsB] }
}

const FOCUS_SLOT: Record<Focus, { pattern: Pattern; kinds: DayKind[] }[]> = {
  peito: [{ pattern: 'peito_iso', kinds: ['upper', 'push', 'full'] }],
  costas: [{ pattern: 'puxar_h', kinds: ['upper', 'pull', 'full'] }],
  ombros: [{ pattern: 'ombro_lat', kinds: ['upper', 'push', 'full'] }],
  bracos: [{ pattern: 'biceps', kinds: ['upper', 'pull', 'full'] }, { pattern: 'triceps', kinds: ['upper', 'push', 'full'] }],
  gluteos: [{ pattern: 'gluteo', kinds: ['lower', 'legs', 'full'] }],
  pernas: [{ pattern: 'quad_iso', kinds: ['lower', 'legs', 'full'] }],
  abdomen: [{ pattern: 'core', kinds: ['lower', 'legs', 'full', 'pull'] }],
}

function candidates(pattern: Pattern, a: Answers): CatalogExercise[] {
  // Técnicas difíceis ficam de fora só para quem nunca treinou
  const beginner = a.experience === 'nunca'
  const pain = new Set<PainArea>(a.pain_areas)
  return CATALOG.filter(
    (e) =>
      e.pattern === pattern &&
      e.where.includes(a.location) &&
      !(e.avoid ?? []).some((p) => pain.has(p)) &&
      !(beginner && e.advanced),
  )
}

/** Variação 0 = opção preferida; 1 = segunda opção. Se já foi usada no dia, pega a próxima livre. */
function pick(pattern: Pattern, variant: number, a: Answers, used: Set<string>): CatalogExercise | null {
  const list = candidates(pattern, a)
  if (list.length === 0) return null
  const start = Math.min(variant, list.length - 1)
  const ordered = [...list.slice(start), ...list.slice(0, start)]
  return ordered.find((e) => !used.has(e.name)) ?? null
}

/** Quantos exercícios cabem no tempo disponível. */
export function exerciseCount(minutes: number, experience: Answers['experience']): number {
  const base = minutes <= 40 ? 4 : minutes <= 55 ? 5 : minutes <= 70 ? 6 : 7
  return experience === 'nunca' ? Math.min(base, 5) : base
}

interface Prescription {
  sets: number
  reps_min: number
  reps_max: number
  rest_seconds: number
}

/**
 * Séries, faixa de reps e descanso. "Pesado" (treino curto e intenso) usa faixas
 * menores e menos séries nos acessórios; "leve" usa faixas maiores.
 * `rank` é a posição do exercício no dia (0 = primeiro).
 */
export function prescribe(e: CatalogExercise, a: Pick<Answers, 'goal' | 'experience' | 'style'>, rank = 0): Prescription {
  const novice = a.experience === 'nunca'
  const seasoned = a.experience === 'intermediario' || a.experience === 'avancado'
  const style = a.goal === 'saude' && a.style === 'pesado' ? 'equilibrado' : a.style
  if (e.pattern === 'core') return { sets: 2, reps_min: 10, reps_max: 15, rest_seconds: 60 }
  if (e.pattern === 'panturrilha') return { sets: novice ? 2 : 3, reps_min: 8, reps_max: 12, rest_seconds: 60 }

  if (e.compound) {
    // Os dois primeiros básicos do dia recebem 3 séries; os demais, 2 (ou 3 para quem já treina)
    const sets = novice ? 2 : rank < 2 || (seasoned && style !== 'pesado') ? 3 : 2
    const heavy = e.pattern === 'agachar' || e.pattern === 'quadril'
    if (a.goal === 'forca' && !novice) return { sets: 3, reps_min: 4, reps_max: 6, rest_seconds: 180 }
    if (style === 'leve' || a.goal === 'saude' || novice) return { sets, reps_min: 8, reps_max: 12, rest_seconds: heavy ? 120 : 90 }
    if (style === 'pesado') return { sets, reps_min: 6, reps_max: 10, rest_seconds: e.pattern === 'agachar' ? 180 : heavy || rank === 0 ? 150 : 120 }
    return { sets, reps_min: 8, reps_max: 12, rest_seconds: heavy ? 150 : 120 }
  }

  const sets = seasoned && style !== 'pesado' ? 3 : 2
  if (style === 'leve' || a.goal === 'saude') return { sets, reps_min: 10, reps_max: 15, rest_seconds: 60 }
  if (style === 'pesado') return { sets: e.pattern === 'ombro_lat' ? 3 : sets, reps_min: e.pattern === 'ombro_lat' ? 8 : 6, reps_max: e.pattern === 'ombro_lat' ? 12 : 10, rest_seconds: 90 }
  return { sets, reps_min: 8, reps_max: 12, rest_seconds: 75 }
}

function buildDay(day: DayDef, a: Answers, count: number): PlanTemplate {
  const used = new Set<string>()
  const chosen: { e: CatalogExercise; isFocus: boolean }[] = []
  for (const [pattern, variant] of day.slots) {
    if (chosen.length >= count) break
    const e = pick(pattern, variant, a, used)
    if (e) { used.add(e.name); chosen.push({ e, isFocus: false }) }
  }
  // Prioridades musculares: um exercício a mais nos dias que treinam aquela região
  for (const f of a.focus) {
    for (const slot of FOCUS_SLOT[f] ?? []) {
      if (!slot.kinds.includes(day.kind)) continue
      if (chosen.length >= count + 1) break
      const e = pick(slot.pattern, 0, a, used) ?? pick(slot.pattern, 1, a, used)
      if (e) { used.add(e.name); chosen.push({ e, isFocus: true }) }
    }
  }
  const exercises: PlanExercise[] = chosen.map(({ e, isFocus }, rank) => ({
    name: e.name,
    muscle_group: e.muscle,
    equipment: e.equipment,
    increment: e.increment,
    ...prescribe(e, a, rank),
    notes: [isFocus ? 'Prioridade sua' : '', e.tip ?? ''].filter(Boolean).join(' · ') || undefined,
  }))
  return { name: day.name, short_name: day.short, focus: day.focus, exercises }
}

export function adaptationWeeks(a: Answers, cautious: boolean): number {
  let w = 1
  if (a.experience === 'nunca') w = 3
  else if (a.experience === 'iniciante' || a.training_now === 'parado_longo') w = 2
  else if (a.experience === 'avancado' && a.training_now === 'sim') w = 0
  if (cautious) w += 1
  return Math.min(4, w)
}

// ---------------------------------------------------------------- saúde

const PARQ_TEXT: Record<string, string> = {
  heart: 'problema cardíaco ou pressão alta',
  chest_pain: 'dor no peito',
  dizziness: 'tontura ou desmaio recente',
  chronic: 'doença crônica',
  meds: 'uso de medicação contínua',
  joints: 'problema em ossos ou articulações',
  supervision: 'orientação médica para treinar com supervisão',
}

const PAIN_TEXT: Record<PainArea, string> = {
  ombro: 'ombro', joelho: 'joelho', lombar: 'lombar', punho: 'punho/cotovelo', quadril: 'quadril',
}

// ---------------------------------------------------------------- plano completo

export function buildPlan(a: Answers, today: string): Plan {
  const yes = PARQ_KEYS.filter((k) => a.parq[k])
  const needsClearance = ['heart', 'chest_pain', 'dizziness', 'supervision'].some((k) => a.parq[k as keyof typeof a.parq]) || Boolean(a.pregnant)
  const cautious = yes.length > 0 || a.pain_areas.length > 0 || Boolean(a.pregnant)

  const split = chooseSplit(a.days, a.experience)
  const count = exerciseCount(a.minutes, a.experience)
  const templates = split.days.map((d) => buildDay(d, a, count))
  const n = nutritionTargets(a)
  const bmi = bmiOf(a.weight_kg, a.height_cm)
  const adapt = adaptationWeeks(a, cautious)
  const firstName = a.name.trim().split(/\s+/)[0] || a.name.trim()

  const highlights: string[] = []
  highlights.push(`${split.days.length} treinos em fila (${split.name}), de ~${a.minutes} min, com ${count} exercícios cada.`)
  if (a.location === 'casa_sem') highlights.push('Tudo adaptado para casa sem equipamento: peso do corpo, mochila e garrafas.')
  if (a.location === 'casa_halteres') highlights.push('Exercícios escolhidos para fazer só com halteres e um banco.')
  if (a.location === 'academia_pequena') highlights.push('Sem depender de máquinas grandes: funciona em academia de condomínio.')
  if (a.pain_areas.length) highlights.push(`Retiramos exercícios que costumam forçar ${a.pain_areas.map((p) => PAIN_TEXT[p]).join(', ')} e colocamos alternativas mais seguras.`)
  if (a.focus.length) highlights.push(`Volume extra para ${a.focus.map((f) => ({ peito: 'peito', costas: 'costas', ombros: 'ombros', bracos: 'braços', gluteos: 'glúteos', pernas: 'pernas', abdomen: 'abdômen' })[f]).join(' e ')}.`)
  if (adapt > 0) highlights.push(`${adapt} ${adapt === 1 ? 'semana' : 'semanas'} de adaptação com cargas leves antes de apertar.`)
  highlights.push('Progressão automática: quando você bater o topo das repetições, o app sugere subir a carga.')
  if (a.style === 'pesado') highlights.push('Treino pesado e curto: poucas séries bem feitas, 6–10 reps, parando 1–2 reps antes da falha.')
  if (a.goal === 'hipertrofia' && a.gain_ease === 'dificil') highlights.push('Metabolismo acelerado: calorias um pouco mais altas e ajuste automático se o peso não subir.')
  if (a.sleep === 'menos6') highlights.push('Você dorme pouco: priorize 7 h+ de sono, a recuperação depende disso.')
  if (a.budget === 'apertado') highlights.push('Dieta com alimentos de bom custo por proteína: ovo, frango, feijão, sardinha, leite.')

  const cautions: string[] = []
  if (yes.length) cautions.push(`Você relatou ${yes.map((k) => PARQ_TEXT[k]).join(', ')}.`)
  if (a.pregnant) cautions.push('Gestação: treine apenas com liberação e acompanhamento do seu obstetra.')
  if (needsClearance) cautions.push('Recomendamos uma avaliação médica antes de começar. O plano foi montado no modo conservador.')
  else if (cautious) cautions.push('Comece leve e, se sentir dor (não confundir com cansaço muscular), pare e procure um profissional.')

  return {
    version: 1,
    profile: {
      display_name: firstName,
      height_cm: a.height_cm,
      kcal_target: n.kcal,
      protein_target_g: n.protein,
      water_target_ml: n.water,
      meal_interval_min: mealInterval(a.meals),
      adaptation_weeks: adapt,
      goal: a.goal,
      sex: a.sex,
      birth_year: new Date(today).getFullYear() - a.age,
    },
    start_weight_kg: a.weight_kg,
    start_date: today,
    split: { name: split.name, description: split.description, days: split.days.length },
    templates,
    metrics: {
      bmi: Math.round(bmi * 10) / 10,
      bmi_label: bmiLabel(bmi),
      bmr: Math.round(bmr(a)),
      tdee: Math.round(tdee(a)),
      kcal_target: n.kcal,
      kcal_strategy: n.strategy,
      protein_g: n.protein,
      protein_per_kg: n.proteinPerKg,
      water_ml: n.water,
      meals: a.meals,
      expected_change: n.expected,
    },
    highlights,
    health: { needs_clearance: needsClearance, cautions },
  }
}
