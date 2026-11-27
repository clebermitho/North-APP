import { useEffect, useState } from 'react'
import { CheckCircle2, Hourglass, Scale, Sparkles, Trash2, TrendingUp } from 'lucide-react'
import { useProfile, useUpdateProfile } from '../hooks/useProfile'
import { useDeleteWeight, useSaveWeight, useWeights } from '../hooks/useWeight'
import { ConfirmSheet, Empty, Skeleton, Stepper } from '../components/ui'
import { LineChart } from '../components/LineChart'
import { useToast } from '../components/Toast'
import { WEEKDAYS, formatDayLabel, formatShortDate, todayISO } from '../lib/dates'
import { fmt0, fmt1, fmt2 } from '../lib/format'
import { directionFor, weeklyRate, weightRule, type WeightDirection } from '../lib/logic/weight'
import type { BodyWeight } from '../lib/types'

export function WeightPage() {
  const { data: profile } = useProfile()
  const weights = useWeights()
  const save = useSaveWeight()
  const del = useDeleteWeight()
  const updateProfile = useUpdateProfile()
  const toast = useToast()

  const list = weights.data ?? []
  const last = list.at(-1)
  const [date, setDate] = useState(todayISO())
  const [kg, setKg] = useState(68)
  const [toDelete, setToDelete] = useState<BodyWeight | null>(null)

  useEffect(() => {
    if (last) setKg(last.weight_kg)
  }, [last?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!profile || weights.isLoading) return <div className="page"><Skeleton height={400} /></div>

  const direction = directionFor(profile.goal)
  const rule = weightRule(list, profile.kcal_target, profile.kcal_target_updated_at, direction, profile.sex === 'f' ? 1200 : 1500)
  const rate = weeklyRate(list.slice(-6))
  const first = list[0]
  const points = list.slice(-26).map((w) => ({ x: formatShortDate(w.measured_on), y: w.weight_kg }))
  const existing = list.find((w) => w.measured_on === date)

  const submit = () =>
    save.mutate(
      { measured_on: date, weight_kg: kg, fasted: true },
      { onSuccess: () => toast(existing ? 'Pesagem atualizada' : 'Peso registrado'), onError: (e) => toast(e.message, { error: true }) },
    )

  return (
    <div className="page">
      <header className="page-header">
        <h1>Peso</h1>
        <span className="muted small">Pesagem: {WEEKDAYS[profile.weigh_in_weekday]}</span>
      </header>

      <div className="stack">
        <RuleCard
          rule={rule}
          direction={direction}
          kcalTarget={profile.kcal_target}
          applying={updateProfile.isPending}
          onApply={(kcal) =>
            updateProfile.mutate(
              { kcal_target: kcal, adjustmentReason: rule.kind === 'suggest_change' ? `regra de 2 semanas: ${rule.reason}` : 'regra de 2 semanas' },
              { onSuccess: () => toast(`Meta atualizada para ${fmt0(kcal)} kcal`), onError: (e) => toast(e.message, { error: true }) },
            )
          }
        />

        <div className="card stack">
          <div className="card-title"><Scale /> Registrar pesagem</div>
          <div className="grid-2">
            <label className="field">
              <span>Data</span>
              <input className="input" type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value || todayISO())} />
            </label>
            <div className="field">
              <span>Peso (kg)</span>
              <Stepper value={kg} onChange={setKg} step={0.1} min={30} max={250} decimals ariaLabel="Peso" />
            </div>
          </div>
          <button className="btn btn-primary btn-lg btn-block" onClick={submit} disabled={save.isPending}>
            {existing ? 'Atualizar pesagem' : 'Salvar'}
          </button>
          <p className="faint tiny center">Mesmo dia da semana, em jejum, depois do banheiro.</p>
        </div>

        {list.length > 0 && (
          <div className="grid-3">
            <div className="card tight">
              <div className="faint tiny">Atual</div>
              <div className="num bold" style={{ fontSize: 18 }}>{fmt1(last!.weight_kg)} kg</div>
            </div>
            <div className="card tight">
              <div className="faint tiny">Desde o início</div>
              <div className="num bold" style={{ fontSize: 18, color: last!.weight_kg - first.weight_kg >= 0 ? 'var(--accent)' : 'var(--warn)' }}>
                {signed(last!.weight_kg - first.weight_kg)} kg
              </div>
            </div>
            <div className="card tight">
              <div className="faint tiny">Por semana</div>
              <div className="num bold" style={{ fontSize: 18 }}>{rate == null ? '—' : `${signed(rate)} kg`}</div>
            </div>
          </div>
        )}

        {points.length > 1 && (
          <div className="card">
            <div className="card-title" style={{ marginBottom: 8 }}><TrendingUp /> Evolução</div>
            <LineChart points={points} unit=" kg" />
          </div>
        )}

        <p className="section-title">Pesagens</p>
        <div className="card flush">
          <div className="list">
            {[...list].reverse().map((w, i, arr) => {
              const prev = arr[i + 1]
              const diff = prev ? w.weight_kg - prev.weight_kg : null
              return (
                <div key={w.id} className="list-item">
                  <div className="grow">
                    <div className="title num">{fmt2(w.weight_kg)} kg</div>
                    <div className="meta">{formatDayLabel(w.measured_on)}</div>
                  </div>
                  {diff != null && (
                    <span className={`badge ${diff > 0 ? 'accent' : diff < 0 ? 'warn' : ''}`}>{signed(diff)} kg</span>
                  )}
                  <button className="icon-btn" onClick={() => setToDelete(w)} aria-label="Apagar pesagem"><Trash2 size={18} /></button>
                </div>
              )
            })}
            {list.length === 0 && <Empty icon={<Scale />} title="Nenhuma pesagem">Registre o peso inicial acima.</Empty>}
          </div>
        </div>
      </div>

      <ConfirmSheet
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        title="Apagar pesagem?"
        message={toDelete ? `${fmt2(toDelete.weight_kg)} kg em ${formatShortDate(toDelete.measured_on)}` : ''}
        confirmLabel="Apagar"
        danger
        onConfirm={() => toDelete && del.mutate(toDelete.id)}
      />
    </div>
  )
}

function RuleCard({
  rule, direction, kcalTarget, onApply, applying,
}: { rule: ReturnType<typeof weightRule>; direction: WeightDirection; kcalTarget: number; onApply: (kcal: number) => void; applying: boolean }) {
  const ruleText = {
    ganho: 'Se o peso não subir pelo menos 0,25 kg, sugere +200 kcal na meta',
    perda: 'Se o peso não cair pelo menos 0,4 kg, sugere −150 kcal (e o contrário se cair rápido demais)',
    manter: 'Se o peso sair da faixa de ±1 kg, sugere um ajuste de 150 kcal',
  }[direction]
  switch (rule.kind) {
    case 'no_data':
      return (
        <div className="callout info">
          <Hourglass />
          <span className="small">
            A cada 2 semanas o app compara seu peso. {ruleText} (hoje: <b>{fmt0(kcalTarget)} kcal</b>).
          </span>
        </div>
      )
    case 'waiting':
      return (
        <div className="callout info">
          <Hourglass />
          <span className="small">
            Comparando a partir de {formatShortDate(rule.baseline.measured_on)}. Faltam <b>{rule.daysLeft} dias</b> para a próxima avaliação da meta.
          </span>
        </div>
      )
    case 'on_track':
      return (
        <div className="callout accent">
          <CheckCircle2 />
          <span className="small">
            <b>No caminho certo:</b> {signed(rule.gainKg)} kg desde {formatShortDate(rule.from.measured_on)}. Mantenha {fmt0(kcalTarget)} kcal.
          </span>
        </div>
      )
    case 'suggest_change':
      return (
        <div className="callout warn" style={{ flexDirection: 'column' }}>
          <div className="row" style={{ alignItems: 'flex-start' }}>
            <Sparkles />
            <span className="small">
              Desde {formatShortDate(rule.from.measured_on)} seu peso variou <b>{signed(rule.gainKg)} kg</b>: {rule.reason}.
              Sugestão: <b>{fmt0(kcalTarget)} → {fmt0(rule.suggestedKcal)} kcal</b>.
            </span>
          </div>
          <button className="btn btn-primary btn-block" onClick={() => onApply(rule.suggestedKcal)} disabled={applying}>
            Aplicar {fmt0(rule.suggestedKcal)} kcal
          </button>
        </div>
      )
  }
}

function signed(n: number): string {
  const v = Math.round(n * 100) / 100
  return `${v > 0 ? '+' : v < 0 ? '−' : ''}${fmt2(Math.abs(v))}`
}
