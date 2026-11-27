import { Link } from 'react-router-dom'
import { CalendarCheck, ChevronRight, Clock, Droplet, Dumbbell, Flame, Play, Scale, Sparkles, Undo2 } from 'lucide-react'
import { useProfile } from '../hooks/useProfile'
import { estimateMinutes, useBeginWorkout, useQueue } from '../hooks/useQueue'
import { mealTotals, useAddWater, useDeleteLogs, useDeleteWater, useFoodLogs, useLogSavedMeal, useSavedMeals, useWater } from '../hooks/useDiet'
import { useWeights } from '../hooks/useWeight'
import { ProgressBar, Ring, Skeleton } from '../components/ui'
import { InstallBanner } from '../components/InstallBanner'
import { useToast } from '../components/Toast'
import { daysBetween, formatLongDate, formatTime, greeting, relativeDays, toISODate, todayISO } from '../lib/dates'
import { fmt0, fmt1 } from '../lib/format'
import { logMacros, nextMealAt, sumMacros } from '../lib/logic/nutrition'
import { adaptationPhase, targetRIR } from '../lib/logic/progression'
import { directionFor, weightRule } from '../lib/logic/weight'

export function TodayPage() {
  const today = todayISO()
  const { data: profile } = useProfile()
  const name = profile?.display_name?.split(' ')[0]

  return (
    <div className="page">
      <header className="page-header" style={{ alignItems: 'flex-end' }}>
        <div className="grow">
          <p className="muted small">{formatLongDate(today)}</p>
          <h1>{greeting()}{name ? `, ${name}` : ''}</h1>
        </div>
      </header>

      <div className="stack">
        <InstallBanner />
        <WorkoutCard />
        <NutritionCard date={today} />
        <WaterCard date={today} />
        <WeightCard />
      </div>
    </div>
  )
}

function WorkoutCard() {
  const q = useQueue()
  const { data: profile } = useProfile()
  const { begin, pending } = useBeginWorkout()
  const today = todayISO()

  if (q.isLoading) return <Skeleton height={170} />

  if (q.open) {
    return (
      <div className="card hero stack">
        <div className="card-title"><Dumbbell /> Treino em andamento</div>
        <div>
          <h2 style={{ fontSize: 24, fontWeight: 650 }}>{q.open.template_name}</h2>
          <p className="muted small">Começou às {formatTime(q.open.started_at)}</p>
        </div>
        <Link to={`/treino/sessao/${q.open.id}`} className="btn btn-primary btn-lg btn-block">
          <Play /> Continuar treino
        </Link>
      </div>
    )
  }

  if (!q.next) {
    return (
      <div className="card stack">
        <div className="card-title"><Dumbbell /> Treino</div>
        <p className="muted">Nenhum treino ativo na fila.</p>
        <Link to="/treino/programa" className="btn">Montar programa</Link>
      </div>
    )
  }

  const doneToday = q.last && toISODate(new Date(q.last.started_at)) === today
  const adaptation = profile ? adaptationPhase(profile.program_start_date, profile.adaptation_weeks, today) : null
  const after = q.upcoming[1]

  if (doneToday) {
    return (
      <div className="card stack">
        <div className="row-between">
          <div className="card-title"><CalendarCheck style={{ color: 'var(--accent)' }} /> Treino de hoje concluído</div>
          <Link to={`/treino/historico/${q.last!.id}`} className="badge accent">{q.last!.template_name}</Link>
        </div>
        <p className="muted small">
          Descanse e coma bem. Próximo da fila: <b style={{ color: 'var(--text)' }}>{q.next.name}</b>.
        </p>
        <button className="btn btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => begin(q.next!.id)} disabled={pending}>
          Treinar de novo hoje
        </button>
      </div>
    )
  }

  return (
    <div className="card hero stack">
      <div className="row-between">
        <div className="card-title"><Dumbbell /> Próximo da fila</div>
        {adaptation?.active && <span className="badge warn">Adaptação · sem. {adaptation.week}</span>}
        {adaptation && !adaptation.started && <span className="badge accent">1º treino</span>}
      </div>
      <div>
        <h2 style={{ fontSize: 26, fontWeight: 650, letterSpacing: '-0.02em' }}>{q.next.name}</h2>
        <p className="muted small">
          {q.next.template_exercises.length} exercícios · ~{estimateMinutes(q.next)} min · {adaptation ? `${targetRIR(adaptation)} reps sobrando` : ''}
        </p>
      </div>
      <div className="chips">
        {q.next.template_exercises.map((te) => (
          <span key={te.id} className="chip" style={{ minHeight: 30, fontSize: 13 }}>{te.exercise?.name}</span>
        ))}
      </div>
      <button className="btn btn-primary btn-lg btn-block" onClick={() => begin(q.next!.id)} disabled={pending}>
        <Play /> Começar treino
      </button>
      <p className="faint tiny center">
        {q.last ? `Último: ${q.last.template_name}, ${relativeDays(q.last.started_at)}` : 'Primeiro treino do programa'}
        {after && after.id !== q.next.id ? ` · Depois: ${after.short_name}` : ''}
      </p>
    </div>
  )
}

function NutritionCard({ date }: { date: string }) {
  const { data: profile } = useProfile()
  const logs = useFoodLogs(date)
  const meals = useSavedMeals()
  const logMeal = useLogSavedMeal()
  const del = useDeleteLogs()
  const toast = useToast()

  if (!profile || logs.isLoading) return <Skeleton height={230} />

  const totals = sumMacros((logs.data ?? []).map(logMacros))
  const kcalLeft = profile.kcal_target - totals.kcal
  const protLeft = profile.protein_target_g - totals.protein
  const next = nextMealAt(logs.data ?? [], profile.meal_interval_min)
  const late = next && next.getTime() < Date.now()
  const loggedMealIds = new Set((logs.data ?? []).map((l) => l.saved_meal_id).filter(Boolean))

  return (
    <div className="card stack">
      <div className="row-between">
        <div className="card-title"><Flame /> Alimentação</div>
        <Link to="/dieta" className="small muted row" style={{ gap: 2 }}>Detalhes <ChevronRight size={16} /></Link>
      </div>

      <div className="row" style={{ gap: 16 }}>
        <Ring value={totals.kcal} max={profile.kcal_target} size={104} stroke={10}>
          <div>
            <div className="num" style={{ fontSize: 20, fontWeight: 650 }}>{fmt0(totals.kcal)}</div>
            <div className="faint tiny">de {fmt0(profile.kcal_target)}</div>
          </div>
        </Ring>
        <div className="stack-sm grow">
          <div className="metric">
            <div className="row-between small">
              <span className="muted">Proteína</span>
              <span className="num bold">{fmt0(totals.protein)} / {profile.protein_target_g} g</span>
            </div>
            <ProgressBar value={totals.protein} max={profile.protein_target_g} variant="protein" />
          </div>
          <p className="small muted">
            {kcalLeft > 0 ? <>Faltam <b style={{ color: 'var(--text)' }}>{fmt0(kcalLeft)} kcal</b></> : <b style={{ color: 'var(--accent)' }}>Meta de kcal batida</b>}
            {protLeft > 0 ? <> e <b style={{ color: 'var(--text)' }}>{fmt0(protLeft)} g</b> de proteína</> : ''}
          </p>
          {next && (
            <p className={`small row ${late ? '' : 'muted'}`} style={{ gap: 6, color: late ? 'var(--warn)' : undefined }}>
              <Clock size={15} /> {late ? `Refeição atrasada (era ${formatTime(next)})` : `Próxima refeição ~${formatTime(next)}`}
            </p>
          )}
        </div>
      </div>

      {(meals.data?.length ?? 0) > 0 && (
        <>
          <p className="tiny faint" style={{ marginBottom: -4 }}>Registrar com 1 toque</p>
          <div className="chips">
            {meals.data!.map((m) => {
              const t = mealTotals(m)
              const done = loggedMealIds.has(m.id)
              return (
                <button
                  key={m.id}
                  className={`chip ${done ? '' : ''}`}
                  style={done ? { background: 'var(--accent-soft)', color: 'var(--accent-strong)' } : undefined}
                  disabled={logMeal.isPending}
                  onClick={() =>
                    logMeal.mutate(
                      { mealId: m.id, date },
                      {
                        onSuccess: (group) =>
                          toast(`${m.name} registrado · ${fmt0(t.kcal)} kcal`, {
                            actionLabel: 'Desfazer',
                            onAction: () => del.mutate({ group }),
                          }),
                        onError: (e) => toast(e.message, { error: true }),
                      },
                    )
                  }
                >
                  {done ? '✓ ' : '+ '}{m.name}
                  <span className="faint tiny num">{fmt0(t.kcal)}</span>
                </button>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}

function WaterCard({ date }: { date: string }) {
  const { data: profile } = useProfile()
  const water = useWater(date)
  const add = useAddWater()
  const del = useDeleteWater()
  const toast = useToast()

  if (!profile || water.isLoading) return <Skeleton height={120} />
  const total = (water.data ?? []).reduce((a, w) => a + w.amount_ml, 0)
  const last = water.data?.[water.data.length - 1]

  const plus = (ml: number) =>
    add.mutate({ date, ml }, { onError: (e) => toast(e.message, { error: true }) })

  return (
    <div className="card stack">
      <div className="row-between">
        <div className="card-title"><Droplet style={{ color: 'var(--water)' }} /> Água</div>
        <span className="num small">
          <b>{fmt1(total / 1000)}</b> <span className="muted">/ {fmt1(profile.water_target_ml / 1000)} L</span>
        </span>
      </div>
      <ProgressBar value={total} max={profile.water_target_ml} variant="water" />
      <div className="row">
        <button className="btn grow" onClick={() => plus(250)} disabled={add.isPending}>+ 250 ml</button>
        <button className="btn grow" onClick={() => plus(500)} disabled={add.isPending}>+ 500 ml</button>
        {last && (
          <button className="icon-btn filled" aria-label="Desfazer último" onClick={() => del.mutate(last.id)}>
            <Undo2 />
          </button>
        )}
      </div>
    </div>
  )
}

function WeightCard() {
  const { data: profile } = useProfile()
  const weights = useWeights()
  if (!profile || weights.isLoading) return null

  const today = todayISO()
  const list = weights.data ?? []
  const last = list[list.length - 1]
  const isWeighDay = new Date().getDay() === profile.weigh_in_weekday
  const weighedRecently = last && daysBetween(last.measured_on, today) < 4
  const rule = weightRule(list, profile.kcal_target, profile.kcal_target_updated_at, directionFor(profile.goal), profile.sex === 'f' ? 1200 : 1500)

  if (rule.kind === 'suggest_change') {
    return (
      <Link to="/peso" className="callout warn">
        <Sparkles />
        <span className="grow">
          <b>Hora de ajustar a dieta:</b> {rule.reason}. Sugestão: <b>{fmt0(rule.suggestedKcal)} kcal</b>.
        </span>
        <ChevronRight size={18} />
      </Link>
    )
  }

  if ((isWeighDay && !weighedRecently) || !last) {
    return (
      <Link to="/peso" className="callout info">
        <Scale />
        <span className="grow">
          {last ? <><b>Hoje é dia de pesagem.</b> Em jejum, depois do banheiro.</> : <><b>Registre seu peso inicial</b> para acompanhar a evolução.</>}
        </span>
        <ChevronRight size={18} />
      </Link>
    )
  }

  return (
    <Link to="/peso" className="card tight row">
      <Scale size={18} className="muted" />
      <span className="grow small muted">Último peso: <b style={{ color: 'var(--text)' }}>{fmt1(last.weight_kg)} kg</b> · {relativeDays(last.measured_on + 'T12:00:00')}</span>
      <ChevronRight size={18} className="faint" />
    </Link>
  )
}
