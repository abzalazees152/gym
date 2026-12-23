import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
  INDIAN_FOOD_CATALOG,
  MEAL_SLOTS,
  SUPPLEMENT_GUIDANCE,
} from '../data/indianFitnessData';
import { calculateDailyMacros } from '../utils/fitnessMath';
import type {
  DailyLog,
  MealEntry,
  MealSlot,
  NutritionTargets,
} from '../types/fitness';

interface DietViewProps {
  selectedDate: string;
  log: DailyLog;
  targets: NutritionTargets | null;
  onUpdateLog: (updater: (prev: DailyLog) => DailyLog) => void;
}

const MEAL_IMAGE_SRC = '/src/assets/images/indian_muscle_meal_1798005943584.jpg';

export function DietView({ selectedDate, log, targets, onUpdateLog }: DietViewProps) {
  const [selectedSlot, setSelectedSlot] = useState<MealSlot>('breakfast');
  const [catalogId, setCatalogId] = useState<string>(INDIAN_FOOD_CATALOG[0].id);
  const [qty, setQty] = useState('2');
  const [foodFilter, setFoodFilter] = useState<'all' | 'veg' | 'egg' | 'non_veg'>('all');
  const [customMode, setCustomMode] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customCal, setCustomCal] = useState('');
  const [customPro, setCustomPro] = useState('');
  const [customCarbs, setCustomCarbs] = useState('');
  const [customFats, setCustomFats] = useState('');
  const [formError, setFormError] = useState('');

  const macros = calculateDailyMacros(log);

  const filteredCatalog = INDIAN_FOOD_CATALOG.filter((item) => {
    if (foodFilter === 'all') return true;
    if (foodFilter === 'veg') return item.vegType === 'veg';
    if (foodFilter === 'egg') return item.vegType === 'veg' || item.vegType === 'egg';
    return true;
  });

  const handleAddMeal = (e: React.FormEvent) => {
    e.preventDefault();
    const quantity = Number(qty);
    if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 20) {
      setFormError('Quantity must be between 0.1 and 20.');
      return;
    }

    let entry: MealEntry;
    if (customMode) {
      if (!customName.trim()) {
        setFormError('Enter a food name.');
        return;
      }
      entry = {
        id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        slot: selectedSlot,
        foodName: customName.trim(),
        servingLabel: '1 serving',
        quantity,
        calories: Math.max(0, Number(customCal) || 0),
        proteinG: Math.max(0, Number(customPro) || 0),
        carbsG: Math.max(0, Number(customCarbs) || 0),
        fatsG: Math.max(0, Number(customFats) || 0),
      };
      setCustomName('');
      setCustomCal('');
      setCustomPro('');
      setCustomCarbs('');
      setCustomFats('');
    } else {
      const tpl = INDIAN_FOOD_CATALOG.find((item) => item.id === catalogId) || filteredCatalog[0];
      if (!tpl) return;
      entry = {
        id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        slot: selectedSlot,
        foodName: tpl.name,
        servingLabel: tpl.servingLabel,
        quantity,
        calories: tpl.calories,
        proteinG: tpl.proteinG,
        carbsG: tpl.carbsG,
        fatsG: tpl.fatsG,
      };
    }

    setFormError('');
    onUpdateLog((prev) => ({
      ...prev,
      meals: [...prev.meals, entry].slice(0, 40),
    }));
  };

  const handleRemoveMeal = (id: string) => {
    onUpdateLog((prev) => ({
      ...prev,
      meals: prev.meals.filter((m) => m.id !== id),
    }));
  };

  const updateSupp = (field: keyof DailyLog['supplements'], val: number) => {
    onUpdateLog((prev) => ({
      ...prev,
      supplements: {
        ...prev.supplements,
        [field]: Math.max(0, val),
      },
    }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Daily Diet &amp; Supplements</h1>
          <p className="text-sm text-slate-600 mt-1">
            {selectedDate} · Affordable Indian meals tracked across all 8 daily slots
          </p>
        </div>
      </div>

      {/* Macro Summary Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-5 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500">Calories</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {macros.calories > 0 ? macros.calories : '—'}
          </p>
          <p className="text-xs text-slate-500 tabular-nums">
            {targets ? `Goal ${targets.targetCalories} kcal` : 'Complete profile'}
          </p>
        </div>
        <div className="p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500">Protein</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {macros.proteinG > 0 ? `${Math.round(macros.proteinG)}g` : '—'}
          </p>
          <p className="text-xs text-slate-500 tabular-nums">
            {targets ? `Goal ${targets.proteinG}g` : '1.8g / kg bw'}
          </p>
        </div>
        <div className="p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500">Carbohydrates</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {macros.carbsG > 0 ? `${Math.round(macros.carbsG)}g` : '—'}
          </p>
          <p className="text-xs text-slate-500 tabular-nums">
            {targets ? `Goal ${targets.carbsG}g` : 'Rice, roti, oats'}
          </p>
        </div>
        <div className="p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500">Fats</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {macros.fatsG > 0 ? `${Math.round(macros.fatsG)}g` : '—'}
          </p>
          <p className="text-xs text-slate-500 tabular-nums">
            {targets ? `Goal ${targets.fatsG}g` : 'Eggs, peanuts, milk'}
          </p>
        </div>
        <div className="p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500">Water</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {log.supplements.waterLiters > 0 ? `${log.supplements.waterLiters.toFixed(1)}L` : '—'}
          </p>
          <p className="text-xs text-slate-500 tabular-nums">
            {targets ? `Goal ${targets.waterLiters.toFixed(1)}L` : 'Aim 3.0–3.5L'}
          </p>
        </div>
      </section>

      {/* Food Entry + Visual Feature Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-slate-900">Log a Meal Item</h2>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['all', 'veg', 'egg'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFoodFilter(f)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    foodFilter === f
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {f === 'all' ? 'All Foods' : f === 'veg' ? 'Veg Only' : 'Veg + Egg'}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleAddMeal} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="space-y-1">
                <span className="text-xs font-medium text-slate-600">Meal slot</span>
                <select
                  value={selectedSlot}
                  onChange={(e) => setSelectedSlot(e.target.value as MealSlot)}
                  className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  {MEAL_SLOTS.map((slot) => (
                    <option key={slot.id} value={slot.id}>
                      {slot.label}
                    </option>
                  ))}
                </select>
              </label>

              {!customMode && (
                <label className="sm:col-span-2 space-y-1">
                  <span className="text-xs font-medium text-slate-600">Indian food item</span>
                  <select
                    value={catalogId}
                    onChange={(e) => setCatalogId(e.target.value)}
                    className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    {filteredCatalog.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name} — {item.servingLabel} ({item.calories} kcal, {item.proteinG}g P, ~₹{item.approxCostInr})
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {customMode && (
                <label className="sm:col-span-2 space-y-1">
                  <span className="text-xs font-medium text-slate-600">Custom food name</span>
                  <input
                    type="text"
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder="e.g. Paneer Bhurji"
                    className="w-full h-10 px-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </label>
              )}
            </div>

            {customMode && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-600">Calories</span>
                  <input
                    type="number"
                    min={0}
                    value={customCal}
                    onChange={(e) => setCustomCal(e.target.value)}
                    placeholder="250"
                    className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-600">Protein (g)</span>
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={customPro}
                    onChange={(e) => setCustomPro(e.target.value)}
                    placeholder="18"
                    className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-600">Carbs (g)</span>
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={customCarbs}
                    onChange={(e) => setCustomCarbs(e.target.value)}
                    placeholder="20"
                    className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-600">Fats (g)</span>
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={customFats}
                    onChange={(e) => setCustomFats(e.target.value)}
                    placeholder="10"
                    className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                  />
                </label>
              </div>
            )}

            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="flex items-end gap-3">
                <label className="w-28 space-y-1">
                  <span className="text-xs font-medium text-slate-600">Quantity</span>
                  <input
                    type="number"
                    step="0.25"
                    min={0.1}
                    max={20}
                    value={qty}
                    onChange={(e) => setQty(e.target.value)}
                    className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setCustomMode((prev) => !prev)}
                  className="h-10 px-3 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
                >
                  {customMode ? 'Use Food Catalog' : 'Custom Entry'}
                </button>
              </div>

              <button
                type="submit"
                className="h-10 inline-flex items-center gap-1.5 px-5 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Add to Meal</span>
              </button>
            </div>
            {formError && <p className="text-xs text-red-700" role="alert">{formError}</p>}
          </form>

          <div className="pt-4 mt-auto border-t border-slate-100 space-y-2">
            <p className="text-xs font-medium text-slate-500">
              Quick-add staple to {MEAL_SLOTS.find((s) => s.id === selectedSlot)?.label}:
            </p>
            <div className="flex flex-wrap gap-2">
              {['boiled_egg', 'soya_chunks', 'toned_milk', 'dal_tadka', 'banana', 'peanuts', 'curd'].map((id) => {
                const tpl = INDIAN_FOOD_CATALOG.find((i) => i.id === id);
                if (!tpl) return null;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      onUpdateLog((prev) => ({
                        ...prev,
                        meals: [
                          ...prev.meals,
                          {
                            id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                            slot: selectedSlot,
                            foodName: tpl.name,
                            servingLabel: tpl.servingLabel,
                            quantity: 1,
                            calories: tpl.calories,
                            proteinG: tpl.proteinG,
                            carbsG: tpl.carbsG,
                            fatsG: tpl.fatsG,
                          },
                        ].slice(0, 40),
                      }));
                    }}
                    className="px-2.5 py-1.5 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-teal-50 hover:border-teal-200 hover:text-teal-900 transition-colors whitespace-nowrap"
                  >
                    + {tpl.name.split(' (')[0]} ({tpl.proteinG}g P)
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="aspect-[4/3] bg-slate-100">
            <img
              src={MEAL_IMAGE_SRC}
              alt="Affordable home-cooked Indian muscle-building meal with eggs, dal, rice, peanuts, banana, and curd"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="p-4 space-y-1">
            <p className="text-sm font-semibold text-slate-900">Affordable Indian Protein Staples</p>
            <p className="text-xs text-slate-600 leading-relaxed">
              Boiled eggs, soya chunks, dal, chicken, toned milk, curd, paneer, roasted peanuts, and bananas deliver the highest protein per rupee.
            </p>
          </div>
        </div>
      </section>

      {/* All 8 Meal Slots Ledger */}
      <section className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
        {MEAL_SLOTS.map((slot) => {
          const items = log.meals.filter((m) => m.slot === slot.id);
          const slotCal = Math.round(items.reduce((s, m) => s + m.calories * m.quantity, 0));
          const slotPro = Math.round(items.reduce((s, m) => s + m.proteinG * m.quantity, 0) * 10) / 10;

          return (
            <div key={slot.id} className="p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    {slot.label}
                    <span className="ml-2 text-xs font-normal text-slate-500">· {slot.timing}</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">{slot.tip}</p>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <span className="text-xs font-mono tabular-nums text-slate-700">
                    {items.length > 0 ? `${slotCal} kcal · ${slotPro}g P` : 'Empty'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedSlot(slot.id)}
                    className="text-xs font-medium text-teal-700 hover:underline whitespace-nowrap"
                  >
                    Select Slot
                  </button>
                </div>
              </div>

              {items.length > 0 && (
                <div className="divide-y divide-slate-100 border-t border-slate-100">
                  {items.map((item) => (
                    <div key={item.id} className="py-2 flex items-center justify-between gap-3 text-sm">
                      <div className="min-w-0">
                        <p className="text-slate-800 truncate">
                          {item.foodName}{' '}
                          <span className="text-slate-500 text-xs">
                            × {item.quantity} ({item.servingLabel})
                          </span>
                        </p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-mono tabular-nums text-xs text-slate-600">
                          {Math.round(item.calories * item.quantity)} kcal ·{' '}
                          {Math.round(item.proteinG * item.quantity * 10) / 10}g P
                        </span>
                        <button
                          type="button"
                          aria-label={`Remove ${item.foodName} from ${slot.label}`}
                          onClick={() => handleRemoveMeal(item.id)}
                          className="p-1 text-slate-400 hover:text-red-700 rounded transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </section>

      {/* Supplement & Water Tracking */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Supplements &amp; Hydration</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Protein powder and mass gainer scoops automatically add to your daily macro totals above.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <label className="space-y-1.5">
            <span className="text-xs font-medium text-slate-600">Protein powder (scoops)</span>
            <input
              type="number"
              step="0.5"
              min={0}
              max={10}
              value={log.supplements.proteinPowderScoops || ''}
              placeholder="0"
              onChange={(e) => updateSupp('proteinPowderScoops', Number(e.target.value) || 0)}
              className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </label>
          <label className="space-y-1.5">
            <span className="text-xs font-medium text-slate-600">Creatine monohydrate (g)</span>
            <input
              type="number"
              step="1"
              min={0}
              max={30}
              value={log.supplements.creatineGrams || ''}
              placeholder="0"
              onChange={(e) => updateSupp('creatineGrams', Number(e.target.value) || 0)}
              className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </label>
          <label className="space-y-1.5">
            <span className="text-xs font-medium text-slate-600">Mass gainer (scoops)</span>
            <input
              type="number"
              step="0.5"
              min={0}
              max={10}
              value={log.supplements.massGainerScoops || ''}
              placeholder="0"
              onChange={(e) => updateSupp('massGainerScoops', Number(e.target.value) || 0)}
              className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </label>
          <label className="space-y-1.5">
            <span className="text-xs font-medium text-slate-600">Water intake (liters)</span>
            <input
              type="number"
              step="0.25"
              min={0}
              max={20}
              value={log.supplements.waterLiters || ''}
              placeholder="0"
              onChange={(e) => updateSupp('waterLiters', Number(e.target.value) || 0)}
              className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </label>
        </div>

        <div className="divide-y divide-slate-100 border-t border-slate-100 pt-2">
          {SUPPLEMENT_GUIDANCE.map((item) => (
            <div key={item.name} className="py-3 grid grid-cols-1 md:grid-cols-12 gap-2 text-xs">
              <div className="md:col-span-3 font-semibold text-slate-900">
                {item.name} · <span className="font-normal text-teal-800">{item.verdict}</span>
              </div>
              <div className="md:col-span-4 text-slate-700">{item.dosage}</div>
              <div className="md:col-span-5 text-slate-500">{item.safety}</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
