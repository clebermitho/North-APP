import { lazy } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './auth/AuthProvider'
import { isConfigured } from './lib/supabase'
import { AppShell } from './components/AppShell'
import { Loading } from './components/ui'
import { LoginPage } from './auth/LoginPage'
import { TodayPage } from './pages/TodayPage'
const WorkoutPage = lazy(() => import('./pages/workout/WorkoutPage').then((m) => ({ default: m.WorkoutPage })))
const SessionPage = lazy(() => import('./pages/workout/SessionPage').then((m) => ({ default: m.SessionPage })))
const SessionDetailPage = lazy(() => import('./pages/workout/SessionDetailPage').then((m) => ({ default: m.SessionDetailPage })))
const ProgramPage = lazy(() => import('./pages/workout/ProgramPage').then((m) => ({ default: m.ProgramPage })))
const TemplateEditorPage = lazy(() => import('./pages/workout/TemplateEditorPage').then((m) => ({ default: m.TemplateEditorPage })))
const ExercisesPage = lazy(() => import('./pages/workout/ExercisesPage').then((m) => ({ default: m.ExercisesPage })))
const ExerciseDetailPage = lazy(() => import('./pages/workout/ExerciseDetailPage').then((m) => ({ default: m.ExerciseDetailPage })))
const DietPage = lazy(() => import('./pages/diet/DietPage').then((m) => ({ default: m.DietPage })))
const FoodsPage = lazy(() => import('./pages/diet/FoodsPage').then((m) => ({ default: m.FoodsPage })))
const MealsPage = lazy(() => import('./pages/diet/MealsPage').then((m) => ({ default: m.MealsPage })))
const WeightPage = lazy(() => import('./pages/WeightPage').then((m) => ({ default: m.WeightPage })))
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })))

export function App() {
  const { session, loading } = useAuth()

  if (!isConfigured) return <NotConfigured />
  if (loading) return <Loading />
  if (!session) return <LoginPage />

  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<TodayPage />} />
        <Route path="treino" element={<WorkoutPage />} />
        <Route path="treino/sessao/:id" element={<SessionPage />} />
        <Route path="treino/historico/:id" element={<SessionDetailPage />} />
        <Route path="treino/programa" element={<ProgramPage />} />
        <Route path="treino/programa/:id" element={<TemplateEditorPage />} />
        <Route path="treino/exercicios" element={<ExercisesPage />} />
        <Route path="treino/exercicios/:id" element={<ExerciseDetailPage />} />
        <Route path="dieta" element={<DietPage />} />
        <Route path="dieta/alimentos" element={<FoodsPage />} />
        <Route path="dieta/refeicoes" element={<MealsPage />} />
        <Route path="peso" element={<WeightPage />} />
        <Route path="ajustes" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}

function NotConfigured() {
  return (
    <div className="auth-wrap">
      <div className="callout warn">
        <span>
          Faltam as variáveis <code>VITE_SUPABASE_URL</code> e <code>VITE_SUPABASE_PUBLISHABLE_KEY</code>.
          Configure no arquivo <code>.env.local</code> (desenvolvimento) ou nas variáveis de ambiente da Vercel.
        </span>
      </div>
    </div>
  )
}
