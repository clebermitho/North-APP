import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase, unwrap } from '../lib/supabase'
import type { Profile } from '../lib/types'
import { useAuth } from '../auth/AuthProvider'

export function useProfile() {
  const { session } = useAuth()
  return useQuery({
    queryKey: ['profile'],
    enabled: Boolean(session),
    queryFn: async () => unwrap<Profile>(await supabase.from('profiles').select('*').single()),
  })
}

export function useUpdateProfile() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (patch: Partial<Profile> & { adjustmentReason?: string }) => {
      const { adjustmentReason, ...fields } = patch
      const current = qc.getQueryData<Profile>(['profile'])
      const updated = unwrap<Profile>(
        await supabase.from('profiles').update(fields).eq('user_id', current?.user_id ?? '').select('*').single(),
      )
      if (current && fields.kcal_target !== undefined && fields.kcal_target !== current.kcal_target) {
        await supabase.from('kcal_adjustments').insert({
          old_kcal: current.kcal_target,
          new_kcal: fields.kcal_target,
          reason: adjustmentReason ?? 'manual',
        })
      }
      return updated
    },
    onSuccess: (data) => qc.setQueryData(['profile'], data),
  })
}
