import { useEffect, useState } from 'react'
import { ClipboardList, LogOut, Monitor, Moon, RotateCcw, Sun, Trash2 } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { getThemePref, setThemePref, type ThemePref } from '../lib/theme'
import { useProfile, useUpdateProfile } from '../hooks/useProfile'
import { useAuth } from '../auth/AuthProvider'
import { supabase } from '../lib/supabase'
import { ConfirmSheet, Skeleton, Stepper } from '../components/ui'
import { useToast } from '../components/Toast'
import { WEEKDAYS, formatLongDate, todayISO } from '../lib/dates'
import { adaptationPhase } from '../lib/logic/progression'
import type { Profile } from '../lib/types'

type Form = Pick<Profile, 'display_name' | 'kcal_target' | 'protein_target_g' | 'water_target_ml' | 'meal_interval_min' | 'adaptation_weeks' | 'weigh_in_weekday'>

export function SettingsPage() {
  const { session } = useAuth()
  const { data: profile } = useProfile()
  const update = useUpdateProfile()
  const toast = useToast()
  const [form, setForm] = useState<Form | null>(null)
  const [confirmRestart, setConfirmRestart] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [theme, setTheme] = useState<ThemePref>(getThemePref)
  const navigate = useNavigate()

  const deleteAccount = async () => {
    setDeleting(true)
    const { error } = await supabase.rpc('delete_my_account')
    if (error) { setDeleting(false); toast(error.message, { error: true }); return }
    await supabase.auth.signOut({ scope: 'local' })
    navigate('/', { replace: true })
  }

  useEffect(() => {
    if (profile) setForm({
      display_name: profile.display_name, kcal_target: profile.kcal_target, protein_target_g: profile.protein_target_g,
      water_target_ml: profile.water_target_ml, meal_interval_min: profile.meal_interval_min,
      adaptation_weeks: profile.adaptation_weeks, weigh_in_weekday: profile.weigh_in_weekday,
    })
  }, [profile])

  if (!form || !profile) return <div className="page"><Skeleton height={400} /></div>

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => (f ? { ...f, [k]: v } : f))
  const dirty = (Object.keys(form) as (keyof Form)[]).some((k) => form[k] !== profile[k])

  const save = () =>
    update.mutate(
      { ...form, display_name: form.display_name?.trim() || null },
      { onSuccess: () => toast('Ajustes salvos'), onError: (e) => toast(e.message, { error: true }) },
    )

  return (
    <div className="page">
      <header className="page-header"><h1>Ajustes</h1></header>

      <div className="stack">
        <p className="section-title">Perfil</p>
        <div className="card stack">
          <label className="field">
            <span>Nome</span>
            <input className="input" value={form.display_name ?? ''} onChange={(e) => set('display_name', e.target.value)} />
          </label>
          <p className="faint tiny">{session?.user.email}</p>
        </div>

        <p className="section-title">Metas diárias</p>
        <div className="card stack">
          <div className="grid-2">
            <div className="field"><span>Calorias (kcal)</span><Stepper value={form.kcal_target} onChange={(v) => set('kcal_target', v)} step={50} min={1000} max={8000} ariaLabel="Calorias" /></div>
            <div className="field"><span>Proteína (g)</span><Stepper value={form.protein_target_g} onChange={(v) => set('protein_target_g', v)} step={5} min={20} max={500} ariaLabel="Proteína" /></div>
            <div className="field"><span>Água (ml)</span><Stepper value={form.water_target_ml} onChange={(v) => set('water_target_ml', v)} step={250} min={500} max={10000} ariaLabel="Água" /></div>
            <div className="field"><span>Refeição a cada (min)</span><Stepper value={form.meal_interval_min} onChange={(v) => set('meal_interval_min', v)} step={15} min={60} max={600} ariaLabel="Intervalo" /></div>
          </div>
        </div>

        <p className="section-title">Programa</p>
        <div className="card stack">
          <ProgramStart
            start={profile.program_start_date}
            weeks={profile.adaptation_weeks}
            onChangeDate={(d) => update.mutate({ program_start_date: d }, { onSuccess: () => toast('Data de início atualizada') })}
            onRestart={() => setConfirmRestart(true)}
          />
          <div className="field"><span>Semanas de adaptação</span><Stepper value={form.adaptation_weeks} onChange={(v) => set('adaptation_weeks', v)} min={0} max={12} ariaLabel="Semanas de adaptação" /></div>
          <label className="field">
            <span>Dia da pesagem</span>
            <select className="input" value={form.weigh_in_weekday} onChange={(e) => set('weigh_in_weekday', Number(e.target.value))}>
              {WEEKDAYS.map((d, i) => <option key={d} value={i} style={{ textTransform: 'capitalize' }}>{d}</option>)}
            </select>
          </label>
        </div>

        <button className="btn btn-primary btn-lg btn-block" onClick={save} disabled={!dirty || update.isPending}>
          {dirty ? 'Salvar ajustes' : 'Tudo salvo'}
        </button>

        <p className="section-title">Aparência</p>
        <div className="card stack-sm">
          <div className="grid-3">
            {([['auto', 'Automático', Monitor], ['dark', 'Escuro', Moon], ['light', 'Claro', Sun]] as const).map(([value, label, Icon]) => (
              <button
                key={value}
                className={`btn ${theme === value ? 'btn-soft' : ''}`}
                style={{ flexDirection: 'column', minHeight: 64, gap: 4, fontSize: 13 }}
                onClick={() => { setTheme(value); setThemePref(value) }}
                aria-pressed={theme === value}
              >
                <Icon size={18} />{label}
              </button>
            ))}
          </div>
          <p className="faint tiny">Automático segue o tema do seu celular.</p>
        </div>

        <p className="section-title">Plano</p>
        <div className="card stack-sm">
          <Link to="/avaliacao" className="btn btn-block"><ClipboardList /> Refazer avaliação</Link>
          <p className="faint tiny">Gera um plano novo com base nas suas respostas. Seu histórico continua salvo.</p>
        </div>

        <p className="section-title">Conta</p>
        <div className="card stack-sm">
          <button className="btn btn-block" onClick={() => supabase.auth.signOut()}><LogOut /> Sair</button>
          <button className="btn btn-ghost btn-block" style={{ color: 'var(--danger)' }} onClick={() => setConfirmDelete(true)} disabled={deleting}>
            <Trash2 /> Excluir minha conta
          </button>
          <Link to="/privacidade" className="faint tiny center">Termos e privacidade</Link>
        </div>
        <p className="faint tiny center">North · v{__APP_VERSION__}</p>
      </div>

      <ConfirmSheet
        open={confirmRestart}
        onClose={() => setConfirmRestart(false)}
        title="Recomeçar programa?"
        message="A contagem volta para o início: o próximo treino que você começar será o dia 1, com as semanas de adaptação. Seu histórico de treinos continua salvo."
        confirmLabel="Recomeçar"
        onConfirm={() => update.mutate({ program_start_date: null }, { onSuccess: () => toast('Programa zerado. Começa no próximo treino.') })}
      />

      <ConfirmSheet
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Excluir conta?"
        message="Isso apaga de forma definitiva sua conta e todos os dados: avaliações, treinos, refeições e pesagens. Não dá para desfazer."
        confirmLabel="Excluir tudo"
        danger
        onConfirm={deleteAccount}
      />
    </div>
  )
}

function ProgramStart({
  start, weeks, onChangeDate, onRestart,
}: { start: string | null; weeks: number; onChangeDate: (d: string) => void; onRestart: () => void }) {
  if (!start) {
    return (
      <div className="callout accent">
        <span className="small">
          <b>Ainda não começou.</b> O programa começa automaticamente no seu primeiro treino
          {weeks > 0 ? `, com ${weeks} semanas de adaptação` : ''}.
        </span>
      </div>
    )
  }
  const a = adaptationPhase(start, weeks, todayISO())
  return (
    <div className="stack-sm">
      <label className="field">
        <span>Início do programa</span>
        <input className="input" type="date" value={start} max={todayISO()} onChange={(e) => e.target.value && onChangeDate(e.target.value)} />
        <span className="hint">
          {a.active ? `Adaptação: semana ${a.week} de ${a.totalWeeks}` : `Começou em ${formatLongDate(start).toLowerCase()}`}
        </span>
      </label>
      <button type="button" className="btn btn-sm" style={{ alignSelf: 'flex-start' }} onClick={onRestart}>
        <RotateCcw /> Recomeçar programa
      </button>
    </div>
  )
}
