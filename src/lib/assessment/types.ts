import type { Equipment, MuscleGroup } from '../types'
import type { Location, PainArea } from './catalog'

export type Goal = 'hipertrofia' | 'emagrecer' | 'recomposicao' | 'saude' | 'forca'
export type Experience = 'nunca' | 'iniciante' | 'intermediario' | 'avancado'
export type Activity = 'sedentario' | 'leve' | 'moderado' | 'intenso'
export type Focus = 'peito' | 'costas' | 'ombros' | 'bracos' | 'gluteos' | 'pernas' | 'abdomen'

export const PARQ_KEYS = ['heart', 'chest_pain', 'dizziness', 'chronic', 'meds', 'joints', 'supervision'] as const
export type ParqKey = (typeof PARQ_KEYS)[number]

/** Respostas da avaliação (o que a pessoa informou na conversa). */
export interface Answers {
  name: string
  goal: Goal
  sex: 'm' | 'f'
  age: number
  height_cm: number
  weight_kg: number
  target_weight_kg?: number | null
  activity: Activity
  experience: Experience
  training_now?: 'sim' | 'parado_curto' | 'parado_longo'
  days: number
  minutes: number
  location: Location
  focus: Focus[]
  parq: Partial<Record<ParqKey, boolean>>
  pregnant?: boolean
  pain_areas: PainArea[]
  /** Como é ganhar peso: "difícil" = metabolismo acelerado. */
  gain_ease: 'dificil' | 'normal' | 'facil'
  /** Estilo de treino preferido. */
  style: 'pesado' | 'equilibrado' | 'leve'
  sleep: 'menos6' | '6a7' | '7a8' | 'mais8'
  meals: number
  diet: string[]
  budget: 'apertado' | 'moderado' | 'tranquilo'
  notes?: string
}

export interface PlanExercise {
  name: string
  muscle_group: MuscleGroup
  equipment: Equipment
  increment: number
  sets: number
  reps_min: number
  reps_max: number
  rest_seconds: number
  notes?: string
}

export interface PlanTemplate {
  name: string
  short_name: string
  focus: string
  exercises: PlanExercise[]
}

/** Plano gerado: o que vai para o app (metas + fila de treinos) e o resumo mostrado. */
export interface Plan {
  version: 1
  profile: {
    display_name: string
    height_cm: number
    kcal_target: number
    protein_target_g: number
    water_target_ml: number
    meal_interval_min: number
    adaptation_weeks: number
    goal: Goal
    sex: 'm' | 'f'
    birth_year: number
  }
  start_weight_kg: number
  start_date: string
  split: { name: string; description: string; days: number }
  templates: PlanTemplate[]
  metrics: {
    bmi: number
    bmi_label: string
    bmr: number
    tdee: number
    kcal_target: number
    kcal_strategy: string
    protein_g: number
    protein_per_kg: number
    water_ml: number
    meals: number
    expected_change: string
  }
  highlights: string[]
  health: { needs_clearance: boolean; cautions: string[] }
}
