import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDailyMacros,
  calculateDurationMinutes,
  calculateNutritionTargets,
  calculateSleepHours,
  computeWeeklyReport,
  createEmptyDailyLog,
  formatDuration,
  getWeekDates,
  buildSampleWeekLogs,
} from './fitnessMath';

test('calculateDurationMinutes handles normal and overnight sessions', () => {
  assert.equal(calculateDurationMinutes('17:30', '18:45'), 75);
  assert.equal(calculateDurationMinutes('23:30', '00:30'), 60);
  assert.equal(calculateDurationMinutes('', '18:00'), 0);
  assert.equal(calculateDurationMinutes('bad', '18:00'), 0);
});

test('calculateSleepHours handles overnight wrap accurately', () => {
  assert.equal(calculateSleepHours('23:30', '07:00'), 7.5);
  assert.equal(calculateSleepHours('22:00', '06:00'), 8);
  assert.equal(calculateSleepHours('', '07:00'), null);
});

test('formatDuration produces clean human durations', () => {
  assert.equal(formatDuration(0), '—');
  assert.equal(formatDuration(45), '45m');
  assert.equal(formatDuration(60), '1h');
  assert.equal(formatDuration(75), '1h 15m');
});

test('calculateDailyMacros sums meals and supplements without inventing data', () => {
  const empty = createEmptyDailyLog('2026-12-22');
  assert.deepEqual(calculateDailyMacros(empty), {
    calories: 0,
    proteinG: 0,
    carbsG: 0,
    fatsG: 0,
    mealCount: 0,
  });

  empty.meals.push({
    id: 'm1',
    slot: 'breakfast',
    foodName: 'Boiled Egg',
    servingLabel: '1 egg',
    quantity: 3,
    calories: 72,
    proteinG: 6.3,
    carbsG: 0.4,
    fatsG: 4.8,
  });
  empty.supplements.proteinPowderScoops = 1;

  const totals = calculateDailyMacros(empty);
  assert.equal(totals.calories, 336);
  assert.equal(totals.proteinG, 42.9);
  assert.equal(totals.mealCount, 1);
});

test('calculateNutritionTargets returns null when weight or height missing', () => {
  const baseProfile = {
    age: 19,
    location: 'India',
    goal: 'Build muscle',
    experience: 'beginner_intermediate' as const,
    dietPreference: 'Indian food',
    budget: 'Affordable diet',
    profileCompleted: false,
  };
  assert.equal(calculateNutritionTargets(baseProfile), null);

  const fullTargets = calculateNutritionTargets({
    ...baseProfile,
    weightKg: 65,
    heightCm: 175,
    activityLevel: 'moderate',
    profileCompleted: true,
  });
  assert.ok(fullTargets !== null);
  assert.ok(fullTargets.targetCalories > 2400);
  assert.equal(fullTargets.proteinG, 117);
});

test('computeWeeklyReport tracks real attendance, sleep, and strength improvements', () => {
  const anchor = '2026-12-22';
  const emptyReport = computeWeeklyReport({}, anchor, null);
  assert.equal(emptyReport.loggedDays, 0);
  assert.equal(emptyReport.avgProteinG, null);
  assert.equal(emptyReport.avgSleepHours, null);

  const sampleLogs = buildSampleWeekLogs(anchor);
  const report = computeWeeklyReport(sampleLogs, anchor, {
    bmr: 1650,
    tdee: 2550,
    targetCalories: 2850,
    proteinG: 117,
    carbsG: 410,
    fatsG: 79,
    waterLiters: 3.0,
  });

  assert.equal(report.gymDays, 6);
  assert.equal(report.restDays, 1);
  assert.equal(report.dietLoggedDays, 7);
  assert.equal(report.sleepLoggedDays, 7);
  assert.ok(report.strengthImprovements.length >= 3);
  assert.equal(report.strengthImprovements[0].deltaKg, 5);
  assert.equal(getWeekDates(anchor).length, 7);
});
