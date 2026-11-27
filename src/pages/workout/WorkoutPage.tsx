import { Link } from 'react-router-dom'
import { ChevronRight, Dumbbell, History, ListOrdered, Play } from 'lucide-react'
import { estimateMinutes, useBeginWorkout, useQueue } from '../../hooks/useQueue'
import { useProfile } from '../../hooks/useProfile'
import { Empty, ErrorBox, Skeleton } from '../../components/ui'
import { formatDayLabel, toISODate, todayISO } from '../../lib/dates'
import { fmtMinutes } from '../../lib/format'
import { adaptationPhase, targetRIR } from '../../lib/logic/progression'

export function WorkoutPage() {
  const q = useQueue()
  const { data: profile } = useProfile()
  const { begin, pending } = useBeginWorkout()
  const adaptation = profile ? adaptationPhase(profile.program_start_date, profile.adaptation_weeks, todayISO()) : null

  return (
    <div className="page">
      <header className="page-header">
        <h1>Treino</h1>
      </header>

      {q.error ? <ErrorBox error={q.error} /> : q.isLoading ? <Skeleton height={260} /> : (
        <div className="stack">
          {q.open && (
            <Link to={`/treino/sessao/${q.open.id}`} className="callout accent">
              <Play />
              <span className="grow"><b>{q.open.template_name}</b> em andamento. Toque para continuar.</span>
              <ChevronRight size={18} />
            </Link>
          )}

          {adaptation && !adaptation.started && (
            <div className="callout accent">
              <Dumbbell />
              <span>
                <b>O programa começa no seu primeiro treino.</b> A partir dele contam as {adaptation.totalWeeks} semanas de adaptação:
                cargas leves e {targetRIR(adaptation)} reps sobrando.
              </span>
            </div>
          )}

          {adaptation?.active && (
            <div className="callout warn">
              <Dumbbell />
              <span>
                <b>Fase de adaptação, semana {adaptation.week} de {adaptation.totalWeeks}.</b> Cargas leves, deixe {targetRIR(adaptation)} reps
                sobrando e foque na técnica.
              </span>
            </div>
          )}

          <p className="section-title">Fila</p>
          <div className="card flush">
            <div className="list">
              {q.upcoming.map((t, i) => (
                <div key={t.id} className="list-item">
                  <div className={`avatar ${i === 0 ? 'accent' : ''}`}>{t.short_name}</div>
                  <div className="grow">
                    <div className="title">{t.name}</div>
                    <div className="meta">
                      {i === 0 ? 'Próximo' : i === 1 ? 'Depois' : `Em ${i + 1}º`} · {t.template_exercises.length} exercícios · ~{estimateMinutes(t)} min
                    </div>
                  </div>
                  {i === 0 && !q.open && (
                    <button className="btn btn-primary btn-sm" onClick={() => begin(t.id)} disabled={pending}>
                      <Play /> Começar
                    </button>
                  )}
                </div>
              ))}
              {q.upcoming.length === 0 && <Empty title="Nenhum treino na fila" />}
            </div>
          </div>
          <p className="faint tiny" style={{ margin: '-4px 4px 0' }}>
            A fila só anda quando você treina. Perdeu um dia? Sem problema: faça o próximo da fila no próximo dia disponível.
          </p>

          <div className="grid-2">
            <Link to="/treino/programa" className="card tight row">
              <ListOrdered size={20} className="muted" />
              <span className="grow bold small">Programa</span>
              <ChevronRight size={16} className="faint" />
            </Link>
            <Link to="/treino/exercicios" className="card tight row">
              <Dumbbell size={20} className="muted" />
              <span className="grow bold small">Exercícios</span>
              <ChevronRight size={16} className="faint" />
            </Link>
          </div>

          {!q.open && q.upcoming.length > 1 && (
            <details className="card tight">
              <summary className="small muted" style={{ cursor: 'pointer' }}>Fazer outro treino hoje (fora da ordem)</summary>
              <div className="stack-sm" style={{ marginTop: 10 }}>
                {q.upcoming.slice(1).map((t) => (
                  <button key={t.id} className="btn btn-sm" onClick={() => begin(t.id)} disabled={pending}>{t.name}</button>
                ))}
              </div>
            </details>
          )}

          <p className="section-title">Histórico</p>
          <div className="card flush">
            <div className="list">
              {q.recent.map((s) => {
                const sets = s.session_sets?.[0]?.count ?? 0
                const minutes = s.finished_at ? (new Date(s.finished_at).getTime() - new Date(s.started_at).getTime()) / 60000 : null
                return (
                  <Link key={s.id} to={`/treino/historico/${s.id}`} className="list-item">
                    <div className="grow">
                      <div className="title">{s.template_name}</div>
                      <div className="meta">
                        {formatDayLabel(toISODate(new Date(s.started_at)))} · {sets} séries{minutes ? ` · ${fmtMinutes(minutes)}` : ''}
                      </div>
                    </div>
                    <ChevronRight className="chev" />
                  </Link>
                )
              })}
              {q.recent.length === 0 && (
                <Empty icon={<History />} title="Nenhum treino ainda">Seu histórico aparece aqui.</Empty>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
