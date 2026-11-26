import { useEffect, useState, type FormEvent } from 'react'
import { Sheet, Stepper } from './ui'
import { useToast } from './Toast'
import { useSaveExercise } from '../hooks/useWorkout'
import { EQUIPMENTS, EQUIPMENT_LABEL, MUSCLE_GROUPS, MUSCLE_LABEL } from '../lib/labels'
import type { Equipment, Exercise, MuscleGroup } from '../lib/types'

export function ExerciseForm({
  open, onClose, exercise, initialName = '', onSaved,
}: { open: boolean; onClose: () => void; exercise?: Exercise; initialName?: string; onSaved?: (e: Exercise) => void }) {
  const save = useSaveExercise()
  const toast = useToast()
  const [name, setName] = useState('')
  const [group, setGroup] = useState<MuscleGroup>('peito')
  const [equipment, setEquipment] = useState<Equipment>('barra')
  const [increment, setIncrement] = useState(2.5)
  const [notes, setNotes] = useState('')

  useEffect(() => {
    if (!open) return
    setName(exercise?.name ?? initialName)
    setGroup(exercise?.muscle_group ?? 'peito')
    setEquipment(exercise?.equipment ?? 'barra')
    setIncrement(Number(exercise?.weight_increment_kg ?? 2.5))
    setNotes(exercise?.notes ?? '')
  }, [open, exercise, initialName])

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    save.mutate(
      { id: exercise?.id, name: name.trim(), muscle_group: group, equipment, weight_increment_kg: increment, notes: notes.trim() || null },
      {
        onSuccess: (saved) => { toast(exercise ? 'Exercício atualizado' : 'Exercício criado'); onSaved?.(saved); onClose() },
        onError: (err) => toast(err.message, { error: true }),
      },
    )
  }

  return (
    <Sheet open={open} onClose={onClose} title={exercise ? 'Editar exercício' : 'Novo exercício'}>
      <form className="stack" onSubmit={submit}>
        <label className="field">
          <span>Nome</span>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} required autoFocus={!exercise} />
        </label>
        <div className="grid-2">
          <label className="field">
            <span>Grupo muscular</span>
            <select className="input" value={group} onChange={(e) => setGroup(e.target.value as MuscleGroup)}>
              {MUSCLE_GROUPS.map((g) => <option key={g} value={g}>{MUSCLE_LABEL[g]}</option>)}
            </select>
          </label>
          <label className="field">
            <span>Equipamento</span>
            <select className="input" value={equipment} onChange={(e) => setEquipment(e.target.value as Equipment)}>
              {EQUIPMENTS.map((q) => <option key={q} value={q}>{EQUIPMENT_LABEL[q]}</option>)}
            </select>
          </label>
        </div>
        <div className="field">
          <span>Aumento de carga sugerido (kg)</span>
          <Stepper value={increment} onChange={setIncrement} step={0.5} min={0.5} max={20} decimals ariaLabel="Incremento" />
          <span className="hint">Quanto subir quando você fechar todas as séries no topo da faixa.</span>
        </div>
        <label className="field">
          <span>Observações</span>
          <textarea className="input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Ajuste do banco, pegada, dicas…" />
        </label>
        <button className="btn btn-primary btn-lg btn-block" disabled={save.isPending}>Salvar</button>
      </form>
    </Sheet>
  )
}
