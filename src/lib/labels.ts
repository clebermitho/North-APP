import type { Equipment, MuscleGroup } from './types'

export const MUSCLE_LABEL: Record<MuscleGroup, string> = {
  peito: 'Peito',
  costas: 'Costas',
  ombros: 'Ombros',
  biceps: 'Bíceps',
  triceps: 'Tríceps',
  antebraco: 'Antebraço',
  quadriceps: 'Quadríceps',
  posterior: 'Posterior',
  gluteos: 'Glúteos',
  panturrilha: 'Panturrilha',
  abdomen: 'Abdômen',
  corpo_todo: 'Corpo todo',
}

export const MUSCLE_GROUPS = Object.keys(MUSCLE_LABEL) as MuscleGroup[]

export const EQUIPMENT_LABEL: Record<Equipment, string> = {
  barra: 'Barra',
  halteres: 'Halteres',
  maquina: 'Máquina',
  polia: 'Polia / cabo',
  peso_corporal: 'Peso corporal',
  outro: 'Outro',
}

export const EQUIPMENTS = Object.keys(EQUIPMENT_LABEL) as Equipment[]

export const REST_OPTIONS = [45, 60, 75, 90, 120, 150, 180, 240]

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter((w) => w.length > 2)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('')
}
