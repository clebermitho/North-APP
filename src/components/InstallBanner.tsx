import { useEffect, useState } from 'react'
import { Download, Share, X } from 'lucide-react'
import { canPromptInstall, isIOS, isStandalone, onInstallChange, promptInstall } from '../lib/install'
import { Sheet } from './ui'

const KEY = 'north.installDismissed'

/** Convite discreto para instalar o app na tela inicial. Some se já estiver instalado ou se a pessoa dispensar. */
export function InstallBanner() {
  const [, force] = useState(0)
  const [dismissed, setDismissed] = useState(() => {
    try { return localStorage.getItem(KEY) === '1' } catch { return false }
  })
  const [help, setHelp] = useState(false)

  useEffect(() => onInstallChange(() => force((n) => n + 1)), [])

  if (dismissed || isStandalone()) return null

  const dismiss = () => {
    setDismissed(true)
    try { localStorage.setItem(KEY, '1') } catch { /* ignore */ }
  }
  const install = async () => {
    if (canPromptInstall()) {
      if (await promptInstall()) dismiss()
    } else setHelp(true)
  }

  return (
    <>
      <div className="callout accent" style={{ alignItems: 'center' }}>
        <Download />
        <span className="grow small"><b>Instale o North</b> na tela inicial: abre mais rápido e funciona como app.</span>
        <button className="btn btn-primary btn-sm" onClick={install}>Instalar</button>
        <button className="icon-btn" style={{ width: 32, height: 32 }} onClick={dismiss} aria-label="Dispensar"><X size={18} /></button>
      </div>
      <Sheet open={help} onClose={() => setHelp(false)} title="Instalar o North">
        <div className="stack">
          {isIOS() ? (
            <ol className="stack-sm small" style={{ paddingLeft: 18, margin: 0 }}>
              <li>Abra este site no <b>Safari</b>.</li>
              <li>Toque em <b>Compartilhar</b> <Share size={14} style={{ verticalAlign: -2 }} /> na barra de baixo.</li>
              <li>Escolha <b>Adicionar à Tela de Início</b> e confirme.</li>
            </ol>
          ) : (
            <ol className="stack-sm small" style={{ paddingLeft: 18, margin: 0 }}>
              <li>Abra este site no <b>Chrome</b>.</li>
              <li>Toque no menu <b>⋮</b> no canto superior.</li>
              <li>Escolha <b>Instalar app</b> (ou “Adicionar à tela inicial”).</li>
            </ol>
          )}
          <button className="btn btn-block" onClick={() => setHelp(false)}>Entendi</button>
        </div>
      </Sheet>
    </>
  )
}
