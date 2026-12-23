import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  RefreshCw,
} from 'lucide-react';
import type { SalaryBenchmarkResult, UiLanguage } from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';
import { apiJson } from '../lib/apiClient.ts';

type SectorKey =
  | 'fintech'
  | 'tech'
  | 'energy'
  | 'telecom'
  | 'consulting'
  | 'marketing'
  | 'hr'
  | 'general';

type ExperienceTier = 'junior' | 'mid' | 'senior' | 'lead';
type SuggestCurrency = 'AZN' | 'USD';

interface SuggestionOption {
  id: string;
  tier: ExperienceTier;
  tierLabel: string;
  formattedRange: string;
  note?: string;
  recommended: boolean;
  source: 'estimate' | 'live';
}

interface SalaryExpectationSuggestInputProps {
  id?: string;
  uiLang: UiLanguage;
  value: string;
  industry: string;
  targetRole: string;
  yearsOfExperience: string;
  location: string;
  onChange: (nextVal: string) => void;
}

const SECTOR_BANDS_AZN: Record<
  SectorKey,
  Record<ExperienceTier, [number, number]>
> = {
  fintech: {
    junior: [1200, 2000],
    mid: [2400, 3800],
    senior: [4000, 6200],
    lead: [6200, 9500],
  },
  tech: {
    junior: [1300, 2200],
    mid: [2500, 4200],
    senior: [4500, 7200],
    lead: [7000, 11000],
  },
  energy: {
    junior: [1500, 2500],
    mid: [2800, 4800],
    senior: [5000, 8200],
    lead: [8000, 13000],
  },
  telecom: {
    junior: [1100, 1900],
    mid: [2100, 3400],
    senior: [3600, 5600],
    lead: [5600, 8500],
  },
  consulting: {
    junior: [1200, 2100],
    mid: [2200, 3600],
    senior: [3800, 6000],
    lead: [6000, 9800],
  },
  marketing: {
    junior: [900, 1600],
    mid: [1700, 2800],
    senior: [3000, 4600],
    lead: [4600, 7000],
  },
  hr: {
    junior: [900, 1500],
    mid: [1600, 2700],
    senior: [2800, 4500],
    lead: [4500, 6800],
  },
  general: {
    junior: [1000, 1700],
    mid: [1800, 3000],
    senior: [3200, 5000],
    lead: [5000, 7800],
  },
};

function detectSectorKey(industry: string, role: string): SectorKey {
  const text = `${industry} ${role}`.toLowerCase();
  if (
    /(oil|gas|energy|petroleum|bp|socar|neft|qaz|enerj|нефт|газ|энерг)/i.test(
      text
    )
  ) {
    return 'energy';
  }
  if (
    /(bank|fintech|pasha|abb|kapital|payment|credit|bankç|maliyyə texn|банк|финтех|платеж)/i.test(
      text
    )
  ) {
    return 'fintech';
  }
  if (
    /(software|engineer|developer|data|ml|ai|product|it\b|tech|saas|devops|qa|cyber|cloud|proqram|İT|разработ|инженер|продукт|данн|аналитик данн)/i.test(
      text
    )
  ) {
    return 'tech';
  }
  if (/(telecom|azercell|bakcell|nar|telekom|телеком|связ)/i.test(text)) {
    return 'telecom';
  }
  if (
    /(consult|big4|big 4|audit|finance|account|tax|ey\b|pwc|deloitte|kpmg|maliyyə|audit|konsalt|консалт|финанс|аудит|бухгалт)/i.test(
      text
    )
  ) {
    return 'consulting';
  }
  if (
    /(market|sales|brand|pr\b|growth|seo|smm|commercial|satış|marketinq|маркет|продаж|бренд)/i.test(
      text
    )
  ) {
    return 'marketing';
  }
  if (
    /(hr\b|human resource|recruit|talent|people|admin|operat|kadr|əməliyyat|персонал|рекрут|операц)/i.test(
      text
    )
  ) {
    return 'hr';
  }
  return 'general';
}

function parseYearsNumber(raw: string): number | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;
  const rangeMatch = trimmed.match(/(\d+(?:\.\d+)?)\s*[-–—]\s*(\d+(?:\.\d+)?)/);
  if (rangeMatch) {
    const a = Number(rangeMatch[1]);
    const b = Number(rangeMatch[2]);
    if (Number.isFinite(a) && Number.isFinite(b)) return (a + b) / 2;
  }
  const singleMatch = trimmed.match(/\d+(?:\.\d+)?/);
  if (!singleMatch) return null;
  const val = Number(singleMatch[0]);
  return Number.isFinite(val) ? val : null;
}

function getTierFromYears(years: number | null): ExperienceTier {
  if (years === null) return 'mid';
  if (years < 2) return 'junior';
  if (years < 5) return 'mid';
  if (years < 8) return 'senior';
  return 'lead';
}

function roundNice(val: number, currency: SuggestCurrency): number {
  const step = currency === 'USD' ? 50 : 100;
  return Math.max(step, Math.round(val / step) * step);
}

export const SalaryExpectationSuggestInput: React.FC<
  SalaryExpectationSuggestInputProps
> = ({
  id = 'profile-salary-expectation',
  uiLang,
  value,
  industry,
  targetRole,
  yearsOfExperience,
  location,
  onChange,
}) => {
  const copy = UI_COPY[uiLang].profile.salarySuggest;

  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [currency, setCurrency] = useState<SuggestCurrency>(() =>
    /usd|\$/i.test(value || '') ? 'USD' : 'AZN'
  );
  const [loadingLive, setLoadingLive] = useState(false);
  const [liveError, setLiveError] = useState('');
  const [liveCache, setLiveCache] = useState<
    Record<string, SalaryBenchmarkResult>
  >({});

  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const listboxId = `${id}-listbox`;

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const sectorKey = useMemo(
    () => detectSectorKey(industry, targetRole),
    [industry, targetRole]
  );
  const parsedYears = useMemo(
    () => parseYearsNumber(yearsOfExperience),
    [yearsOfExperience]
  );
  const recommendedTier = useMemo(
    () => getTierFromYears(parsedYears),
    [parsedYears]
  );

  const liveCacheKey = `${targetRole.trim().toLowerCase()}|${industry
    .trim()
    .toLowerCase()}|${location.trim().toLowerCase()}|${currency}`;
  const liveBenchmark = liveCache[liveCacheKey] || null;

  const allSuggestions: SuggestionOption[] = useMemo(() => {
    if (liveBenchmark?.tiers?.length) {
      return liveBenchmark.tiers.map((tier, idx) => {
        const tierKey: ExperienceTier =
          tier.level === 'junior'
            ? 'junior'
            : tier.level === 'senior'
            ? 'senior'
            : 'mid';
        const formatted =
          typeof tier.minAmount === 'number' &&
          typeof tier.maxAmount === 'number' &&
          tier.minAmount > 0 &&
          tier.maxAmount > 0
            ? `${Math.round(tier.minAmount).toLocaleString()} – ${Math.round(
                tier.maxAmount
              ).toLocaleString()} ${currency}`
            : tier.rangeAzn;
        const isRec =
          tierKey === recommendedTier ||
          (recommendedTier === 'lead' && tierKey === 'senior');
        return {
          id: `live-${tier.level}-${idx}`,
          tier: tierKey,
          tierLabel: tier.label || copy.tiers[tierKey],
          formattedRange: formatted,
          note: tier.notes,
          recommended: isRec,
          source: 'live',
        };
      });
    }

    const bands = SECTOR_BANDS_AZN[sectorKey];
    const factor = currency === 'USD' ? 1 / 1.7 : 1;
    const tiersOrder: ExperienceTier[] = ['junior', 'mid', 'senior', 'lead'];

    const mapped = tiersOrder.map((tier) => {
      const [loAzn, hiAzn] = bands[tier];
      const lo = roundNice(loAzn * factor, currency);
      const hi = roundNice(hiAzn * factor, currency);
      return {
        id: `est-${sectorKey}-${tier}-${currency}`,
        tier,
        tierLabel: copy.tiers[tier],
        formattedRange: `${lo.toLocaleString()} – ${hi.toLocaleString()} ${currency}`,
        recommended: tier === recommendedTier,
        source: 'estimate' as const,
      };
    });

    // Float recommended tier to the top for instant scanning
    return [...mapped].sort((a, b) =>
      a.recommended === b.recommended ? 0 : a.recommended ? -1 : 1
    );
  }, [liveBenchmark, currency, recommendedTier, sectorKey, copy.tiers]);

  const handleFetchLive = async () => {
    const cleanRole = targetRole.trim() || industry.trim();
    if (!cleanRole || loadingLive) {
      if (!cleanRole) setLiveError(copy.liveNeedRole);
      return;
    }
    setLoadingLive(true);
    setLiveError('');
    try {
      const res = await apiJson<SalaryBenchmarkResult>(
        '/api/jobs/salary-benchmark',
        {
          method: 'POST',
          uiLang,
          body: {
            role: cleanRole,
            location: location.trim() || 'Bakı, Azərbaycan',
            industry: industry.trim() || undefined,
            currency,
            uiLang,
          },
        }
      );
      setLiveCache((prev) => ({ ...prev, [liveCacheKey]: res }));
      setActiveIndex(0);
    } catch (err) {
      setLiveError(
        err instanceof Error
          ? err.message
          : UI_COPY[uiLang].apiErrors.genericError
      );
    } finally {
      setLoadingLive(false);
    }
  };

  const selectOption = (opt: SuggestionOption) => {
    onChange(opt.formattedRange);
    setOpen(false);
    setActiveIndex(-1);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      setOpen(true);
      setActiveIndex(0);
      return;
    }
    if (!open) return;

    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      setActiveIndex(-1);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) =>
        allSuggestions.length ? (prev + 1) % allSuggestions.length : -1
      );
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) =>
        allSuggestions.length
          ? prev <= 0
            ? allSuggestions.length - 1
            : prev - 1
          : -1
      );
      return;
    }
    if (e.key === 'Enter' && activeIndex >= 0 && allSuggestions[activeIndex]) {
      e.preventDefault();
      selectOption(allSuggestions[activeIndex]);
    }
  };

  return (
    <div ref={wrapperRef} className="relative">
      <div className="relative">
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-autocomplete="list"
          aria-controls={open ? listboxId : undefined}
          aria-activedescendant={
            open && activeIndex >= 0 && allSuggestions[activeIndex]
              ? `${id}-opt-${allSuggestions[activeIndex].id}`
              : undefined
          }
          value={value}
          placeholder={copy.placeholder}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onChange(e.target.value);
            if (!open) setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          className="w-full pl-3 pr-9 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
        />
        <button
          type="button"
          aria-label={copy.toggleAria}
          onClick={() => setOpen((prev) => !prev)}
          className="absolute inset-y-0 right-0 px-2.5 flex items-center text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-300"
        >
          <ChevronDown
            className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`}
          />
        </button>
      </div>

      {open && (
        <div
          id={listboxId}
          role="listbox"
          data-testid="salary-suggest-dropdown"
          className="absolute z-30 mt-1.5 left-0 right-0 sm:min-w-[330px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-md overflow-hidden"
        >
          {/* Dropdown Header: Context + Currency Switch */}
          <div className="px-3 py-2.5 border-b border-slate-100 dark:border-slate-800 space-y-2 bg-slate-50/70 dark:bg-slate-950/60">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                {copy.dropdownTitle}
              </span>
              <div className="inline-flex items-center p-0.5 bg-slate-200/70 dark:bg-slate-800 rounded">
                {(['AZN', 'USD'] as SuggestCurrency[]).map((curr) => (
                  <button
                    key={curr}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setCurrency(curr);
                      setLiveError('');
                    }}
                    className={`px-2 py-0.5 text-[10px] font-mono font-semibold rounded transition-colors ${
                      currency === curr
                        ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {curr}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
              <span>
                {copy.contextPrefix}:{' '}
                <strong className="font-medium text-slate-700 dark:text-slate-300">
                  {copy.sectors[sectorKey]}
                </strong>
                {parsedYears !== null && (
                  <>
                    {' · '}
                    {copy.experiencePrefix}:{' '}
                    <strong className="font-mono tabular-nums font-medium text-slate-700 dark:text-slate-300">
                      {parsedYears} {copy.yearsSuffix}
                    </strong>
                  </>
                )}
              </span>
              <span
                className={
                  liveBenchmark
                    ? 'font-medium text-teal-700 dark:text-teal-300'
                    : 'text-slate-500 dark:text-slate-400'
                }
              >
                {liveBenchmark
                  ? copy.liveSourceBadge
                  : copy.estimateSourceBadge}
              </span>
            </div>
          </div>

          {/* Options List */}
          <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {allSuggestions.map((opt, idx) => {
              const isSelected = value.trim() === opt.formattedRange;
              const isActive = idx === activeIndex;
              return (
                <button
                  key={opt.id}
                  id={`${id}-opt-${opt.id}`}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  data-testid={`salary-suggest-option-${opt.tier}`}
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => selectOption(opt)}
                  className={`w-full text-left px-3 py-2.5 flex items-start justify-between gap-2 transition-colors ${
                    isActive
                      ? 'bg-teal-50/70 dark:bg-teal-950/50'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-x-2 text-xs">
                      <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                        {opt.formattedRange}
                      </span>
                      {opt.recommended && (
                        <span className="text-[10px] font-semibold text-teal-700 dark:text-teal-300">
                          {copy.recommendedTag}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {opt.tierLabel}
                    </div>
                    {opt.note && (
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                        {opt.note}
                      </div>
                    )}
                  </div>
                  {isSelected && (
                    <Check className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
                  )}
                </button>
              );
            })}
          </div>

          {liveError && (
            <div className="px-3 py-2 border-t border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-[11px] text-red-800 dark:text-red-200 flex items-start gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{liveError}</span>
            </div>
          )}

          {/* Footer: Fetch Live Grounded Benchmark + Keyboard Hint */}
          <div className="px-3 py-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-2">
            <button
              id="salary-suggest-fetch-live-btn"
              type="button"
              disabled={loadingLive}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => void handleFetchLive()}
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-teal-700 hover:text-teal-800 dark:text-teal-300 dark:hover:text-teal-200 disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3 h-3 ${loadingLive ? 'animate-spin' : ''}`}
              />
              <span>
                {loadingLive ? copy.fetchingLive : copy.fetchLiveBtn}
              </span>
            </button>
            <span className="hidden sm:inline text-[10px] text-slate-400 dark:text-slate-500">
              {copy.keyboardHint}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
