import { useState } from 'react';
import { Send } from 'lucide-react';
import { calculateDailyMacros, calculateDurationMinutes } from '../utils/fitnessMath';
import type { DailyLog, NutritionTargets, UserProfile } from '../types/fitness';

interface CheckInCoachViewProps {
  selectedDate: string;
  log: DailyLog;
  profile: UserProfile;
  targets: NutritionTargets | null;
  onUpdateLog: (updater: (prev: DailyLog) => DailyLog) => void;
}

interface ChatMessage {
  role: 'user' | 'coach';
  text: string;
}

export function CheckInCoachView({
  selectedDate,
  log,
  profile,
  targets,
  onUpdateLog,
}: CheckInCoachViewProps) {
  const [wakeTime, setWakeTime] = useState(log.recovery.wakeTime || '');
  const [foodSummary, setFoodSummary] = useState('');
  const [gymStart, setGymStart] = useState(log.gym.startTime || '');
  const [exercisesSummary, setExercisesSummary] = useState(
    log.exercises.map((e) => `${e.name} (${e.sets}x${e.reps} ${e.weightKg}kg)`).join(', '),
  );
  const [gymEnd, setGymEnd] = useState(log.gym.endTime || '');
  const [waterLiters, setWaterLiters] = useState(
    log.supplements.waterLiters > 0 ? String(log.supplements.waterLiters) : '',
  );
  const [sleepHours, setSleepHours] = useState(
    log.recovery.sleepHours !== null ? String(log.recovery.sleepHours) : '',
  );
  const [checkInStatus, setCheckInStatus] = useState('');

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [prompt, setPrompt] = useState('');
  const [loadingCoach, setLoadingCoach] = useState(false);
  const [coachError, setCoachError] = useState('');

  const sendToCoach = async (text: string, updatedLog?: DailyLog) => {
    const cleanText = text.trim();
    if (!cleanText) return;

    setCoachError('');
    setLoadingCoach(true);
    const nextHistory: ChatMessage[] = [...messages, { role: 'user', text: cleanText }];
    setMessages(nextHistory);

    const activeLog = updatedLog || log;
    const macros = calculateDailyMacros(activeLog);

    try {
      const res = await fetch('/api/coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: cleanText,
          history: messages.slice(-8),
          profileContext: {
            age: profile.age,
            location: profile.location,
            goal: profile.goal,
            experience: profile.experience,
            dietPreference: profile.dietPreference,
            budget: profile.budget,
            weightKg: profile.weightKg ?? null,
            heightCm: profile.heightCm ?? null,
            allergies: profile.allergies || 'Not provided',
            foodPreferences: profile.foodPreferences || 'Not provided',
            targets: targets ?? null,
          },
          todayLogContext: {
            date: activeLog.date,
            isRestDay: activeLog.isRestDay,
            wakeTime: activeLog.recovery.wakeTime || 'Not logged',
            sleepHours: activeLog.recovery.sleepHours,
            gymStart: activeLog.gym.startTime || 'Not logged',
            gymEnd: activeLog.gym.endTime || 'Not logged',
            durationMinutes: activeLog.gym.durationMinutes,
            exercises: activeLog.exercises.map((e) => `${e.name} ${e.sets}x${e.reps} @ ${e.weightKg}kg`),
            macrosLogged: macros,
            waterLiters: activeLog.supplements.waterLiters || null,
            supplements: activeLog.supplements,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCoachError(data.error || 'Could not reach your coach right now.');
      } else if (data.reply) {
        setMessages([...nextHistory, { role: 'coach', text: data.reply }]);
      }
    } catch {
      setCoachError('Network error reaching the coaching server.');
    } finally {
      setLoadingCoach(false);
    }
  };

  const handleCheckInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const duration = calculateDurationMinutes(gymStart, gymEnd);
    const parsedWater = waterLiters === '' ? log.supplements.waterLiters : Math.max(0, Number(waterLiters) || 0);
    const parsedSleep = sleepHours === '' ? log.recovery.sleepHours : Math.max(0, Math.min(24, Number(sleepHours) || 0));

    let nextLog: DailyLog = log;
    onUpdateLog((prev) => {
      nextLog = {
        ...prev,
        isRestDay: !gymStart && !gymEnd && !exercisesSummary.trim() ? prev.isRestDay : false,
        gym: {
          ...prev.gym,
          startTime: gymStart || prev.gym.startTime,
          endTime: gymEnd || prev.gym.endTime,
          durationMinutes: duration || prev.gym.durationMinutes,
          notes: exercisesSummary.trim()
            ? [prev.gym.notes, `Check-in exercises: ${exercisesSummary.trim()}`]
                .filter(Boolean)
                .join(' · ')
                .slice(0, 1000)
            : prev.gym.notes,
        },
        supplements: {
          ...prev.supplements,
          waterLiters: parsedWater,
        },
        recovery: {
          ...prev.recovery,
          wakeTime: wakeTime || prev.recovery.wakeTime,
          sleepHours: parsedSleep,
          notes: foodSummary.trim()
            ? [prev.recovery.notes, `Food summary: ${foodSummary.trim()}`]
                .filter(Boolean)
                .join(' · ')
                .slice(0, 1000)
            : prev.recovery.notes,
        },
        checkInCompleted: true,
      };
      return nextLog;
    });

    setCheckInStatus(`Saved check-in for ${selectedDate}. Asking coach for today’s review...`);

    const summaryPrompt = [
      `Daily check-in for ${selectedDate}:`,
      `1. Wake-up time: ${wakeTime || 'Not provided'}`,
      `2. Food eaten today: ${foodSummary.trim() || 'Not provided (see structured meals if any)'}`,
      `3. Gym start time: ${gymStart || 'Not provided'}`,
      `4. Exercises performed: ${exercisesSummary.trim() || 'Not provided'}`,
      `5. Gym finish time: ${gymEnd || 'Not provided'}`,
      `6. Water drunk: ${waterLiters ? `${waterLiters} L` : 'Not provided'}`,
      `7. Hours slept: ${sleepHours ? `${sleepHours} hrs` : 'Not provided'}`,
      'Review this honestly, point out any missing info, and give 2 practical Indian diet or recovery tips.',
    ].join('\n');

    await sendToCoach(summaryPrompt, nextLog);
    setCheckInStatus(`Saved check-in for ${selectedDate}.`);
  };

  const handleChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const msg = prompt;
    setPrompt('');
    await sendToCoach(msg);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Daily Check-In &amp; Coach</h1>
        <p className="text-sm text-slate-600 mt-1">
          {selectedDate} · Answer the 7 daily questions to update your log and get direct feedback.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Exact 7 Daily Questions */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Daily 7-Question Check-In</h2>

          <form onSubmit={handleCheckInSubmit} className="space-y-3.5">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700">1. What time did you wake up?</span>
              <input
                type="time"
                value={wakeTime}
                onChange={(e) => setWakeTime(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700">2. What did you eat today?</span>
              <textarea
                rows={2}
                value={foodSummary}
                onChange={(e) => setFoodSummary(e.target.value)}
                placeholder="e.g. 4 eggs + oats, dal rice chicken, banana pre-workout, paneer roti dinner"
                className="w-full p-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700">3. What time did you go to the gym?</span>
              <input
                type="time"
                value={gymStart}
                onChange={(e) => setGymStart(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700">4. Which exercises did you perform?</span>
              <input
                type="text"
                value={exercisesSummary}
                onChange={(e) => setExercisesSummary(e.target.value)}
                placeholder="e.g. Bench press 4x8 50kg, Incline DB 3x10, Rope pushdown"
                className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-700">5. What time did you finish?</span>
              <input
                type="time"
                value={gymEnd}
                onChange={(e) => setGymEnd(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700">6. How much water did you drink? (L)</span>
                <input
                  type="number"
                  step="0.25"
                  min={0}
                  max={20}
                  value={waterLiters}
                  placeholder="e.g. 3.5"
                  onChange={(e) => setWaterLiters(e.target.value)}
                  className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-700">7. How many hours did you sleep?</span>
                <input
                  type="number"
                  step="0.5"
                  min={0}
                  max={24}
                  value={sleepHours}
                  placeholder="e.g. 7.5"
                  onChange={(e) => setSleepHours(e.target.value)}
                  className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </label>
            </div>

            <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
              <button
                type="submit"
                disabled={loadingCoach}
                className="px-5 py-2.5 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 transition-colors"
              >
                Save Check-In &amp; Review
              </button>
              {checkInStatus && (
                <p className="text-xs text-teal-800">{checkInStatus}</p>
              )}
            </div>
          </form>
        </section>

        {/* Coach Conversation */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 flex flex-col gap-4 min-h-[480px]">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-base font-semibold text-slate-900">Ask Your Coach</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Ask about Indian meal swaps, workout form, creatine safety, or recovery adjustments.
            </p>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto max-h-[380px] pr-1">
            {messages.length === 0 ? (
              <div className="space-y-3 text-sm text-slate-600 py-4">
                <p>No messages yet. Submit your daily check-in on the left, or ask a quick question below:</p>
                <div className="flex flex-wrap gap-2">
                  {[
                    'Give me a ₹150/day Indian muscle-building diet plan',
                    'Should I take creatine or mass gainer right now?',
                    'My chest is still sore — should I adjust Friday?',
                  ].map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => sendToCoach(q)}
                      className="text-left text-xs text-teal-800 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 hover:bg-slate-100 transition-colors"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`p-3.5 rounded-lg text-sm leading-relaxed whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-slate-100 text-slate-900 ml-8'
                      : 'bg-teal-50/60 border border-teal-100 text-slate-800 mr-4'
                  }`}
                >
                  <p className="text-xs font-semibold text-slate-500 mb-1">
                    {m.role === 'user' ? 'You' : 'Coach'}
                  </p>
                  {m.text}
                </div>
              ))
            )}
            {loadingCoach && (
              <p className="text-xs text-slate-500">Coach is reviewing your log...</p>
            )}
            {coachError && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-3" role="alert">
                {coachError}
              </p>
            )}
          </div>

          <form onSubmit={handleChatSubmit} className="flex gap-2 pt-2 border-t border-slate-100">
            <label htmlFor="coach-chat-input" className="sr-only">Message your coach</label>
            <input
              id="coach-chat-input"
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Ask about diet, exercises, or recovery..."
              className="flex-1 h-10 px-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
            <button
              type="submit"
              disabled={loadingCoach || !prompt.trim()}
              aria-label="Send message to coach"
              className="h-10 px-4 inline-flex items-center justify-center gap-1.5 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-50 transition-colors"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
