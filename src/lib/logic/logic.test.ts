import { describe, expect, it } from 'vitest'
import { nextTemplate, upcomingQueue } from './queue'
import { adaptationPhase, progression, targetRIR } from './progression'
import { weightRule } from './weight'
import { groupLogs, macrosFor, nextMealAt } from './nutrition'
import { addDays, daysBetween } from '../dates'
import type { FoodLog, WorkoutTemplate } from '../types'

const tpl = (id: string, pos: number, active = true): WorkoutTemplate => ({
  id, name: id, short_name: id, queue_position: pos, is_active: active,
})
const queue = [tpl('supA', 1), tpl('infA', 2), tpl('supB', 3), tpl('infB', 4)]

describe('fila de treinos', () => {
  it('começa pelo primeiro quando nunca treinou', () => {
    expect(nextTemplate(queue, null)?.id).toBe('supA')
  })
  it('segue a ordem e volta ao início', () => {
    expect(nextTemplate(queue, 'supA')?.id).toBe('infA')
    expect(nextTemplate(queue, 'infB')?.id).toBe('supA')
  })
  it('ignora a ordem do array e usa queue_position', () => {
    expect(nextTemplate([...queue].reverse(), 'infA')?.id).toBe('supB')
  })
  it('pula treinos desativados', () => {
    const q = [tpl('supA', 1), tpl('infA', 2, false), tpl('supB', 3)]
    expect(nextTemplate(q, 'supA')?.id).toBe('supB')
  })
  it('se o último treino foi desativado, segue da posição dele', () => {
    const q = [tpl('supA', 1), tpl('infA', 2, false), tpl('supB', 3)]
    expect(nextTemplate(q, 'infA')?.id).toBe('supB')
  })
  it('mostra a fila a partir do próximo', () => {
    expect(upcomingQueue(queue, 'supB').map((t) => t.id)).toEqual(['infB', 'supA', 'infA', 'supB'])
  })
})

describe('progressão de carga', () => {
  const base = { targetSets: 3, repsMax: 10, incrementKg: 2.5 }
  it('sugere subir quando fechou todas as séries no topo', () => {
    const r = progression({ ...base, lastSets: [{ weight_kg: 40, reps: 10 }, { weight_kg: 40, reps: 10 }, { weight_kg: 40, reps: 11 }] })
    expect(r).toEqual({ increase: true, suggestedWeight: 42.5 })
  })
  it('mantém a carga se alguma série ficou abaixo do topo', () => {
    const r = progression({ ...base, lastSets: [{ weight_kg: 40, reps: 10 }, { weight_kg: 40, reps: 9 }, { weight_kg: 40, reps: 8 }] })
    expect(r).toEqual({ increase: false, suggestedWeight: 40 })
  })
  it('não sugere subir se fez menos séries que o alvo', () => {
    const r = progression({ ...base, lastSets: [{ weight_kg: 40, reps: 10 }, { weight_kg: 40, reps: 10 }] })
    expect(r.increase).toBe(false)
  })
  it('sem histórico não sugere carga', () => {
    expect(progression({ ...base, lastSets: [] })).toEqual({ increase: false, suggestedWeight: null })
  })
})

describe('fase de adaptação', () => {
  it('ativa nas 2 primeiras semanas', () => {
    expect(adaptationPhase('2026-11-01', 2, '2026-11-01')).toMatchObject({ active: true, week: 1 })
    expect(adaptationPhase('2026-11-01', 2, '2026-11-10')).toMatchObject({ active: true, week: 2 })
    expect(adaptationPhase('2026-11-01', 2, '2026-11-15').active).toBe(false)
  })
  it('não conta nada antes do primeiro treino', () => {
    const a = adaptationPhase(null, 2, '2026-11-27')
    expect(a).toMatchObject({ started: false, active: false, endsOn: null })
    expect(targetRIR(a)).toBe('3')
  })
  it('depois da adaptação, 1–2 reps sobrando', () => {
    expect(targetRIR(adaptationPhase('2026-11-01', 2, '2026-12-01'))).toBe('1–2')
  })
})

describe('regra do peso', () => {
  const adjusted = '2026-11-01T12:00:00Z'
  it('sem pesagens → sem dados', () => {
    expect(weightRule([], 3200, adjusted).kind).toBe('no_data')
  })
  it('espera completar 2 semanas', () => {
    const r = weightRule([{ measured_on: '2026-11-02', weight_kg: 68 }, { measured_on: '2026-11-09', weight_kg: 68.2 }], 3200, adjusted)
    expect(r).toMatchObject({ kind: 'waiting', daysLeft: 7 })
  })
  it('sugere +200 kcal se não subiu 0,25 kg em 2 semanas', () => {
    const r = weightRule(
      [{ measured_on: '2026-11-02', weight_kg: 68 }, { measured_on: '2026-11-09', weight_kg: 68.1 }, { measured_on: '2026-11-16', weight_kg: 68.2 }],
      3200, adjusted,
    )
    expect(r).toMatchObject({ kind: 'suggest_change', gainKg: 0.2, suggestedKcal: 3400, delta: 200 })
  })
  it('ok se subiu ≥ 0,25 kg', () => {
    const r = weightRule([{ measured_on: '2026-11-02', weight_kg: 68 }, { measured_on: '2026-11-16', weight_kg: 68.3 }], 3200, adjusted)
    expect(r).toMatchObject({ kind: 'on_track', gainKg: 0.3 })
  })
  it('ignora pesagens de antes do último ajuste de meta', () => {
    const r = weightRule(
      [{ measured_on: '2026-10-01', weight_kg: 67 }, { measured_on: '2026-11-16', weight_kg: 67.1 }],
      3400, '2026-11-15T12:00:00Z',
    )
    expect(r.kind).toBe('waiting')
  })
  it('aceita pesagem 1 dia fora do intervalo (13 dias)', () => {
    const r = weightRule([{ measured_on: '2026-11-02', weight_kg: 68 }, { measured_on: '2026-11-15', weight_kg: 68 }], 3200, adjusted)
    expect(r.kind).toBe('suggest_change')
  })
})

describe('regra do peso por objetivo', () => {
  const adjusted = '2026-11-01T12:00:00Z'
  const two = (a: number, b: number) => [{ measured_on: '2026-11-02', weight_kg: a }, { measured_on: '2026-11-16', weight_kg: b }]
  it('emagrecer: se não caiu 0,4 kg, sugere −150 kcal', () => {
    expect(weightRule(two(90, 89.8), 2200, adjusted, 'perda')).toMatchObject({ kind: 'suggest_change', delta: -150, suggestedKcal: 2050 })
  })
  it('emagrecer: caindo rápido demais sugere +150 kcal', () => {
    expect(weightRule(two(90, 87.5), 2200, adjusted, 'perda')).toMatchObject({ kind: 'suggest_change', delta: 150 })
  })
  it('emagrecer: ritmo bom fica como está', () => {
    expect(weightRule(two(90, 89.2), 2200, adjusted, 'perda').kind).toBe('on_track')
  })
  it('respeita o piso de calorias', () => {
    expect(weightRule(two(60, 60), 1300, adjusted, 'perda', 1200)).toMatchObject({ suggestedKcal: 1200 })
  })
  it('manter: só mexe se sair da faixa de ±1 kg', () => {
    expect(weightRule(two(70, 70.6), 2400, adjusted, 'manter').kind).toBe('on_track')
    expect(weightRule(two(70, 71.3), 2400, adjusted, 'manter')).toMatchObject({ delta: -150 })
  })
})

describe('nutrição', () => {
  it('calcula macros pela gramagem', () => {
    expect(macrosFor({ kcal_100: 128, protein_100: 2.5, carbs_100: 28.1, fat_100: 0.2 }, 250)).toEqual({
      kcal: 320, protein: 6.3, carbs: 70.3, fat: 0.5,
    })
  })
  const log = (id: string, group: string, at: string, meal: string | null, kcal: number): FoodLog => ({
    id, log_date: '2026-11-26', logged_at: at, entry_group: group, meal_name: meal, saved_meal_id: null,
    food_id: null, food_name: `f${id}`, quantity_g: 100, kcal, protein_g: 10, carbs_g: 0, fat_g: 0,
  })
  it('agrupa por refeição e ordena por horário', () => {
    const g = groupLogs([
      log('1', 'b', '2026-11-26T15:00:00Z', 'Almoço', 300),
      log('2', 'a', '2026-11-26T10:00:00Z', 'Café', 200),
      log('3', 'b', '2026-11-26T15:00:00Z', 'Almoço', 100),
    ])
    expect(g.map((x) => [x.title, x.totals.kcal])).toEqual([['Café', 200], ['Almoço', 400]])
  })
  it('próxima refeição = última + intervalo', () => {
    const next = nextMealAt([log('1', 'a', '2026-11-26T10:00:00Z', null, 1)], 180)
    expect(next?.toISOString()).toBe('2026-11-26T13:00:00.000Z')
  })
})

describe('datas', () => {
  it('soma dias e calcula diferença sem erro de fuso', () => {
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01')
    expect(daysBetween('2026-11-01', '2026-11-15')).toBe(14)
  })
})
