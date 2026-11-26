import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase, unwrap } from '../lib/supabase'
import type { BodyWeight } from '../lib/types'

export function useWeights() {
  return useQuery({
    queryKey: ['weights'],
    queryFn: async () =>
      unwrap<BodyWeight[]>(await supabase.from('body_weights').select('*').order('measured_on', { ascending: true })).map((w) => ({
        ...w,
        weight_kg: Number(w.weight_kg),
      })),
  })
}

export function useSaveWeight() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (v: { measured_on: string; weight_kg: number; fasted?: boolean; notes?: string | null }) =>
      unwrap(await supabase.from('body_weights').upsert(v, { onConflict: 'user_id,measured_on' })),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['weights'] }),
  })
}

export function useDeleteWeight() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => unwrap(await supabase.from('body_weights').delete().eq('id', id)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['weights'] }),
  })
}
