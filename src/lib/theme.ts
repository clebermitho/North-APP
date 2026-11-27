export type ThemePref = 'auto' | 'dark' | 'light'

const KEY = 'north.theme'
const COLORS = { dark: '#17161b', light: '#f4f3f8' }

export function getThemePref(): ThemePref {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'dark' || v === 'light' ? v : 'auto'
  } catch {
    return 'auto'
  }
}

export function resolvedTheme(pref: ThemePref = getThemePref()): 'dark' | 'light' {
  if (pref !== 'auto') return pref
  return window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
}

/** Aplica a preferência no <html> e na cor da barra do sistema (PWA). */
export function applyTheme(pref: ThemePref = getThemePref()) {
  const root = document.documentElement
  if (pref === 'auto') root.removeAttribute('data-theme')
  else root.setAttribute('data-theme', pref)
  const meta = document.querySelector('meta[name="theme-color"]')
  meta?.setAttribute('content', COLORS[resolvedTheme(pref)])
}

export function setThemePref(pref: ThemePref) {
  try {
    if (pref === 'auto') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, pref)
  } catch { /* sem armazenamento: vale só nesta sessão */ }
  applyTheme(pref)
}

/** Mantém a cor da barra certa quando o sistema troca de tema no modo automático. */
export function watchSystemTheme() {
  const mq = window.matchMedia?.('(prefers-color-scheme: light)')
  mq?.addEventListener?.('change', () => getThemePref() === 'auto' && applyTheme('auto'))
}
