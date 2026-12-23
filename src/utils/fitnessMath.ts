import type {
  ActivityLevel,
  DailyLog,
  MacroTotals,
  NutritionTargets,
  UserProfile,
  WeeklyReportSummary,
} from '../types/fitness';

/**
 * Formats a Date object as YYYY-MM-DD in local time.
 */
export function formatDateId(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Parses HH:MM (24h) into minutes since midnight, or null if invalid.
 */
export function parseTimeToMinutes(timeStr: string): number | null {
  if (!timeStr || !/^\d{1,2}:\d{2}$/.test(timeStr.trim())) {
    return null;
  }
  const [hStr, mStr] = timeStr.trim().split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return null;
  }
  return h * 60 + m;
}

/**
 * Calculates workout duration in minutes between two HH:MM times.
 * Returns 0 if either time is missing or invalid. Handles overnight wrap.
 */
export function calculateDurationMinutes(startTime: string, endTime: string): number {
  const start = parseTimeToMinutes(startTime);
  const end = parseTimeToMinutes(endTime);
  if (start === null || end === null) return 0;
  let diff = end - start;
  if (diff < 0) {
    diff += 24 * 60;
  }
  return diff <= 600 ? diff : 0;
}

/**
 * Calculates sleep hours between bedTime and wakeTime (handles overnight wrap e.g. 23:30 -> 07:00 = 7.5).
 * Returns null if either time is missing or invalid.
 */
export function calculateSleepHours(bedTime: string, wakeTime: string): number | null {
  const bed = parseTimeToMinutes(bedTime);
  const wake = parseTimeToMinutes(wakeTime);
  if (bed === null || wake === null) return null;
  let diff = wake - bed;
  if (diff <= 0) {
    diff += 24 * 60;
  }
  if (diff > 24 * 60) return null;
  return Math.round((diff / 60) * 10) / 10;
}

/**
 * Formats duration in minutes to a concise string like "1h 15m" or "45m".
 */
export function formatDuration(minutes: number): string {
  if (!minutes || minutes <= 0) return '—';
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

/**
 * Returns 0 for Monday through 6 for Sunday.
 */
export function getWeekdayMondayIndex(dateId: string): number {
  const [y, m, d] = dateId.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return (dt.getDay() + 6) % 7;
}

/**
 * Returns the Monday..Sunday YYYY-MM-DD array containing the given dateId.
 */
export function getWeekDates(anchorDateId: string): string[] {
  const [y, m, d] = anchorDateId.split('-').map(Number);
  const anchor = new Date(y, (m || 1) - 1, d || 1);
  const offsetToMonday = (anchor.getDay() + 6) % 7;
  const monday = new Date(anchor);
  monday.setDate(anchor.getDate() - offsetToMonday);
  const dates: string[] = [];
  for (let i = 0; i < 7; i++) {
    const cur = new Date(monday);
    cur.setDate(monday.getDate() + i);
    dates.push(formatDateId(cur));
  }
  return dates;
}

/**
 * Returns the Monday..Sunday dates immediately preceding the anchor week.
 */
export function getPreviousWeekDates(anchorDateId: string): string[] {
  const [y, m, d] = anchorDateId.split('-').map(Number);
  const prev = new Date(y, (m || 1) - 1, d || 1);
  prev.setDate(prev.getDate() - 7);
  return getWeekDates(formatDateId(prev));
}

/**
 * Creates a clean, empty DailyLog with zero invented values.
 */
export function createEmptyDailyLog(date: string, isRestDay = false): DailyLog {
  return {
    date,
    isRestDay,
    gym: {
      startTime: '',
      endTime: '',
      durationMinutes: 0,
      cardioMinutes: 0,
      muscleGroups: [],
      notes: '',
    },
    exercises: [],
    meals: [],
    supplements: {
      proteinPowderScoops: 0,
      creatineGrams: 0,
      massGainerScoops: 0,
      waterLiters: 0,
    },
    recovery: {
      bedTime: '',
      wakeTime: '',
      sleepHours: null,
      soreness: 0,
      recoveryRating: 0,
      notes: '',
    },
    checkInCompleted: false,
  };
}

/**
 * Sums nutrition macros from meals plus whey protein / mass gainer scoops logged in supplements.
 */
export function calculateDailyMacros(log: DailyLog): MacroTotals {
  let calories = 0;
  let proteinG = 0;
  let carbsG = 0;
  let fatsG = 0;

  for (const meal of log.meals) {
    const qty = Number.isFinite(meal.quantity) && meal.quantity > 0 ? meal.quantity : 1;
    calories += meal.calories * qty;
    proteinG += meal.proteinG * qty;
    carbsG += meal.carbsG * qty;
    fatsG += meal.fatsG * qty;
  }

  // Standard approximate label values for supplemental scoops (if logged)
  const whey = log.supplements?.proteinPowderScoops || 0;
  if (whey > 0) {
    calories += whey * 120;
    proteinG += whey * 24;
    carbsG += whey * 3;
    fatsG += whey * 1.5;
  }

  const gainer = log.supplements?.massGainerScoops || 0;
  if (gainer > 0) {
    calories += gainer * 380;
    proteinG += gainer * 20;
    carbsG += gainer * 70;
    fatsG += gainer * 2;
  }

  return {
    calories: Math.round(calories),
    proteinG: Math.round(proteinG * 10) / 10,
    carbsG: Math.round(carbsG * 10) / 10,
    fatsG: Math.round(fatsG * 10) / 10,
    mealCount: log.meals.length,
  };
}

const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

/**
 * Calculates daily calorie, macro, and water targets using Mifflin-St Jeor (male baseline default for young muscle gain).
 * Returns null if weightKg or heightCm are missing — never invents missing profile measurements.
 */
export function calculateNutritionTargets(profile: UserProfile): NutritionTargets | null {
  if (!profile.weightKg || !profile.heightCm || profile.weightKg <= 0 || profile.heightCm <= 0) {
    return null;
  }
  const bmr = Math.round(10 * profile.weightKg + 6.25 * profile.heightCm - 5 * profile.age + 5);
  const multiplier = ACTIVITY_MULTIPLIERS[profile.activityLevel || 'moderate'];
  const tdee = Math.round(bmr * multiplier);

  // Lean bulk surplus (~300 kcal) for muscle building goal; maintenance if cut/fat-loss mentioned
  const goalLower = (profile.goal || '').toLowerCase();
  const surplus = goalLower.includes('fat loss') || goalLower.includes('lose') || goalLower.includes('cut')
    ? -300
    : goalLower.includes('maintain')
    ? 0
    : 300;

  const targetCalories = Math.max(1500, tdee + surplus);
  const proteinG = Math.round(profile.weightKg * 1.8);
  const fatsG = Math.round((targetCalories * 0.25) / 9);
  const carbsG = Math.max(100, Math.round((targetCalories - proteinG * 4 - fatsG * 9) / 4));
  const waterLiters = Math.round(Math.max(2.5, Math.min(5, profile.weightKg * 0.045)) * 10) / 10;

  return { bmr, tdee, targetCalories, proteinG, carbsG, fatsG, waterLiters };
}

/**
 * Aggregates a real Sunday Progress Report strictly from logged data (nulls when data is missing).
 */
export function computeWeeklyReport(
  logsByDate: Record<string, DailyLog>,
  anchorDateId: string,
  targets: NutritionTargets | null,
): WeeklyReportSummary {
  const weekDates = getWeekDates(anchorDateId);
  const prevDates = getPreviousWeekDates(anchorDateId);
  const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  let loggedDays = 0;
  let gymDays = 0;
  let restDays = 0;
  let totalWorkoutMinutes = 0;
  let totalCardioMinutes = 0;
  let exercisesCompleted = 0;
  let dietLoggedDays = 0;
  let calSum = 0;
  let proSum = 0;
  let carbSum = 0;
  let fatSum = 0;
  let waterLoggedDays = 0;
  let waterSum = 0;
  let sleepLoggedDays = 0;
  let sleepSum = 0;

  const currentMaxByExercise = new Map<string, { displayName: string; maxKg: number }>();
  const prevMaxByExercise = new Map<string, number>();

  const dailyBreakdown = weekDates.map((date, idx) => {
    const log = logsByDate[date];
    if (!log) {
      return {
        date,
        dayLabel: dayNames[idx],
        workoutMinutes: 0,
        proteinG: 0,
        calories: 0,
        sleepHours: 0,
        waterLiters: 0,
      };
    }

    const hasGym = log.gym.durationMinutes > 0 || log.exercises.length > 0;
    const macros = calculateDailyMacros(log);
    const hasDiet = log.meals.length > 0 || macros.calories > 0;
    const hasSleep = log.recovery.sleepHours !== null && log.recovery.sleepHours > 0;
    const hasWater = (log.supplements.waterLiters || 0) > 0;

    if (hasGym || hasDiet || hasSleep || hasWater || log.isRestDay || log.checkInCompleted) {
      loggedDays += 1;
    }
    if (log.isRestDay && !hasGym) {
      restDays += 1;
    }
    if (hasGym) {
      gymDays += 1;
      totalWorkoutMinutes += log.gym.durationMinutes || 0;
      totalCardioMinutes += log.gym.cardioMinutes || 0;
      exercisesCompleted += log.exercises.length;
      for (const ex of log.exercises) {
        const key = ex.name.trim().toLowerCase();
        if (!key || !ex.weightKg) continue;
        const prev = currentMaxByExercise.get(key);
        if (!prev || ex.weightKg > prev.maxKg) {
          currentMaxByExercise.set(key, { displayName: ex.name.trim(), maxKg: ex.weightKg });
        }
      }
    }
    if (hasDiet) {
      dietLoggedDays += 1;
      calSum += macros.calories;
      proSum += macros.proteinG;
      carbSum += macros.carbsG;
      fatSum += macros.fatsG;
    }
    if (hasWater) {
      waterLoggedDays += 1;
      waterSum += log.supplements.waterLiters;
    }
    if (hasSleep && log.recovery.sleepHours !== null) {
      sleepLoggedDays += 1;
      sleepSum += log.recovery.sleepHours;
    }

    return {
      date,
      dayLabel: dayNames[idx],
      workoutMinutes: log.gym.durationMinutes || 0,
      proteinG: Math.round(macros.proteinG),
      calories: macros.calories,
      sleepHours: log.recovery.sleepHours ?? 0,
      waterLiters: log.supplements.waterLiters || 0,
    };
  });

  // Previous week max lifts for real strength comparisons
  for (const date of prevDates) {
    const log = logsByDate[date];
    if (!log) continue;
    for (const ex of log.exercises) {
      const key = ex.name.trim().toLowerCase();
      if (!key || !ex.weightKg) continue;
      const prev = prevMaxByExercise.get(key) ?? 0;
      if (ex.weightKg > prev) {
        prevMaxByExercise.set(key, ex.weightKg);
      }
    }
  }

  const strengthImprovements: WeeklyReportSummary['strengthImprovements'] = [];
  for (const [key, current] of currentMaxByExercise.entries()) {
    const previousMaxKg = prevMaxByExercise.get(key);
    if (previousMaxKg !== undefined && current.maxKg > previousMaxKg) {
      strengthImprovements.push({
        exercise: current.displayName,
        previousMaxKg,
        currentMaxKg: current.maxKg,
        deltaKg: Math.round((current.maxKg - previousMaxKg) * 10) / 10,
      });
    }
  }
  strengthImprovements.sort((a, b) => b.deltaKg - a.deltaKg);

  const avgCalories = dietLoggedDays > 0 ? Math.round(calSum / dietLoggedDays) : null;
  const avgProteinG = dietLoggedDays > 0 ? Math.round(proSum / dietLoggedDays) : null;
  const avgCarbsG = dietLoggedDays > 0 ? Math.round(carbSum / dietLoggedDays) : null;
  const avgFatsG = dietLoggedDays > 0 ? Math.round(fatSum / dietLoggedDays) : null;
  const avgWaterLiters = waterLoggedDays > 0 ? Math.round((waterSum / waterLoggedDays) * 10) / 10 : null;
  const avgSleepHours = sleepLoggedDays > 0 ? Math.round((sleepSum / sleepLoggedDays) * 10) / 10 : null;

  const suggestions: string[] = [];
  if (loggedDays === 0) {
    suggestions.push('No logs recorded this week yet. Start with today’s Daily Check-In so next Sunday’s report reflects your real habits.');
  } else {
    if (gymDays < 4) {
      suggestions.push(`You trained ${gymDays} day(s) this week. Aim for 5–6 consistent sessions next week, or switch to a 4-day Upper/Lower split if recovery is tight.`);
    } else if (gymDays >= 5) {
      suggestions.push(`Strong consistency with ${gymDays} gym sessions. Keep Sunday as a full rest day and try adding 1–2.5 kg on your first compound lift next week.`);
    }

    if (avgProteinG !== null && targets && avgProteinG < targets.proteinG - 15) {
      const gap = Math.round(targets.proteinG - avgProteinG);
      suggestions.push(`Average protein is ${avgProteinG} g vs your ${targets.proteinG} g target (~${gap} g short). Add 3 boiled eggs, 50 g soya chunks, or 100 g chicken breast to close the gap cheaply.`);
    } else if (avgProteinG !== null && targets) {
      suggestions.push(`Protein intake is right on track (${avgProteinG} g/day average vs ${targets.proteinG} g target).`);
    }

    if (avgSleepHours !== null && avgSleepHours < 7) {
      suggestions.push(`Average sleep is ${avgSleepHours} hrs. Muscle repair happens while you sleep—aim to get into bed 30–45 minutes earlier.`);
    }

    if (avgWaterLiters !== null && avgWaterLiters < 3) {
      suggestions.push(`Water intake averaged ${avgWaterLiters} L/day. Carry a 1 L bottle to hit at least 3–3.5 L daily, especially if taking creatine.`);
    }

    if (dietLoggedDays < 5) {
      suggestions.push(`Diet was logged on ${dietLoggedDays}/7 days. Logging all meals—even simple home dal and rice—helps spot calorie gaps accurately.`);
    }
  }

  return {
    weekStart: weekDates[0],
    weekEnd: weekDates[6],
    loggedDays,
    gymDays,
    restDays,
    totalWorkoutMinutes,
    totalCardioMinutes,
    exercisesCompleted,
    dietLoggedDays,
    avgCalories,
    avgProteinG,
    avgCarbsG,
    avgFatsG,
    avgWaterLiters,
    sleepLoggedDays,
    avgSleepHours,
    strengthImprovements,
    suggestions,
    dailyBreakdown,
  };
}

/**
 * Generates an optional deterministic 7-day sample week strictly when the user clicks "Load Sample Week".
 */
export function buildSampleWeekLogs(anchorDateId: string): Record<string, DailyLog> {
  const dates = getWeekDates(anchorDateId);
  const prevDates = getPreviousWeekDates(anchorDateId);
  const result: Record<string, DailyLog> = {};

  // Previous week baseline lifts so strength improvements show real delta
  result[prevDates[0]] = {
    ...createEmptyDailyLog(prevDates[0], false),
    gym: { startTime: '17:30', endTime: '18:40', durationMinutes: 70, cardioMinutes: 10, muscleGroups: ['Chest', 'Triceps'], notes: 'Previous week chest baseline' },
    exercises: [
      { id: 'prev-bench', name: 'Flat Barbell Bench Press', muscleGroup: 'Chest', sets: 4, reps: '8', weightKg: 45, restSeconds: 120 },
      { id: 'prev-incline', name: 'Incline Dumbbell Press', muscleGroup: 'Chest', sets: 3, reps: '10', weightKg: 15, restSeconds: 90 },
    ],
    recovery: { bedTime: '23:15', wakeTime: '06:45', sleepHours: 7.5, soreness: 3, recoveryRating: 4, notes: '' },
    supplements: { proteinPowderScoops: 1, creatineGrams: 5, massGainerScoops: 0, waterLiters: 3.2 },
    meals: [
      { id: 'pm-1', slot: 'breakfast', foodName: 'Boiled Egg (whole)', servingLabel: '1 large egg', quantity: 4, calories: 72, proteinG: 6.3, carbsG: 0.4, fatsG: 4.8 },
      { id: 'pm-2', slot: 'lunch', foodName: 'Chicken Breast (cooked)', servingLabel: '100 g cooked', quantity: 1.5, calories: 165, proteinG: 31, carbsG: 0, fatsG: 3.6 },
      { id: 'pm-3', slot: 'dinner', foodName: 'Yellow Dal (cooked)', servingLabel: '1 katori (150 g)', quantity: 2, calories: 160, proteinG: 9, carbsG: 22, fatsG: 4 },
    ],
    checkInCompleted: true,
  };
  result[prevDates[1]] = {
    ...createEmptyDailyLog(prevDates[1], false),
    gym: { startTime: '17:45', endTime: '18:55', durationMinutes: 70, cardioMinutes: 5, muscleGroups: ['Back', 'Biceps'], notes: '' },
    exercises: [
      { id: 'prev-lat', name: 'Lat Pulldown', muscleGroup: 'Back', sets: 4, reps: '10', weightKg: 40, restSeconds: 90 },
    ],
  };
  result[prevDates[3]] = {
    ...createEmptyDailyLog(prevDates[3], false),
    gym: { startTime: '18:00', endTime: '19:15', durationMinutes: 75, cardioMinutes: 0, muscleGroups: ['Quads', 'Hamstrings'], notes: '' },
    exercises: [
      { id: 'prev-squat', name: 'Barbell Back Squat', muscleGroup: 'Quads', sets: 4, reps: '8', weightKg: 55, restSeconds: 150 },
    ],
  };

  const sampleDays: Array<{
    isRestDay: boolean;
    start: string;
    end: string;
    cardio: number;
    groups: string[];
    exercises: DailyLog['exercises'];
    sleep: [string, string, number, number];
    water: number;
    creatine: number;
    whey: number;
  }> = [
    {
      isRestDay: false, start: '17:30', end: '18:45', cardio: 10, groups: ['Chest', 'Triceps'],
      exercises: [
        { id: 's-m1', name: 'Flat Barbell Bench Press', muscleGroup: 'Chest', sets: 4, reps: '8', weightKg: 50, restSeconds: 120 },
        { id: 's-m2', name: 'Incline Dumbbell Press', muscleGroup: 'Chest', sets: 3, reps: '10', weightKg: 17.5, restSeconds: 90 },
        { id: 's-m3', name: 'Tricep Rope Pushdown', muscleGroup: 'Triceps', sets: 3, reps: '12', weightKg: 20, restSeconds: 60 },
      ],
      sleep: ['23:00', '06:45', 2, 4], water: 3.5, creatine: 5, whey: 1,
    },
    {
      isRestDay: false, start: '17:40', end: '18:50', cardio: 5, groups: ['Back', 'Biceps'],
      exercises: [
        { id: 's-t1', name: 'Lat Pulldown', muscleGroup: 'Back', sets: 4, reps: '10', weightKg: 45, restSeconds: 90 },
        { id: 's-t2', name: 'Seated Cable Row', muscleGroup: 'Back', sets: 3, reps: '10', weightKg: 40, restSeconds: 90 },
        { id: 's-t3', name: 'Barbell Bicep Curl', muscleGroup: 'Biceps', sets: 3, reps: '12', weightKg: 20, restSeconds: 60 },
      ],
      sleep: ['23:15', '06:30', 3, 4], water: 3.2, creatine: 5, whey: 1,
    },
    {
      isRestDay: false, start: '17:30', end: '18:30', cardio: 15, groups: ['Shoulders', 'Abs'],
      exercises: [
        { id: 's-w1', name: 'Seated Dumbbell Overhead Press', muscleGroup: 'Shoulders', sets: 4, reps: '10', weightKg: 15, restSeconds: 90 },
        { id: 's-w2', name: 'Dumbbell Lateral Raise', muscleGroup: 'Shoulders', sets: 3, reps: '15', weightKg: 7.5, restSeconds: 60 },
        { id: 's-w3', name: 'Hanging Knee Raise', muscleGroup: 'Abs', sets: 3, reps: '15', weightKg: 0, restSeconds: 60 },
      ],
      sleep: ['23:30', '06:45', 2, 3], water: 3.0, creatine: 5, whey: 0,
    },
    {
      isRestDay: false, start: '18:00', end: '19:20', cardio: 0, groups: ['Quads', 'Hamstrings', 'Calves'],
      exercises: [
        { id: 's-th1', name: 'Barbell Back Squat', muscleGroup: 'Quads', sets: 4, reps: '8', weightKg: 60, restSeconds: 150 },
        { id: 's-th2', name: 'Romanian Deadlift', muscleGroup: 'Hamstrings', sets: 3, reps: '10', weightKg: 50, restSeconds: 120 },
        { id: 's-th3', name: 'Standing Calf Raise', muscleGroup: 'Calves', sets: 4, reps: '15', weightKg: 40, restSeconds: 60 },
      ],
      sleep: ['23:00', '07:00', 4, 3], water: 3.8, creatine: 5, whey: 1,
    },
    {
      isRestDay: false, start: '17:30', end: '18:40', cardio: 10, groups: ['Chest', 'Triceps'],
      exercises: [
        { id: 's-f1', name: 'Incline Barbell Press', muscleGroup: 'Chest', sets: 4, reps: '8', weightKg: 45, restSeconds: 120 },
        { id: 's-f2', name: 'Pec Deck Fly', muscleGroup: 'Chest', sets: 3, reps: '12', weightKg: 35, restSeconds: 60 },
      ],
      sleep: ['23:10', '06:40', 3, 4], water: 3.4, creatine: 5, whey: 1,
    },
    {
      isRestDay: false, start: '10:00', end: '11:10', cardio: 10, groups: ['Back', 'Biceps'],
      exercises: [
        { id: 's-sa1', name: 'One-Arm Dumbbell Row', muscleGroup: 'Back', sets: 4, reps: '10', weightKg: 20, restSeconds: 90 },
        { id: 's-sa2', name: 'Hammer Curl', muscleGroup: 'Biceps', sets: 3, reps: '12', weightKg: 10, restSeconds: 60 },
      ],
      sleep: ['23:45', '07:30', 2, 4], water: 3.3, creatine: 5, whey: 1,
    },
    {
      isRestDay: true, start: '', end: '', cardio: 20, groups: [],
      exercises: [],
      sleep: ['23:00', '07:30', 1, 5], water: 3.1, creatine: 5, whey: 0,
    },
  ];

  dates.forEach((date, idx) => {
    const s = sampleDays[idx];
    result[date] = {
      date,
      isRestDay: s.isRestDay,
      gym: {
        startTime: s.start,
        endTime: s.end,
        durationMinutes: s.start && s.end ? calculateDurationMinutes(s.start, s.end) : 0,
        cardioMinutes: s.cardio,
        muscleGroups: s.groups,
        notes: s.isRestDay ? 'Active recovery walk & stretching' : 'Controlled tempo on working sets',
      },
      exercises: s.exercises,
      meals: [
        { id: `${date}-m1`, slot: 'early_morning', foodName: 'Banana', servingLabel: '1 medium', quantity: 1, calories: 105, proteinG: 1.3, carbsG: 27, fatsG: 0.4 },
        { id: `${date}-m2`, slot: 'breakfast', foodName: 'Boiled Egg (whole)', servingLabel: '1 large egg', quantity: 3, calories: 72, proteinG: 6.3, carbsG: 0.4, fatsG: 4.8 },
        { id: `${date}-m3`, slot: 'breakfast', foodName: 'Rolled Oats (dry)', servingLabel: '50 g', quantity: 1, calories: 190, proteinG: 6.8, carbsG: 33, fatsG: 3.5 },
        { id: `${date}-m4`, slot: 'mid_morning', foodName: 'Roasted Peanuts', servingLabel: '30 g handful', quantity: 1, calories: 170, proteinG: 7.5, carbsG: 5, fatsG: 14 },
        { id: `${date}-m5`, slot: 'lunch', foodName: 'Steamed White Rice', servingLabel: '1 bowl (200 g cooked)', quantity: 1.5, calories: 260, proteinG: 5.4, carbsG: 56, fatsG: 0.6 },
        { id: `${date}-m6`, slot: 'lunch', foodName: 'Yellow Dal (cooked)', servingLabel: '1 katori (150 g)', quantity: 1, calories: 160, proteinG: 9, carbsG: 22, fatsG: 4 },
        { id: `${date}-m7`, slot: 'lunch', foodName: 'Chicken Breast (cooked)', servingLabel: '100 g cooked', quantity: 1.5, calories: 165, proteinG: 31, carbsG: 0, fatsG: 3.6 },
        { id: `${date}-m8`, slot: 'pre_workout', foodName: 'Banana', servingLabel: '1 medium', quantity: 1, calories: 105, proteinG: 1.3, carbsG: 27, fatsG: 0.4 },
        { id: `${date}-m9`, slot: 'post_workout', foodName: 'Boiled Egg Whites', servingLabel: '2 whites', quantity: 2, calories: 34, proteinG: 7.2, carbsG: 0.5, fatsG: 0.1 },
        { id: `${date}-m10`, slot: 'dinner', foodName: 'Whole Wheat Roti', servingLabel: '1 medium roti', quantity: 3, calories: 105, proteinG: 3.2, carbsG: 20, fatsG: 1.2 },
        { id: `${date}-m11`, slot: 'dinner', foodName: 'Paneer (cottage cheese)', servingLabel: '100 g', quantity: 0.75, calories: 265, proteinG: 18, carbsG: 3, fatsG: 20 },
        { id: `${date}-m12`, slot: 'before_bed', foodName: 'Toned Milk', servingLabel: '250 ml glass', quantity: 1, calories: 150, proteinG: 7.5, carbsG: 12, fatsG: 7.5 },
      ],
      supplements: {
        proteinPowderScoops: s.whey,
        creatineGrams: s.creatine,
        massGainerScoops: 0,
        waterLiters: s.water,
      },
      recovery: {
        bedTime: s.sleep[0],
        wakeTime: s.sleep[1],
        sleepHours: calculateSleepHours(s.sleep[0], s.sleep[1]),
        soreness: s.sleep[2],
        recoveryRating: s.sleep[3],
        notes: s.isRestDay ? 'Feeling fresh for Monday.' : '',
      },
      checkInCompleted: true,
    };
  });

  return result;
}
