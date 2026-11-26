import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Plus, Search } from 'lucide-react'
import { useExercises } from '../../hooks/useWorkout'
import { ErrorBox, Skeleton } from '../../components/ui'
import { ExerciseForm } from '../../components/ExerciseForm'
import { normalize } from '../../lib/text'
import { EQUIPMENT_LABEL, MUSCLE_GROUPS, MUSCLE_LABEL } from '../../lib/labels'
import type { MuscleGroup } from '../../lib/types'

export function ExercisesPage() {
  const navigate = useNavigate()
  const { data, isLoading, error } = useExercises()
  const [q, setQ] = useState('')
  const [group, setGroup] = useState<MuscleGroup | null>(null)
  const [showArchived, setShowArchived] = useState(false)
  const [creating, setCreating] = useState(false)

  const grouped = useMemo(() => {
    const term = normalize(q)
    const list = (data ?? [])
      .filter((e) => showArchived || !e.archived)
      .filter((e) => !group || e.muscle_group === group)
      .filter((e) => !term || normalize(e.name).includes(term))
    return MUSCLE_GROUPS.map((g) => ({ g, items: list.filter((e) => e.muscle_group === g) })).filter((x) => x.items.length)
  }, [data, q, group, showArchived])

  return (
    <div className="page">
      <header className="page-header compact">
        <button className="icon-btn" onClick={() => navigate('/treino')} aria-label="Voltar"><ChevronLeft /></button>
        <h1>Exercícios</h1>
        <button className="icon-btn" onClick={() => setCreating(true)} aria-label="Novo exercício"><Plus /></button>
      </header>

      <div className="stack">
        <div className="search">
          <Search />
          <input className="input" placeholder="Buscar" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="chips">
          <button className={`chip ${group === null ? 'active' : ''}`} onClick={() => setGroup(null)}>Todos</button>
          {MUSCLE_GROUPS.filter((g) => (data ?? []).some((e) => e.muscle_group === g)).map((g) => (
            <button key={g} className={`chip ${group === g ? 'active' : ''}`} onClick={() => setGroup(g)}>{MUSCLE_LABEL[g]}</button>
          ))}
        </div>

        {error ? <ErrorBox error={error} /> : isLoading ? <Skeleton height={300} /> : grouped.map(({ g, items }) => (
          <div key={g}>
            <p className="section-title">{MUSCLE_LABEL[g]}</p>
            <div className="card flush">
              <div className="list">
                {items.map((e) => (
                  <Link key={e.id} to={`/treino/exercicios/${e.id}`} className="list-item" style={{ opacity: e.archived ? 0.5 : 1 }}>
                    <div className="grow">
                      <div className="title">{e.name}</div>
                      <div className="meta">{e.equipment ? EQUIPMENT_LABEL[e.equipment] : '—'}{e.archived ? ' · arquivado' : ''}</div>
                    </div>
                    <ChevronRight className="chev" />
                  </Link>
                ))}
              </div>
            </div>
          </div>
        ))}

        <label className="toggle small muted">
          Mostrar arquivados
          <input type="checkbox" className="switch" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
        </label>
      </div>

      <ExerciseForm open={creating} onClose={() => setCreating(false)} initialName={q} />
    </div>
  )
}
