import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase, unwrap } from '../lib/supabase'
import type { Food, FoodLog, SavedMeal, SavedMealItem, WaterLog } from '../lib/types'
import { macrosFor } from '../lib/logic/nutrition'

const num = (v: unknown) => Number(v ?? 0)

function normalizeFood(f: Food): Food {
  return {
    ...f,
    serving_g: num(f.serving_g),
    kcal_100: num(f.kcal_100),
    protein_100: num(f.protein_100),
    carbs_100: num(f.carbs_100),
    fat_100: num(f.fat_100),
    price_brl: f.price_brl == null ? null : num(f.price_brl),
    package_g: f.package_g == null ? null : num(f.package_g),
  }
}

function normalizeLog(l: FoodLog): FoodLog {
  return { ...l, quantity_g: num(l.quantity_g), kcal: num(l.kcal), protein_g: num(l.protein_g), carbs_g: num(l.carbs_g), fat_g: num(l.fat_g) }
}

export function useFoods() {
  return useQuery({
    queryKey: ['foods'],
    queryFn: async () => unwrap<Food[]>(await supabase.from('foods').select('*').order('name')).map(normalizeFood),
  })
}

export function useSavedMeals() {
  return useQuery({
    queryKey: ['savedMeals'],
    queryFn: async () => {
      const rows = unwrap<SavedMeal[]>(
        await supabase
          .from('saved_meals')
          .select('*, items:saved_meal_items(*, food:foods(*))')
          .order('position')
          .order('position', { referencedTable: 'saved_meal_items' }),
      )
      return rows.map((m) => ({
        ...m,
        items: (m.items ?? []).map((i) => ({ ...i, quantity_g: num(i.quantity_g), food: i.food && normalizeFood(i.food) })),
      }))
    },
  })
}

export function mealTotals(meal: SavedMeal) {
  return (meal.items ?? []).reduce(
    (acc, i) => {
      if (!i.food) return acc
      const m = macrosFor(i.food, i.quantity_g)
      return { kcal: acc.kcal + m.kcal, protein: acc.protein + m.protein }
    },
    { kcal: 0, protein: 0 },
  )
}

export function useFoodLogs(date: string) {
  return useQuery({
    queryKey: ['foodLogs', date],
    queryFn: async () =>
      unwrap<FoodLog[]>(await supabase.from('food_logs').select('*').eq('log_date', date).order('logged_at')).map(normalizeLog),
  })
}

export function useFoodLogsRange(from: string, to: string) {
  return useQuery({
    queryKey: ['foodLogsRange', from, to],
    queryFn: async () =>
      unwrap<FoodLog[]>(
        await supabase.from('food_logs').select('*').gte('log_date', from).lte('log_date', to).order('logged_at'),
      ).map(normalizeLog),
  })
}

export function useWater(date: string) {
  return useQuery({
    queryKey: ['water', date],
    queryFn: async () => unwrap<WaterLog[]>(await supabase.from('water_logs').select('*').eq('log_date', date).order('logged_at')),
  })
}

function useInvalidateDay() {
  const qc = useQueryClient()
  return () => {
    qc.invalidateQueries({ queryKey: ['foodLogs'] })
    qc.invalidateQueries({ queryKey: ['foodLogsRange'] })
  }
}

export function useLogSavedMeal() {
  const invalidate = useInvalidateDay()
  return useMutation({
    mutationFn: async (v: { mealId: string; date: string; factor?: number }) =>
      unwrap<string>(await supabase.rpc('log_saved_meal', { p_meal_id: v.mealId, p_log_date: v.date, p_factor: v.factor ?? 1 })),
    onSuccess: invalidate,
  })
}

export function useLogFood() {
  const invalidate = useInvalidateDay()
  return useMutation({
    mutationFn: async (v: { food: Food; grams: number; date: string; group?: string; mealName?: string | null }) => {
      const m = macrosFor(v.food, v.grams)
      return unwrap<FoodLog>(
        await supabase
          .from('food_logs')
          .insert({
            log_date: v.date,
            entry_group: v.group ?? crypto.randomUUID(),
            meal_name: v.mealName ?? null,
            food_id: v.food.id,
            food_name: v.food.name,
            quantity_g: v.grams,
            kcal: m.kcal,
            protein_g: m.protein,
            carbs_g: m.carbs,
            fat_g: m.fat,
          })
          .select('*')
          .single(),
      )
    },
    onSuccess: invalidate,
  })
}

export function useDeleteLogs() {
  const invalidate = useInvalidateDay()
  return useMutation({
    mutationFn: async (v: { ids?: string[]; group?: string }) => {
      if (v.group) return unwrap(await supabase.from('food_logs').delete().eq('entry_group', v.group))
      return unwrap(await supabase.from('food_logs').delete().in('id', v.ids ?? []))
    },
    onSuccess: invalidate,
  })
}

export function useAddWater() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (v: { date: string; ml: number }) =>
      unwrap<WaterLog>(await supabase.from('water_logs').insert({ log_date: v.date, amount_ml: v.ml }).select('*').single()),
    onSuccess: (_d, v) => qc.invalidateQueries({ queryKey: ['water', v.date] }),
  })
}

export function useDeleteWater() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => unwrap(await supabase.from('water_logs').delete().eq('id', id)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['water'] }),
  })
}

export function useSaveFood() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (f: Partial<Food> & { id?: string }) => {
      if (f.id) return unwrap<Food>(await supabase.from('foods').update(f).eq('id', f.id).select('*').single())
      return unwrap<Food>(await supabase.from('foods').insert(f).select('*').single())
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['foods'] })
      qc.invalidateQueries({ queryKey: ['savedMeals'] })
    },
  })
}

export function useSaveMeal() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (v: { meal: Partial<SavedMeal> & { id?: string }; items: Pick<SavedMealItem, 'food_id' | 'quantity_g'>[] }) => {
      const { items: _i, ...mealRow } = v.meal
      void _i
      let mealId = v.meal.id
      if (mealId) {
        unwrap(await supabase.from('saved_meals').update({ name: mealRow.name }).eq('id', mealId))
        unwrap(await supabase.from('saved_meal_items').delete().eq('saved_meal_id', mealId))
      } else {
        const created = unwrap<SavedMeal>(await supabase.from('saved_meals').insert(mealRow).select('*').single())
        mealId = created.id
      }
      if (v.items.length) {
        unwrap(
          await supabase
            .from('saved_meal_items')
            .insert(v.items.map((it, idx) => ({ ...it, saved_meal_id: mealId, position: idx + 1 }))),
        )
      }
      return mealId
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['savedMeals'] }),
  })
}

export function useDeleteMeal() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => unwrap(await supabase.from('saved_meals').delete().eq('id', id)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['savedMeals'] }),
  })
}
