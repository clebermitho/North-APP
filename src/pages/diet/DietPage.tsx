import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Apple, BookOpen, ChevronLeft, ChevronRight, Plus, Trash2, UtensilsCrossed } from 'lucide-react'
import { useProfile } from '../../hooks/useProfile'
import { mealTotals, useDeleteLogs, useFoodLogs, useLogFood, useLogSavedMeal, useSavedMeals } from '../../hooks/useDiet'
import { Empty, ErrorBox, ProgressBar, Sheet, Skeleton } from '../../components/ui'
import { FoodQuantitySheet } from '../../components/FoodQuantitySheet'
import { useToast } from '../../components/Toast'
import { addDays, formatDayLabel, formatTime, todayISO } from '../../lib/dates'
import { fmt0, fmt1 } from '../../lib/format'
import { groupLogs, logMacros, sumMacros, type LogGroup } from '../../lib/logic/nutrition'

export function DietPage() {
  const [date, setDate] = useState(todayISO())
  const { data: profile } = useProfile()
  const logs = useFoodLogs(date)
  const meals = useSavedMeals()
  const logMeal = useLogSavedMeal()
  const logFood = useLogFood()
  const del = useDeleteLogs()
  const toast = useToast()
  const [adding, setAdding] = useState(false)
  const [openGroup, setOpenGroup] = useState<LogGroup | null>(null)

  const totals = sumMacros((logs.data ?? []).map(logMacros))
  const groups = groupLogs(logs.data ?? [])
  const isToday = date === todayISO()

  return (
    <div className="page">
      <header className="page-header">
        <h1>Dieta</h1>
        <div className="row" style={{ gap: 0 }}>
          <button className="icon-btn" onClick={() => setDate(addDays(date, -1))} aria-label="Dia anterior"><ChevronLeft /></button>
          <button className="btn btn-ghost btn-sm" style={{ minWidth: 76, color: 'var(--text)' }} onClick={() => setDate(todayISO())}>
            {formatDayLabel(date)}
          </button>
          <button className="icon-btn" onClick={() => setDate(addDays(date, 1))} disabled={isToday} aria-label="Próximo dia"><ChevronRight /></button>
        </div>
      </header>

      <div className="stack">
        {profile && (
          <div className="card stack">
            <div className="row-between">
              <div className="metric">
                <span className="muted small">Calorias</span>
                <span className="value">{fmt0(totals.kcal)} <small>/ {fmt0(profile.kcal_target)} kcal</small></span>
              </div>
              <div className="metric" style={{ textAlign: 'right' }}>
                <span className="muted small">Proteína</span>
                <span className="value" style={{ color: 'var(--protein)' }}>{fmt0(totals.protein)} <small>/ {profile.protein_target_g} g</small></span>
              </div>
            </div>
            <ProgressBar value={totals.kcal} max={profile.kcal_target} />
            <ProgressBar value={totals.protein} max={profile.protein_target_g} variant="protein" />
            <div className="row small muted" style={{ gap: 16 }}>
              <span><span style={{ color: 'var(--carbs)' }}>●</span> Carb. {fmt0(totals.carbs)} g</span>
              <span><span style={{ color: 'var(--fat)' }}>●</span> Gord. {fmt0(totals.fat)} g</span>
            </div>
          </div>
        )}

        <p className="section-title">Refeições salvas · 1 toque</p>
        {meals.isLoading ? <Skeleton height={120} /> : (
          <div className="grid-2">
            {(meals.data ?? []).map((m) => {
              const t = mealTotals(m)
              return (
                <button
                  key={m.id}
                  className="card tight"
                  style={{ textAlign: 'left' }}
                  disabled={logMeal.isPending}
                  onClick={() =>
                    logMeal.mutate(
                      { mealId: m.id, date },
                      {
                        onSuccess: (group) => toast(`${m.name} registrado`, { actionLabel: 'Desfazer', onAction: () => del.mutate({ group }) }),
                        onError: (e) => toast(e.message, { error: true }),
                      },
                    )
                  }
                >
                  <div className="row-between">
                    <span className="bold small ellipsis">{m.name}</span>
                    <Plus size={18} style={{ color: 'var(--accent)', flexShrink: 0 }} />
                  </div>
                  <div className="tiny muted num">{fmt0(t.kcal)} kcal · {fmt0(t.protein)} g prot.</div>
                </button>
              )
            })}
            <Link to="/dieta/refeicoes" className="card tight row" style={{ borderStyle: 'dashed', justifyContent: 'center' }}>
              <BookOpen size={16} className="muted" /><span className="small muted">Editar refeições</span>
            </Link>
          </div>
        )}

        <button className="btn btn-block" onClick={() => setAdding(true)}><Plus /> Adicionar alimento avulso</button>

        <p className="section-title">{isToday ? 'Comido hoje' : 'Registros do dia'}</p>
        {logs.error ? <ErrorBox error={logs.error} /> : logs.isLoading ? <Skeleton height={120} /> : groups.length === 0 ? (
          <div className="card"><Empty icon={<UtensilsCrossed />} title="Nada registrado">Toque numa refeição salva acima.</Empty></div>
        ) : (
          <div className="card flush">
            <div className="list">
              {groups.map((g) => (
                <button key={g.entry_group} className="list-item" onClick={() => setOpenGroup(g)}>
                  <div className="avatar small num" style={{ fontSize: 12 }}>{formatTime(g.logged_at)}</div>
                  <div className="grow">
                    <div className="title ellipsis">{g.title}</div>
                    <div className="meta num">{fmt0(g.totals.kcal)} kcal · {fmt1(g.totals.protein)} g prot.</div>
                  </div>
                  <ChevronRight className="chev" />
                </button>
              ))}
            </div>
          </div>
        )}

        <Link to="/dieta/alimentos" className="card tight row">
          <Apple size={18} className="muted" />
          <span className="grow small bold">Alimentos</span>
          <span className="tiny faint">valores, porções e preços</span>
          <ChevronRight size={16} className="faint" />
        </Link>
      </div>

      <FoodQuantitySheet
        open={adding}
        onClose={() => setAdding(false)}
        onConfirm={(food, grams) =>
          logFood.mutate(
            { food, grams, date },
            {
              onSuccess: (row) => toast(`${food.name} adicionado`, { actionLabel: 'Desfazer', onAction: () => del.mutate({ ids: [row.id] }) }),
              onError: (e) => toast(e.message, { error: true }),
            },
          )
        }
      />

      <Sheet open={Boolean(openGroup)} onClose={() => setOpenGroup(null)} title={openGroup?.title}>
        {openGroup && (
          <div className="stack">
            <div className="card flush">
              <div className="list">
                {openGroup.items.map((it) => (
                  <div key={it.id} className="list-item">
                    <div className="grow">
                      <div className="title small">{it.food_name}</div>
                      <div className="meta num">{fmt0(it.quantity_g)} g · {fmt0(it.kcal)} kcal · {fmt1(it.protein_g)} g prot.</div>
                    </div>
                    <button
                      className="icon-btn" aria-label="Remover item"
                      onClick={() => {
                        del.mutate({ ids: [it.id] })
                        const rest = openGroup.items.filter((x) => x.id !== it.id)
                        setOpenGroup(rest.length ? { ...openGroup, items: rest, totals: sumMacros(rest.map(logMacros)) } : null)
                      }}
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
            <button className="btn btn-danger btn-block" onClick={() => { del.mutate({ group: openGroup.entry_group }); setOpenGroup(null) }}>
              <Trash2 /> Apagar refeição inteira
            </button>
          </div>
        )}
      </Sheet>
    </div>
  )
}
