import React from 'react';
import { RotateCcw } from 'lucide-react';
import type { UiLanguage } from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';

export type SalaryCurrency = 'AZN' | 'USD';

export const SALARY_BOUNDS: Record<
  SalaryCurrency,
  { min: number; max: number; step: number }
> = {
  AZN: { min: 0, max: 10000, step: 250 },
  USD: { min: 0, max: 6000, step: 100 },
};

export interface ParsedSalaryRange {
  min: number;
  max: number;
}

export function parseSalaryRangeFromListing(
  salaryText: string | undefined,
  targetCurrency: SalaryCurrency
): ParsedSalaryRange | null {
  if (!salaryText) return null;
  const normalized = salaryText
    .replace(/,/g, '')
    .replace(/\u00a0/g, ' ')
    .replace(/(\d)\s+(?=\d{3}(?!\d))/g, '$1');
  const isUsdListing = /\$|usd/i.test(normalized);
  const factor =
    targetCurrency === 'AZN' && isUsdListing
      ? 1.7
      : targetCurrency === 'USD' && !isUsdListing
      ? 1 / 1.7
      : 1;

  // Match numbers with optional decimal and optional k/K suffix (e.g. "2.5k - 4k", "2500–4000", "3500")
  const tokens = normalized.match(/\d+(?:\.\d+)?\s*[kK]?/g) || [];
  const values: number[] = [];

  for (const rawTok of tokens) {
    const hasK = /[kK]$/.test(rawTok.trim());
    const cleaned = rawTok.replace(/[kK\s]/g, '');
    const parsed = Number(cleaned);
    if (!Number.isFinite(parsed) || parsed <= 0) continue;
    let amount = hasK ? Math.round(parsed * 1000) : Math.round(parsed);
    // Ignore tiny unrelated digits (e.g., "13" month, "5" days)
    if (amount < 200) continue;
    // Normalize annual figures down to monthly equivalent
    if (amount > 15000) {
      amount = Math.round(amount / 12);
    }
    values.push(Math.round(amount * factor));
  }

  if (values.length === 0) return null;
  const minVal = Math.min(...values.slice(0, 2));
  const maxVal = Math.max(...values.slice(0, 2));
  return { min: minVal, max: maxVal };
}

export function matchesSalaryRangeFilter(options: {
  salaryText?: string;
  minFilter: number;
  maxFilter: number;
  sliderMax: number;
  currency: SalaryCurrency;
  onlyDisclosed: boolean;
}): boolean {
  const parsed = parseSalaryRangeFromListing(
    options.salaryText,
    options.currency
  );
  if (options.onlyDisclosed && parsed === null) {
    return false;
  }
  const hasMin = options.minFilter > 0;
  const hasMax = options.maxFilter < options.sliderMax;
  if (!hasMin && !hasMax) {
    return true;
  }
  // Keep jobs without disclosed salary unless "only disclosed" is toggled on
  if (parsed === null) {
    return true;
  }
  const effectiveMin = hasMin ? options.minFilter : 0;
  const effectiveMax = hasMax ? options.maxFilter : Number.POSITIVE_INFINITY;
  // Interval overlap check: job [min, max] intersects filter [effectiveMin, effectiveMax]
  return parsed.max >= effectiveMin && parsed.min <= effectiveMax;
}

interface SalaryRangeFilterSliderProps {
  uiLang: UiLanguage;
  currency: SalaryCurrency;
  minVal: number;
  maxVal: number;
  onlyDisclosed: boolean;
  onChangeRange: (minVal: number, maxVal: number) => void;
  onChangeCurrency: (currency: SalaryCurrency) => void;
  onToggleOnlyDisclosed: (checked: boolean) => void;
  onReset: () => void;
}

export const SalaryRangeFilterSlider: React.FC<SalaryRangeFilterSliderProps> = ({
  uiLang,
  currency,
  minVal,
  maxVal,
  onlyDisclosed,
  onChangeRange,
  onChangeCurrency,
  onToggleOnlyDisclosed,
  onReset,
}) => {
  const copy = UI_COPY[uiLang].jobs;
  const sliderCopy = copy.salaryRangeSlider;
  const bounds = SALARY_BOUNDS[currency];

  const clampedMin = Math.max(bounds.min, Math.min(minVal, bounds.max));
  const clampedMax = Math.max(clampedMin, Math.min(maxVal, bounds.max));
  const isFiltered = clampedMin > bounds.min || clampedMax < bounds.max;

  const leftPct = ((clampedMin - bounds.min) / (bounds.max - bounds.min)) * 100;
  const rightPct =
    100 - ((clampedMax - bounds.min) / (bounds.max - bounds.min)) * 100;

  const presets =
    currency === 'USD'
      ? [
          { label: sliderCopy.anyLabel, min: 0, max: bounds.max },
          { label: '800–1,500', min: 800, max: 1500 },
          { label: '1,500–3,000', min: 1500, max: 3000 },
          { label: '3,000+', min: 3000, max: bounds.max },
        ]
      : [
          { label: sliderCopy.anyLabel, min: 0, max: bounds.max },
          { label: '1,000–2,500', min: 1000, max: 2500 },
          { label: '2,500–4,500', min: 2500, max: 4500 },
          { label: '4,500+', min: 4500, max: bounds.max },
        ];

  const formattedRange = isFiltered
    ? `${clampedMin.toLocaleString()} – ${clampedMax.toLocaleString()}${
        clampedMax >= bounds.max ? sliderCopy.noCapSuffix : ''
      } ${currency}`
    : `${sliderCopy.anyLabel} (${bounds.min.toLocaleString()} – ${bounds.max.toLocaleString()}${
        sliderCopy.noCapSuffix
      } ${currency})`;

  const thumbClasses =
    'pointer-events-none absolute inset-0 h-5 w-full appearance-none bg-transparent focus:outline-none ' +
    '[&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:appearance-none ' +
    '[&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:rounded-full ' +
    '[&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:dark:bg-slate-950 ' +
    '[&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-teal-700 [&::-webkit-slider-thumb]:dark:border-teal-400 ' +
    '[&::-webkit-slider-thumb]:shadow-sm [&::-webkit-slider-thumb]:cursor-pointer ' +
    '[&::-webkit-slider-thumb]:hover:scale-110 [&::-webkit-slider-thumb]:transition-transform ' +
    '[&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:w-4 ' +
    '[&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-white [&::-moz-range-thumb]:dark:bg-slate-950 ' +
    '[&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-teal-700 [&::-moz-range-thumb]:dark:border-teal-400 ' +
    '[&::-moz-range-thumb]:shadow-sm [&::-moz-range-thumb]:cursor-pointer';

  return (
    <div
      id="salary-range-filter-slider"
      className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            {sliderCopy.label}:
          </span>
          <span
            data-testid="salary-range-readout"
            className="text-xs font-mono tabular-nums font-semibold text-teal-800 dark:text-teal-300"
          >
            {formattedRange}
          </span>
          {isFiltered && (
            <button
              id="salary-range-reset-btn"
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 underline"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{sliderCopy.resetBtn}</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            id="salary-currency-select"
            value={currency}
            onChange={(e) =>
              onChangeCurrency(e.target.value === 'USD' ? 'USD' : 'AZN')
            }
            aria-label={sliderCopy.currencyAria}
            className="px-2 py-1 text-xs font-semibold bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
          >
            <option value="AZN">AZN</option>
            <option value="USD">USD</option>
          </select>

          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400 cursor-pointer whitespace-nowrap">
            <input
              id="salary-only-disclosed-checkbox"
              type="checkbox"
              checked={onlyDisclosed}
              onChange={(e) => onToggleOnlyDisclosed(e.target.checked)}
              className="rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-teal-700 focus:ring-teal-700"
            />
            <span>{copy.onlyDisclosedSalary}</span>
          </label>
        </div>
      </div>

      {/* Dual-Handle Range Track */}
      <div className="relative h-5 flex items-center select-none">
        <div
          aria-hidden="true"
          className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full relative"
        >
          <div
            className="h-full bg-teal-600 dark:bg-teal-500 rounded-full absolute"
            style={{
              left: `${leftPct}%`,
              right: `${rightPct}%`,
            }}
          />
        </div>

        <input
          id="salary-slider-min"
          type="range"
          min={bounds.min}
          max={bounds.max}
          step={bounds.step}
          value={clampedMin}
          aria-label={sliderCopy.minAria}
          onChange={(e) => {
            const nextMin = Math.min(Number(e.target.value), clampedMax);
            onChangeRange(nextMin, clampedMax);
          }}
          className={`${thumbClasses} ${clampedMin > bounds.max - bounds.step * 2 ? 'z-20' : 'z-10'}`}
        />

        <input
          id="salary-slider-max"
          type="range"
          min={bounds.min}
          max={bounds.max}
          step={bounds.step}
          value={clampedMax}
          aria-label={sliderCopy.maxAria}
          onChange={(e) => {
            const nextMax = Math.max(Number(e.target.value), clampedMin);
            onChangeRange(clampedMin, nextMax);
          }}
          className={`${thumbClasses} z-20`}
        />
      </div>

      {/* Min/Max Scale + Quick Presets */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
          <span>{bounds.min.toLocaleString()}</span>
          <span>
            {Math.round(bounds.max / 2).toLocaleString()} {currency}
          </span>
          <span>
            {bounds.max.toLocaleString()}
            {sliderCopy.noCapSuffix}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-md">
          {presets.map((preset) => {
            const active = clampedMin === preset.min && clampedMax === preset.max;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => onChangeRange(preset.min, preset.max)}
                className={`px-2 py-0.5 text-[11px] font-medium font-mono tabular-nums rounded transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
