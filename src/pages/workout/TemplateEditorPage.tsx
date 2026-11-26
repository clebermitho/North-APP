import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react'
import {
  useDeleteTemplate, useDeleteTemplateExercise, useReorder, useSaveTemplate, useSaveTemplateExercise, useTemplates,
} from '../../hooks/useWorkout'
import { ConfirmSheet, Empty, Loading, Sheet, Stepper } from '../../components/ui'
import { ExercisePicker } from '../../components/ExercisePicker'
import { useToast } from '../../components/Toast'
import { MUSCLE_LABEL, REST_OPTIONS } from '../../lib/labels'
import { fmtDuration } from '../../lib/format'
import type { TemplateExercise } from '../../lib/types'

export function TemplateEditorPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const toast = useToast()
  const templates = useTemplates()
  const saveTemplate = useSaveTemplate()
  const delTemplate = useDeleteTemplate()
  const saveTE = useSaveTemplateExercise()
  const reorder = useReorder('template_exercises', 'position')
  const [picker, setPicker] = useState(false)
  const [editing, setEditing] = useState<TemplateExercise | null>(null)
  const [renaming, setRenaming] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const t = templates.data?.find((x) => x.id === id)
  if (templates.isLoading) return <Loading />
  if (!t) return <div className="page"><Empty title="Treino não encontrado" /></div>

  const items = t.template_exercises
  const move = (idx: number, dir: -1 | 1) => {
    const ids = items.map((x) => x.id)
    const j = idx + dir
    if (j < 0 || j >= ids.length) return
    ;[ids[idx], ids[j]] = [ids[j], ids[idx]]
    reorder.mutate(ids)
  }

  return (
    <div className="page">
      <header className="page-header compact">
        <button className="icon-btn" onClick={() => navigate('/treino/programa')} aria-label="Voltar"><ChevronLeft /></button>
        <div className="grow">
          <h1 className="ellipsis">{t.name}</h1>
          <p className="faint tiny">{t.short_name} · {items.length} exercícios</p>
        </div>
        <button className="icon-btn" onClick={() => setRenaming(true)} aria-label="Renomear"><Pencil /></button>
      </header>

      <div className="card tight" style={{ marginBottom: 12 }}>
        <label className="toggle">
          <span>
            <span className="bold small">Na fila</span>
            <span className="faint tiny" style={{ display: 'block' }}>Desative para pausar este treino sem apagar</span>
          </span>
          <input
            type="checkbox" className="switch" checked={t.is_active}
            onChange={(e) => saveTemplate.mutate({ id: t.id, is_active: e.target.checked })}
          />
        </label>
      </div>

      <div className="card flush">
        <div className="list">
          {items.map((te, i) => (
            <div key={te.id} className="list-item">
              <div className="stack-sm" style={{ gap: 0 }}>
                <button className="icon-btn" style={{ height: 26 }} disabled={i === 0 || reorder.isPending} onClick={() => move(i, -1)} aria-label="Subir"><ArrowUp size={18} /></button>
                <button className="icon-btn" style={{ height: 26 }} disabled={i === items.length - 1 || reorder.isPending} onClick={() => move(i, 1)} aria-label="Descer"><ArrowDown size={18} /></button>
              </div>
              <button className="row grow" style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left', minHeight: 52 }} onClick={() => setEditing(te)}>
                <div className="grow">
                  <div className="title">{te.exercise?.name}</div>
                  <div className="meta">
                    {te.target_sets} × {te.reps_min}–{te.reps_max} · {fmtDuration(te.rest_seconds)} descanso
                    {te.exercise && ` · ${MUSCLE_LABEL[te.exercise.muscle_group]}`}
                  </div>
                </div>
                <ChevronRight className="chev" size={18} />
              </button>
            </div>
          ))}
          {items.length === 0 && <Empty title="Nenhum exercício">Adicione exercícios a este treino.</Empty>}
        </div>
      </div>

      <div className="stack-sm" style={{ marginTop: 12 }}>
        <button className="btn btn-block" onClick={() => setPicker(true)}><Plus /> Adicionar exercício</button>
        <button className="btn btn-ghost btn-block" style={{ color: 'var(--danger)' }} onClick={() => setConfirmDelete(true)}>
          <Trash2 /> Apagar treino
        </button>
      </div>

      <ExercisePicker
        open={picker}
        onClose={() => setPicker(false)}
        excludeIds={items.map((x) => x.exercise_id)}
        onPick={(e) =>
          saveTE.mutate(
            { template_id: t.id, exercise_id: e.id, position: (items.at(-1)?.position ?? 0) + 1, target_sets: 3, reps_min: 6, reps_max: 10, rest_seconds: 120 },
            { onSuccess: () => toast(`${e.name} adicionado`), onError: (err) => toast(err.message, { error: true }) },
          )
        }
      />

      <TemplateExerciseSheet item={editing} onClose={() => setEditing(null)} />

      <RenameSheet
        open={renaming}
        onClose={() => setRenaming(false)}
        name={t.name}
        short={t.short_name}
        onSave={(name, short_name) => saveTemplate.mutate({ id: t.id, name, short_name }, { onSuccess: () => setRenaming(false) })}
      />

      <ConfirmSheet
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title={`Apagar ${t.name}?`}
        message="O treino sai do programa. O histórico de treinos já feitos é mantido."
        confirmLabel="Apagar"
        danger
        onConfirm={() => delTemplate.mutate(t.id, { onSuccess: () => navigate('/treino/programa', { replace: true }) })}
      />
    </div>
  )
}

function TemplateExerciseSheet({ item, onClose }: { item: TemplateExercise | null; onClose: () => void }) {
  const save = useSaveTemplateExercise()
  const del = useDeleteTemplateExercise()
  const toast = useToast()
  const [sets, setSets] = useState(3)
  const [rmin, setRmin] = useState(6)
  const [rmax, setRmax] = useState(10)
  const [rest, setRest] = useState(120)
  const [notes, setNotes] = useState('')

  useEffect(() => {
    if (!item) return
    setSets(item.target_sets)
    setRmin(item.reps_min)
    setRmax(item.reps_max)
    setRest(item.rest_seconds)
    setNotes(item.notes ?? '')
  }, [item])

  if (!item) return null

  const submit = () =>
    save.mutate(
      { id: item.id, target_sets: sets, reps_min: Math.min(rmin, rmax), reps_max: Math.max(rmin, rmax), rest_seconds: rest, notes: notes.trim() || null },
      { onSuccess: () => { toast('Salvo'); onClose() }, onError: (e) => toast(e.message, { error: true }) },
    )

  return (
    <Sheet open={Boolean(item)} onClose={onClose} title={item.exercise?.name}>
      <div className="stack">
        <div className="field">
          <span>Séries válidas</span>
          <Stepper value={sets} onChange={setSets} min={1} max={10} ariaLabel="Séries" />
        </div>
        <div className="grid-2">
          <div className="field">
            <span>Reps mín.</span>
            <Stepper value={rmin} onChange={setRmin} min={1} max={50} ariaLabel="Reps mínimas" />
          </div>
          <div className="field">
            <span>Reps máx.</span>
            <Stepper value={rmax} onChange={setRmax} min={1} max={50} ariaLabel="Reps máximas" />
          </div>
        </div>
        <div className="field">
          <span>Descanso</span>
          <div className="chips" style={{ flexWrap: 'wrap' }}>
            {REST_OPTIONS.map((r) => (
              <button key={r} type="button" className={`chip ${rest === r ? 'active' : ''}`} onClick={() => setRest(r)}>{fmtDuration(r)}</button>
            ))}
          </div>
        </div>
        <label className="field">
          <span>Observações</span>
          <input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ex.: pegada fechada" />
        </label>
        <button className="btn btn-primary btn-lg btn-block" onClick={submit} disabled={save.isPending}>Salvar</button>
        <button className="btn btn-danger btn-block" onClick={() => del.mutate(item.id, { onSuccess: onClose })}>
          <Trash2 /> Remover do treino
        </button>
      </div>
    </Sheet>
  )
}

function RenameSheet({
  open, onClose, name, short, onSave,
}: { open: boolean; onClose: () => void; name: string; short: string; onSave: (name: string, short: string) => void }) {
  const [n, setN] = useState(name)
  const [s, setS] = useState(short)
  useEffect(() => { if (open) { setN(name); setS(short) } }, [open, name, short])
  return (
    <Sheet open={open} onClose={onClose} title="Renomear treino">
      <div className="stack">
        <label className="field"><span>Nome</span><input className="input" value={n} onChange={(e) => setN(e.target.value)} /></label>
        <label className="field"><span>Sigla</span><input className="input" value={s} maxLength={12} onChange={(e) => setS(e.target.value)} /></label>
        <button className="btn btn-primary btn-lg btn-block" disabled={!n.trim() || !s.trim()} onClick={() => onSave(n.trim(), s.trim())}>Salvar</button>
      </div>
    </Sheet>
  )
}
