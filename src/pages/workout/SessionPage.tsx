import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowDown, ArrowUp, Check, ChevronLeft, History, MoreVertical, Plus, Timer, Trash2, TrendingUp, X,
} from 'lucide-react'
import {
  useAddSessionExercise, useDeleteSet, useDiscardWorkout, useFinishWorkout, useLastPerformance,
  useMoveSessionExercise, useRemoveSessionExercise, useSaveSet, useSession,
} from '../../hooks/useWorkout'
import { useProfile } from '../../hooks/useProfile'
import { ConfirmSheet, ErrorBox, Loading, ProgressBar, Sheet, Stepper } from '../../components/ui'
import { ExercisePicker } from '../../components/ExercisePicker'
import { useToast } from '../../components/Toast'
import { fmtDuration, fmtKg, summarizeSets } from '../../lib/format'
import { adaptationPhase, progression, targetRIR } from '../../lib/logic/progression'
import { todayISO } from '../../lib/dates'
import type { LastPerformanceRow, SessionExercise, SessionSet } from '../../lib/types'

const REST_KEY = 'north.restTimer'

interface RestState {
  endsAt: number
  total: number
}

export function SessionPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const toast = useToast()
  const session = useSession(id)
  const { data: profile } = useProfile()
  const exerciseIds = useMemo(() => session.data?.session_exercises.map((e) => e.exercise_id) ?? [], [session.data])
  const last = useLastPerformance(exerciseIds, id)
  const finish = useFinishWorkout()
  const discard = useDiscardWorkout()
  const addExercise = useAddSessionExercise(id!)

  const [rest, setRest] = useState<RestState | null>(() => {
    try {
      const raw = localStorage.getItem(REST_KEY)
      const parsed = raw ? (JSON.parse(raw) as RestState) : null
      return parsed && parsed.endsAt > Date.now() - 30_000 ? parsed : null
    } catch {
      return null
    }
  })
  const [finishOpen, setFinishOpen] = useState(false)
  const [discardOpen, setDiscardOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [notes, setNotes] = useState('')

  useEffect(() => {
    try {
      if (rest) localStorage.setItem(REST_KEY, JSON.stringify(rest))
      else localStorage.removeItem(REST_KEY)
    } catch { /* armazenamento indisponível */ }
  }, [rest])

  // Sessão já concluída → mostrar o resumo
  useEffect(() => {
    if (session.data?.status === 'completed') navigate(`/treino/historico/${session.data.id}`, { replace: true })
  }, [session.data, navigate])

  if (session.error) return <div className="page"><ErrorBox error={session.error} /></div>
  if (!session.data || !profile) return <Loading />

  const s = session.data
  const adaptation = adaptationPhase(profile.program_start_date, profile.adaptation_weeks, todayISO())
  const totalTarget = s.session_exercises.reduce((a, e) => a + e.target_sets, 0)
  const done = s.session_sets.length

  const startRest = (seconds: number) => {
    if (seconds > 0) setRest({ endsAt: Date.now() + seconds * 1000, total: seconds })
  }

  const doFinish = () =>
    finish.mutate(
      { id: s.id, notes },
      {
        onSuccess: () => {
          setRest(null)
          toast('Treino concluído! 💪')
          navigate(`/treino/historico/${s.id}`, { replace: true })
        },
        onError: (e) => toast(e.message, { error: true }),
      },
    )

  return (
    <div className="page no-tabbar">
      <header className="page-header compact">
        <Link to="/treino" className="icon-btn" aria-label="Voltar"><ChevronLeft /></Link>
        <div className="grow">
          <h1 className="ellipsis">{s.template_name}</h1>
          <p className="faint tiny num"><Elapsed since={s.started_at} /> · {done}/{totalTarget} séries</p>
        </div>
        <button className="icon-btn" onClick={() => setMenuOpen(true)} aria-label="Opções"><MoreVertical /></button>
      </header>

      <div style={{ marginBottom: 12 }}>
        <ProgressBar value={done} max={totalTarget} />
      </div>

      {adaptation.active && (
        <div className="callout warn" style={{ marginBottom: 12 }}>
          <TrendingUp />
          <span className="small">
            <b>Adaptação (sem. {adaptation.week}):</b> cargas leves, {targetRIR(adaptation)} reps sobrando. Foque na técnica.
          </span>
        </div>
      )}

      <div className="stack">
        {s.session_exercises.map((se, idx) => (
          <ExerciseBlock
            key={se.id}
            sessionId={s.id}
            se={se}
            index={idx}
            all={s.session_exercises}
            sets={s.session_sets.filter((x) => x.session_exercise_id === se.id)}
            lastSets={last.data?.get(se.exercise_id) ?? []}
            rir={targetRIR(adaptation)}
            onSetDone={() => startRest(se.rest_seconds)}
          />
        ))}

        <button className="btn btn-block" onClick={() => setPickerOpen(true)}>
          <Plus /> Adicionar exercício
        </button>
      </div>

      <RestTimer rest={rest} onChange={setRest} />

      <div className="sticky-footer">
        <div>
          <button className="btn btn-primary btn-lg btn-block" onClick={() => setFinishOpen(true)} disabled={finish.isPending}>
            <Check /> Finalizar treino
          </button>
        </div>
      </div>

      <Sheet open={finishOpen} onClose={() => setFinishOpen(false)} title="Finalizar treino">
        <div className="stack">
          {done < totalTarget && (
            <div className="callout warn">
              <span className="small">
                Faltam {totalTarget - done} séries do planejado. Tudo bem, o que vale é a constância. O próximo treino da fila continua normal.
              </span>
            </div>
          )}
          {done === 0 && <p className="muted small">Nenhuma série registrada. Se não treinou, descarte em vez de finalizar.</p>}
          <label className="field">
            <span>Como foi? (opcional)</span>
            <textarea className="input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Energia, dores, sono…" />
          </label>
          <button className="btn btn-primary btn-lg btn-block" onClick={doFinish} disabled={finish.isPending || done === 0}>
            Concluir treino
          </button>
        </div>
      </Sheet>

      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)} title="Opções do treino">
        <div className="stack-sm">
          <button className="btn btn-block" onClick={() => { setMenuOpen(false); setPickerOpen(true) }}><Plus /> Adicionar exercício</button>
          <button className="btn btn-danger btn-block" onClick={() => { setMenuOpen(false); setDiscardOpen(true) }}>
            <Trash2 /> Descartar treino
          </button>
        </div>
      </Sheet>

      <ConfirmSheet
        open={discardOpen}
        onClose={() => setDiscardOpen(false)}
        title="Descartar treino?"
        message="As séries registradas nesta sessão serão apagadas e a fila não anda."
        confirmLabel="Descartar"
        danger
        onConfirm={() =>
          discard.mutate(s.id, {
            onSuccess: () => { setRest(null); navigate('/treino', { replace: true }) },
            onError: (e) => toast(e.message, { error: true }),
          })
        }
      />

      <ExercisePicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        excludeIds={exerciseIds}
        onPick={(e) =>
          addExercise.mutate(
            { exercise_id: e.id, position: (s.session_exercises.at(-1)?.position ?? 0) + 1 },
            { onError: (err) => toast(err.message, { error: true }) },
          )
        }
      />
    </div>
  )
}

// ------------------------------------------------------------ bloco de um exercício

interface Draft {
  weight: number
  reps: number
}

function ExerciseBlock({
  sessionId, se, index, all, sets, lastSets, rir, onSetDone,
}: {
  sessionId: string
  se: SessionExercise
  index: number
  all: SessionExercise[]
  sets: SessionSet[]
  lastSets: LastPerformanceRow[]
  rir: string
  onSetDone: () => void
}) {
  const saveSet = useSaveSet(sessionId)
  const deleteSet = useDeleteSet(sessionId)
  const remove = useRemoveSessionExercise(sessionId)
  const move = useMoveSessionExercise(sessionId)
  const toast = useToast()
  const [drafts, setDrafts] = useState<Record<number, Draft>>({})
  const [extraRows, setExtraRows] = useState(0)
  const [menu, setMenu] = useState(false)
  const timers = useRef<Record<number, number>>({})

  const ex = se.exercise
  const increment = Number(ex?.weight_increment_kg ?? 2.5)
  const prog = progression({ lastSets, targetSets: se.target_sets, repsMax: se.reps_max, incrementKg: increment })
  const bySet = new Map(sets.map((x) => [x.set_number, x]))
  const maxDone = sets.reduce((m, x) => Math.max(m, x.set_number), 0)
  const rowCount = Math.max(se.target_sets, maxDone) + extraRows

  const defaultFor = (n: number): Draft => {
    const prevDone = bySet.get(n - 1)
    const lastSame = lastSets.find((l) => l.set_number === n) ?? lastSets.at(-1)
    const weight = prevDone
      ? Number(prevDone.weight_kg)
      : prog.suggestedWeight ?? (lastSame ? Number(lastSame.weight_kg) : 0)
    const reps = prog.increase ? se.reps_min : lastSame?.reps ?? se.reps_min
    return { weight, reps }
  }

  const valueFor = (n: number): Draft => {
    const doneSet = bySet.get(n)
    if (drafts[n]) return drafts[n]
    if (doneSet) return { weight: Number(doneSet.weight_kg), reps: doneSet.reps }
    return defaultFor(n)
  }

  const update = (n: number, patch: Partial<Draft>) => {
    const next = { ...valueFor(n), ...patch }
    setDrafts((d) => ({ ...d, [n]: next }))
    const doneSet = bySet.get(n)
    if (doneSet && !doneSet.id.startsWith('tmp-')) {
      // Série já concluída: salva a edição com um pequeno atraso
      window.clearTimeout(timers.current[n])
      timers.current[n] = window.setTimeout(() => {
        saveSet.mutate({ ...base(n), id: doneSet.id, weight_kg: next.weight, reps: next.reps })
      }, 700)
    }
  }

  const base = (n: number) => ({ session_id: sessionId, session_exercise_id: se.id, exercise_id: se.exercise_id, set_number: n })

  const toggle = (n: number) => {
    const doneSet = bySet.get(n)
    if (doneSet) {
      if (doneSet.id.startsWith('tmp-')) return
      setDrafts((d) => ({ ...d, [n]: { weight: Number(doneSet.weight_kg), reps: doneSet.reps } }))
      deleteSet.mutate(doneSet.id)
      return
    }
    const v = valueFor(n)
    if (v.reps <= 0) {
      toast('Informe as repetições', { error: true })
      return
    }
    if (navigator.vibrate) navigator.vibrate(15)
    saveSet.mutate(
      { ...base(n), weight_kg: v.weight, reps: v.reps },
      { onError: (e) => toast(`Série não salva: ${e.message}`, { error: true }) },
    )
    setDrafts((d) => {
      const copy = { ...d }
      delete copy[n]
      return copy
    })
    onSetDone()
  }

  const swap = (dir: -1 | 1) => {
    const other = all[index + dir]
    if (!other) return
    move.mutate([
      { id: se.id, position: other.position },
      { id: other.id, position: se.position === other.position ? se.position + dir : se.position },
    ])
  }

  const lastSummary = lastSets.length
    ? summarizeSets(lastSets.map((l) => ({ weight_kg: Number(l.weight_kg), reps: l.reps })))
    : null

  return (
    <div className="card ex-card">
      <div className="ex-head">
        <div className="grow">
          <h3>{ex?.name ?? 'Exercício'}</h3>
          <p className="faint tiny">
            {se.target_sets} × {se.reps_min}–{se.reps_max} reps · {rir} sobrando · descanso {fmtDuration(se.rest_seconds)}
          </p>
        </div>
        <button className="icon-btn" style={{ marginTop: -8, marginRight: -8 }} onClick={() => setMenu(true)} aria-label="Opções do exercício">
          <MoreVertical />
        </button>
      </div>

      <div className="row wrap" style={{ gap: 6, marginBottom: 8 }}>
        {lastSummary ? (
          <span className="last-line"><History size={13} style={{ verticalAlign: -2 }} /> Última: {lastSummary}</span>
        ) : (
          <span className="last-line faint">Primeira vez: escolha uma carga confortável</span>
        )}
        {prog.increase && prog.suggestedWeight != null && (
          <span className="badge accent"><TrendingUp /> Subir para {fmtKg(prog.suggestedWeight)}</span>
        )}
      </div>

      <div className="set-row head">
        <span>#</span><span>kg</span><span>reps</span><span />
      </div>
      {Array.from({ length: rowCount }, (_, i) => i + 1).map((n) => {
        const v = valueFor(n)
        const isDone = bySet.has(n)
        return (
          <div key={n} className={`set-row ${isDone ? 'done' : ''}`}>
            <span className="set-n">{n}</span>
            <Stepper value={v.weight} onChange={(w) => update(n, { weight: w })} step={increment} decimals max={999} ariaLabel={`Carga série ${n}`} />
            <Stepper value={v.reps} onChange={(r) => update(n, { reps: r })} step={1} max={100} ariaLabel={`Reps série ${n}`} />
            <button className={`check-btn ${isDone ? 'done' : ''}`} onClick={() => toggle(n)} aria-label={isDone ? 'Desmarcar série' : 'Concluir série'}>
              <Check strokeWidth={3} />
            </button>
          </div>
        )
      })}
      <div className="row" style={{ marginTop: 4 }}>
        <button className="btn btn-ghost btn-sm" onClick={() => setExtraRows((x) => x + 1)}><Plus /> Série</button>
        {extraRows > 0 && !bySet.has(rowCount) && (
          <button className="btn btn-ghost btn-sm" onClick={() => setExtraRows((x) => x - 1)}><X /> Remover</button>
        )}
      </div>

      <Sheet open={menu} onClose={() => setMenu(false)} title={ex?.name}>
        <div className="stack-sm">
          {ex && <Link to={`/treino/exercicios/${ex.id}`} className="btn btn-block"><History /> Ver histórico</Link>}
          <div className="grid-2">
            <button className="btn" disabled={index === 0} onClick={() => { swap(-1); setMenu(false) }}><ArrowUp /> Subir</button>
            <button className="btn" disabled={index === all.length - 1} onClick={() => { swap(1); setMenu(false) }}><ArrowDown /> Descer</button>
          </div>
          <button
            className="btn btn-danger btn-block"
            onClick={() => { remove.mutate(se.id); setMenu(false) }}
          >
            <Trash2 /> Remover deste treino
          </button>
          <p className="faint tiny center">Mudanças aqui valem só para hoje. Para mudar o programa, use Treino → Programa.</p>
        </div>
      </Sheet>
    </div>
  )
}

// ------------------------------------------------------------ cronômetros

function Elapsed({ since }: { since: string }) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(t)
  }, [])
  const secs = (now - new Date(since).getTime()) / 1000
  const h = Math.floor(secs / 3600)
  return <>{h > 0 ? `${h}:` : ''}{fmtDuration(secs % 3600).padStart(h > 0 ? 5 : 4, '0')}</>
}

function RestTimer({ rest, onChange }: { rest: RestState | null; onChange: (r: RestState | null) => void }) {
  const [now, setNow] = useState(Date.now())
  const buzzed = useRef(false)

  useEffect(() => {
    if (!rest) return
    buzzed.current = rest.endsAt <= Date.now()
    const t = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(t)
  }, [rest])

  useEffect(() => {
    if (!rest) return
    const left = rest.endsAt - now
    if (left <= 0 && !buzzed.current) {
      buzzed.current = true
      if (navigator.vibrate) navigator.vibrate([200, 100, 200])
    }
    if (left < -20_000) onChange(null) // some sozinho 20 s depois de acabar
  }, [now, rest, onChange])

  if (!rest) return null
  const left = Math.max(0, (rest.endsAt - now) / 1000)
  const finished = left <= 0

  return (
    <div className={`rest-timer ${finished ? 'finished' : ''}`}>
      <div>
        <Timer size={20} style={{ color: finished ? 'var(--accent)' : 'var(--text-2)' }} />
        <div className="grow">
          <div className="time">{finished ? 'Bora!' : fmtDuration(left)}</div>
          <ProgressBar value={rest.total - left} max={rest.total} />
        </div>
        <button className="btn btn-sm" onClick={() => onChange({ ...rest, endsAt: rest.endsAt - 15_000 })}>−15</button>
        <button className="btn btn-sm" onClick={() => onChange({ ...rest, endsAt: Math.max(Date.now(), rest.endsAt) + 15_000, total: rest.total + 15 })}>+15</button>
        <button className="icon-btn" onClick={() => onChange(null)} aria-label="Fechar timer"><X /></button>
      </div>
    </div>
  )
}
