import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useReorder, useSaveTemplate, useTemplates } from '../../hooks/useWorkout'
import { ErrorBox, Sheet, Skeleton } from '../../components/ui'
import { useToast } from '../../components/Toast'

export function ProgramPage() {
  const navigate = useNavigate()
  const templates = useTemplates()
  const reorder = useReorder('workout_templates', 'queue_position')
  const [creating, setCreating] = useState(false)
  const list = templates.data ?? []

  const move = (idx: number, dir: -1 | 1) => {
    const ids = list.map((t) => t.id)
    const j = idx + dir
    if (j < 0 || j >= ids.length) return
    ;[ids[idx], ids[j]] = [ids[j], ids[idx]]
    reorder.mutate(ids)
  }

  return (
    <div className="page">
      <header className="page-header compact">
        <button className="icon-btn" onClick={() => navigate('/treino')} aria-label="Voltar"><ChevronLeft /></button>
        <h1>Programa</h1>
        <button className="icon-btn" onClick={() => setCreating(true)} aria-label="Novo treino"><Plus /></button>
      </header>

      <p className="muted small" style={{ marginBottom: 12 }}>
        Ordem da fila. Use as setas para reordenar; toque num treino para editar exercícios, séries, reps e descanso.
      </p>

      {templates.error ? <ErrorBox error={templates.error} /> : templates.isLoading ? <Skeleton height={240} /> : (
        <div className="card flush">
          <div className="list">
            {list.map((t, i) => (
              <div key={t.id} className="list-item" style={{ opacity: t.is_active ? 1 : 0.5 }}>
                <div className="stack-sm" style={{ gap: 0 }}>
                  <button className="icon-btn" style={{ height: 26 }} disabled={i === 0 || reorder.isPending} onClick={() => move(i, -1)} aria-label="Subir"><ArrowUp size={18} /></button>
                  <button className="icon-btn" style={{ height: 26 }} disabled={i === list.length - 1 || reorder.isPending} onClick={() => move(i, 1)} aria-label="Descer"><ArrowDown size={18} /></button>
                </div>
                <Link to={`/treino/programa/${t.id}`} className="row grow" style={{ minHeight: 52 }}>
                  <div className="avatar">{t.short_name}</div>
                  <div className="grow">
                    <div className="title">{t.name}</div>
                    <div className="meta">
                      {t.template_exercises.length} exercícios · {t.template_exercises.reduce((a, e) => a + e.target_sets, 0)} séries
                      {!t.is_active && ' · fora da fila'}
                    </div>
                  </div>
                  <ChevronRight className="chev" size={18} />
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}

      <NewTemplateSheet open={creating} onClose={() => setCreating(false)} nextPosition={(list.at(-1)?.queue_position ?? 0) + 1} />
    </div>
  )
}

function NewTemplateSheet({ open, onClose, nextPosition }: { open: boolean; onClose: () => void; nextPosition: number }) {
  const save = useSaveTemplate()
  const toast = useToast()
  const [name, setName] = useState('')
  const [short, setShort] = useState('')

  function submit(e: FormEvent) {
    e.preventDefault()
    save.mutate(
      { name: name.trim(), short_name: (short.trim() || name.trim().slice(0, 6)).slice(0, 12), queue_position: nextPosition },
      {
        onSuccess: () => { toast('Treino criado'); setName(''); setShort(''); onClose() },
        onError: (err) => toast(err.message, { error: true }),
      },
    )
  }

  return (
    <Sheet open={open} onClose={onClose} title="Novo treino">
      <form className="stack" onSubmit={submit}>
        <label className="field">
          <span>Nome</span>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Superior C" required autoFocus />
        </label>
        <label className="field">
          <span>Sigla (até 12 letras)</span>
          <input className="input" value={short} maxLength={12} onChange={(e) => setShort(e.target.value)} placeholder="Sup C" />
        </label>
        <button className="btn btn-primary btn-lg btn-block" disabled={save.isPending}>Criar</button>
      </form>
    </Sheet>
  )
}
