import { describe, expect, it } from 'vitest'
import { buildPlan, chooseSplit, mealInterval } from './plan'
import type { Answers } from './types'

/** O perfil do Cleber, como ele responderia a avaliação. */
const cleber: Answers = {
  name: 'Cleber',
  goal: 'hipertrofia',
  sex: 'm',
  age: 23,
  height_cm: 200,
  weight_kg: 68,
  activity: 'leve',
  experience: 'iniciante',
  training_now: 'parado_longo',
  days: 4,
  minutes: 55,
  location: 'academia',
  focus: [],
  parq: {},
  pain_areas: [],
  gain_ease: 'dificil',
  style: 'pesado',
  sleep: '7a8',
  meals: 5,
  diet: [],
  budget: 'apertado',
}

describe('calibração: o app chega no plano feito à mão para o Cleber', () => {
  const plan = buildPlan(cleber, '2026-11-27')

  it('calorias ~3.200 e proteína ~140 g', () => {
    expect(plan.profile.kcal_target).toBeGreaterThanOrEqual(3100)
    expect(plan.profile.kcal_target).toBeLessThanOrEqual(3350)
    expect(plan.profile.protein_target_g).toBeGreaterThanOrEqual(135)
    expect(plan.profile.protein_target_g).toBeLessThanOrEqual(145)
  })
  it('refeições a cada ~3 h e água ~3 L', () => {
    expect(plan.profile.meal_interval_min).toBe(180)
    expect(plan.profile.water_target_ml).toBe(3000)
  })
  it('Superior/Inferior 4x na fila Sup A → Inf A → Sup B → Inf B', () => {
    expect(plan.templates.map((t) => t.short_name)).toEqual(['Sup A', 'Inf A', 'Sup B', 'Inf B'])
  })
  it('5–6 exercícios, 2–3 séries, 6–10 reps nos básicos', () => {
    for (const t of plan.templates) {
      expect(t.exercises.length).toBeGreaterThanOrEqual(5)
      expect(t.exercises.length).toBeLessThanOrEqual(6)
      for (const e of t.exercises) {
        expect(e.sets).toBeGreaterThanOrEqual(2)
        expect(e.sets).toBeLessThanOrEqual(3)
      }
    }
    const supino = plan.templates[0].exercises[0]
    expect(supino.name).toBe('Supino reto com barra')
    expect([supino.sets, supino.reps_min, supino.reps_max]).toEqual([3, 6, 10])
    expect(plan.templates[1].exercises[0].name).toBe('Agachamento livre')
  })
  it('2 semanas de adaptação, sem alerta de saúde', () => {
    expect(plan.profile.adaptation_weeks).toBe(2)
    expect(plan.health.needs_clearance).toBe(false)
  })
})

describe('personalização', () => {
  it('dor no joelho tira agachamento livre, búlgaro e hack', () => {
    const p = buildPlan({ ...cleber, pain_areas: ['joelho'] }, '2026-11-27')
    const names = p.templates.flatMap((t) => t.exercises.map((e) => e.name))
    expect(names).not.toContain('Agachamento livre')
    expect(names).not.toContain('Agachamento búlgaro')
    expect(names).not.toContain('Hack squat')
    expect(names).toContain('Leg press 45°')
  })
  it('casa sem equipamento só usa exercícios possíveis em casa', () => {
    const p = buildPlan({ ...cleber, location: 'casa_sem', days: 3 }, '2026-11-27')
    const names = p.templates.flatMap((t) => t.exercises.map((e) => e.name))
    expect(names).toContain('Flexão de braço')
    expect(names.some((n) => /máquina|polia|cabo|barra|Leg press/i.test(n))).toBe(false)
  })
  it('emagrecer gera déficit e proteína alta', () => {
    const p = buildPlan({ ...cleber, goal: 'emagrecer', weight_kg: 95, height_cm: 175, gain_ease: 'facil', age: 35 }, '2026-11-27')
    expect(p.metrics.kcal_target).toBeLessThan(p.metrics.tdee)
    expect(p.metrics.protein_per_kg).toBe(2.2)
  })
  it('dor no peito pede liberação médica e aumenta a adaptação', () => {
    const p = buildPlan({ ...cleber, parq: { chest_pain: true } }, '2026-11-27')
    expect(p.health.needs_clearance).toBe(true)
    expect(p.profile.adaptation_weeks).toBe(3)
  })
  it('quem nunca treinou não recebe técnicas avançadas', () => {
    const p = buildPlan({ ...cleber, experience: 'nunca', training_now: undefined }, '2026-11-27')
    const names = p.templates.flatMap((t) => t.exercises.map((e) => e.name))
    expect(names).not.toContain('Agachamento livre')
    expect(names).not.toContain('Levantamento terra')
  })
  it('divisões por dias disponíveis', () => {
    expect(chooseSplit(2, 'iniciante').days).toHaveLength(2)
    expect(chooseSplit(3, 'iniciante').name).toContain('Corpo todo')
    expect(chooseSplit(5, 'avancado').days).toHaveLength(5)
    expect(chooseSplit(6, 'avancado').days).toHaveLength(6)
  })
  it('nenhum dia tem exercício repetido', () => {
    for (const days of [2, 3, 4, 5, 6]) {
      for (const location of ['academia', 'academia_pequena', 'casa_halteres', 'casa_sem'] as const) {
        const p = buildPlan({ ...cleber, days, location, focus: ['bracos', 'gluteos'] }, '2026-11-27')
        for (const t of p.templates) {
          expect(t.exercises.length).toBeGreaterThanOrEqual(3)
          expect(new Set(t.exercises.map((e) => e.name)).size).toBe(t.exercises.length)
        }
      }
    }
  })
  it('intervalo entre refeições', () => {
    expect(mealInterval(6)).toBe(150)
    expect(mealInterval(3)).toBe(300)
  })
})
