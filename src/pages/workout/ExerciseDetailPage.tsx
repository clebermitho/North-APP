import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Archive, ArchiveRestore, ChevronLeft, LineChart as ChartIcon, Pencil, Trophy } from 'lucide-react'
import { useExerciseHistory, useExercises, useSaveExercise } from '../../hooks/useWorkout'
import { Empty, Loading } from '../../components/ui'
import { ExerciseForm } from '../../components/ExerciseForm'
import { LineChart } from '../../components/LineChart'
import { EQUIPMENT_LABEL, MUSCLE_LABEL } from '../../lib/labels'
import { formatDayLabel, formatShortDate, toISODate } from '../../lib/dates'
import { fmt1, fmtKg, summarizeSets } from '../../lib/format'
import { estimated1RM } from '../../lib/logic/progression'

export function ExerciseDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const exercises = useExercises()
  const history = useExerciseHistory(id)
  const save = useSaveExercise()
  const [editing, setEditing] = useState(false)

  const ex = exercises.data?.find((e) => e.id === id)
  if (exercises.isLoading) return <Loading />
  if (!ex) return <div className="page"><Empty title="Exercício não encontrado" /></div>

  const entries = history.data ?? []
  const chronological = [...entries].reverse()
  const points = chronological.map((e) => ({
    x: formatShortDate(toISODate(new Date(e.started_at))),
    y: Math.max(...e.sets.map((s) => estimated1RM(s.weight_kg, s.reps))),
  }))
  const bestSet = entries
    .flatMap((e) => e.sets)
    .reduce<{ weight_kg: number; reps: number } | null>((best, s) => (!best || estimated1RM(s.weight_kg, s.reps) > estimated1RM(best.weight_kg, best.reps) ? s : best), null)
  const maxWeight = Math.max(0, ...entries.flatMap((e) => e.sets.map((s) => s.weight_kg)))

  return (
    <div className="page">
      <header className="page-header compact">
        <button className="icon-btn" onClick={() => navigate(-1)} aria-label="Voltar"><ChevronLeft /></button>
        <div className="grow">
          <h1 className="ellipsis">{ex.name}</h1>
          <p className="faint tiny">{MUSCLE_LABEL[ex.muscle_group]}{ex.equipment ? ` · ${EQUIPMENT_LABEL[ex.equipment]}` : ''} · +{fmt1(Number(ex.weight_increment_kg))} kg por progressão</p>
        </div>
        <button className="icon-btn" onClick={() => setEditing(true)} aria-label="Editar"><Pencil /></button>
      </header>

      {ex.notes && <div className="callout" style={{ marginBottom: 12 }}><span className="small">{ex.notes}</span></div>}

      <div className="stack">
        {entries.length === 0 ? (
          <div className="card"><Empty icon={<ChartIcon />} title="Sem histórico ainda">Depois do primeiro treino a evolução aparece aqui.</Empty></div>
        ) : (
          <>
            <div className="grid-2">
              <div className="card tight">
                <div className="card-title tiny"><Trophy /> Melhor série</div>
                <div className="bold num" style={{ marginTop: 4 }}>{bestSet ? `${fmtKg(bestSet.weight_kg)} × ${bestSet.reps}` : '—'}</div>
              </div>
              <div className="card tight">
                <div className="card-title tiny">Carga máxima</div>
                <div className="bold num" style={{ marginTop: 4 }}>{fmtKg(maxWeight)}</div>
              </div>
            </div>

            {points.length > 1 && (
              <div className="card">
                <div className="card-title" style={{ marginBottom: 8 }}><ChartIcon /> Força estimada (1RM)</div>
                <LineChart points={points} unit=" kg" />
              </div>
            )}

            <p className="section-title">Histórico</p>
            <div className="card flush">
              <div className="list">
                {entries.map((e) => (
                  <Link key={e.session_id} to={`/treino/historico/${e.session_id}`} className="list-item">
                    <div className="grow">
                      <div className="title small">{formatDayLabel(toISODate(new Date(e.started_at)))} · {e.template_name}</div>
                      <div className="meta">{summarizeSets(e.sets)}</div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </>
        )}

        <button
          className="btn btn-ghost btn-block"
          onClick={() => save.mutate({ id: ex.id, archived: !ex.archived })}
        >
          {ex.archived ? <><ArchiveRestore /> Restaurar exercício</> : <><Archive /> Arquivar exercício</>}
        </button>
      </div>

      <ExerciseForm open={editing} onClose={() => setEditing(false)} exercise={ex} />
    </div>
  )
}
