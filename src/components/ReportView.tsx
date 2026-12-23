import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { computeWeeklyReport, formatDuration } from '../utils/fitnessMath';
import type { DailyLog, NutritionTargets, UserProfile } from '../types/fitness';

interface ReportViewProps {
  selectedDate: string;
  logsByDate: Record<string, DailyLog>;
  profile: UserProfile;
  targets: NutritionTargets | null;
  savedCoachNotes: string;
  onSaveCoachNotes: (weekEnd: string, notes: string) => void;
  onLoadSampleWeek: () => void;
}

export function ReportView({
  selectedDate,
  logsByDate,
  profile,
  targets,
  savedCoachNotes,
  onSaveCoachNotes,
  onLoadSampleWeek,
}: ReportViewProps) {
  const report = computeWeeklyReport(logsByDate, selectedDate, targets);
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleGenerateNotes = async () => {
    setErrorMsg('');
    setGenerating(true);
    try {
      const res = await fetch('/api/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profileContext: {
            age: profile.age,
            location: profile.location,
            goal: profile.goal,
            weightKg: profile.weightKg ?? null,
            heightCm: profile.heightCm ?? null,
            targets: targets ?? null,
          },
          weeklySummary: report,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Could not generate coach notes.');
      } else if (data.notes) {
        onSaveCoachNotes(report.weekEnd, data.notes);
      }
    } catch {
      setErrorMsg('Network error reaching the report service.');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Sunday Progress Report</h1>
          <p className="text-sm text-slate-600 mt-1">
            Week of {report.weekStart} to {report.weekEnd} · Calculated strictly from your real logged days
          </p>
        </div>
        <div className="flex items-center gap-2">
          {report.loggedDays === 0 && (
            <button
              type="button"
              onClick={onLoadSampleWeek}
              className="px-4 py-2 text-sm font-medium text-teal-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              Load Sample Week
            </button>
          )}
          <button
            type="button"
            onClick={handleGenerateNotes}
            disabled={generating}
            className="px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            {generating ? 'Writing Report...' : 'Generate Coach Notes'}
          </button>
        </div>
      </div>

      {/* Report Metrics Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-3 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 border-collapse">
        <div className="p-5 border-b lg:border-r border-slate-200 space-y-1">
          <p className="text-xs font-medium text-slate-500">Gym Attendance</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {report.gymDays} / 6 days
          </p>
          <p className="text-xs text-slate-500">{report.restDays} rest day(s) logged</p>
        </div>
        <div className="p-5 border-b lg:border-r border-slate-200 space-y-1">
          <p className="text-xs font-medium text-slate-500">Total Workout Hours</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {formatDuration(report.totalWorkoutMinutes)}
          </p>
          <p className="text-xs text-slate-500 tabular-nums">
            Cardio: {report.totalCardioMinutes} min
          </p>
        </div>
        <div className="p-5 border-b border-slate-200 space-y-1">
          <p className="text-xs font-medium text-slate-500">Exercises Completed</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {report.exercisesCompleted}
          </p>
          <p className="text-xs text-slate-500">Total exercise entries</p>
        </div>
        <div className="p-5 lg:border-r border-slate-200 space-y-1">
          <p className="text-xs font-medium text-slate-500">Diet Consistency</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {report.dietLoggedDays} / 7 days
          </p>
          <p className="text-xs text-slate-500 tabular-nums">
            {report.avgCalories !== null ? `Avg ${report.avgCalories} kcal/day` : 'No meals logged'}
          </p>
        </div>
        <div className="p-5 lg:border-r border-slate-200 space-y-1">
          <p className="text-xs font-medium text-slate-500">Estimated Avg Protein</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {report.avgProteinG !== null ? `${report.avgProteinG}g` : '—'}
          </p>
          <p className="text-xs text-slate-500 tabular-nums">
            {targets ? `Target ${targets.proteinG}g/day` : 'Set weight for target'}
          </p>
        </div>
        <div className="p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500">Sleep Consistency</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {report.avgSleepHours !== null ? `${report.avgSleepHours}h` : '—'}
          </p>
          <p className="text-xs text-slate-500">
            {report.sleepLoggedDays} / 7 nights logged
          </p>
        </div>
      </section>

      {/* Protein & Workout Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <h2 className="text-base font-semibold text-slate-900">Daily Protein Intake (g)</h2>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={report.dailyBreakdown} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="dayLabel" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(value: unknown) => [`${value} g`, 'Protein']} />
                <Bar dataKey="proteinG" fill="#0F766E" radius={[6, 6, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <h2 className="text-base font-semibold text-slate-900">Daily Workout Minutes</h2>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={report.dailyBreakdown} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="dayLabel" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(value: unknown) => [`${value} min`, 'Workout']} />
                <Bar dataKey="workoutMinutes" fill="#334155" radius={[6, 6, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Strength Improvements & Next Week Suggestions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Strength Improvements vs Last Week</h2>
          {report.strengthImprovements.length === 0 ? (
            <p className="text-sm text-slate-500">
              No week-over-week lift increases detected yet. Once two consecutive weeks contain the same exercise name, weight gains appear here automatically.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {report.strengthImprovements.map((item) => (
                <div key={item.exercise} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                  <span className="font-medium text-slate-900">{item.exercise}</span>
                  <span className="font-mono tabular-nums text-xs text-teal-800 whitespace-nowrap">
                    {item.previousMaxKg} kg → {item.currentMaxKg} kg (+{item.deltaKg} kg)
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Suggestions for Next Week</h2>
          <ul className="space-y-2.5 text-sm text-slate-700 leading-relaxed">
            {report.suggestions.map((s, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="text-teal-700 font-semibold">{idx + 1}.</span>
                <span>{s}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Saved AI Coach Notes */}
      {(savedCoachNotes || errorMsg) && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <h2 className="text-base font-semibold text-slate-900">Coach Weekly Review</h2>
          {errorMsg && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3" role="alert">
              {errorMsg}
            </p>
          )}
          {savedCoachNotes && (
            <div className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
              {savedCoachNotes}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
