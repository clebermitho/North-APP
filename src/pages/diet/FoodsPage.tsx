import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, Plus, Search, Star } from 'lucide-react'
import { useFoods, useSaveFood } from '../../hooks/useDiet'
import { ErrorBox, Sheet, Skeleton } from '../../components/ui'
import { normalize } from '../../lib/text'
import { useToast } from '../../components/Toast'
import { fmt0, fmt1, fmtBRL, parseDecimal } from '../../lib/format'
import { foodCost } from '../../lib/logic/nutrition'
import type { Food } from '../../lib/types'

export function FoodsPage() {
  const navigate = useNavigate()
  const { data, isLoading, error } = useFoods()
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState<Food | 'new' | null>(null)

  const list = useMemo(() => {
    const term = normalize(q)
    return (data ?? [])
      .filter((f) => !f.archived && (!term || normalize(f.name).includes(term)))
      .sort((a, b) => Number(b.is_favorite) - Number(a.is_favorite) || a.name.localeCompare(b.name))
  }, [data, q])

  return (
    <div className="page">
      <header className="page-header compact">
        <button className="icon-btn" onClick={() => navigate('/dieta')} aria-label="Voltar"><ChevronLeft /></button>
        <h1>Alimentos</h1>
        <button className="icon-btn" onClick={() => setEditing('new')} aria-label="Novo alimento"><Plus /></button>
      </header>

      <div className="stack">
        <div className="search">
          <Search />
          <input className="input" placeholder="Buscar" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {error ? <ErrorBox error={error} /> : isLoading ? <Skeleton height={300} /> : (
          <div className="card flush">
            <div className="list">
              {list.map((f) => {
                const cost = foodCost(f)
                return (
                  <button key={f.id} className="list-item" onClick={() => setEditing(f)}>
                    <div className="grow">
                      <div className="title row" style={{ gap: 6 }}>
                        {f.is_favorite && <Star size={14} fill="var(--warn)" color="var(--warn)" />}{f.name}
                      </div>
                      <div className="meta num">
                        {fmt0(f.kcal_100)} kcal · {fmt1(f.protein_100)} g prot. /100 {f.unit}
                        {cost.per1000kcal != null && ` · ${fmtBRL(cost.per1000kcal)}/1000 kcal`}
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        )}
        <p className="faint tiny" style={{ margin: '0 4px' }}>
          Valores por 100 g (ou 100 ml), base tabela TACO. Informe o preço para ver o custo por 1.000 kcal e por proteína.
        </p>
      </div>

      <FoodForm food={editing === 'new' ? null : editing} open={editing !== null} onClose={() => setEditing(null)} />
    </div>
  )
}

function FoodForm({ food, open, onClose }: { food: Food | null; open: boolean; onClose: () => void }) {
  const save = useSaveFood()
  const toast = useToast()
  const [f, setF] = useState<Record<string, string>>({})
  const [unit, setUnit] = useState<'g' | 'ml'>('g')
  const [fav, setFav] = useState(false)

  useEffect(() => {
    if (!open) return
    setF({
      name: food?.name ?? '',
      serving_g: String(food?.serving_g ?? 100),
      serving_label: food?.serving_label ?? '',
      kcal_100: food ? String(food.kcal_100) : '',
      protein_100: food ? String(food.protein_100) : '',
      carbs_100: food ? String(food.carbs_100) : '',
      fat_100: food ? String(food.fat_100) : '',
      price_brl: food?.price_brl != null ? String(food.price_brl) : '',
      package_g: food?.package_g != null ? String(food.package_g) : '',
    })
    setUnit(food?.unit ?? 'g')
    setFav(food?.is_favorite ?? false)
  }, [open, food])

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setF((s) => ({ ...s, [k]: e.target.value }))
  const n = (k: string) => parseDecimal(f[k] ?? '')

  function submit(e: FormEvent) {
    e.preventDefault()
    const kcal = n('kcal_100')
    if (!f.name?.trim() || kcal == null) {
      toast('Preencha nome e kcal', { error: true })
      return
    }
    save.mutate(
      {
        id: food?.id,
        name: f.name.trim(),
        unit,
        serving_g: n('serving_g') ?? 100,
        serving_label: f.serving_label?.trim() || null,
        kcal_100: kcal,
        protein_100: n('protein_100') ?? 0,
        carbs_100: n('carbs_100') ?? 0,
        fat_100: n('fat_100') ?? 0,
        price_brl: n('price_brl'),
        package_g: n('package_g'),
        is_favorite: fav,
      },
      { onSuccess: () => { toast('Alimento salvo'); onClose() }, onError: (err) => toast(err.message, { error: true }) },
    )
  }

  const archive = () =>
    food && save.mutate({ id: food.id, archived: true }, { onSuccess: () => { toast('Alimento arquivado'); onClose() } })

  return (
    <Sheet open={open} onClose={onClose} title={food ? 'Editar alimento' : 'Novo alimento'}>
      <form className="stack" onSubmit={submit}>
        <label className="field"><span>Nome</span><input className="input" value={f.name ?? ''} onChange={set('name')} required /></label>
        <div className="grid-2">
          <label className="field">
            <span>Unidade</span>
            <select className="input" value={unit} onChange={(e) => setUnit(e.target.value as 'g' | 'ml')}>
              <option value="g">gramas (g)</option>
              <option value="ml">mililitros (ml)</option>
            </select>
          </label>
          <label className="field"><span>Porção padrão ({unit})</span><input className="input" inputMode="decimal" value={f.serving_g ?? ''} onChange={set('serving_g')} /></label>
        </div>
        <label className="field"><span>Nome da porção</span><input className="input" value={f.serving_label ?? ''} onChange={set('serving_label')} placeholder="1 concha, 1 ovo…" /></label>
        <p className="section-title" style={{ margin: '6px 0 0' }}>Por 100 {unit}</p>
        <div className="grid-2">
          <label className="field"><span>Kcal</span><input className="input" inputMode="decimal" value={f.kcal_100 ?? ''} onChange={set('kcal_100')} required /></label>
          <label className="field"><span>Proteína (g)</span><input className="input" inputMode="decimal" value={f.protein_100 ?? ''} onChange={set('protein_100')} /></label>
          <label className="field"><span>Carboidrato (g)</span><input className="input" inputMode="decimal" value={f.carbs_100 ?? ''} onChange={set('carbs_100')} /></label>
          <label className="field"><span>Gordura (g)</span><input className="input" inputMode="decimal" value={f.fat_100 ?? ''} onChange={set('fat_100')} /></label>
        </div>
        <p className="section-title" style={{ margin: '6px 0 0' }}>Custo (opcional)</p>
        <div className="grid-2">
          <label className="field"><span>Preço (R$)</span><input className="input" inputMode="decimal" value={f.price_brl ?? ''} onChange={set('price_brl')} placeholder="Ex.: 7,90" /></label>
          <label className="field"><span>Embalagem ({unit})</span><input className="input" inputMode="decimal" value={f.package_g ?? ''} onChange={set('package_g')} placeholder="Ex.: 1000" /></label>
        </div>
        <label className="toggle">
          <span className="small">Favorito (aparece primeiro)</span>
          <input type="checkbox" className="switch" checked={fav} onChange={(e) => setFav(e.target.checked)} />
        </label>
        <button className="btn btn-primary btn-lg btn-block" disabled={save.isPending}>Salvar</button>
        {food && <button type="button" className="btn btn-ghost btn-block" onClick={archive}>Arquivar alimento</button>}
      </form>
    </Sheet>
  )
}
