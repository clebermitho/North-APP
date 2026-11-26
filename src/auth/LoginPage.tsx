import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { BrandMark } from '../components/AppShell'

type Mode = 'login' | 'signup'

export function LoginPage() {
  const [mode, setMode] = useState<Mode>('login')
  const [name, setName] = useState('')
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
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { display_name: name.trim() || undefined }, emailRedirectTo: window.location.origin },
        })
        if (error) throw error
        if (!data.session) {
          setMessage({ kind: 'info', text: 'Conta criada! Confirme pelo link enviado ao seu e-mail e depois entre.' })
          setMode('login')
        }
      }
    } catch (err) {
      setMessage({ kind: 'error', text: translate(err instanceof Error ? err.message : String(err)) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth-wrap">
      <div className="brand">
        <div className="brand-mark"><BrandMark /></div>
        <div>
          <h1 style={{ fontSize: 26, fontWeight: 780, letterSpacing: '-0.02em' }}>North</h1>
          <p className="muted small">Treino, dieta e constância.</p>
        </div>
      </div>

      <form className="stack" onSubmit={submit}>
        {mode === 'signup' && (
          <label className="field">
            <span>Como quer ser chamado</span>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Cleber" autoComplete="given-name" />
          </label>
        )}
        <label className="field">
          <span>E-mail</span>
          <input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        </label>
        <label className="field">
          <span>Senha</span>
          <input
            className="input" type="password" required minLength={6} value={password}
            onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          />
        </label>

        {message && <div className={`callout ${message.kind === 'error' ? 'warn' : 'accent'}`}><span>{message.text}</span></div>}

        <button className="btn btn-primary btn-lg btn-block" disabled={busy}>
          {busy ? 'Aguarde…' : mode === 'login' ? 'Entrar' : 'Criar conta'}
        </button>
        <button
          type="button" className="btn btn-ghost btn-block"
          onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setMessage(null) }}
        >
          {mode === 'login' ? 'Primeiro acesso? Criar conta' : 'Já tenho conta'}
        </button>
      </form>
    </div>
  )
}

function translate(msg: string): string {
  if (/invalid login credentials/i.test(msg)) return 'E-mail ou senha incorretos.'
  if (/email not confirmed/i.test(msg)) return 'Confirme seu e-mail pelo link que enviamos antes de entrar.'
  if (/already registered/i.test(msg)) return 'Esse e-mail já tem conta. Use “Já tenho conta”.'
  if (/password should be at least/i.test(msg)) return 'A senha precisa ter pelo menos 6 caracteres.'
  if (/signups not allowed/i.test(msg)) return 'Novos cadastros estão desativados.'
  return msg
}
