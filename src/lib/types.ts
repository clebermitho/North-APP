// Tipos das linhas do banco (espelham supabase/migrations)

export type MuscleGroup =
  | 'peito' | 'costas' | 'ombros' | 'biceps' | 'triceps' | 'antebraco'
  | 'quadriceps' | 'posterior' | 'gluteos' | 'panturrilha' | 'abdomen' | 'corpo_todo'

export type Equipment = 'barra' | 'halteres' | 'maquina' | 'polia' | 'peso_corporal' | 'outro'

export interface Profile {
  user_id: string
  display_name: string | null
  height_cm: number | null
  kcal_target: number
  protein_target_g: number
  water_target_ml: number
  meal_interval_min: number
  program_start_date: string | null
  adaptation_weeks: number
  weigh_in_weekday: number
  kcal_target_updated_at: string
  goal: 'hipertrofia' | 'emagrecer' | 'recomposicao' | 'saude' | 'forca'
  sex: 'm' | 'f' | null
  birth_year: number | null
}

export interface Exercise {
  id: string
  name: string
  muscle_group: MuscleGroup
  equipment: Equipment | null
  weight_increment_kg: number
  notes: string | null
  archived: boolean
}

export interface WorkoutTemplate {
  id: string
  name: string
  short_name: string
  queue_position: number
  is_active: boolean
}

export interface TemplateExercise {
  id: string
  template_id: string
  exercise_id: string
  position: number
  target_sets: number
  reps_min: number
  reps_max: number
  rest_seconds: number
  notes: string | null
  exercise?: Exercise
}

export interface WorkoutSession {
  id: string
  template_id: string | null
  template_name: string
  status: 'in_progress' | 'completed'
  started_at: string
  finished_at: string | null
  notes: string | null
}

export interface SessionExercise {
  id: string
  session_id: string
  exercise_id: string
  position: number
  target_sets: number
  reps_min: number
  reps_max: number
  rest_seconds: number
  exercise?: Exercise
}

export interface SessionSet {
  id: string
  session_id: string
  session_exercise_id: string
  exercise_id: string
  set_number: number
  weight_kg: number
  reps: number
  rir: number | null
  is_warmup: boolean
  completed_at: string
}

export interface LastPerformanceRow {
  exercise_id: string
  session_id: string
  performed_at: string
  set_number: number
  weight_kg: number
  reps: number
  rir: number | null
}

export interface Food {
  id: string
  name: string
  unit: 'g' | 'ml'
  serving_g: number
  serving_label: string | null
  kcal_100: number
  protein_100: number
  carbs_100: number
  fat_100: number
  price_brl: number | null
  package_g: number | null
  is_favorite: boolean
  archived: boolean
}

export interface SavedMealItem {
  id: string
  saved_meal_id: string
  food_id: string
  quantity_g: number
  position: number
  food?: Food
}

export interface SavedMeal {
  id: string
  name: string
  position: number
  items?: SavedMealItem[]
}

export interface FoodLog {
  id: string
  log_date: string
  logged_at: string
  entry_group: string
  meal_name: string | null
  saved_meal_id: string | null
  food_id: string | null
  food_name: string
  quantity_g: number
  kcal: number
  protein_g: number
  carbs_g: number
  fat_g: number
}

export interface WaterLog {
  id: string
  log_date: string
  amount_ml: number
  logged_at: string
}

export interface BodyWeight {
  id: string
  measured_on: string
  weight_kg: number
  fasted: boolean
  notes: string | null
}
