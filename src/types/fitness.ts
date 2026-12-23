export type ExperienceLevel =
  | 'beginner'
  | 'beginner_intermediate'
  | 'intermediate'
  | 'advanced';

export type ActivityLevel =
  | 'sedentary'
  | 'light'
  | 'moderate'
  | 'active'
  | 'very_active';

export type MealSlot =
  | 'early_morning'
  | 'breakfast'
  | 'mid_morning'
  | 'lunch'
  | 'pre_workout'
  | 'post_workout'
  | 'dinner'
  | 'before_bed';

export interface MealSlotDef {
  id: MealSlot;
  label: string;
  timing: string;
  tip: string;
}

export interface UserProfile {
  displayName?: string;
  age: number;
  location: string;
  goal: string;
  experience: ExperienceLevel;
  dietPreference: string;
  budget: string;
  weightKg?: number;
  heightCm?: number;
  allergies?: string;
  foodPreferences?: string;
  activityLevel?: ActivityLevel;
  profileCompleted: boolean;
}

export interface ExerciseEntry {
  id: string;
  name: string;
  muscleGroup: string;
  sets: number;
  reps: string;
  weightKg: number;
  restSeconds: number;
}

export interface GymSession {
  startTime: string;
  endTime: string;
  durationMinutes: number;
  cardioMinutes: number;
  muscleGroups: string[];
  notes: string;
}

export interface FoodItemTemplate {
  id: string;
  name: string;
  servingLabel: string;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatsG: number;
  approxCostInr: number;
  vegType: 'veg' | 'egg' | 'non_veg';
}

export interface MealEntry {
  id: string;
  slot: MealSlot;
  foodName: string;
  servingLabel: string;
  quantity: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatsG: number;
}

export interface SupplementLog {
  proteinPowderScoops: number;
  creatineGrams: number;
  massGainerScoops: number;
  waterLiters: number;
}

export interface RecoveryLog {
  bedTime: string;
  wakeTime: string;
  sleepHours: number | null;
  soreness: number; // 0 = not logged, 1..5
  recoveryRating: number; // 0 = not logged, 1..5
  notes: string;
}

export interface DailyLog {
  date: string; // YYYY-MM-DD
  isRestDay: boolean;
  gym: GymSession;
  exercises: ExerciseEntry[];
  meals: MealEntry[];
  supplements: SupplementLog;
  recovery: RecoveryLog;
  checkInCompleted: boolean;
}

export interface WorkoutDaySchedule {
  dayIndex: number; // 0 = Monday ... 6 = Sunday
  dayName: string;
  focus: string;
  muscleGroups: string[];
  isRest: boolean;
  suggestedExercises: string[];
  notes: string;
}

export interface WeeklyReportSummary {
  weekStart: string;
  weekEnd: string;
  loggedDays: number;
  gymDays: number;
  restDays: number;
  totalWorkoutMinutes: number;
  totalCardioMinutes: number;
  exercisesCompleted: number;
  dietLoggedDays: number;
  avgCalories: number | null;
  avgProteinG: number | null;
  avgCarbsG: number | null;
  avgFatsG: number | null;
  avgWaterLiters: number | null;
  sleepLoggedDays: number;
  avgSleepHours: number | null;
  strengthImprovements: Array<{
    exercise: string;
    previousMaxKg: number;
    currentMaxKg: number;
    deltaKg: number;
  }>;
  suggestions: string[];
  dailyBreakdown: Array<{
    date: string;
    dayLabel: string;
    workoutMinutes: number;
    proteinG: number;
    calories: number;
    sleepHours: number;
    waterLiters: number;
  }>;
}

export interface MacroTotals {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatsG: number;
  mealCount: number;
}

export interface NutritionTargets {
  bmr: number;
  tdee: number;
  targetCalories: number;
  proteinG: number;
  carbsG: number;
  fatsG: number;
  waterLiters: number;
}

export type AppView =
  | 'overview'
  | 'workout'
  | 'diet'
  | 'recovery'
  | 'checkin'
  | 'report'
  | 'profile';
