import { ArrowRight, CheckCircle2, Dumbbell, Utensils } from 'lucide-react';
import { MEAL_SLOTS } from '../data/indianFitnessData';
import {
  calculateDailyMacros,
  formatDuration,
  getWeekdayMondayIndex,
} from '../utils/fitnessMath';
import type {
  AppView,
  DailyLog,
  NutritionTargets,
  UserProfile,
  WorkoutDaySchedule,
} from '../types/fitness';

interface OverviewViewProps {
  selectedDate: string;
  todayLog: DailyLog;
  profile: UserProfile;
  targets: NutritionTargets | null;
  schedule: WorkoutDaySchedule[];
  onNavigate: (view: AppView) => void;
  onLoadSampleWeek: () => void;
  hasAnyLogs: boolean;
}

const GYM_BANNER_SRC = '/src/assets/images/gym_editorial_banner_1798005943729.jpg';

export function OverviewView({
  selectedDate,
  todayLog,
  profile,
  targets,
  schedule,
  onNavigate,
  onLoadSampleWeek,
  hasAnyLogs,
}: OverviewViewProps) {
  const dayIdx = getWeekdayMondayIndex(selectedDate);
  const scheduledDay = schedule[dayIdx];
  const macros = calculateDailyMacros(todayLog);
  const hasGym = todayLog.gym.durationMinutes > 0 || todayLog.exercises.length > 0;
  const hasMeals = todayLog.meals.length > 0 || macros.calories > 0;
  const waterL = todayLog.supplements.waterLiters || 0;
  const sleepH = todayLog.recovery.sleepHours;

  const profileMissingFields: string[] = [];
  if (!profile.weightKg) profileMissingFields.push('weight');
  if (!profile.heightCm) profileMissingFields.push('height');
  if (!profile.foodPreferences?.trim()) profileMissingFields.push('food preferences');

  return (
    <div className="space-y-6">
      {/* Editorial Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="lg:col-span-7 p-6 md:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <p className="text-xs font-medium text-slate-500">
              {scheduledDay?.dayName || 'Today'} · {selectedDate} · {profile.location}
            </p>
            <h1 className="text-2xl md:text-4xl font-semibold tracking-tight text-slate-900 [text-wrap:balance]">
              {scheduledDay?.isRest
                ? 'Rest and recovery day'
                : `${scheduledDay?.focus || 'Training session'} planned`}
            </h1>
            <p className="text-sm md:text-base text-slate-600 leading-relaxed max-w-xl">
              {scheduledDay?.notes ||
                'Track your gym timings, lifts, affordable Indian meals, hydration, and sleep so Sunday reports reflect real progress.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('checkin')}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
            >
              <span>Daily Check-In</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('workout')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <span>Log Workout</span>
            </button>
            {!hasAnyLogs && (
              <button
                type="button"
                onClick={onLoadSampleWeek}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-teal-800 hover:text-teal-900 hover:underline transition-colors whitespace-nowrap shrink-0"
              >
                <span>Load Sample Week</span>
              </button>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 relative min-h-[220px] bg-slate-900">
          <img
            src={GYM_BANNER_SRC}
            alt="Early morning neighborhood strength gym with racked barbells"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-transparent flex items-end p-5">
            <div className="text-white space-y-1">
              <p className="text-xs text-slate-200">Weekly Split Focus</p>
              <p className="text-base font-medium font-display">
                {profile.goal}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Profile Setup Prompt when missing real measurements */}
      {profileMissingFields.length > 0 && (
        <section className="bg-amber-50 border border-amber-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-amber-900">
              Complete your fitness profile for personalized calorie and protein targets
            </h2>
            <p className="text-sm text-amber-800">
              Still needed: {profileMissingFields.join(', ')}. We never invent missing body stats or targets.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="px-4 py-2 text-sm font-medium text-amber-950 bg-white border border-amber-300 rounded-lg hover:bg-amber-100 transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
          >
            Update Profile
          </button>
        </section>
      )}

      {/* 4-Column KPI Strip (strictly unboxed single elevation, tabular numerals) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500">Workout Duration</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {todayLog.isRestDay && !hasGym ? 'Rest' : formatDuration(todayLog.gym.durationMinutes)}
          </p>
          <p className="text-xs text-slate-500">
            {hasGym
              ? `${todayLog.exercises.length} exercise(s) logged`
              : todayLog.isRestDay
              ? 'Recovery day'
              : 'Not logged yet'}
          </p>
        </div>

        <div className="p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500">Protein Intake</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {hasMeals ? `${Math.round(macros.proteinG)}g` : '—'}
          </p>
          <p className="text-xs text-slate-500 tabular-nums">
            {targets ? `Target ${targets.proteinG}g / day` : 'Set weight for target'}
          </p>
        </div>

        <div className="p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500">Water Intake</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {waterL > 0 ? `${waterL.toFixed(1)}L` : '—'}
          </p>
          <p className="text-xs text-slate-500 tabular-nums">
            {targets ? `Target ${targets.waterLiters.toFixed(1)}L / day` : 'Aim for 3.0–3.5L'}
          </p>
        </div>

        <div className="p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500">Sleep Duration</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {sleepH !== null && sleepH > 0 ? `${sleepH.toFixed(1)}h` : '—'}
          </p>
          <p className="text-xs text-slate-500">
            {todayLog.recovery.recoveryRating > 0
              ? `Recovery ${todayLog.recovery.recoveryRating}/5`
              : 'Not logged yet'}
          </p>
        </div>
      </section>

      {/* Two-Column Action & Summary Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Dumbbell className="w-4 h-4 text-teal-700" aria-hidden="true" />
              <h2 className="text-base font-semibold text-slate-900">Today’s Training Plan</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('workout')}
              className="text-xs font-medium text-teal-700 hover:underline whitespace-nowrap shrink-0"
            >
              Open Workout Log
            </button>
          </div>

          {todayLog.exercises.length > 0 ? (
            <div className="divide-y divide-slate-100">
              {todayLog.exercises.slice(0, 6).map((ex) => (
                <div key={ex.id} className="py-2.5 flex items-center justify-between gap-4 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 truncate">{ex.name}</p>
                    <p className="text-xs text-slate-500">{ex.muscleGroup} · Rest {ex.restSeconds}s</p>
                  </div>
                  <p className="font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap shrink-0">
                    {ex.sets} × {ex.reps} @ {ex.weightKg}kg
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-2 text-sm text-slate-600">
              <p>
                No exercises logged for <span className="font-mono">{selectedDate}</span> yet.
                Suggested movements for {scheduledDay?.focus || 'today'}:
              </p>
              <ul className="space-y-1.5 text-slate-700">
                {(scheduledDay?.suggestedExercises || []).map((name) => (
                  <li key={name} className="flex items-center gap-2">
                    <span className="text-slate-400">·</span>
                    <span>{name}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Utensils className="w-4 h-4 text-teal-700" aria-hidden="true" />
              <h2 className="text-base font-semibold text-slate-900">Daily Meal Checkpoints</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('diet')}
              className="text-xs font-medium text-teal-700 hover:underline whitespace-nowrap shrink-0"
            >
              Log Indian Meals
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {MEAL_SLOTS.map((slot) => {
              const items = todayLog.meals.filter((m) => m.slot === slot.id);
              const slotProtein = Math.round(
                items.reduce((sum, item) => sum + item.proteinG * item.quantity, 0) * 10,
              ) / 10;
              const slotCal = Math.round(
                items.reduce((sum, item) => sum + item.calories * item.quantity, 0),
              );
              return (
                <div key={slot.id} className="py-2 flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-800 flex items-center gap-1.5">
                      {items.length > 0 && (
                        <CheckCircle2 className="w-3.5 h-3.5 text-teal-700 shrink-0" aria-hidden="true" />
                      )}
                      <span className="truncate">{slot.label}</span>
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {items.length > 0
                        ? items.map((i) => `${i.foodName}${i.quantity !== 1 ? ` ×${i.quantity}` : ''}`).join(', ')
                        : slot.timing}
                    </p>
                  </div>
                  <p className="font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap shrink-0">
                    {items.length > 0 ? `${slotCal} kcal · ${slotProtein}g P` : '—'}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
