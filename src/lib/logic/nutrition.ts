import type { Food, FoodLog } from '../types'

export interface Macros {
  kcal: number
  protein: number
  carbs: number
  fat: number
}

export const ZERO: Macros = { kcal: 0, protein: 0, carbs: 0, fat: 0 }

const r1 = (n: number) => Math.round(n * 10) / 10

export function macrosFor(food: Pick<Food, 'kcal_100' | 'protein_100' | 'carbs_100' | 'fat_100'>, grams: number): Macros {
  const f = grams / 100
  return {
    kcal: r1(food.kcal_100 * f),
    protein: r1(food.protein_100 * f),
    carbs: r1(food.carbs_100 * f),
    fat: r1(food.fat_100 * f),
  }
}

export function sumMacros(list: Macros[]): Macros {
  return list.reduce(
    (acc, m) => ({
      kcal: acc.kcal + m.kcal,
      protein: acc.protein + m.protein,
      carbs: acc.carbs + m.carbs,
      fat: acc.fat + m.fat,
    }),
    ZERO,
  )
}

export function logMacros(log: FoodLog): Macros {
  return { kcal: log.kcal, protein: log.protein_g, carbs: log.carbs_g, fat: log.fat_g }
}

export interface LogGroup {
  entry_group: string
  title: string
  logged_at: string
  items: FoodLog[]
  totals: Macros
}

/** Agrupa os registros do dia por refeição (itens lançados juntos). */
export function groupLogs(logs: FoodLog[]): LogGroup[] {
  const map = new Map<string, LogGroup>()
  for (const log of logs) {
    let g = map.get(log.entry_group)
    if (!g) {
      g = { entry_group: log.entry_group, title: log.meal_name ?? log.food_name, logged_at: log.logged_at, items: [], totals: ZERO }
      map.set(log.entry_group, g)
    }
    g.items.push(log)
    if (log.logged_at < g.logged_at) g.logged_at = log.logged_at
  }
  const groups = [...map.values()]
  for (const g of groups) {
    g.totals = sumMacros(g.items.map(logMacros))
    if (!g.items[0].meal_name && g.items.length > 1) g.title = `${g.items.length} itens`
  }
  return groups.sort((a, b) => a.logged_at.localeCompare(b.logged_at))
}

/** Quando deve ser a próxima refeição (última refeição + intervalo). */
export function nextMealAt(logs: FoodLog[], intervalMin: number): Date | null {
  if (logs.length === 0) return null
  const last = logs.reduce((max, l) => (l.logged_at > max ? l.logged_at : max), logs[0].logged_at)
  return new Date(new Date(last).getTime() + intervalMin * 60_000)
}

/** Custo (Fase 2): R$ por 1.000 kcal e por 100 g de proteína. */
export function foodCost(food: Food): { per1000kcal: number | null; per100gProtein: number | null } {
  if (food.price_brl == null || !food.package_g) return { per1000kcal: null, per100gProtein: null }
  const pricePerGram = food.price_brl / food.package_g
  const kcalPerGram = food.kcal_100 / 100
  const protPerGram = food.protein_100 / 100
  return {
    per1000kcal: kcalPerGram > 0 ? (pricePerGram / kcalPerGram) * 1000 : null,
    per100gProtein: protPerGram > 0 ? (pricePerGram / protPerGram) * 100 : null,
  }
}
