import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Clock, Dumbbell, Layers, Trash2, Trophy } from 'lucide-react'
import { useDiscardWorkout, useLastPerformance, useSession } from '../../hooks/useWorkout'
import { ConfirmSheet, ErrorBox, Loading } from '../../components/ui'
import { useToast } from '../../components/Toast'
import { formatLongDate, formatTime, toISODate } from '../../lib/dates'
import { fmt0, fmtMinutes, summarizeSets } from '../../lib/format'
import { estimated1RM } from '../../lib/logic/progression'

export function SessionDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const toast = useToast()
  const session = useSession(id)
  const ids = session.data?.session_exercises.map((e) => e.exercise_id) ?? []
  const previous = useLastPerformance(ids, id)
  const del = useDiscardWorkout()
  const [confirm, setConfirm] = useState(false)

  if (session.error) return <div className="page"><ErrorBox error={session.error} /></div>
  if (!session.data) return <Loading />

  const s = session.data
  const minutes = s.finished_at ? (new Date(s.finished_at).getTime() - new Date(s.started_at).getTime()) / 60000 : null
  const volume = s.session_sets.reduce((a, x) => a + Number(x.weight_kg) * x.reps, 0)

  return (
    <div className="page">
      <header className="page-header compact">
        <button className="icon-btn" onClick={() => navigate(-1)} aria-label="Voltar"><ChevronLeft /></button>
        <div className="grow">
          <h1 className="ellipsis">{s.template_name}</h1>
          <p className="faint tiny">
            {formatLongDate(toISODate(new Date(s.started_at)))} · {formatTime(s.started_at)}
          </p>
        </div>
        <button className="icon-btn" onClick={() => setConfirm(true)} aria-label="Apagar treino"><Trash2 /></button>
      </header>

      <div className="grid-3" style={{ marginBottom: 12 }}>
        <Stat icon={<Clock />} label="Duração" value={minutes ? fmtMinutes(minutes) : '—'} />
        <Stat icon={<Layers />} label="Séries" value={String(s.session_sets.length)} />
        <Stat icon={<Dumbbell />} label="Volume" value={`${fmt0(volume)} kg`} />
      </div>

      {s.notes && <div className="callout" style={{ marginBottom: 12 }}><span className="small">{s.notes}</span></div>}

      <div className="stack">
        {s.session_exercises.map((se) => {
          const sets = s.session_sets
            .filter((x) => x.session_exercise_id === se.id)
            .sort((a, b) => a.set_number - b.set_number)
            .map((x) => ({ weight_kg: Number(x.weight_kg), reps: x.reps }))
          const prev = (previous.data?.get(se.exercise_id) ?? []).map((x) => ({ weight_kg: Number(x.weight_kg), reps: x.reps }))
          const best = Math.max(0, ...sets.map((x) => estimated1RM(x.weight_kg, x.reps)))
          const prevBest = Math.max(0, ...prev.map((x) => estimated1RM(x.weight_kg, x.reps)))
          const improved = prev.length > 0 && best > prevBest + 0.01
          return (
            <Link key={se.id} to={`/treino/exercicios/${se.exercise_id}`} className="card tight row">
              <div className="grow">
                <div className="row" style={{ gap: 8 }}>
                  <span className="bold">{se.exercise?.name}</span>
                  {improved && <span className="badge accent"><Trophy /> Evoluiu</span>}
                </div>
                <div className="small muted">{sets.length ? summarizeSets(sets) : 'Não realizado'}</div>
                {prev.length > 0 && <div className="tiny faint">Antes: {summarizeSets(prev)}</div>}
              </div>
              <ChevronRight size={18} className="faint" />
            </Link>
          )
        })}
      </div>

      <ConfirmSheet
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Apagar este treino?"
        message="O histórico e as séries deste dia serão removidos. Isso também muda a posição da fila."
        confirmLabel="Apagar"
        danger
        onConfirm={() =>
          del.mutate(s.id, {
            onSuccess: () => { toast('Treino apagado'); navigate('/treino', { replace: true }) },
            onError: (e) => toast(e.message, { error: true }),
          })
        }
      />
    </div>
  )
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="card tight">
      <div className="card-title tiny">{icon}{label}</div>
      <div className="num bold" style={{ fontSize: 17, marginTop: 4 }}>{value}</div>
    </div>
  )
}
