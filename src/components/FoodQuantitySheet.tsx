import { useEffect, useMemo, useState } from 'react'
import { Search, Star } from 'lucide-react'
import { Sheet, Stepper } from './ui'
import { normalize } from '../lib/text'
import { useFoods } from '../hooks/useDiet'
import { macrosFor } from '../lib/logic/nutrition'
import { fmt0, fmt1 } from '../lib/format'
import type { Food } from '../lib/types'

/** Escolher alimento + quantidade. Usado no registro do dia e no editor de refeições. */
export function FoodQuantitySheet({
  open, onClose, onConfirm, title = 'Adicionar alimento', confirmLabel = 'Adicionar',
}: {
  open: boolean
  onClose: () => void
  onConfirm: (food: Food, grams: number) => void
  title?: string
  confirmLabel?: string
}) {
  const { data } = useFoods()
  const [q, setQ] = useState('')
  const [food, setFood] = useState<Food | null>(null)
  const [grams, setGrams] = useState(100)

  useEffect(() => {
    if (open) { setQ(''); setFood(null) }
  }, [open])

  const list = useMemo(() => {
    const term = normalize(q)
    return (data ?? [])
      .filter((f) => !f.archived && (!term || normalize(f.name).includes(term)))
      .sort((a, b) => Number(b.is_favorite) - Number(a.is_favorite) || a.name.localeCompare(b.name))
  }, [data, q])

  const pick = (f: Food) => {
    setFood(f)
    setGrams(f.serving_g)
  }

  const m = food ? macrosFor(food, grams) : null
  const portions = food ? [0.5, 1, 1.5, 2, 3] : []

  return (
    <Sheet open={open} onClose={onClose} title={food ? food.name : title}>
      {!food ? (
        <div className="stack">
          <div className="search">
            <Search />
            <input className="input" placeholder="Buscar alimento" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="card flush">
            <div className="list">
              {list.map((f) => (
                <button key={f.id} className="list-item" onClick={() => pick(f)}>
                  <div className="grow">
                    <div className="title row" style={{ gap: 6 }}>
                      {f.is_favorite && <Star size={14} fill="var(--warn)" color="var(--warn)" />}
                      {f.name}
                    </div>
                    <div className="meta">
                      {fmt0(f.kcal_100)} kcal · {fmt1(f.protein_100)} g prot. por 100 {f.unit}
                    </div>
                  </div>
                </button>
              ))}
              {list.length === 0 && <p className="empty small">Nada encontrado. Cadastre em Dieta → Alimentos.</p>}
            </div>
          </div>
        </div>
      ) : (
        <div className="stack">
          <div className="field">
            <span>Quantidade ({food.unit})</span>
            <Stepper value={grams} onChange={setGrams} step={food.serving_g >= 50 ? 10 : 5} min={1} max={5000} ariaLabel="Quantidade" />
          </div>
          <div className="chips" style={{ flexWrap: 'wrap' }}>
            {portions.map((p) => (
              <button key={p} className={`chip ${grams === Math.round(food.serving_g * p) ? 'active' : ''}`} onClick={() => setGrams(Math.round(food.serving_g * p))}>
                {p === 1 ? food.serving_label ?? `${food.serving_g} ${food.unit}` : `${String(p).replace('.', ',')}×`}
              </button>
            ))}
          </div>
          {m && (
            <div className="grid-4 center">
              <MacroCell label="kcal" value={fmt0(m.kcal)} color="var(--accent)" />
              <MacroCell label="prot." value={`${fmt1(m.protein)} g`} color="var(--protein)" />
              <MacroCell label="carb." value={`${fmt1(m.carbs)} g`} color="var(--carbs)" />
              <MacroCell label="gord." value={`${fmt1(m.fat)} g`} color="var(--fat)" />
            </div>
          )}
          <div className="grid-2">
            <button className="btn btn-lg" onClick={() => setFood(null)}>Voltar</button>
            <button className="btn btn-primary btn-lg" onClick={() => { onConfirm(food, grams); onClose() }}>{confirmLabel}</button>
          </div>
        </div>
      )}
    </Sheet>
  )
}

function MacroCell({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="card tight" style={{ padding: '10px 4px' }}>
      <div className="num bold" style={{ color }}>{value}</div>
      <div className="faint tiny">{label}</div>
    </div>
  )
}
