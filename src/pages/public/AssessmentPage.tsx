import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Check, CornerUpLeft, Send } from 'lucide-react'
import { STEPS, answerLabel, applyAnswer, visibleSteps, type Draft, type Step } from '../../lib/assessment/questions'
import { parseDecimal } from '../../lib/format'
import { ResultView } from './ResultView'
import './public.css'

const STORE = 'north.assessment.v1'

interface Entry { id: string; value: unknown }

function load(): Entry[] {
  try {
    const raw = localStorage.getItem(STORE)
    const parsed = raw ? (JSON.parse(raw) as Entry[]) : []
    return Array.isArray(parsed) ? parsed.filter((e) => STEPS.some((s) => s.id === e.id)) : []
  } catch {
    return []
  }
}

export function clearAssessment() {
  try { localStorage.removeItem(STORE) } catch { /* ignore */ }
}

function fold(history: Entry[]): Draft {
  return history.reduce<Draft>((a, e) => {
    const step = STEPS.find((s) => s.id === e.id)
    return step ? applyAnswer(a, step, e.value) : a
  }, {})
}

const reducedMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

export function AssessmentPage() {
  const [history, setHistory] = useState<Entry[]>(load)
  const answers = useMemo(() => fold(history), [history])
  const steps = visibleSteps(answers)
  const answeredIds = new Set(history.map((h) => h.id))
  const current = steps.find((s) => !answeredIds.has(s.id)) ?? null
  const done = current === null
  const [phase, setPhase] = useState<'chat' | 'analyzing' | 'result'>(done && history.length ? 'result' : 'chat')
  const [revealed, setRevealed] = useState(0)
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    try { localStorage.setItem(STORE, JSON.stringify(history)) } catch { /* ignore */ }
  }, [history])

  // A assistente "digita" as mensagens da pergunta atual, uma de cada vez
  const currentMsgs = current ? current.bot(answers) : []
  useEffect(() => {
    if (!current) return
    setRevealed(reducedMotion ? currentMsgs.length : 0)
    if (reducedMotion) return
    const timers: number[] = []
    let t = 350
    currentMsgs.forEach((m, i) => {
      t += Math.min(1100, 380 + m.length * 9)
      timers.push(window.setTimeout(() => setRevealed(i + 1), t))
    })
    return () => timers.forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.id])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'end' })
  }, [revealed, history.length, phase])

  useEffect(() => {
    if (done && phase === 'chat' && history.length) setPhase('analyzing')
  }, [done, phase, history.length])

  useEffect(() => {
    if (phase !== 'analyzing') return
    const t = window.setTimeout(() => setPhase('result'), reducedMotion ? 0 : 2800)
    return () => clearTimeout(t)
  }, [phase])

  const answer = (value: unknown) => {
    if (!current) return
    setHistory((h) => [...h, { id: current.id, value }])
  }
  const undo = () => {
    setPhase('chat')
    setHistory((h) => h.slice(0, -1))
  }
  const restart = () => {
    clearAssessment()
    setPhase('chat')
    setHistory([])
  }

  if (phase === 'result') return <ResultView draft={answers} onRestart={restart} onEdit={undo} />

  const progress = Math.round((history.length / Math.max(1, steps.length)) * 100)
  const ready = revealed >= currentMsgs.length

  return (
    <div className="chat">
      <header className="chat-head">
        <Link to="/" className="icon-btn" aria-label="Voltar ao início"><ArrowLeft /></Link>
        <div className="chat-avatar" aria-hidden="true">N</div>
        <div className="grow">
          <div className="bold">Nora · Avaliação North</div>
          <div className="tiny muted">{phase === 'analyzing' ? 'montando seu plano…' : ready ? 'online' : 'digitando…'}</div>
        </div>
        {history.length > 0 && phase === 'chat' && (
          <button className="icon-btn" onClick={undo} aria-label="Voltar uma pergunta" title="Voltar uma pergunta"><CornerUpLeft /></button>
        )}
      </header>
      <div className="chat-progress" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
        <div style={{ width: `${phase === 'analyzing' ? 100 : progress}%` }} />
      </div>

      <main className="chat-body">
        <div className="chat-day">Avaliação gratuita · leva ~3 min</div>
        {history.map((h) => {
          const step = STEPS.find((s) => s.id === h.id)!
          // Mensagens são recalculadas com as respostas daquele momento
          const before = fold(history.slice(0, history.indexOf(h)))
          return (
            <div key={h.id} className="chat-turn">
              {step.bot(before).map((m, i) => <Bubble key={i} who="bot">{m}</Bubble>)}
              <Bubble who="me">{answerLabel(step, h.value)}</Bubble>
            </div>
          )
        })}

        {current && phase === 'chat' && (
          <div className="chat-turn">
            {currentMsgs.slice(0, revealed).map((m, i) => <Bubble key={i} who="bot">{m}</Bubble>)}
            {!ready && <Typing />}
            {ready && current.why && <p className="chat-why">{current.why}</p>}
          </div>
        )}

        {phase === 'analyzing' && <Analyzing name={answers.name ?? ''} />}
        <div ref={endRef} />
      </main>

      {current && phase === 'chat' && (
        <footer className={`chat-dock ${ready ? 'show' : ''}`} aria-hidden={!ready}>
          <Input key={current.id} step={current} draft={answers} onAnswer={answer} disabled={!ready} />
        </footer>
      )}
    </div>
  )
}

function Bubble({ who, children }: { who: 'bot' | 'me'; children: React.ReactNode }) {
  return <div className={`bubble ${who}`}>{children}</div>
}

function Typing() {
  return (
    <div className="bubble bot typing" aria-label="digitando">
      <span /><span /><span />
    </div>
  )
}

function Analyzing({ name }: { name: string }) {
  const items = ['Calculando seu gasto calórico', 'Escolhendo a divisão de treino', 'Selecionando exercícios para você', 'Definindo metas de proteína e água']
  const [n, setN] = useState(reducedMotion ? items.length : 0)
  useEffect(() => {
    if (reducedMotion) return
    const timers = items.map((_, i) => window.setTimeout(() => setN(i + 1), 500 + i * 520))
    return () => timers.forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <div className="chat-turn">
      <Bubble who="bot">Perfeito{name ? `, ${name.split(' ')[0]}` : ''}! Tenho tudo o que preciso. Montando seu plano…</Bubble>
      <div className="analyzing">
        {items.map((t, i) => (
          <div key={t} className={`analyzing-item ${i < n ? 'on' : ''}`}>
            <span className="dot">{i < n ? <Check size={14} strokeWidth={3} /> : null}</span>{t}
          </div>
        ))}
      </div>
    </div>
  )
}

function Input({ step, draft, onAnswer, disabled }: { step: Step; draft: Draft; onAnswer: (v: unknown) => void; disabled: boolean }) {
  const [text, setText] = useState('')
  const [picked, setPicked] = useState<string[]>([])
  const [error, setError] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!disabled && (step.kind === 'text' || step.kind === 'number')) inputRef.current?.focus({ preventScroll: true })
  }, [disabled, step.kind])

  if (step.kind === 'choice') {
    return (
      <div className="quick-replies">
        {step.options.map((o) => (
          <button key={String(o.value)} className="quick" disabled={disabled} onClick={() => onAnswer(o.value)}>
            <span>{o.label}</span>
            {o.hint && <small>{o.hint}</small>}
          </button>
        ))}
      </div>
    )
  }

  if (step.kind === 'yesno') {
    return (
      <div className="quick-replies two">
        <button className="quick" disabled={disabled} onClick={() => onAnswer(false)}>Não</button>
        <button className="quick" disabled={disabled} onClick={() => onAnswer(true)}>Sim</button>
      </div>
    )
  }

  if (step.kind === 'multi') {
    const toggle = (v: string) => {
      setError('')
      setPicked((p) => {
        if (v === step.exclusive) return p.includes(v) ? [] : [v]
        const without = p.filter((x) => x !== step.exclusive)
        if (without.includes(v)) return without.filter((x) => x !== v)
        if (step.max && without.length >= step.max) return [...without.slice(1), v]
        return [...without, v]
      })
    }
    const submit = () => {
      if (step.min && picked.filter((p) => p !== step.exclusive).length < step.min) { setError('Escolha pelo menos uma opção'); return }
      if (!step.min && picked.length === 0 && step.exclusive) { onAnswer([]); return }
      onAnswer(picked)
    }
    return (
      <div className="stack-sm">
        <div className="multi-replies">
          {step.options.map((o) => (
            <button key={String(o.value)} className={`chip ${picked.includes(String(o.value)) ? 'active' : ''}`} disabled={disabled} onClick={() => toggle(String(o.value))}>
              {o.label}
            </button>
          ))}
        </div>
        {error && <p className="tiny" style={{ color: 'var(--danger)' }}>{error}</p>}
        <button className="btn btn-primary btn-block" disabled={disabled} onClick={submit}>Continuar</button>
      </div>
    )
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (step.kind === 'text') {
      const v = text.trim()
      if (!v && !step.optional) { setError('Escreva sua resposta'); return }
      onAnswer(v || null)
      return
    }
    const n = parseDecimal(text)
    if (n === null) {
      if (step.optional && !text.trim()) { onAnswer(null); return }
      setError('Digite só o número')
      return
    }
    if (n < step.min || n > step.max) { setError(`Use um valor entre ${step.min} e ${step.max} ${step.unit}`); return }
    if (step.key === 'height_cm' && n < 3) { setError('Informe em centímetros, ex.: 175'); return }
    onAnswer(step.decimals ? Math.round(n * 10) / 10 : Math.round(n))
  }

  return (
    <form className="stack-sm" onSubmit={submit}>
      <div className="composer">
        <input
          ref={inputRef}
          className="composer-input"
          value={text}
          onChange={(e) => { setText(e.target.value); setError('') }}
          placeholder={step.placeholder}
          inputMode={step.kind === 'number' ? (step.decimals ? 'decimal' : 'numeric') : 'text'}
          autoComplete={step.kind === 'text' && step.key === 'name' ? 'given-name' : 'off'}
          maxLength={step.kind === 'text' ? step.maxLength : 6}
          disabled={disabled}
          aria-label={step.placeholder}
        />
        {step.kind === 'number' && <span className="composer-unit">{step.unit}</span>}
        <button className="composer-send" disabled={disabled} aria-label="Enviar"><Send size={18} /></button>
      </div>
      {error && <p className="tiny" style={{ color: 'var(--danger)', paddingLeft: 6 }}>{error}</p>}
      {step.optional && (
        <button type="button" className="btn btn-ghost btn-sm" style={{ alignSelf: 'center' }} disabled={disabled} onClick={() => onAnswer(null)}>
          Pular
        </button>
      )}
      {step.kind === 'number' && step.key === 'target_weight_kg' && draft.weight_kg && (
        <p className="tiny faint center">Seu peso atual: {String(draft.weight_kg).replace('.', ',')} kg</p>
      )}
    </form>
  )
}
