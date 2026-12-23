import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import type { DailyLog, UserProfile, WeeklyReportSummary, WorkoutDaySchedule } from '../types/fitness';

function clampString(val: string | undefined, maxLen: number): string {
  return (val || '').trim().slice(0, maxLen);
}

function clampNum(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}

export async function loadUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}/profile/main`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'profile', 'main'));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      displayName: typeof d.displayName === 'string' ? d.displayName : '',
      age: Number(d.age) || 19,
      location: typeof d.location === 'string' ? d.location : 'India',
      goal: typeof d.goal === 'string' ? d.goal : 'Build muscle and improve overall fitness',
      experience: d.experience || 'beginner_intermediate',
      dietPreference: typeof d.dietPreference === 'string' ? d.dietPreference : 'Indian food',
      budget: typeof d.budget === 'string' ? d.budget : 'Affordable diet',
      ...(typeof d.weightKg === 'number' ? { weightKg: d.weightKg } : {}),
      ...(typeof d.heightCm === 'number' ? { heightCm: d.heightCm } : {}),
      allergies: typeof d.allergies === 'string' ? d.allergies : '',
      foodPreferences: typeof d.foodPreferences === 'string' ? d.foodPreferences : '',
      activityLevel: d.activityLevel || 'moderate',
      profileCompleted: Boolean(d.profileCompleted),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveUserProfile(uid: string, profile: UserProfile): Promise<void> {
  const path = `users/${uid}/profile/main`;
  const ref = doc(db, 'users', uid, 'profile', 'main');
  try {
    const existingSnap = await getDoc(ref);
    const payload: Record<string, unknown> = {
      displayName: clampString(profile.displayName, 100),
      age: clampNum(Number(profile.age) || 19, 10, 100),
      location: clampString(profile.location, 100) || 'India',
      goal: clampString(profile.goal, 300) || 'Build muscle and improve overall fitness',
      experience: profile.experience || 'beginner_intermediate',
      dietPreference: clampString(profile.dietPreference, 120) || 'Indian food',
      budget: clampString(profile.budget, 120) || 'Affordable diet',
      allergies: clampString(profile.allergies, 300),
      foodPreferences: clampString(profile.foodPreferences, 300),
      activityLevel: profile.activityLevel || 'moderate',
      profileCompleted: Boolean(profile.profileCompleted),
      updatedAt: serverTimestamp(),
    };
    if (typeof profile.weightKg === 'number' && Number.isFinite(profile.weightKg) && profile.weightKg >= 20 && profile.weightKg <= 300) {
      payload.weightKg = Math.round(profile.weightKg * 10) / 10;
    }
    if (typeof profile.heightCm === 'number' && Number.isFinite(profile.heightCm) && profile.heightCm >= 100 && profile.heightCm <= 250) {
      payload.heightCm = Math.round(profile.heightCm * 10) / 10;
    }

    if (existingSnap.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        ...payload,
        ownerId: uid,
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function loadDailyLogs(uid: string): Promise<Record<string, DailyLog>> {
  const path = `users/${uid}/dailyLogs`;
  try {
    const q = query(
      collection(db, 'users', uid, 'dailyLogs'),
      where('ownerId', '==', uid),
      limit(60),
    );
    const snap = await getDocs(q);
    const result: Record<string, DailyLog> = {};
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      if (typeof d.date === 'string') {
        result[d.date] = {
          date: d.date,
          isRestDay: Boolean(d.isRestDay),
          gym: d.gym,
          exercises: Array.isArray(d.exercises) ? d.exercises : [],
          meals: Array.isArray(d.meals) ? d.meals : [],
          supplements: d.supplements,
          recovery: d.recovery,
          checkInCompleted: Boolean(d.checkInCompleted),
        };
      }
    });
    return result;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveDailyLog(uid: string, log: DailyLog): Promise<void> {
  const path = `users/${uid}/dailyLogs/${log.date}`;
  const ref = doc(db, 'users', uid, 'dailyLogs', log.date);
  try {
    const existingSnap = await getDoc(ref);
    const payload = {
      isRestDay: Boolean(log.isRestDay),
      gym: {
        startTime: clampString(log.gym.startTime, 10),
        endTime: clampString(log.gym.endTime, 10),
        durationMinutes: clampNum(log.gym.durationMinutes, 0, 600),
        cardioMinutes: clampNum(log.gym.cardioMinutes, 0, 300),
        muscleGroups: (log.gym.muscleGroups || []).slice(0, 8).map((g) => clampString(g, 40)),
        notes: clampString(log.gym.notes, 1000),
      },
      exercises: (log.exercises || []).slice(0, 25).map((ex) => ({
        id: clampString(ex.id, 64),
        name: clampString(ex.name, 100),
        muscleGroup: clampString(ex.muscleGroup, 40),
        sets: clampNum(Number(ex.sets) || 1, 1, 30),
        reps: clampString(String(ex.reps), 20),
        weightKg: clampNum(Number(ex.weightKg) || 0, 0, 500),
        restSeconds: clampNum(Number(ex.restSeconds) || 0, 0, 600),
      })),
      meals: (log.meals || []).slice(0, 40).map((m) => ({
        id: clampString(m.id, 64),
        slot: m.slot,
        foodName: clampString(m.foodName, 120),
        servingLabel: clampString(m.servingLabel, 80),
        quantity: clampNum(Number(m.quantity) || 1, 0.1, 20),
        calories: clampNum(Number(m.calories) || 0, 0, 5000),
        proteinG: clampNum(Number(m.proteinG) || 0, 0, 300),
        carbsG: clampNum(Number(m.carbsG) || 0, 0, 600),
        fatsG: clampNum(Number(m.fatsG) || 0, 0, 300),
      })),
      supplements: {
        proteinPowderScoops: clampNum(Number(log.supplements.proteinPowderScoops) || 0, 0, 10),
        creatineGrams: clampNum(Number(log.supplements.creatineGrams) || 0, 0, 30),
        massGainerScoops: clampNum(Number(log.supplements.massGainerScoops) || 0, 0, 10),
        waterLiters: clampNum(Number(log.supplements.waterLiters) || 0, 0, 20),
      },
      recovery: {
        bedTime: clampString(log.recovery.bedTime, 10),
        wakeTime: clampString(log.recovery.wakeTime, 10),
        sleepHours:
          log.recovery.sleepHours === null
            ? null
            : clampNum(Number(log.recovery.sleepHours), 0, 24),
        soreness: clampNum(Number(log.recovery.soreness) || 0, 0, 5),
        recoveryRating: clampNum(Number(log.recovery.recoveryRating) || 0, 0, 5),
        notes: clampString(log.recovery.notes, 1000),
      },
      checkInCompleted: Boolean(log.checkInCompleted),
      updatedAt: serverTimestamp(),
    };

    if (existingSnap.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        ...payload,
        ownerId: uid,
        date: log.date,
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function loadWeeklySchedule(uid: string): Promise<WorkoutDaySchedule[] | null> {
  const path = `users/${uid}/weeklySchedule/current`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'weeklySchedule', 'current'));
    if (!snap.exists()) return null;
    const d = snap.data();
    return Array.isArray(d.days) && d.days.length === 7 ? d.days : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveWeeklySchedule(uid: string, days: WorkoutDaySchedule[]): Promise<void> {
  const path = `users/${uid}/weeklySchedule/current`;
  const ref = doc(db, 'users', uid, 'weeklySchedule', 'current');
  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, { days: days.slice(0, 7), updatedAt: serverTimestamp() });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        days: days.slice(0, 7),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveWeeklyReport(
  uid: string,
  summary: WeeklyReportSummary,
  coachNotes: string,
): Promise<void> {
  const path = `users/${uid}/reports/${summary.weekEnd}`;
  const ref = doc(db, 'users', uid, 'reports', summary.weekEnd);
  try {
    const existingSnap = await getDoc(ref);
    const payload = {
      gymDays: clampNum(summary.gymDays, 0, 7),
      totalWorkoutMinutes: clampNum(summary.totalWorkoutMinutes, 0, 4200),
      exercisesCompleted: clampNum(summary.exercisesCompleted, 0, 300),
      dietLoggedDays: clampNum(summary.dietLoggedDays, 0, 7),
      avgProteinG: clampNum(summary.avgProteinG ?? 0, 0, 1000),
      avgSleepHours: clampNum(summary.avgSleepHours ?? 0, 0, 24),
      coachNotes: clampString(coachNotes, 4000),
      updatedAt: serverTimestamp(),
    };
    if (existingSnap.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        ...payload,
        ownerId: uid,
        weekEnd: summary.weekEnd,
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function loadWeeklyReportNotes(uid: string, weekEnd: string): Promise<string | null> {
  const path = `users/${uid}/reports/${weekEnd}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'reports', weekEnd));
    if (!snap.exists()) return null;
    const d = snap.data();
    return typeof d.coachNotes === 'string' ? d.coachNotes : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}
