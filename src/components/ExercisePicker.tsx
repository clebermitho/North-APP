import { useMemo, useState } from 'react'
import { Plus, Search } from 'lucide-react'
import { Sheet } from './ui'
import { ExerciseForm } from './ExerciseForm'
import { useExercises } from '../hooks/useWorkout'
import { MUSCLE_GROUPS, MUSCLE_LABEL } from '../lib/labels'
import type { Exercise, MuscleGroup } from '../lib/types'
import { normalize } from '../lib/text'

export function ExercisePicker({
  open, onClose, onPick, excludeIds = [],
}: { open: boolean; onClose: () => void; onPick: (e: Exercise) => void; excludeIds?: string[] }) {
  const { data } = useExercises()
  const [q, setQ] = useState('')
  const [group, setGroup] = useState<MuscleGroup | null>(null)
  const [creating, setCreating] = useState(false)

  const list = useMemo(() => {
    const term = normalize(q)
    return (data ?? [])
      .filter((e) => !e.archived && !excludeIds.includes(e.id))
      .filter((e) => !group || e.muscle_group === group)
      .filter((e) => !term || normalize(e.name).includes(term))
  }, [data, q, group, excludeIds])

  const groups = MUSCLE_GROUPS.filter((g) => (data ?? []).some((e) => e.muscle_group === g && !e.archived))

  return (
    <>
      <Sheet open={open && !creating} onClose={onClose} title="Adicionar exercício">
        <div className="stack">
          <div className="search">
            <Search />
            <input className="input" placeholder="Buscar exercício" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="chips">
            <button className={`chip ${group === null ? 'active' : ''}`} onClick={() => setGroup(null)}>Todos</button>
            {groups.map((g) => (
              <button key={g} className={`chip ${group === g ? 'active' : ''}`} onClick={() => setGroup(g)}>{MUSCLE_LABEL[g]}</button>
            ))}
          </div>
          <div className="card flush">
            <div className="list">
              {list.map((e) => (
                <button key={e.id} className="list-item" onClick={() => { onPick(e); onClose() }}>
                  <div className="grow">
                    <div className="title">{e.name}</div>
                    <div className="meta">{MUSCLE_LABEL[e.muscle_group]}</div>
                  </div>
                  <Plus size={18} className="faint" />
                </button>
              ))}
              {list.length === 0 && <p className="empty small">Nenhum exercício encontrado.</p>}
            </div>
          </div>
          <button className="btn btn-block" onClick={() => setCreating(true)}><Plus /> Criar exercício novo</button>
        </div>
      </Sheet>
      <ExerciseForm
        open={open && creating}
        onClose={() => setCreating(false)}
        initialName={q}
        onSaved={(e) => { setCreating(false); onPick(e); onClose() }}
      />
    </>
  )
}
