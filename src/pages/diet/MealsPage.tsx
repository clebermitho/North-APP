import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react'
import { mealTotals, useDeleteMeal, useFoods, useSaveMeal, useSavedMeals } from '../../hooks/useDiet'
import { ConfirmSheet, Empty, ErrorBox, Sheet, Skeleton, Stepper } from '../../components/ui'
import { FoodQuantitySheet } from '../../components/FoodQuantitySheet'
import { useToast } from '../../components/Toast'
import { fmt0, fmt1 } from '../../lib/format'
import { macrosFor, sumMacros } from '../../lib/logic/nutrition'
import type { SavedMeal } from '../../lib/types'

export function MealsPage() {
  const navigate = useNavigate()
  const meals = useSavedMeals()
  const [editing, setEditing] = useState<SavedMeal | 'new' | null>(null)

  const all = meals.data ?? []
  const day = all.reduce((a, m) => { const t = mealTotals(m); return { kcal: a.kcal + t.kcal, protein: a.protein + t.protein } }, { kcal: 0, protein: 0 })

  return (
    <div className="page">
      <header className="page-header compact">
        <button className="icon-btn" onClick={() => navigate('/dieta')} aria-label="Voltar"><ChevronLeft /></button>
        <h1>Refeições salvas</h1>
        <button className="icon-btn" onClick={() => setEditing('new')} aria-label="Nova refeição"><Plus /></button>
      </header>

      {meals.error ? <ErrorBox error={meals.error} /> : meals.isLoading ? <Skeleton height={300} /> : (
        <div className="stack">
          <div className="card flush">
            <div className="list">
              {all.map((m) => {
                const t = mealTotals(m)
                return (
                  <button key={m.id} className="list-item" onClick={() => setEditing(m)}>
                    <div className="grow">
                      <div className="title">{m.name}</div>
                      <div className="meta ellipsis">{(m.items ?? []).map((i) => i.food?.name).join(', ') || 'Sem itens'}</div>
                    </div>
                    <div className="num small" style={{ textAlign: 'right' }}>
                      <div className="bold">{fmt0(t.kcal)}</div>
                      <div className="faint tiny">{fmt0(t.protein)} g</div>
                    </div>
                    <ChevronRight className="chev" />
                  </button>
                )
              })}
              {all.length === 0 && <Empty title="Nenhuma refeição salva" />}
            </div>
          </div>
          <p className="faint tiny" style={{ margin: '0 4px' }}>
            Fazendo todas: <b className="num">{fmt0(day.kcal)} kcal</b> e <b className="num">{fmt0(day.protein)} g</b> de proteína.
          </p>
        </div>
      )}

      <MealEditor meal={editing === 'new' ? null : editing} open={editing !== null} onClose={() => setEditing(null)} nextPosition={all.length + 1} />
    </div>
  )
}

interface Row { food_id: string; quantity_g: number }

function MealEditor({ meal, open, onClose, nextPosition }: { meal: SavedMeal | null; open: boolean; onClose: () => void; nextPosition: number }) {
  const save = useSaveMeal()
  const del = useDeleteMeal()
  const foods = useFoods()
  const toast = useToast()
  const [name, setName] = useState('')
  const [rows, setRows] = useState<Row[]>([])
  const [adding, setAdding] = useState(false)
  const [confirm, setConfirm] = useState(false)

  useEffect(() => {
    if (!open) return
    setName(meal?.name ?? '')
    setRows((meal?.items ?? []).map((i) => ({ food_id: i.food_id, quantity_g: i.quantity_g })))
  }, [open, meal])

  const foodById = new Map((foods.data ?? []).map((f) => [f.id, f]))
  const totals = sumMacros(rows.map((r) => { const f = foodById.get(r.food_id); return f ? macrosFor(f, r.quantity_g) : { kcal: 0, protein: 0, carbs: 0, fat: 0 } }))

  const submit = () => {
    if (!name.trim()) { toast('Dê um nome à refeição', { error: true }); return }
    save.mutate(
      { meal: { id: meal?.id, name: name.trim(), position: meal?.position ?? nextPosition }, items: rows },
      { onSuccess: () => { toast('Refeição salva'); onClose() }, onError: (e) => toast(e.message, { error: true }) },
    )
  }

  return (
    <>
      <Sheet open={open && !adding} onClose={onClose} title={meal ? 'Editar refeição' : 'Nova refeição'}>
        <div className="stack">
          <label className="field"><span>Nome</span><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Pré-treino" /></label>
          <div className="card flush">
            <div className="list">
              {rows.map((r, idx) => {
                const f = foodById.get(r.food_id)
                return (
                  <div key={idx} className="list-item" style={{ flexWrap: 'wrap', gap: 8 }}>
                    <div className="grow" style={{ minWidth: 140 }}>
                      <div className="title small">{f?.name ?? '—'}</div>
                      <div className="meta num">{f ? `${fmt0(macrosFor(f, r.quantity_g).kcal)} kcal · ${fmt1(macrosFor(f, r.quantity_g).protein)} g prot.` : ''}</div>
                    </div>
                    <div style={{ width: 130 }}>
                      <Stepper value={r.quantity_g} step={10} min={1} max={5000} onChange={(v) => setRows((rs) => rs.map((x, i) => (i === idx ? { ...x, quantity_g: v } : x)))} ariaLabel="Quantidade" />
                    </div>
                    <button className="icon-btn" onClick={() => setRows((rs) => rs.filter((_, i) => i !== idx))} aria-label="Remover"><Trash2 size={18} /></button>
                  </div>
                )
              })}
              {rows.length === 0 && <p className="empty small">Adicione alimentos.</p>}
            </div>
          </div>
          <button className="btn btn-block" onClick={() => setAdding(true)}><Plus /> Adicionar alimento</button>
          <p className="small muted center num">Total: <b>{fmt0(totals.kcal)} kcal</b> · {fmt0(totals.protein)} g prot. · {fmt0(totals.carbs)} g carb. · {fmt0(totals.fat)} g gord.</p>
          <button className="btn btn-primary btn-lg btn-block" onClick={submit} disabled={save.isPending}>Salvar refeição</button>
          {meal && <button className="btn btn-ghost btn-block" style={{ color: 'var(--danger)' }} onClick={() => setConfirm(true)}><Trash2 /> Apagar refeição</button>}
        </div>
      </Sheet>

      <FoodQuantitySheet
        open={open && adding}
        onClose={() => setAdding(false)}
        confirmLabel="Incluir"
        onConfirm={(food, grams) => setRows((rs) => [...rs, { food_id: food.id, quantity_g: grams }])}
      />

      <ConfirmSheet
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Apagar refeição salva?"
        message="Os registros já feitos com ela continuam no histórico."
        confirmLabel="Apagar"
        danger
        onConfirm={() => meal && del.mutate(meal.id, { onSuccess: onClose })}
      />
    </>
  )
}
