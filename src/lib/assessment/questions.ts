import type { Answers } from './types'
import { bmiLabel, bmiOf } from './plan'

export type Draft = Partial<Answers> & { parq?: Answers['parq'] }

export interface Option {
  value: string | number
  label: string
  hint?: string
}

interface Base {
  id: string
  /** Mensagens da assistente antes da pergunta (a última é a pergunta). */
  bot: (a: Draft) => string[]
  /** Explica por que a pergunta é feita (aparece em letra menor). */
  why?: string
  /** A pergunta só aparece se a condição for verdadeira. */
  when?: (a: Draft) => boolean
}

export type Step =
  | (Base & { kind: 'text'; key: 'name' | 'notes'; placeholder: string; optional?: boolean; maxLength?: number })
  | (Base & { kind: 'number'; key: 'age' | 'height_cm' | 'weight_kg' | 'target_weight_kg'; unit: string; min: number; max: number; decimals?: boolean; placeholder: string; optional?: boolean })
  | (Base & { kind: 'choice'; key: keyof Answers; options: Option[] })
  | (Base & { kind: 'multi'; key: 'focus' | 'pain_areas' | 'diet'; options: Option[]; exclusive?: string; max?: number; min?: number })
  | (Base & { kind: 'yesno'; key: `parq.${string}` | 'pregnant' })

const first = (a: Draft) => (a.name ?? '').trim().split(/\s+/)[0] || 'você'
const anyParq = (a: Draft) => Object.values(a.parq ?? {}).some(Boolean)

export const STEPS: Step[] = [
  {
    id: 'name', kind: 'text', key: 'name', placeholder: 'Seu nome', maxLength: 40,
    bot: () => [
      'Oi! Eu sou a Nora, assistente de avaliação do North 👋',
      'Vou te fazer algumas perguntas rápidas (uns 3 minutos) e, no final, monto seu plano de treino e suas metas de alimentação.',
      'Pra começar: como posso te chamar?',
    ],
  },
  {
    id: 'goal', kind: 'choice', key: 'goal',
    bot: (a) => [`Prazer, ${first(a)}! Qual é o seu principal objetivo agora?`],
    options: [
      { value: 'hipertrofia', label: 'Ganhar massa muscular' },
      { value: 'emagrecer', label: 'Emagrecer' },
      { value: 'recomposicao', label: 'Definir', hint: 'perder gordura e ganhar músculo' },
      { value: 'forca', label: 'Ficar mais forte' },
      { value: 'saude', label: 'Saúde e disposição' },
    ],
  },
  {
    id: 'sex', kind: 'choice', key: 'sex',
    bot: () => ['Boa escolha. Agora alguns dados para os cálculos.', 'Qual é o seu sexo biológico?'],
    why: 'Entra na fórmula do gasto calórico (Mifflin-St Jeor).',
    options: [{ value: 'm', label: 'Masculino' }, { value: 'f', label: 'Feminino' }],
  },
  {
    id: 'pregnant', kind: 'yesno', key: 'pregnant', when: (a) => a.sex === 'f',
    bot: () => ['Você está grávida ou teve bebê nos últimos 6 meses?'],
    why: 'Muda as calorias e os cuidados com o treino.',
  },
  { id: 'age', kind: 'number', key: 'age', unit: 'anos', min: 14, max: 90, placeholder: 'Ex.: 28', bot: () => ['Quantos anos você tem?'] },
  { id: 'height', kind: 'number', key: 'height_cm', unit: 'cm', min: 120, max: 230, placeholder: 'Ex.: 175', bot: () => ['Qual a sua altura, em centímetros?'] },
  { id: 'weight', kind: 'number', key: 'weight_kg', unit: 'kg', min: 30, max: 300, decimals: true, placeholder: 'Ex.: 72,5', bot: () => ['E quanto você pesa hoje?'], why: 'Se puder, use o peso de manhã, em jejum.' },
  {
    id: 'target', kind: 'number', key: 'target_weight_kg', unit: 'kg', min: 30, max: 300, decimals: true, placeholder: 'Ex.: 78', optional: true,
    when: (a) => a.goal === 'hipertrofia' || a.goal === 'emagrecer',
    bot: (a) => {
      const msgs: string[] = []
      if (a.weight_kg && a.height_cm) {
        const bmi = bmiOf(a.weight_kg, a.height_cm)
        msgs.push(`Anotado. Seu IMC é ${bmi.toFixed(1).replace('.', ',')} (${bmiLabel(bmi)}). Ele é só uma referência: não diferencia músculo de gordura.`)
      }
      msgs.push('Tem algum peso que gostaria de alcançar?')
      return msgs
    },
  },
  {
    id: 'gain', kind: 'choice', key: 'gain_ease',
    bot: () => ['Como é ganhar peso pra você?'],
    why: 'Ajusta as calorias ao seu metabolismo.',
    options: [
      { value: 'dificil', label: 'Difícil', hint: 'como bastante e não engordo' },
      { value: 'normal', label: 'Normal' },
      { value: 'facil', label: 'Fácil', hint: 'engordo com facilidade' },
    ],
  },
  {
    id: 'activity', kind: 'choice', key: 'activity',
    bot: () => ['Fora do treino, como é a sua rotina?'],
    options: [
      { value: 'sedentario', label: 'Sedentária', hint: 'passo o dia sentado' },
      { value: 'leve', label: 'Leve', hint: 'ando um pouco, fico em pé às vezes' },
      { value: 'moderado', label: 'Moderada', hint: 'em pé ou andando boa parte do dia' },
      { value: 'intenso', label: 'Intensa', hint: 'trabalho físico pesado' },
    ],
  },
  {
    id: 'experience', kind: 'choice', key: 'experience',
    bot: () => ['Agora sobre treino. Qual a sua experiência com musculação?'],
    options: [
      { value: 'nunca', label: 'Nunca treinei' },
      { value: 'iniciante', label: 'Iniciante', hint: 'menos de 6 meses' },
      { value: 'intermediario', label: 'Intermediário', hint: '6 meses a 2 anos' },
      { value: 'avancado', label: 'Avançado', hint: 'mais de 2 anos' },
    ],
  },
  {
    id: 'training_now', kind: 'choice', key: 'training_now', when: (a) => !!a.experience && a.experience !== 'nunca',
    bot: () => ['Você está treinando atualmente?'],
    why: 'Quem está parado volta com um período de adaptação.',
    options: [
      { value: 'sim', label: 'Sim, treino regularmente' },
      { value: 'parado_curto', label: 'Parei há menos de 3 meses' },
      { value: 'parado_longo', label: 'Parei há mais de 3 meses' },
    ],
  },
  {
    id: 'days', kind: 'choice', key: 'days',
    bot: () => ['Quantos dias por semana você consegue treinar de verdade?', 'Seja realista: constância vale mais que intensidade. 😉'],
    options: [2, 3, 4, 5, 6].map((d) => ({ value: d, label: `${d} dias` })),
  },
  {
    id: 'minutes', kind: 'choice', key: 'minutes',
    bot: () => ['Quanto tempo você tem para cada treino?'],
    options: [
      { value: 40, label: '30 a 45 min' },
      { value: 55, label: '45 a 60 min' },
      { value: 70, label: '60 a 75 min' },
      { value: 90, label: 'Mais de 75 min' },
    ],
  },
  {
    id: 'location', kind: 'choice', key: 'location',
    bot: () => ['Onde você vai treinar?'],
    options: [
      { value: 'academia', label: 'Academia completa' },
      { value: 'academia_pequena', label: 'Academia pequena', hint: 'de condomínio ou com poucas máquinas' },
      { value: 'casa_halteres', label: 'Em casa, com halteres' },
      { value: 'casa_sem', label: 'Em casa, sem equipamento' },
    ],
  },
  {
    id: 'style', kind: 'choice', key: 'style',
    bot: () => ['Que tipo de treino combina mais com você?'],
    options: [
      { value: 'pesado', label: 'Pesado e curto', hint: 'poucas séries, mais carga' },
      { value: 'equilibrado', label: 'Equilibrado' },
      { value: 'leve', label: 'Mais leve', hint: 'mais repetições, menos carga' },
    ],
  },
  {
    id: 'focus', kind: 'multi', key: 'focus', exclusive: 'nenhum', max: 2,
    bot: () => ['Quer dar prioridade a algum músculo? Escolha até 2.'],
    options: [
      { value: 'nenhum', label: 'Não, quero equilibrado' },
      { value: 'peito', label: 'Peito' }, { value: 'costas', label: 'Costas' }, { value: 'ombros', label: 'Ombros' },
      { value: 'bracos', label: 'Braços' }, { value: 'gluteos', label: 'Glúteos' }, { value: 'pernas', label: 'Pernas' },
      { value: 'abdomen', label: 'Abdômen' },
    ],
  },
  {
    id: 'heart', kind: 'yesno', key: 'parq.heart',
    bot: () => [
      'Agora uma parte importante: a sua saúde. 🩺',
      'São 7 perguntas de sim ou não, baseadas no PAR-Q+, o questionário internacional usado antes de começar exercícios.',
      'Algum médico já disse que você tem problema no coração ou pressão alta?',
    ],
  },
  { id: 'chest', kind: 'yesno', key: 'parq.chest_pain', bot: () => ['Você sente dor no peito em repouso, no dia a dia ou quando faz esforço?'] },
  { id: 'dizzy', kind: 'yesno', key: 'parq.dizziness', bot: () => ['Nos últimos 12 meses, você perdeu o equilíbrio por tontura ou desmaiou?'] },
  { id: 'chronic', kind: 'yesno', key: 'parq.chronic', bot: () => ['Tem alguma outra doença crônica? Por exemplo: diabetes, asma ou problema na tireoide.'] },
  { id: 'meds', kind: 'yesno', key: 'parq.meds', bot: () => ['Toma algum remédio de uso contínuo?'] },
  { id: 'joints', kind: 'yesno', key: 'parq.joints', bot: () => ['Tem algum problema em ossos, articulações, músculos ou tendões que pode piorar com exercício?'] },
  {
    id: 'pain', kind: 'multi', key: 'pain_areas', min: 1, when: (a) => !!a.parq?.joints,
    bot: () => ['Entendi. Em qual região? Pode marcar mais de uma.'],
    why: 'Vou trocar exercícios que costumam forçar essas regiões.',
    options: [
      { value: 'ombro', label: 'Ombro' }, { value: 'joelho', label: 'Joelho' }, { value: 'lombar', label: 'Lombar' },
      { value: 'punho', label: 'Punho ou cotovelo' }, { value: 'quadril', label: 'Quadril' },
    ],
  },
  { id: 'supervision', kind: 'yesno', key: 'parq.supervision', bot: () => ['Algum médico já disse que você só deve fazer atividade física com supervisão médica?'] },
  {
    id: 'sleep', kind: 'choice', key: 'sleep',
    bot: (a) => [
      anyParq(a) ? 'Obrigada por contar. Vou montar tudo no modo mais seguro e te explico no final.' : 'Ótimo, tudo certo por aqui ✅',
      'Quantas horas você costuma dormir por noite?',
    ],
    why: 'O músculo cresce no descanso: sono interfere direto no resultado.',
    options: [
      { value: 'menos6', label: 'Menos de 6 h' }, { value: '6a7', label: '6 a 7 h' },
      { value: '7a8', label: '7 a 8 h' }, { value: 'mais8', label: 'Mais de 8 h' },
    ],
  },
  {
    id: 'meals', kind: 'choice', key: 'meals',
    bot: () => ['Pra fechar, alimentação. Quantas refeições por dia você consegue fazer?'],
    why: 'Define o intervalo dos lembretes de refeição.',
    options: [3, 4, 5, 6].map((m) => ({ value: m, label: `${m} refeições` })),
  },
  {
    id: 'diet', kind: 'multi', key: 'diet', exclusive: 'nenhuma',
    bot: () => ['Tem alguma restrição alimentar?'],
    options: [
      { value: 'nenhuma', label: 'Nenhuma' }, { value: 'vegetariano', label: 'Vegetariano' }, { value: 'vegano', label: 'Vegano' },
      { value: 'sem_lactose', label: 'Sem lactose' }, { value: 'sem_gluten', label: 'Sem glúten' },
    ],
  },
  {
    id: 'budget', kind: 'choice', key: 'budget',
    bot: () => ['E o orçamento para comida?'],
    why: 'Com orçamento apertado, priorizo alimentos com bom custo por proteína.',
    options: [
      { value: 'apertado', label: 'Apertado' }, { value: 'moderado', label: 'Moderado' }, { value: 'tranquilo', label: 'Tranquilo' },
    ],
  },
  {
    id: 'notes', kind: 'text', key: 'notes', optional: true, maxLength: 280, placeholder: 'Escreva aqui (opcional)',
    bot: () => ['Última: quer me contar mais alguma coisa? Uma lesão antiga, um horário difícil, um objetivo específico…'],
  },
]

/** Aplica a resposta de um passo nas respostas. */
export function applyAnswer(a: Draft, step: Step, value: unknown): Draft {
  if (step.kind === 'yesno' && step.key.startsWith('parq.')) {
    const k = step.key.slice(5)
    const next = { ...a, parq: { ...(a.parq ?? {}), [k]: value as boolean } }
    // Se respondeu "não" para articulações, limpa as regiões marcadas antes
    if (k === 'joints' && !value) next.pain_areas = []
    return next
  }
  const next = { ...a, [step.key]: value } as Draft
  if (step.key === 'focus') next.focus = (value as string[]).filter((v) => v !== 'nenhum') as Answers['focus']
  if (step.key === 'diet') next.diet = (value as string[]).filter((v) => v !== 'nenhuma')
  if (step.key === 'experience' && value === 'nunca') delete next.training_now
  if (step.key === 'sex' && value === 'm') delete next.pregnant
  return next
}

/** Rótulo da resposta para mostrar no balão do usuário. */
export function answerLabel(step: Step, value: unknown): string {
  if (value === undefined || value === null || value === '') return 'Pular'
  if (step.kind === 'yesno') return value ? 'Sim' : 'Não'
  if (step.kind === 'number') return `${String(value).replace('.', ',')} ${step.unit}`
  if (step.kind === 'choice') return step.options.find((o) => o.value === value)?.label ?? String(value)
  if (step.kind === 'multi') {
    const list = value as string[]
    if (list.length === 0) return step.options.find((o) => o.value === step.exclusive)?.label ?? 'Nenhum'
    return list.map((v) => step.options.find((o) => o.value === v)?.label ?? v).join(', ')
  }
  return String(value)
}

export function visibleSteps(a: Draft): Step[] {
  return STEPS.filter((s) => !s.when || s.when(a))
}

/** Completa os campos opcionais para gerar o plano. */
export function finalize(a: Draft): Answers {
  return {
    focus: [], pain_areas: [], diet: [], parq: {}, gain_ease: 'normal', style: 'equilibrado',
    ...a,
  } as Answers
}
