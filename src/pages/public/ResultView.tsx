import { useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle, CalendarDays, CheckCircle2, ChevronDown, Droplet, Dumbbell, Flame, MailCheck, RotateCcw, Sparkles, Utensils, Wheat,
} from 'lucide-react'
import { buildPlan } from '../../lib/assessment/plan'
import { finalize, type Draft } from '../../lib/assessment/questions'
import type { Plan } from '../../lib/assessment/types'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../auth/AuthProvider'
import { todayISO } from '../../lib/dates'
import { fmt0, fmt1, fmtDuration, fmtMinutes } from '../../lib/format'
import { ConfirmSheet } from '../../components/ui'
import { BrandMark } from '../../components/AppShell'
import { clearAssessment } from './AssessmentPage'

export function ResultView({ draft, onRestart, onEdit }: { draft: Draft; onRestart: () => void; onEdit: () => void }) {
  const answers = useMemo(() => finalize(draft), [draft])
  const plan = useMemo(() => buildPlan(answers, todayISO()), [answers])
  const { session } = useAuth()
  const m = plan.metrics

  return (
    <div className="result">
      <header className="result-hero">
        <Link to="/" className="brand-inline"><span className="brand-dot"><BrandMark /></span>North</Link>
        <p className="eyebrow">Seu plano está pronto</p>
        <h1>{plan.profile.display_name}, aqui está o seu ponto de partida.</h1>
        <p className="muted">{plan.split.name} · {plan.split.days}x por semana · {m.expected_change}</p>
      </header>

      <div className="result-body">
        {plan.health.cautions.length > 0 && (
          <div className={`callout ${plan.health.needs_clearance ? 'warn' : 'info'}`}>
            <AlertTriangle />
            <div className="stack-sm">
              <b>{plan.health.needs_clearance ? 'Antes de começar, fale com um médico' : 'Cuidados para o seu caso'}</b>
              {plan.health.cautions.map((c) => <span key={c} className="small">{c}</span>)}
            </div>
          </div>
        )}

        <section className="metric-grid">
          <Metric icon={<Flame />} label="Calorias por dia" value={`${fmt0(m.kcal_target)} kcal`} sub={m.kcal_strategy} tone="accent" />
          <Metric icon={<Wheat />} label="Proteína" value={`${fmt0(m.protein_g)} g`} sub={`${fmt1(m.protein_per_kg)} g por kg`} tone="protein" />
          <Metric icon={<Droplet />} label="Água" value={`${fmt1(m.water_ml / 1000)} L`} sub="ao longo do dia" tone="water" />
          <Metric icon={<Utensils />} label="Refeições" value={`${m.meals} por dia`} sub={`a cada ~${fmtMinutes(plan.profile.meal_interval_min)}`} />
        </section>
        <p className="tiny faint" style={{ margin: '-4px 4px 0' }}>
          IMC {fmt1(m.bmi)} ({m.bmi_label}) · metabolismo basal ~{fmt0(m.bmr)} kcal · gasto diário estimado ~{fmt0(m.tdee)} kcal.
          O app reavalia a cada 2 semanas pelo seu peso e ajusta as calorias.
        </p>

        <section className="stack">
          <h2 className="result-h2"><Dumbbell size={20} /> Seu treino</h2>
          <p className="muted small">{plan.split.description} Os treinos seguem uma fila: perdeu um dia, faz o próximo da fila no dia seguinte, sem compensar.</p>
          {plan.templates.map((t, i) => <TemplateCard key={t.short_name} t={t} open={i === 0} />)}
        </section>

        <section className="stack">
          <h2 className="result-h2"><Sparkles size={20} /> O que personalizei para você</h2>
          <ul className="check-list">
            {plan.highlights.map((h) => <li key={h}><CheckCircle2 size={18} /> <span>{h}</span></li>)}
          </ul>
        </section>

        {session ? <ApplyCard plan={plan} answers={answers} /> : <SignupCard plan={plan} answers={answers} />}

        <div className="row wrap" style={{ justifyContent: 'center', gap: 8 }}>
          <button className="btn btn-ghost btn-sm" onClick={onEdit}><CalendarDays size={16} /> Mudar a última resposta</button>
          <button className="btn btn-ghost btn-sm" onClick={onRestart}><RotateCcw size={16} /> Refazer avaliação</button>
        </div>

        <p className="tiny faint center" style={{ maxWidth: 520, margin: '0 auto' }}>
          Este plano é gerado a partir das suas respostas e serve como orientação geral. Ele não substitui consulta médica,
          nutricional ou o acompanhamento de um profissional de educação física.
        </p>
      </div>
    </div>
  )
}

function Metric({ icon, label, value, sub, tone }: { icon: React.ReactNode; label: string; value: string; sub: string; tone?: 'accent' | 'protein' | 'water' }) {
  return (
    <div className={`metric-card ${tone ?? ''}`}>
      <div className="metric-icon">{icon}</div>
      <div className="tiny muted">{label}</div>
      <div className="metric-value">{value}</div>
      <div className="tiny faint">{sub}</div>
    </div>
  )
}

function TemplateCard({ t, open }: { t: Plan['templates'][number]; open: boolean }) {
  const [isOpen, setOpen] = useState(open)
  const sets = t.exercises.reduce((a, e) => a + e.sets, 0)
  return (
    <div className="card flush">
      <button className="list-item" onClick={() => setOpen((o) => !o)} aria-expanded={isOpen}>
        <div className="avatar accent">{t.short_name}</div>
        <div className="grow">
          <div className="title">{t.name}</div>
          <div className="meta">{t.focus} · {t.exercises.length} exercícios · {sets} séries</div>
        </div>
        <ChevronDown size={18} className="faint" style={{ transform: isOpen ? 'rotate(180deg)' : 'none', transition: 'transform .2s' }} />
      </button>
      {isOpen && (
        <div className="list" style={{ borderTop: '1px solid var(--border)' }}>
          {t.exercises.map((e) => (
            <div key={e.name} className="list-item" style={{ minHeight: 48 }}>
              <div className="grow">
                <div className="small bold">{e.name}</div>
                {e.notes && <div className="tiny faint">{e.notes}</div>}
              </div>
              <div className="num small" style={{ textAlign: 'right' }}>
                <div className="bold">{e.sets} × {e.reps_min}–{e.reps_max}</div>
                <div className="tiny faint">descanso {fmtDuration(e.rest_seconds)}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ------------------------------------------------------------ cadastro (vincula a avaliação à conta)

function SignupCard({ plan, answers }: { plan: Plan; answers: ReturnType<typeof finalize> }) {
  const navigate = useNavigate()
  const [name, setName] = useState(answers.name ?? '')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [terms, setTerms] = useState(false)
  const [health, setHealth] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [sentTo, setSentTo] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!terms || !health) { setError('Para criar a conta, marque as duas autorizações.'); return }
    setBusy(true)
    setError('')
    const finalPlan: Plan = { ...plan, profile: { ...plan.profile, display_name: name.trim() || plan.profile.display_name } }
    const { data, error: err } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: window.location.origin,
        data: {
          display_name: finalPlan.profile.display_name,
          plan: finalPlan,
          answers,
          health_consent_at: new Date().toISOString(),
        },
      },
    })
    setBusy(false)
    if (err) { setError(translate(err.message)); return }
    clearAssessment()
    if (data.session) navigate('/', { replace: true })
    else setSentTo(email)
  }

  if (sentTo) {
    return (
      <section className="signup-card center">
        <MailCheck size={36} style={{ color: 'var(--accent)', margin: '0 auto' }} />
        <h2 className="result-h2" style={{ justifyContent: 'center' }}>Confirme seu e-mail</h2>
        <p className="muted">
          Enviamos um link para <b style={{ color: 'var(--text)' }}>{sentTo}</b>. Toque nele para ativar a conta.
          Seu plano já está salvo e vai estar lá quando você entrar.
        </p>
        <Link to="/entrar" className="btn btn-primary btn-lg btn-block">Já confirmei, entrar</Link>
        <p className="tiny faint">Não chegou? Confira o spam ou a aba Promoções.</p>
      </section>
    )
  }

  return (
    <section className="signup-card">
      <div>
        <p className="eyebrow">Último passo</p>
        <h2 className="result-h2">Crie sua conta e leve o plano no celular</h2>
        <p className="muted small">
          O app acompanha cada treino, sugere quando subir a carga, registra suas refeições em 1 toque e ajusta as calorias
          pelo seu peso. É grátis.
        </p>
      </div>
      <form className="stack" onSubmit={submit}>
        <label className="field"><span>Nome</span><input id="su-name" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" /></label>
        <label className="field"><span>E-mail</span><input id="su-email" className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
        <label className="field">
          <span>Senha</span>
          <input id="su-password" className="input" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
          <span className="hint">Mínimo de 6 caracteres.</span>
        </label>
        <label className="consent">
          <input id="su-terms" type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} />
          <span>Li e aceito os <Link to="/privacidade" target="_blank">termos de uso e a política de privacidade</Link>.</span>
        </label>
        <label className="consent highlight">
          <input id="su-health" type="checkbox" checked={health} onChange={(e) => setHealth(e.target.checked)} />
          <span>
            <b>Autorizo o North a guardar meus dados de saúde</b> (respostas da triagem, peso e medidas) para montar e ajustar meu plano.
            Não compartilhamos com ninguém, e posso excluir tudo quando quiser em Ajustes.
          </span>
        </label>
        {error && <div className="callout warn"><span className="small">{error}</span></div>}
        <button className="btn btn-primary btn-lg btn-block" disabled={busy}>{busy ? 'Criando conta…' : 'Criar conta e receber meu plano'}</button>
        <p className="tiny faint center">Já tem conta? <Link to="/entrar" style={{ color: 'var(--accent)' }}>Entrar</Link></p>
      </form>
    </section>
  )
}

function ApplyCard({ plan, answers }: { plan: Plan; answers: ReturnType<typeof finalize> }) {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function apply() {
    setBusy(true)
    const { error: err } = await supabase.rpc('apply_my_plan', { p_plan: plan, p_answers: answers })
    setBusy(false)
    if (err) { setError(err.message); return }
    clearAssessment()
    await qc.invalidateQueries()
    navigate('/', { replace: true })
  }

  return (
    <section className="signup-card">
      <h2 className="result-h2">Usar este plano no meu app</h2>
      <p className="muted small">
        Seus treinos atuais serão substituídos por estes e as metas de calorias, proteína e água serão atualizadas.
        Seu histórico de treinos, refeições e pesagens continua salvo.
      </p>
      {error && <div className="callout warn"><span className="small">{error}</span></div>}
      <button className="btn btn-primary btn-lg btn-block" onClick={() => setConfirm(true)} disabled={busy}>{busy ? 'Aplicando…' : 'Aplicar plano'}</button>
      <ConfirmSheet
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Trocar pelo novo plano?"
        message="A fila de treinos atual será substituída e a contagem do programa recomeça no próximo treino."
        confirmLabel="Aplicar"
        onConfirm={apply}
      />
    </section>
  )
}

function translate(msg: string): string {
  if (/already registered|already been registered/i.test(msg)) return 'Esse e-mail já tem conta. Entre com ele e refaça a avaliação por Ajustes.'
  if (/password should be at least/i.test(msg)) return 'A senha precisa ter pelo menos 6 caracteres.'
  if (/signups not allowed|signup.*disabled/i.test(msg)) return 'Os cadastros estão fechados no momento.'
  if (/invalid.*email/i.test(msg)) return 'Esse e-mail parece inválido.'
  if (/rate limit|too many/i.test(msg)) return 'Muitas tentativas seguidas. Espere um minuto e tente de novo.'
  return msg
}
