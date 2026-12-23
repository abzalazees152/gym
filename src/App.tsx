import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  BarChart3,
  CalendarDays,
  Dumbbell,
  MessageSquare,
  Moon,
  User as UserIcon,
  Utensils,
} from 'lucide-react';
import { auth, googleProvider, testConnection } from './lib/firebase';
import {
  loadDailyLogs,
  loadUserProfile,
  loadWeeklyReportNotes,
  loadWeeklySchedule,
  saveDailyLog,
  saveUserProfile,
  saveWeeklyReport,
  saveWeeklySchedule,
} from './lib/fitnessStore';
import { DEFAULT_PROFILE, DEFAULT_WEEKLY_SCHEDULE } from './data/indianFitnessData';
import {
  buildSampleWeekLogs,
  calculateNutritionTargets,
  computeWeeklyReport,
  createEmptyDailyLog,
  formatDateId,
  getWeekdayMondayIndex,
} from './utils/fitnessMath';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OverviewView } from './components/OverviewView';
import { WorkoutView } from './components/WorkoutView';
import { DietView } from './components/DietView';
import { RecoveryView } from './components/RecoveryView';
import { CheckInCoachView } from './components/CheckInCoachView';
import { ReportView } from './components/ReportView';
import { ProfileView } from './components/ProfileView';
import type { AppView, DailyLog, UserProfile, WorkoutDaySchedule } from './types/fitness';

const STORAGE_KEY = 'ironlog_local_state_v1';

const NAV_ITEMS: Array<{ id: AppView; label: string; icon: typeof CalendarDays }> = [
  { id: 'overview', label: 'Overview', icon: CalendarDays },
  { id: 'workout', label: 'Workout', icon: Dumbbell },
  { id: 'diet', label: 'Diet & Supps', icon: Utensils },
  { id: 'recovery', label: 'Recovery', icon: Moon },
  { id: 'checkin', label: 'Coach', icon: MessageSquare },
  { id: 'report', label: 'Report', icon: BarChart3 },
  { id: 'profile', label: 'Profile', icon: UserIcon },
];

interface LocalSnapshot {
  profile: UserProfile;
  logsByDate: Record<string, DailyLog>;
  schedule: WorkoutDaySchedule[];
  reportNotesByWeek: Record<string, string>;
}

function readLocalSnapshot(): LocalSnapshot {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        profile: DEFAULT_PROFILE,
        logsByDate: {},
        schedule: DEFAULT_WEEKLY_SCHEDULE,
        reportNotesByWeek: {},
      };
    }
    const parsed = JSON.parse(raw) as Partial<LocalSnapshot>;
    return {
      profile: parsed.profile ? { ...DEFAULT_PROFILE, ...parsed.profile } : DEFAULT_PROFILE,
      logsByDate: parsed.logsByDate && typeof parsed.logsByDate === 'object' ? parsed.logsByDate : {},
      schedule:
        Array.isArray(parsed.schedule) && parsed.schedule.length === 7
          ? parsed.schedule
          : DEFAULT_WEEKLY_SCHEDULE,
      reportNotesByWeek:
        parsed.reportNotesByWeek && typeof parsed.reportNotesByWeek === 'object'
          ? parsed.reportNotesByWeek
          : {},
    };
  } catch {
    return {
      profile: DEFAULT_PROFILE,
      logsByDate: {},
      schedule: DEFAULT_WEEKLY_SCHEDULE,
      reportNotesByWeek: {},
    };
  }
}

function IronLogShell() {
  const todayId = useMemo(() => formatDateId(new Date()), []);
  const initialLocal = useMemo(() => readLocalSnapshot(), []);

  const [view, setView] = useState<AppView>('overview');
  const [selectedDate, setSelectedDate] = useState<string>(todayId);
  const [profile, setProfile] = useState<UserProfile>(initialLocal.profile);
  const [logsByDate, setLogsByDate] = useState<Record<string, DailyLog>>(initialLocal.logsByDate);
  const [schedule, setSchedule] = useState<WorkoutDaySchedule[]>(initialLocal.schedule);
  const [reportNotesByWeek, setReportNotesByWeek] = useState<Record<string, string>>(
    initialLocal.reportNotesByWeek,
  );

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [syncNotice, setSyncNotice] = useState('');

  const saveTimersRef = useRef<Record<string, number>>({});

  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        try {
          const [remoteProfile, remoteLogs, remoteSchedule] = await Promise.all([
            loadUserProfile(nextUser.uid),
            loadDailyLogs(nextUser.uid),
            loadWeeklySchedule(nextUser.uid),
          ]);
          if (remoteProfile) setProfile(remoteProfile);
          if (Object.keys(remoteLogs).length > 0) setLogsByDate(remoteLogs);
          if (remoteSchedule) setSchedule(remoteSchedule);
        } catch (err) {
          console.error('Failed loading cloud fitness data:', err);
        }
      }
    });
    return unsub;
  }, []);

  // Persist local working copy whenever guest or signed-in user updates data
  useEffect(() => {
    try {
      const payload: LocalSnapshot = { profile, logsByDate, schedule, reportNotesByWeek };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [profile, logsByDate, schedule, reportNotesByWeek]);

  const targets = useMemo(() => calculateNutritionTargets(profile), [profile]);
  const scheduledIndex = getWeekdayMondayIndex(selectedDate);
  const currentLog = useMemo(
    () =>
      logsByDate[selectedDate] ||
      createEmptyDailyLog(selectedDate, schedule[scheduledIndex]?.isRest ?? false),
    [logsByDate, selectedDate, schedule, scheduledIndex],
  );
  const weeklySummary = useMemo(
    () => computeWeeklyReport(logsByDate, selectedDate, targets),
    [logsByDate, selectedDate, targets],
  );

  // Load saved cloud coach notes for active week when signed in
  useEffect(() => {
    if (!authReady || !user) return;
    if (reportNotesByWeek[weeklySummary.weekEnd]) return;
    loadWeeklyReportNotes(user.uid, weeklySummary.weekEnd)
      .then((notes) => {
        if (notes) {
          setReportNotesByWeek((prev) => ({ ...prev, [weeklySummary.weekEnd]: notes }));
        }
      })
      .catch(() => {});
  }, [authReady, user, weeklySummary.weekEnd, reportNotesByWeek]);

  const persistLogDebounced = (nextLog: DailyLog) => {
    if (!user) return;
    const key = nextLog.date;
    if (saveTimersRef.current[key]) {
      window.clearTimeout(saveTimersRef.current[key]);
    }
    saveTimersRef.current[key] = window.setTimeout(() => {
      saveDailyLog(user.uid, nextLog).catch((err) => {
        console.error('Cloud log save failed:', err);
      });
    }, 1000);
  };

  const handleUpdateLog = (updater: (prev: DailyLog) => DailyLog) => {
    setLogsByDate((prevMap) => {
      const prev =
        prevMap[selectedDate] ||
        createEmptyDailyLog(selectedDate, schedule[scheduledIndex]?.isRest ?? false);
      const next = updater(prev);
      persistLogDebounced(next);
      return { ...prevMap, [selectedDate]: next };
    });
  };

  const handleSaveProfile = (next: UserProfile) => {
    setProfile(next);
    if (user) {
      saveUserProfile(user.uid, next).catch((err) => {
        console.error('Cloud profile save failed:', err);
      });
    }
  };

  const handleUpdateSchedule = (next: WorkoutDaySchedule[]) => {
    setSchedule(next);
    if (user) {
      saveWeeklySchedule(user.uid, next).catch((err) => {
        console.error('Cloud schedule save failed:', err);
      });
    }
  };

  const handleSaveCoachNotes = (weekEnd: string, notes: string) => {
    setReportNotesByWeek((prev) => ({ ...prev, [weekEnd]: notes }));
    if (user) {
      saveWeeklyReport(user.uid, weeklySummary, notes).catch((err) => {
        console.error('Cloud report save failed:', err);
      });
    }
  };

  const handleLoadSampleWeek = () => {
    const sample = buildSampleWeekLogs(selectedDate);
    setLogsByDate((prev) => ({ ...prev, ...sample }));
    setSyncNotice('Sample 7-day Indian muscle-building week loaded for preview.');
    setTimeout(() => setSyncNotice(''), 4000);
    if (user) {
      // Save only the current week's 7 docs to stay well inside quota guidelines
      Object.values(sample)
        .slice(-7)
        .forEach((docLog) => {
          saveDailyLog(user.uid, docLog).catch(() => {});
        });
    }
  };

  const handleSignIn = async () => {
    setAuthLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
      setSyncNotice('Signed in. Your logs now sync across devices.');
      setTimeout(() => setSyncNotice(''), 3500);
    } catch (err) {
      console.error('Sign-in failed:', err);
      setSyncNotice('Sign-in was cancelled or blocked.');
      setTimeout(() => setSyncNotice(''), 3500);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setSyncNotice('Signed out. Changes continue saving locally.');
    setTimeout(() => setSyncNotice(''), 3500);
  };

  const hasAnyLogs = Object.keys(logsByDate).length > 0;
  const activeNav = NAV_ITEMS.find((i) => i.id === view);

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-slate-900 flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden md:flex md:flex-col md:w-60 md:fixed md:inset-y-0 bg-white border-r border-slate-200 px-4 py-6 justify-between">
        <div className="space-y-8">
          <div className="px-3">
            <button
              type="button"
              onClick={() => setView('overview')}
              className="text-xl font-bold tracking-tight font-display text-slate-900 whitespace-nowrap"
            >
              IronLog
            </button>
          </div>

          <nav aria-label="Primary navigation" className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
                  className={`w-full h-10 px-3 flex items-center gap-3 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-teal-50 text-teal-800'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="px-3 pt-4 border-t border-slate-100 space-y-3">
          {user ? (
            <div className="space-y-2">
              <p className="text-xs text-slate-500 truncate">{user.email}</p>
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full h-9 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
              >
                Sign Out
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleSignIn}
              disabled={authLoading}
              className="w-full h-9 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors"
            >
              Sign in with Google
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 md:pl-60 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-16 bg-white border-b border-slate-200 px-4 md:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="md:hidden text-lg font-bold font-display text-slate-900 whitespace-nowrap shrink-0">
              IronLog
            </span>
            <span className="hidden md:inline text-sm text-slate-500 whitespace-nowrap">
              IronLog / <strong className="font-semibold text-slate-900">{activeNav?.label}</strong>
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <label htmlFor="log-date-picker" className="sr-only">Select log date</label>
            <input
              id="log-date-picker"
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value || todayId)}
              className="h-9 px-2.5 text-xs font-mono tabular-nums border border-slate-300 rounded-lg bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
            <button
              type="button"
              onClick={() => setView('profile')}
              aria-label="Open Profile"
              className="md:hidden h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 transition-colors shrink-0"
            >
              <UserIcon className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setView('checkin')}
              className="hidden sm:inline-flex h-9 px-3.5 items-center text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
            >
              Daily Check-In
            </button>
          </div>
        </header>

        {syncNotice && (
          <div className="mx-4 md:mx-8 mt-4 px-4 py-2.5 bg-teal-50 border border-teal-200 text-teal-900 text-xs rounded-lg">
            {syncNotice}
          </div>
        )}

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 md:px-8 py-6 pb-24 md:pb-10">
          {view === 'overview' && (
            <OverviewView
              selectedDate={selectedDate}
              todayLog={currentLog}
              profile={profile}
              targets={targets}
              schedule={schedule}
              onNavigate={setView}
              onLoadSampleWeek={handleLoadSampleWeek}
              hasAnyLogs={hasAnyLogs}
            />
          )}
          {view === 'workout' && (
            <WorkoutView
              selectedDate={selectedDate}
              log={currentLog}
              schedule={schedule}
              onUpdateLog={handleUpdateLog}
              onUpdateSchedule={handleUpdateSchedule}
            />
          )}
          {view === 'diet' && (
            <DietView
              selectedDate={selectedDate}
              log={currentLog}
              targets={targets}
              onUpdateLog={handleUpdateLog}
            />
          )}
          {view === 'recovery' && (
            <RecoveryView
              selectedDate={selectedDate}
              log={currentLog}
              logsByDate={logsByDate}
              onUpdateLog={handleUpdateLog}
            />
          )}
          {view === 'checkin' && (
            <CheckInCoachView
              selectedDate={selectedDate}
              log={currentLog}
              profile={profile}
              targets={targets}
              onUpdateLog={handleUpdateLog}
            />
          )}
          {view === 'report' && (
            <ReportView
              selectedDate={selectedDate}
              logsByDate={logsByDate}
              profile={profile}
              targets={targets}
              savedCoachNotes={reportNotesByWeek[weeklySummary.weekEnd] || ''}
              onSaveCoachNotes={handleSaveCoachNotes}
              onLoadSampleWeek={handleLoadSampleWeek}
            />
          )}
          {view === 'profile' && (
            <ProfileView
              profile={profile}
              userEmail={user?.email ?? null}
              onSaveProfile={handleSaveProfile}
              onSignIn={handleSignIn}
              onSignOut={handleSignOut}
              authLoading={authLoading}
            />
          )}
        </main>
      </div>

      {/* Compact Mobile Bottom Navigation (<= 64px height, within 15% mobile cap) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-20 h-16 bg-white border-t border-slate-200 grid grid-cols-5"
      >
        {[
          NAV_ITEMS[0],
          NAV_ITEMS[1],
          NAV_ITEMS[2],
          NAV_ITEMS[4],
          NAV_ITEMS[5],
        ].map((item) => {
          const Icon = item.icon;
          const isActive = view === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setView(item.id)}
              className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                isActive ? 'text-teal-700' : 'text-slate-500'
              }`}
            >
              <Icon className="w-4 h-4" aria-hidden="true" />
              <span className="truncate max-w-[68px]">{item.label.split(' ')[0]}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <IronLogShell />
    </ErrorBoundary>
  );
}
