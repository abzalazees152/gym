import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { calculateSleepHours, getWeekDates } from '../utils/fitnessMath';
import type { DailyLog } from '../types/fitness';

interface RecoveryViewProps {
  selectedDate: string;
  log: DailyLog;
  logsByDate: Record<string, DailyLog>;
  onUpdateLog: (updater: (prev: DailyLog) => DailyLog) => void;
}

const SORENESS_LABELS = ['Not logged', '1 · Fresh', '2 · Mild', '3 · Moderate', '4 · Heavy', '5 · Very sore'];
const RECOVERY_LABELS = ['Not logged', '1 · Exhausted', '2 · Low', '3 · Okay', '4 · Good', '5 · Peak'];

export function RecoveryView({
  selectedDate,
  log,
  logsByDate,
  onUpdateLog,
}: RecoveryViewProps) {
  const weekDates = getWeekDates(selectedDate);
  const dayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const chartData = weekDates.map((d, idx) => ({
    day: dayLabels[idx],
    date: d,
    sleepHours: logsByDate[d]?.recovery?.sleepHours ?? 0,
  }));

  const handleTimeChange = (field: 'bedTime' | 'wakeTime', value: string) => {
    onUpdateLog((prev) => {
      const bedTime = field === 'bedTime' ? value : prev.recovery.bedTime;
      const wakeTime = field === 'wakeTime' ? value : prev.recovery.wakeTime;
      const autoHours = calculateSleepHours(bedTime, wakeTime);
      return {
        ...prev,
        recovery: {
          ...prev.recovery,
          bedTime,
          wakeTime,
          sleepHours: autoHours ?? prev.recovery.sleepHours,
        },
      };
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Sleep &amp; Recovery</h1>
        <p className="text-sm text-slate-600 mt-1">
          {selectedDate} · Muscle growth happens during recovery, not just inside the gym.
        </p>
      </div>

      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <label className="space-y-1.5">
            <span className="text-xs font-medium text-slate-600">Sleeping time</span>
            <input
              type="time"
              value={log.recovery.bedTime}
              onChange={(e) => handleTimeChange('bedTime', e.target.value)}
              className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </label>
          <label className="space-y-1.5">
            <span className="text-xs font-medium text-slate-600">Waking time</span>
            <input
              type="time"
              value={log.recovery.wakeTime}
              onChange={(e) => handleTimeChange('wakeTime', e.target.value)}
              className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </label>
          <label className="space-y-1.5">
            <span className="text-xs font-medium text-slate-600">Total sleep (hours)</span>
            <input
              type="number"
              step="0.5"
              min={0}
              max={24}
              value={log.recovery.sleepHours ?? ''}
              placeholder="Auto-calculated"
              onChange={(e) =>
                onUpdateLog((prev) => ({
                  ...prev,
                  recovery: {
                    ...prev.recovery,
                    sleepHours: e.target.value === '' ? null : Number(e.target.value),
                  },
                }))
              }
              className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </label>
          <div className="flex items-end pb-2">
            <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={log.isRestDay}
                onChange={(e) =>
                  onUpdateLog((prev) => ({ ...prev, isRestDay: e.target.checked }))
                }
                className="w-4 h-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
              />
              <span>Rest day logged</span>
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 border-t border-slate-100">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-600">Muscle soreness</span>
              <span className="text-slate-800">{SORENESS_LABELS[log.recovery.soreness] || 'Not logged'}</span>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {[1, 2, 3, 4, 5].map((val) => (
                <button
                  key={val}
                  type="button"
                  aria-pressed={log.recovery.soreness === val}
                  onClick={() =>
                    onUpdateLog((prev) => ({
                      ...prev,
                      recovery: { ...prev.recovery, soreness: val },
                    }))
                  }
                  className={`h-10 text-sm font-mono rounded-lg border transition-colors ${
                    log.recovery.soreness === val
                      ? 'bg-teal-700 text-white border-teal-700'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {val}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-600">Recovery feeling</span>
              <span className="text-slate-800">{RECOVERY_LABELS[log.recovery.recoveryRating] || 'Not logged'}</span>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {[1, 2, 3, 4, 5].map((val) => (
                <button
                  key={val}
                  type="button"
                  aria-pressed={log.recovery.recoveryRating === val}
                  onClick={() =>
                    onUpdateLog((prev) => ({
                      ...prev,
                      recovery: { ...prev.recovery, recoveryRating: val },
                    }))
                  }
                  className={`h-10 text-sm font-mono rounded-lg border transition-colors ${
                    log.recovery.recoveryRating === val
                      ? 'bg-teal-700 text-white border-teal-700'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {val}
                </button>
              ))}
            </div>
          </div>
        </div>

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-slate-600">Recovery notes (sore muscles, stress, energy)</span>
          <textarea
            rows={2}
            value={log.recovery.notes}
            onChange={(e) =>
              onUpdateLog((prev) => ({
                ...prev,
                recovery: { ...prev.recovery, notes: e.target.value },
              }))
            }
            placeholder="e.g. Quads still tight from Thursday leg day; took 20-minute walk."
            className="w-full p-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </label>
      </section>

      {/* Weekly Sleep Chart */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">This Week’s Sleep Hours</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Target 7–9 hours nightly for optimal strength recovery and hormone balance.
          </p>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
              <YAxis domain={[0, 10]} tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
              <Tooltip
                cursor={{ fill: '#F1F5F9' }}
                formatter={(value: unknown) => [`${Number(value).toFixed(1)} hrs`, 'Sleep']}
              />
              <Bar dataKey="sleepHours" fill="#0F766E" radius={[6, 6, 0, 0]} maxBarSize={44} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}
