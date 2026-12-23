import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { MUSCLE_GROUP_OPTIONS } from '../data/indianFitnessData';
import {
  calculateDurationMinutes,
  formatDuration,
  getWeekdayMondayIndex,
} from '../utils/fitnessMath';
import type { DailyLog, ExerciseEntry, WorkoutDaySchedule } from '../types/fitness';

interface WorkoutViewProps {
  selectedDate: string;
  log: DailyLog;
  schedule: WorkoutDaySchedule[];
  onUpdateLog: (updater: (prev: DailyLog) => DailyLog) => void;
  onUpdateSchedule: (next: WorkoutDaySchedule[]) => void;
}

export function WorkoutView({
  selectedDate,
  log,
  schedule,
  onUpdateLog,
  onUpdateSchedule,
}: WorkoutViewProps) {
  const dayIdx = getWeekdayMondayIndex(selectedDate);
  const todaySchedule = schedule[dayIdx];

  const [exName, setExName] = useState('');
  const [exGroup, setExGroup] = useState(todaySchedule?.muscleGroups[0] || 'Chest');
  const [exSets, setExSets] = useState('3');
  const [exReps, setExReps] = useState('10');
  const [exWeight, setExWeight] = useState('');
  const [exRest, setExRest] = useState('90');
  const [formError, setFormError] = useState('');
  const [editingDayIdx, setEditingDayIdx] = useState<number | null>(null);
  const [editFocus, setEditFocus] = useState('');
  const [editNotes, setEditNotes] = useState('');

  const handleTimeChange = (field: 'startTime' | 'endTime', value: string) => {
    onUpdateLog((prev) => {
      const startTime = field === 'startTime' ? value : prev.gym.startTime;
      const endTime = field === 'endTime' ? value : prev.gym.endTime;
      return {
        ...prev,
        isRestDay: false,
        gym: {
          ...prev.gym,
          startTime,
          endTime,
          durationMinutes: calculateDurationMinutes(startTime, endTime),
        },
      };
    });
  };

  const toggleMuscleGroup = (group: string) => {
    onUpdateLog((prev) => {
      const exists = prev.gym.muscleGroups.includes(group);
      const next = exists
        ? prev.gym.muscleGroups.filter((g) => g !== group)
        : [...prev.gym.muscleGroups, group].slice(0, 8);
      return {
        ...prev,
        isRestDay: next.length === 0 ? prev.isRestDay : false,
        gym: { ...prev.gym, muscleGroups: next },
      };
    });
  };

  const handleAddExercise = (e: React.FormEvent, presetName?: string) => {
    e.preventDefault();
    const cleanName = (presetName ?? exName).trim();
    if (!cleanName) {
      setFormError('Enter an exercise name before adding.');
      return;
    }
    const setsNum = Number(exSets);
    const weightNum = exWeight === '' ? 0 : Number(exWeight);
    const restNum = Number(exRest);

    if (!Number.isFinite(setsNum) || setsNum < 1 || setsNum > 30) {
      setFormError('Sets must be between 1 and 30.');
      return;
    }
    if (!Number.isFinite(weightNum) || weightNum < 0 || weightNum > 500) {
      setFormError('Weight must be between 0 and 500 kg.');
      return;
    }

    setFormError('');
    const newEntry: ExerciseEntry = {
      id: `ex-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName,
      muscleGroup: exGroup,
      sets: Math.round(setsNum),
      reps: exReps.trim() || '10',
      weightKg: Math.round(weightNum * 10) / 10,
      restSeconds: Number.isFinite(restNum) && restNum >= 0 ? Math.round(restNum) : 90,
    };

    onUpdateLog((prev) => ({
      ...prev,
      isRestDay: false,
      gym: {
        ...prev.gym,
        muscleGroups: prev.gym.muscleGroups.includes(exGroup)
          ? prev.gym.muscleGroups
          : [...prev.gym.muscleGroups, exGroup].slice(0, 8),
      },
      exercises: [...prev.exercises, newEntry].slice(0, 25),
    }));

    if (!presetName) {
      setExName('');
      setExWeight('');
    }
  };

  const handleRemoveExercise = (id: string) => {
    onUpdateLog((prev) => ({
      ...prev,
      exercises: prev.exercises.filter((ex) => ex.id !== id),
    }));
  };

  const startEditDay = (day: WorkoutDaySchedule) => {
    setEditingDayIdx(day.dayIndex);
    setEditFocus(day.focus);
    setEditNotes(day.notes);
  };

  const saveEditDay = () => {
    if (editingDayIdx === null) return;
    const updated = schedule.map((d) =>
      d.dayIndex === editingDayIdx
        ? {
            ...d,
            focus: editFocus.trim() || d.focus,
            isRest: (editFocus.trim() || d.focus).toLowerCase().includes('rest'),
            notes: editNotes.trim(),
          }
        : d,
    );
    onUpdateSchedule(updated);
    setEditingDayIdx(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Daily Gym Tracking</h1>
          <p className="text-sm text-slate-600 mt-1">
            {todaySchedule?.dayName} · {selectedDate} · Scheduled: {todaySchedule?.focus}
          </p>
        </div>
        <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={log.isRestDay}
            onChange={(e) =>
              onUpdateLog((prev) => ({ ...prev, isRestDay: e.target.checked }))
            }
            className="w-4 h-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
          />
          <span>Mark as rest day</span>
        </label>
      </div>

      {/* Session Timing & Muscle Groups */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-600">Gym start time</span>
            <input
              type="time"
              value={log.gym.startTime}
              onChange={(e) => handleTimeChange('startTime', e.target.value)}
              className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-600">Gym ending time</span>
            <input
              type="time"
              value={log.gym.endTime}
              onChange={(e) => handleTimeChange('endTime', e.target.value)}
              className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </label>

          <div className="space-y-1.5">
            <span className="text-xs font-medium text-slate-600 block">Total workout duration</span>
            <div className="h-10 px-3 flex items-center bg-slate-50 border border-slate-200 rounded-lg text-sm font-mono tabular-nums font-medium text-slate-900">
              {formatDuration(log.gym.durationMinutes)}
            </div>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-600">Cardio duration (min)</span>
            <input
              type="number"
              min={0}
              max={300}
              value={log.gym.cardioMinutes || ''}
              placeholder="0"
              onChange={(e) =>
                onUpdateLog((prev) => ({
                  ...prev,
                  gym: { ...prev.gym, cardioMinutes: Number(e.target.value) || 0 },
                }))
              }
              className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </label>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium text-slate-600">Muscle groups trained</p>
          <div className="flex flex-wrap gap-2">
            {MUSCLE_GROUP_OPTIONS.map((group) => {
              const active = log.gym.muscleGroups.includes(group);
              return (
                <button
                  key={group}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleMuscleGroup(group)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-teal-700 text-white border-teal-700'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {group}
                </button>
              );
            })}
          </div>
        </div>

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-slate-600">Session notes</span>
          <input
            type="text"
            value={log.gym.notes}
            onChange={(e) =>
              onUpdateLog((prev) => ({
                ...prev,
                gym: { ...prev.gym, notes: e.target.value },
              }))
            }
            placeholder="Energy levels, PRs, joint feel, or adjustments..."
            className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </label>
      </section>

      {/* Add Exercise Form */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">Exercises Performed</h2>
          <p className="text-xs text-slate-500 tabular-nums">{log.exercises.length} / 25 logged</p>
        </div>

        <form onSubmit={(e) => handleAddExercise(e)} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <label className="md:col-span-4 space-y-1">
            <span className="text-xs font-medium text-slate-600">Exercise name</span>
            <input
              type="text"
              value={exName}
              onChange={(e) => setExName(e.target.value)}
              placeholder="e.g. Flat Barbell Bench Press"
              className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </label>

          <label className="md:col-span-2 space-y-1">
            <span className="text-xs font-medium text-slate-600">Muscle</span>
            <select
              value={exGroup}
              onChange={(e) => setExGroup(e.target.value)}
              className="w-full h-10 px-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              {MUSCLE_GROUP_OPTIONS.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </label>

          <label className="md:col-span-1 space-y-1">
            <span className="text-xs font-medium text-slate-600">Sets</span>
            <input
              type="number"
              min={1}
              max={30}
              value={exSets}
              onChange={(e) => setExSets(e.target.value)}
              className="w-full h-10 px-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </label>

          <label className="md:col-span-1 space-y-1">
            <span className="text-xs font-medium text-slate-600">Reps</span>
            <input
              type="text"
              value={exReps}
              onChange={(e) => setExReps(e.target.value)}
              placeholder="8-12"
              className="w-full h-10 px-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </label>

          <label className="md:col-span-1 space-y-1">
            <span className="text-xs font-medium text-slate-600">kg</span>
            <input
              type="number"
              step="0.5"
              min={0}
              max={500}
              value={exWeight}
              onChange={(e) => setExWeight(e.target.value)}
              placeholder="0"
              className="w-full h-10 px-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </label>

          <label className="md:col-span-1 space-y-1">
            <span className="text-xs font-medium text-slate-600">Rest (s)</span>
            <input
              type="number"
              min={0}
              max={600}
              value={exRest}
              onChange={(e) => setExRest(e.target.value)}
              className="w-full h-10 px-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </label>

          <div className="md:col-span-2">
            <button
              type="submit"
              className="w-full h-10 inline-flex items-center justify-center gap-1.5 px-4 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add Set</span>
            </button>
          </div>
        </form>

        {formError && (
          <p className="text-xs text-red-700" role="alert">{formError}</p>
        )}

        {/* Quick add from today's split */}
        {todaySchedule && todaySchedule.suggestedExercises.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-xs text-slate-500">Quick fill:</span>
            {todaySchedule.suggestedExercises.map((suggested) => (
              <button
                key={suggested}
                type="button"
                onClick={() => setExName(suggested)}
                className="text-xs text-teal-800 hover:underline px-2 py-1 rounded bg-slate-50 border border-slate-200 hover:bg-slate-100 transition-colors"
              >
                {suggested}
              </button>
            ))}
          </div>
        )}

        {/* Logged exercises table */}
        {log.exercises.length === 0 ? (
          <div className="border-t border-slate-100 pt-6 pb-2 text-center text-sm text-slate-500">
            No exercises logged for this day yet. Use the form above to record your sets, reps, weight, and rest periods.
          </div>
        ) : (
          <div className="overflow-x-auto -mx-6 px-6">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="py-2.5 pr-4">Exercise</th>
                  <th className="py-2.5 pr-4">Muscle</th>
                  <th className="py-2.5 pr-4 text-right">Sets × Reps</th>
                  <th className="py-2.5 pr-4 text-right">Weight</th>
                  <th className="py-2.5 pr-4 text-right">Rest</th>
                  <th className="py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {log.exercises.map((ex) => (
                  <tr key={ex.id} className="hover:bg-slate-50">
                    <td className="py-3 pr-4 font-medium text-slate-900">{ex.name}</td>
                    <td className="py-3 pr-4 text-slate-600">{ex.muscleGroup}</td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums text-slate-800">
                      {ex.sets} × {ex.reps}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums text-slate-800">
                      {ex.weightKg} kg
                    </td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums text-slate-600">
                      {ex.restSeconds}s
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        aria-label={`Remove ${ex.name}`}
                        onClick={() => handleRemoveExercise(ex.id)}
                        className="p-1.5 text-slate-400 hover:text-red-700 rounded transition-colors"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Weekly Workout Schedule */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Weekly Workout Schedule</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Adjust any day based on soreness, exam/work schedule, or recovery needs.
          </p>
        </div>

        <div className="divide-y divide-slate-100">
          {schedule.map((day) => {
            const isToday = day.dayIndex === dayIdx;
            const isEditing = editingDayIdx === day.dayIndex;
            return (
              <div key={day.dayIndex} className="py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
                {isEditing ? (
                  <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="space-y-1">
                      <span className="text-xs font-medium text-slate-600">{day.dayName} focus</span>
                      <input
                        type="text"
                        value={editFocus}
                        onChange={(e) => setEditFocus(e.target.value)}
                        className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-xs font-medium text-slate-600">Notes / recovery adjustment</span>
                      <input
                        type="text"
                        value={editNotes}
                        onChange={(e) => setEditNotes(e.target.value)}
                        className="w-full h-9 px-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                      />
                    </label>
                  </div>
                ) : (
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-sm font-semibold text-slate-900">
                      {day.dayName} · {day.focus}
                      {isToday && (
                        <span className="text-xs font-medium text-teal-700"> · Selected</span>
                      )}
                    </p>
                    <p className="text-xs text-slate-500">{day.notes}</p>
                  </div>
                )}

                <div className="flex items-center gap-2 shrink-0">
                  {isEditing ? (
                    <>
                      <button
                        type="button"
                        onClick={saveEditDay}
                        className="px-3 py-1.5 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800"
                      >
                        Save Day
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingDayIdx(null)}
                        className="px-3 py-1.5 text-xs font-medium text-slate-600 border border-slate-300 rounded-lg hover:bg-slate-50"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => startEditDay(day)}
                      className="px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50"
                    >
                      Adjust
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
