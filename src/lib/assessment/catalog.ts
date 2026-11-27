import type { Equipment, MuscleGroup } from '../types'

/** Onde a pessoa treina — define quais exercícios são possíveis. */
export type Location = 'academia' | 'academia_pequena' | 'casa_halteres' | 'casa_sem'
/** Regiões com dor/lesão relatadas na triagem. */
export type PainArea = 'ombro' | 'joelho' | 'lombar' | 'punho' | 'quadril'
/** Padrão de movimento: cada dia de treino é uma lista de padrões. */
export type Pattern =
  | 'empurrar_h' | 'empurrar_v' | 'puxar_h' | 'puxar_v'
  | 'agachar' | 'quadril' | 'unilateral' | 'quad_iso' | 'post_iso' | 'gluteo'
  | 'panturrilha' | 'ombro_lat' | 'ombro_post' | 'peito_iso' | 'biceps' | 'triceps' | 'core'

export interface CatalogExercise {
  name: string
  muscle: MuscleGroup
  equipment: Equipment
  increment: number
  pattern: Pattern
  compound: boolean
  where: Location[]
  /** Regiões que este exercício costuma agravar. */
  avoid?: PainArea[]
  /** Exige alguma experiência (técnica mais difícil). */
  advanced?: boolean
  tip?: string
}

const GYM: Location[] = ['academia']
const GYMS: Location[] = ['academia', 'academia_pequena']
const DB: Location[] = ['academia', 'academia_pequena', 'casa_halteres']
const ALL: Location[] = ['academia', 'academia_pequena', 'casa_halteres', 'casa_sem']

/**
 * Catálogo em ordem de preferência dentro de cada padrão: o gerador pega o
 * primeiro compatível (variação A) e o segundo (variação B) para não repetir.
 */
export const CATALOG: CatalogExercise[] = [
  // Empurrar horizontal
  { name: 'Supino reto com barra', muscle: 'peito', equipment: 'barra', increment: 2.5, pattern: 'empurrar_h', compound: true, where: GYMS, avoid: ['ombro'] },
  { name: 'Supino inclinado com halteres', muscle: 'peito', equipment: 'halteres', increment: 2, pattern: 'empurrar_h', compound: true, where: DB },
  { name: 'Supino reto com halteres', muscle: 'peito', equipment: 'halteres', increment: 2, pattern: 'empurrar_h', compound: true, where: DB },
  { name: 'Supino na máquina', muscle: 'peito', equipment: 'maquina', increment: 5, pattern: 'empurrar_h', compound: true, where: GYMS, tip: 'Boa opção para quem sente o ombro' },
  { name: 'Flexão de braço', muscle: 'peito', equipment: 'peso_corporal', increment: 2.5, pattern: 'empurrar_h', compound: true, where: ALL, avoid: ['punho'], tip: 'Se ficar fácil, eleve os pés' },
  { name: 'Flexão inclinada (mãos elevadas)', muscle: 'peito', equipment: 'peso_corporal', increment: 2.5, pattern: 'empurrar_h', compound: true, where: ALL },
  // Empurrar vertical
  { name: 'Desenvolvimento com halteres', muscle: 'ombros', equipment: 'halteres', increment: 2, pattern: 'empurrar_v', compound: true, where: DB, avoid: ['ombro'] },
  { name: 'Desenvolvimento na máquina', muscle: 'ombros', equipment: 'maquina', increment: 5, pattern: 'empurrar_v', compound: true, where: GYMS, avoid: ['ombro'] },
  { name: 'Desenvolvimento com barra', muscle: 'ombros', equipment: 'barra', increment: 2.5, pattern: 'empurrar_v', compound: true, where: GYMS, avoid: ['ombro', 'lombar'], advanced: true },
  { name: 'Flexão pike', muscle: 'ombros', equipment: 'peso_corporal', increment: 2.5, pattern: 'empurrar_v', compound: true, where: ALL, avoid: ['ombro', 'punho'] },
  // Puxar horizontal
  { name: 'Remada baixa no cabo', muscle: 'costas', equipment: 'polia', increment: 2.5, pattern: 'puxar_h', compound: true, where: GYMS },
  { name: 'Remada curvada com barra', muscle: 'costas', equipment: 'barra', increment: 2.5, pattern: 'puxar_h', compound: true, where: GYMS, avoid: ['lombar'] },
  { name: 'Remada unilateral com halter', muscle: 'costas', equipment: 'halteres', increment: 2, pattern: 'puxar_h', compound: true, where: DB },
  { name: 'Remada cavalinho', muscle: 'costas', equipment: 'barra', increment: 2.5, pattern: 'puxar_h', compound: true, where: GYM, avoid: ['lombar'] },
  { name: 'Remada invertida na mesa', muscle: 'costas', equipment: 'peso_corporal', increment: 2.5, pattern: 'puxar_h', compound: true, where: ['casa_sem'], tip: 'Deite sob uma mesa firme e puxe o peito até a borda' },
  { name: 'Remada com mochila', muscle: 'costas', equipment: 'outro', increment: 1, pattern: 'puxar_h', compound: true, where: ['casa_sem'], tip: 'Coloque livros ou garrafas na mochila' },
  // Puxar vertical
  { name: 'Puxada frontal aberta', muscle: 'costas', equipment: 'polia', increment: 2.5, pattern: 'puxar_v', compound: true, where: GYMS },
  { name: 'Puxada supinada', muscle: 'costas', equipment: 'polia', increment: 2.5, pattern: 'puxar_v', compound: true, where: GYMS },
  { name: 'Barra fixa', muscle: 'costas', equipment: 'peso_corporal', increment: 2.5, pattern: 'puxar_v', compound: true, where: ['academia', 'academia_pequena'], advanced: true },
  { name: 'Pullover com halter', muscle: 'costas', equipment: 'halteres', increment: 2, pattern: 'puxar_v', compound: false, where: ['casa_halteres'], avoid: ['ombro'] },
  { name: 'Remada alta com toalha (isometria)', muscle: 'costas', equipment: 'peso_corporal', increment: 2.5, pattern: 'puxar_v', compound: false, where: ['casa_sem'], tip: 'Puxe uma toalha presa na porta por 20–30 s' },
  // Agachar
  { name: 'Agachamento livre', muscle: 'quadriceps', equipment: 'barra', increment: 2.5, pattern: 'agachar', compound: true, where: GYMS, avoid: ['joelho', 'lombar'], advanced: true },
  { name: 'Leg press 45°', muscle: 'quadriceps', equipment: 'maquina', increment: 10, pattern: 'agachar', compound: true, where: GYM },
  { name: 'Hack squat', muscle: 'quadriceps', equipment: 'maquina', increment: 10, pattern: 'agachar', compound: true, where: GYM, avoid: ['joelho'] },
  { name: 'Agachamento goblet', muscle: 'quadriceps', equipment: 'halteres', increment: 2, pattern: 'agachar', compound: true, where: DB, avoid: ['joelho'] },
  { name: 'Agachamento livre (peso corporal)', muscle: 'quadriceps', equipment: 'peso_corporal', increment: 2.5, pattern: 'agachar', compound: true, where: ['casa_sem'], avoid: ['joelho'] },
  { name: 'Agachamento na parede (isometria)', muscle: 'quadriceps', equipment: 'peso_corporal', increment: 2.5, pattern: 'agachar', compound: false, where: ALL, tip: 'Conte segundos em vez de reps' },
  // Dobrar o quadril
  { name: 'Stiff com barra', muscle: 'posterior', equipment: 'barra', increment: 2.5, pattern: 'quadril', compound: true, where: GYMS, avoid: ['lombar'] },
  { name: 'Levantamento terra', muscle: 'posterior', equipment: 'barra', increment: 2.5, pattern: 'quadril', compound: true, where: GYMS, avoid: ['lombar'], advanced: true },
  { name: 'Elevação pélvica', muscle: 'gluteos', equipment: 'barra', increment: 5, pattern: 'quadril', compound: true, where: GYMS },
  { name: 'Stiff com halteres', muscle: 'posterior', equipment: 'halteres', increment: 2, pattern: 'quadril', compound: true, where: DB, avoid: ['lombar'] },
  { name: 'Ponte de glúteo', muscle: 'gluteos', equipment: 'peso_corporal', increment: 2.5, pattern: 'quadril', compound: true, where: ALL },
  { name: 'Bom dia com mochila', muscle: 'posterior', equipment: 'outro', increment: 1, pattern: 'quadril', compound: true, where: ['casa_sem'], avoid: ['lombar'] },
  // Unilateral
  { name: 'Agachamento búlgaro', muscle: 'quadriceps', equipment: 'halteres', increment: 2, pattern: 'unilateral', compound: true, where: DB, avoid: ['joelho'] },
  { name: 'Afundo com halteres', muscle: 'quadriceps', equipment: 'halteres', increment: 2, pattern: 'unilateral', compound: true, where: DB, avoid: ['joelho'] },
  { name: 'Subida no banco', muscle: 'quadriceps', equipment: 'halteres', increment: 2, pattern: 'unilateral', compound: true, where: DB },
  { name: 'Afundo (peso corporal)', muscle: 'quadriceps', equipment: 'peso_corporal', increment: 2.5, pattern: 'unilateral', compound: true, where: ['casa_sem'], avoid: ['joelho'] },
  { name: 'Subida no degrau', muscle: 'quadriceps', equipment: 'peso_corporal', increment: 2.5, pattern: 'unilateral', compound: true, where: ['casa_sem'] },
  // Isoladores de perna
  { name: 'Cadeira extensora', muscle: 'quadriceps', equipment: 'maquina', increment: 5, pattern: 'quad_iso', compound: false, where: GYMS },
  { name: 'Sissy squat assistido', muscle: 'quadriceps', equipment: 'peso_corporal', increment: 2.5, pattern: 'quad_iso', compound: false, where: ['casa_halteres', 'casa_sem'], avoid: ['joelho'] },
  { name: 'Mesa flexora', muscle: 'posterior', equipment: 'maquina', increment: 5, pattern: 'post_iso', compound: false, where: GYM },
  { name: 'Cadeira flexora', muscle: 'posterior', equipment: 'maquina', increment: 5, pattern: 'post_iso', compound: false, where: GYMS },
  { name: 'Flexão nórdica assistida', muscle: 'posterior', equipment: 'peso_corporal', increment: 2.5, pattern: 'post_iso', compound: false, where: ['casa_halteres', 'casa_sem'], avoid: ['joelho'], advanced: true },
  { name: 'Ponte unilateral', muscle: 'posterior', equipment: 'peso_corporal', increment: 2.5, pattern: 'post_iso', compound: false, where: ['casa_halteres', 'casa_sem'] },
  { name: 'Cadeira abdutora', muscle: 'gluteos', equipment: 'maquina', increment: 5, pattern: 'gluteo', compound: false, where: GYMS },
  { name: 'Glúteo no cabo', muscle: 'gluteos', equipment: 'polia', increment: 2.5, pattern: 'gluteo', compound: false, where: GYM },
  { name: 'Abdução deitado', muscle: 'gluteos', equipment: 'peso_corporal', increment: 2.5, pattern: 'gluteo', compound: false, where: ['casa_halteres', 'casa_sem'] },
  { name: 'Panturrilha em pé', muscle: 'panturrilha', equipment: 'maquina', increment: 5, pattern: 'panturrilha', compound: false, where: GYMS },
  { name: 'Panturrilha sentado', muscle: 'panturrilha', equipment: 'maquina', increment: 5, pattern: 'panturrilha', compound: false, where: GYM },
  { name: 'Panturrilha no degrau', muscle: 'panturrilha', equipment: 'peso_corporal', increment: 2.5, pattern: 'panturrilha', compound: false, where: ['casa_halteres', 'casa_sem'] },
  // Ombros e peito isolados
  { name: 'Elevação lateral com halteres', muscle: 'ombros', equipment: 'halteres', increment: 1, pattern: 'ombro_lat', compound: false, where: DB },
  { name: 'Elevação lateral no cabo', muscle: 'ombros', equipment: 'polia', increment: 2.5, pattern: 'ombro_lat', compound: false, where: GYM },
  { name: 'Elevação lateral com garrafas', muscle: 'ombros', equipment: 'outro', increment: 0.5, pattern: 'ombro_lat', compound: false, where: ['casa_sem'] },
  { name: 'Face pull', muscle: 'ombros', equipment: 'polia', increment: 2.5, pattern: 'ombro_post', compound: false, where: GYMS, tip: 'Ótimo para a saúde do ombro' },
  { name: 'Crucifixo invertido com halteres', muscle: 'ombros', equipment: 'halteres', increment: 1, pattern: 'ombro_post', compound: false, where: DB },
  { name: 'Y-T-W no chão', muscle: 'ombros', equipment: 'peso_corporal', increment: 2.5, pattern: 'ombro_post', compound: false, where: ['casa_sem'] },
  { name: 'Crucifixo na máquina', muscle: 'peito', equipment: 'maquina', increment: 5, pattern: 'peito_iso', compound: false, where: GYMS },
  { name: 'Crucifixo com halteres', muscle: 'peito', equipment: 'halteres', increment: 1, pattern: 'peito_iso', compound: false, where: DB, avoid: ['ombro'] },
  { name: 'Flexão fechada', muscle: 'peito', equipment: 'peso_corporal', increment: 2.5, pattern: 'peito_iso', compound: false, where: ['casa_sem'], avoid: ['punho'] },
  // Braços
  { name: 'Rosca direta com barra', muscle: 'biceps', equipment: 'barra', increment: 2, pattern: 'biceps', compound: false, where: GYMS, avoid: ['punho'] },
  { name: 'Rosca alternada com halteres', muscle: 'biceps', equipment: 'halteres', increment: 2, pattern: 'biceps', compound: false, where: DB },
  { name: 'Rosca martelo', muscle: 'biceps', equipment: 'halteres', increment: 2, pattern: 'biceps', compound: false, where: DB },
  { name: 'Rosca com mochila', muscle: 'biceps', equipment: 'outro', increment: 1, pattern: 'biceps', compound: false, where: ['casa_sem'] },
  { name: 'Rosca com toalha (isometria)', muscle: 'biceps', equipment: 'peso_corporal', increment: 2.5, pattern: 'biceps', compound: false, where: ['casa_sem'] },
  { name: 'Tríceps na polia com corda', muscle: 'triceps', equipment: 'polia', increment: 2.5, pattern: 'triceps', compound: false, where: GYMS },
  { name: 'Tríceps testa', muscle: 'triceps', equipment: 'barra', increment: 2, pattern: 'triceps', compound: false, where: GYMS, avoid: ['punho'] },
  { name: 'Tríceps francês com halter', muscle: 'triceps', equipment: 'halteres', increment: 2, pattern: 'triceps', compound: false, where: DB, avoid: ['ombro'] },
  { name: 'Tríceps no banco', muscle: 'triceps', equipment: 'peso_corporal', increment: 2.5, pattern: 'triceps', compound: false, where: ['casa_halteres', 'casa_sem'], avoid: ['ombro', 'punho'] },
  { name: 'Tríceps coice com halter', muscle: 'triceps', equipment: 'halteres', increment: 1, pattern: 'triceps', compound: false, where: DB },
  { name: 'Flexão diamante', muscle: 'triceps', equipment: 'peso_corporal', increment: 2.5, pattern: 'triceps', compound: false, where: ['casa_sem'], avoid: ['punho'] },
  // Core
  { name: 'Abdominal na polia', muscle: 'abdomen', equipment: 'polia', increment: 2.5, pattern: 'core', compound: false, where: GYMS, avoid: ['lombar'] },
  { name: 'Prancha', muscle: 'abdomen', equipment: 'peso_corporal', increment: 2.5, pattern: 'core', compound: false, where: ALL, tip: 'Registre segundos no campo de reps' },
  { name: 'Abdominal infra', muscle: 'abdomen', equipment: 'peso_corporal', increment: 2.5, pattern: 'core', compound: false, where: ALL, avoid: ['lombar'] },
  { name: 'Dead bug', muscle: 'abdomen', equipment: 'peso_corporal', increment: 2.5, pattern: 'core', compound: false, where: ALL, tip: 'Seguro para a lombar' },
]
