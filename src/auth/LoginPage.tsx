import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { BrandMark } from '../components/AppShell'
import { useAuth } from './AuthProvider'

type Mode = 'login' | 'forgot'

export function LoginPage() {
  const [mode, setMode] = useState<Mode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ kind: 'error' | 'info'; text: string } | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setMessage(null)
    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin })
        if (error) throw error
        setMessage({ kind: 'info', text: 'Se existir uma conta com esse e-mail, enviamos um link para criar uma nova senha.' })
      }
    } catch (err) {
      setMessage({ kind: 'error', text: translate(err instanceof Error ? err.message : String(err)) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth-wrap">
      <Link to="/" className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start', marginLeft: -12, marginBottom: 16 }}>
        <ArrowLeft size={16} /> Início
      </Link>
      <div className="brand">
        <div className="brand-mark"><BrandMark /></div>
        <div>
          <h1 style={{ fontSize: 26, fontWeight: 650, letterSpacing: '-0.02em' }}>{mode === 'login' ? 'Entrar no North' : 'Recuperar senha'}</h1>
          <p className="muted small">{mode === 'login' ? 'Seu treino e sua dieta te esperando.' : 'Enviaremos um link para o seu e-mail.'}</p>
        </div>
      </div>

      <form className="stack" onSubmit={submit}>
        <label className="field">
          <span>E-mail</span>
          <input id="login-email" className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        </label>
        {mode === 'login' && (
          <label className="field">
            <span>Senha</span>
            <input id="login-password" className="input" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
          </label>
        )}

        {message && <div className={`callout ${message.kind === 'error' ? 'warn' : 'accent'}`}><span className="small">{message.text}</span></div>}

        <button className="btn btn-primary btn-lg btn-block" disabled={busy}>
          {busy ? 'Aguarde…' : mode === 'login' ? 'Entrar' : 'Enviar link'}
        </button>
        <button type="button" className="btn btn-ghost btn-block" onClick={() => { setMode(mode === 'login' ? 'forgot' : 'login'); setMessage(null) }}>
          {mode === 'login' ? 'Esqueci minha senha' : 'Voltar para o login'}
        </button>
      </form>

      <div className="card" style={{ marginTop: 24, textAlign: 'center' }}>
        <p className="small muted">Ainda não tem conta?</p>
        <Link to="/avaliacao" className="btn btn-soft btn-block" style={{ marginTop: 10 }}>Fazer a avaliação gratuita</Link>
      </div>
    </div>
  )
}

/** Depois de tocar no link do e-mail de recuperação. */
export function NewPasswordPage() {
  const { endRecovery } = useAuth()
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    const { error: err } = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (err) { setError(translate(err.message)); return }
    endRecovery()
  }

  return (
    <div className="auth-wrap">
      <div className="brand">
        <div className="brand-mark"><BrandMark /></div>
        <div>
          <h1 style={{ fontSize: 26, fontWeight: 650 }}>Nova senha</h1>
          <p className="muted small">Escolha uma senha nova para a sua conta.</p>
        </div>
      </div>
      <form className="stack" onSubmit={submit}>
        <label className="field">
          <span>Nova senha</span>
          <input id="new-password" className="input" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
        </label>
        {error && <div className="callout warn"><span className="small">{error}</span></div>}
        <button className="btn btn-primary btn-lg btn-block" disabled={busy}>Salvar e entrar</button>
      </form>
    </div>
  )
}

function translate(msg: string): string {
  if (/invalid login credentials/i.test(msg)) return 'E-mail ou senha incorretos.'
  if (/email not confirmed/i.test(msg)) return 'Confirme seu e-mail pelo link que enviamos antes de entrar.'
  if (/password should be at least/i.test(msg)) return 'A senha precisa ter pelo menos 6 caracteres.'
  if (/same.*password|different from the old/i.test(msg)) return 'Use uma senha diferente da anterior.'
  if (/rate limit|too many/i.test(msg)) return 'Muitas tentativas seguidas. Espere um minuto e tente de novo.'
  return msg
}
