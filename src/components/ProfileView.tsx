import { useState } from 'react';
import { calculateNutritionTargets } from '../utils/fitnessMath';
import type { ActivityLevel, ExperienceLevel, UserProfile } from '../types/fitness';

interface ProfileViewProps {
  profile: UserProfile;
  userEmail: string | null;
  onSaveProfile: (next: UserProfile) => void;
  onSignIn: () => void;
  onSignOut: () => void;
  authLoading: boolean;
}

export function ProfileView({
  profile,
  userEmail,
  onSaveProfile,
  onSignIn,
  onSignOut,
  authLoading,
}: ProfileViewProps) {
  const [displayName, setDisplayName] = useState(profile.displayName || '');
  const [age, setAge] = useState(String(profile.age));
  const [location, setLocation] = useState(profile.location);
  const [goal, setGoal] = useState(profile.goal);
  const [experience, setExperience] = useState<ExperienceLevel>(profile.experience);
  const [dietPreference, setDietPreference] = useState(profile.dietPreference);
  const [budget, setBudget] = useState(profile.budget);
  const [weightKg, setWeightKg] = useState(profile.weightKg ? String(profile.weightKg) : '');
  const [heightCm, setHeightCm] = useState(profile.heightCm ? String(profile.heightCm) : '');
  const [foodPreferences, setFoodPreferences] = useState(profile.foodPreferences || '');
  const [allergies, setAllergies] = useState(profile.allergies || '');
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(profile.activityLevel || 'moderate');
  const [savedBanner, setSavedBanner] = useState('');
  const [formError, setFormError] = useState('');

  const draftProfile: UserProfile = {
    displayName: displayName.trim(),
    age: Number(age) || 19,
    location: location.trim() || 'India',
    goal: goal.trim() || 'Build muscle and improve overall fitness',
    experience,
    dietPreference: dietPreference.trim() || 'Indian food',
    budget: budget.trim() || 'Affordable diet',
    weightKg: weightKg ? Number(weightKg) : undefined,
    heightCm: heightCm ? Number(heightCm) : undefined,
    foodPreferences: foodPreferences.trim(),
    allergies: allergies.trim(),
    activityLevel,
    profileCompleted: Boolean(weightKg && heightCm),
  };

  const previewTargets = calculateNutritionTargets(draftProfile);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const w = weightKg === '' ? undefined : Number(weightKg);
    const h = heightCm === '' ? undefined : Number(heightCm);
    if (w !== undefined && (!Number.isFinite(w) || w < 20 || w > 300)) {
      setFormError('Enter a valid weight between 20 and 300 kg.');
      return;
    }
    if (h !== undefined && (!Number.isFinite(h) || h < 100 || h > 250)) {
      setFormError('Enter a valid height between 100 and 250 cm.');
      return;
    }
    setFormError('');
    onSaveProfile({ ...draftProfile, weightKg: w, heightCm: h });
    setSavedBanner('Profile saved.');
    setTimeout(() => setSavedBanner(''), 3000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Personal Fitness Profile</h1>
          <p className="text-sm text-slate-600 mt-1">
            Share your current measurements, food preferences, and allergies before locking in your plan.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {userEmail ? (
            <>
              <span className="text-xs text-slate-600 truncate max-w-[180px]">{userEmail}</span>
              <button
                type="button"
                onClick={onSignOut}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
              >
                Sign Out
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              disabled={authLoading}
              className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              Sign in with Google to Sync
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form onSubmit={handleSubmit} className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1.5">
              <span className="text-xs font-medium text-slate-600">Your name (optional)</span>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. Aarav"
                className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-xs font-medium text-slate-600">Age</span>
              <input
                type="number"
                min={10}
                max={100}
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </label>

            <label className="space-y-1.5">
              <span className="text-xs font-medium text-slate-600">Current weight (kg)</span>
              <input
                type="number"
                step="0.5"
                min={20}
                max={300}
                value={weightKg}
                placeholder="Ask needed — enter kg"
                onChange={(e) => setWeightKg(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-xs font-medium text-slate-600">Height (cm)</span>
              <input
                type="number"
                step="0.5"
                min={100}
                max={250}
                value={heightCm}
                placeholder="Ask needed — enter cm"
                onChange={(e) => setHeightCm(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </label>

            <label className="space-y-1.5">
              <span className="text-xs font-medium text-slate-600">Workout experience</span>
              <select
                value={experience}
                onChange={(e) => setExperience(e.target.value as ExperienceLevel)}
                className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="beginner">Beginner (0–6 months)</option>
                <option value="beginner_intermediate">Beginner / Intermediate (6–12 months)</option>
                <option value="intermediate">Intermediate (1–3 years)</option>
                <option value="advanced">Advanced (3+ years)</option>
              </select>
            </label>

            <label className="space-y-1.5">
              <span className="text-xs font-medium text-slate-600">Weekly activity level</span>
              <select
                value={activityLevel}
                onChange={(e) => setActivityLevel(e.target.value as ActivityLevel)}
                className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="light">Light (1–3 gym days/week)</option>
                <option value="moderate">Moderate (4–5 gym days/week)</option>
                <option value="active">Active (6 gym days/week)</option>
                <option value="very_active">Very Active (physical job + gym)</option>
              </select>
            </label>

            <label className="space-y-1.5">
              <span className="text-xs font-medium text-slate-600">Location</span>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </label>

            <label className="space-y-1.5">
              <span className="text-xs font-medium text-slate-600">Budget</span>
              <input
                type="text"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-600">Fitness goal</span>
            <input
              type="text"
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1.5">
              <span className="text-xs font-medium text-slate-600">Diet style</span>
              <input
                type="text"
                value={dietPreference}
                onChange={(e) => setDietPreference(e.target.value)}
                placeholder="e.g. Veg, Eggetarian, Non-veg Indian"
                className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-xs font-medium text-slate-600">Specific food preferences</span>
              <input
                type="text"
                value={foodPreferences}
                onChange={(e) => setFoodPreferences(e.target.value)}
                placeholder="e.g. Eggs ok, chicken twice a week, no soya"
                className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-600">Allergies or foods to avoid</span>
            <input
              type="text"
              value={allergies}
              onChange={(e) => setAllergies(e.target.value)}
              placeholder="e.g. Lactose sensitive, peanut allergy, or None"
              className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </label>

          {formError && <p className="text-xs text-red-700" role="alert">{formError}</p>}

          <div className="flex items-center gap-4 pt-1">
            <button
              type="submit"
              className="px-5 py-2.5 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors"
            >
              Save Profile
            </button>
            {savedBanner && <span className="text-xs font-medium text-teal-800">{savedBanner}</span>}
          </div>
        </form>

        {/* Computed Targets Card */}
        <section className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Estimated Daily Targets</h2>
          {!previewTargets ? (
            <p className="text-sm text-slate-600 leading-relaxed">
              Enter your current <strong>weight (kg)</strong> and <strong>height (cm)</strong> on the left to calculate realistic calorie, protein, carb, fat, and water targets.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 text-sm">
              <div className="py-2.5 flex justify-between">
                <span className="text-slate-600">Target Calories</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {previewTargets.targetCalories} kcal
                </span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-slate-600">Daily Protein (1.8 g/kg)</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {previewTargets.proteinG} g
                </span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-slate-600">Carbohydrates</span>
                <span className="font-mono tabular-nums text-slate-800">{previewTargets.carbsG} g</span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-slate-600">Healthy Fats</span>
                <span className="font-mono tabular-nums text-slate-800">{previewTargets.fatsG} g</span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-slate-600">Water Goal</span>
                <span className="font-mono tabular-nums text-slate-800">
                  {previewTargets.waterLiters.toFixed(1)} L
                </span>
              </div>
              <div className="py-2.5 flex justify-between text-xs text-slate-500">
                <span>BMR / Maintenance</span>
                <span className="font-mono tabular-nums">
                  {previewTargets.bmr} / {previewTargets.tdee} kcal
                </span>
              </div>
            </div>
          )}
          <p className="text-xs text-slate-500 leading-relaxed pt-2 border-t border-slate-100">
            Estimates use the Mifflin-St Jeor equation plus a modest surplus for lean muscle gain. Adjust after 2 weeks based on morning bodyweight trend.
          </p>
        </section>
      </div>
    </div>
  );
}
