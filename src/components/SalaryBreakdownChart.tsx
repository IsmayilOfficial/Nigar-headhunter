import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { RefreshCw, ExternalLink, AlertCircle, BarChart2 } from 'lucide-react';
import type {
  CandidateProfile,
  JobListing,
  SalaryBenchmarkResult,
  UiLanguage,
} from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';
import { apiJson } from '../lib/apiClient.ts';
import { useIsDarkTheme } from '../lib/useIsDarkTheme.ts';
import {
  parseSalaryRangeFromListing,
  type SalaryCurrency,
} from './SalaryRangeFilterSlider.tsx';

interface SalaryBreakdownChartProps {
  uiLang: UiLanguage;
  profile: CandidateProfile;
  savedJobs: JobListing[];
}

interface ChartRow {
  id: string;
  label: string;
  sublabel?: string;
  kind: 'market' | 'job';
  min: number;
  max: number;
  mid: number;
  rawText: string;
}

function isSafeHttpUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function computeMedian(nums: number[]): number | null {
  if (!nums.length) return null;
  const sorted = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]
    : Math.round((sorted[mid - 1] + sorted[mid]) / 2);
}

export const SalaryBreakdownChart: React.FC<SalaryBreakdownChartProps> = ({
  uiLang,
  profile,
  savedJobs,
}) => {
  const copy = UI_COPY[uiLang].insights.salaryBreakdown;
  const isDark = useIsDarkTheme();

  const [role, setRole] = useState(
    () => profile.targetRole || savedJobs[0]?.title || ''
  );
  const [location, setLocation] = useState(
    () => profile.location || 'Bakı, Azərbaycan'
  );
  const [currency, setCurrency] = useState<SalaryCurrency>(() =>
    /usd|\$/i.test(profile.salaryExpectation || '') ? 'USD' : 'AZN'
  );
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [benchmark, setBenchmark] = useState<SalaryBenchmarkResult | null>(
    null
  );
  const [hoveredRow, setHoveredRow] = useState<{
    row: ChartRow;
    x: number;
    y: number;
  } | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const [chartWidth, setChartWidth] = useState(720);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      const next = Math.max(300, Math.floor(el.getBoundingClientRect().width));
      setChartWidth(next);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const handleFetchBenchmark = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!role.trim() || !location.trim() || loading) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await apiJson<SalaryBenchmarkResult>(
        '/api/jobs/salary-benchmark',
        {
          method: 'POST',
          uiLang,
          body: {
            role: role.trim(),
            location: location.trim(),
            industry: profile.industry || undefined,
            currency,
            uiLang,
          },
        }
      );
      setBenchmark(res);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : UI_COPY[uiLang].apiErrors.genericError
      );
    } finally {
      setLoading(false);
    }
  };

  // Parse candidate target expectation
  const targetRange = useMemo(
    () => parseSalaryRangeFromListing(profile.salaryExpectation, currency),
    [profile.salaryExpectation, currency]
  );
  const targetMid = targetRange
    ? Math.round((targetRange.min + targetRange.max) / 2)
    : null;

  // Build Market Tier Rows from fetched live benchmark
  const marketRows: ChartRow[] = useMemo(() => {
    if (!benchmark?.tiers?.length) return [];
    const benchIsUsd = /usd|\$/i.test(benchmark.currency || '');
    const factor =
      currency === 'AZN' && benchIsUsd
        ? 1.7
        : currency === 'USD' && !benchIsUsd
        ? 1 / 1.7
        : 1;

    const rows: ChartRow[] = [];
    for (const tier of benchmark.tiers) {
      let minVal: number | null = null;
      let maxVal: number | null = null;
      if (
        typeof tier.minAmount === 'number' &&
        tier.minAmount > 0 &&
        typeof tier.maxAmount === 'number' &&
        tier.maxAmount > 0
      ) {
        minVal = Math.round(tier.minAmount * factor);
        maxVal = Math.round(tier.maxAmount * factor);
      } else {
        const parsed = parseSalaryRangeFromListing(tier.rangeAzn, currency);
        if (parsed) {
          minVal = parsed.min;
          maxVal = parsed.max;
        }
      }
      if (minVal === null || maxVal === null) continue;
      rows.push({
        id: `market-${tier.level}`,
        label: tier.label || tier.level.toUpperCase(),
        sublabel: copy.marketSectionLabel,
        kind: 'market',
        min: Math.min(minVal, maxVal),
        max: Math.max(minVal, maxVal),
        mid: Math.round((minVal + maxVal) / 2),
        rawText: `${Math.min(minVal, maxVal).toLocaleString()} – ${Math.max(
          minVal,
          maxVal
        ).toLocaleString()} ${currency}`,
      });
    }
    return rows;
  }, [benchmark, currency, copy.marketSectionLabel]);

  // Build Saved Job Rows with disclosed salary
  const { jobRows, undisclosedCount } = useMemo(() => {
    const rows: ChartRow[] = [];
    let undisclosed = 0;
    for (const job of savedJobs) {
      const parsed = parseSalaryRangeFromListing(job.salary, currency);
      if (!parsed) {
        undisclosed += 1;
        continue;
      }
      rows.push({
        id: `job-${job.id}`,
        label: job.company || job.title,
        sublabel: job.title,
        kind: 'job',
        min: parsed.min,
        max: parsed.max,
        mid: Math.round((parsed.min + parsed.max) / 2),
        rawText: `${parsed.min.toLocaleString()}${
          parsed.max !== parsed.min ? ` – ${parsed.max.toLocaleString()}` : ''
        } ${currency}`,
      });
    }
    return { jobRows: rows, undisclosedCount: undisclosed };
  }, [savedJobs, currency]);

  const allRows = useMemo(
    () => [...marketRows, ...jobRows],
    [marketRows, jobRows]
  );

  const savedMedian = useMemo(
    () => computeMedian(jobRows.map((r) => r.mid)),
    [jobRows]
  );

  const marketMidMedian = useMemo(() => {
    const midRow = marketRows.find((r) => r.id === 'market-mid');
    if (midRow) return midRow.mid;
    return computeMedian(marketRows.map((r) => r.mid));
  }, [marketRows]);

  // Compare saved median (or target expectation) against market Mid median
  const comparisonBase = savedMedian ?? targetMid;
  const deltaPct =
    comparisonBase !== null && marketMidMedian !== null && marketMidMedian > 0
      ? Math.round(((comparisonBase - marketMidMedian) / marketMidMedian) * 100)
      : null;

  // D3 Linear Scale & Geometry
  const isCompact = chartWidth < 520;
  const marginLeft = isCompact ? 112 : 178;
  const marginRight = isCompact ? 20 : 32;
  const marginTop = 28;
  const marginBottom = 34;
  const rowHeight = 40;
  const innerWidth = Math.max(140, chartWidth - marginLeft - marginRight);
  const innerHeight = Math.max(120, allRows.length * rowHeight);
  const svgHeight = marginTop + innerHeight + marginBottom;

  const domainMax = useMemo(() => {
    const candidates: number[] = [
      ...allRows.map((r) => r.max),
      ...(targetMid !== null ? [targetMid] : []),
    ];
    if (!candidates.length) return currency === 'USD' ? 4000 : 6000;
    return Math.ceil((Math.max(...candidates) * 1.12) / 500) * 500;
  }, [allRows, targetMid, currency]);

  const xScale = useMemo(
    () => d3.scaleLinear().domain([0, domainMax]).range([0, innerWidth]).nice(),
    [domainMax, innerWidth]
  );

  const ticks = useMemo(
    () => xScale.ticks(isCompact ? 4 : 6),
    [xScale, isCompact]
  );

  const colors = {
    grid: isDark ? '#1e293b' : '#e2e8f0',
    axisText: isDark ? '#94a3b8' : '#64748b',
    labelPrimary: isDark ? '#f1f5f9' : '#0f172a',
    labelSecondary: isDark ? '#94a3b8' : '#64748b',
    marketTrack: isDark ? '#334155' : '#cbd5e1',
    marketMid: isDark ? '#e2e8f0' : '#0f172a',
    jobTrack: isDark ? '#0d9488' : '#0f766e',
    jobMid: isDark ? '#2dd4bf' : '#115e59',
    targetLine: isDark ? '#fbbf24' : '#b45309',
    separator: isDark ? '#334155' : '#e2e8f0',
  };

  return (
    <section
      id="salary-breakdown-chart-card"
      aria-labelledby="salary-breakdown-heading"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 sm:p-6 space-y-5"
    >
      {/* Header */}
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <BarChart2 className="w-4 h-4 text-teal-700 dark:text-teal-400" />
          <h2
            id="salary-breakdown-heading"
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100"
          >
            {copy.title}
          </h2>
        </div>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
          {copy.subtitle}
        </p>
      </div>

      {/* Live Market Fetch Controls */}
      <form
        onSubmit={handleFetchBenchmark}
        className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end pt-3 border-t border-slate-100 dark:border-slate-800"
      >
        <div className="sm:col-span-4 space-y-1">
          <label
            htmlFor="salary-chart-role"
            className="block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            {copy.roleLabel}
          </label>
          <input
            id="salary-chart-role"
            type="text"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            placeholder={copy.rolePlaceholder}
            className="w-full px-3 py-2 text-xs sm:text-sm rounded-md border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
          />
        </div>

        <div className="sm:col-span-3 space-y-1">
          <label
            htmlFor="salary-chart-location"
            className="block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            {copy.locationLabel}
          </label>
          <input
            id="salary-chart-location"
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder={copy.locationPlaceholder}
            className="w-full px-3 py-2 text-xs sm:text-sm rounded-md border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500"
          />
        </div>

        <div className="sm:col-span-2 space-y-1">
          <label
            htmlFor="salary-chart-currency"
            className="block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            {copy.currencyLabel}
          </label>
          <select
            id="salary-chart-currency"
            value={currency}
            onChange={(e) =>
              setCurrency(e.target.value === 'USD' ? 'USD' : 'AZN')
            }
            className="w-full px-2.5 py-2 text-xs sm:text-sm font-semibold rounded-md border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-teal-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            <option value="AZN">AZN</option>
            <option value="USD">USD</option>
          </select>
        </div>

        <div className="sm:col-span-3">
          <button
            id="fetch-salary-breakdown-btn"
            type="submit"
            disabled={loading || !role.trim() || !location.trim()}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-md bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-50 dark:bg-teal-600 dark:hover:bg-teal-500 transition-colors whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>
              {loading
                ? copy.loadingBtn
                : benchmark
                ? copy.refreshBtn
                : copy.fetchBtn}
            </span>
          </button>
        </div>
      </form>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2 px-3 py-2.5 rounded-md border border-red-200 bg-red-50 text-xs text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* KPI Comparison Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-3 border-t border-slate-100 dark:border-slate-800">
        <div>
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {copy.kpiSavedMedian}
          </div>
          <div
            data-testid="kpi-saved-salary-median"
            className="mt-1 font-mono text-xl font-bold tabular-nums text-teal-700 dark:text-teal-300"
          >
            {savedMedian !== null
              ? `${savedMedian.toLocaleString()} ${currency}`
              : copy.noValue}
          </div>
        </div>

        <div>
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {copy.kpiYourTarget}
          </div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-amber-700 dark:text-amber-300">
            {targetMid !== null
              ? `${targetMid.toLocaleString()} ${currency}`
              : copy.noValue}
          </div>
        </div>

        <div>
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {copy.kpiMarketMid}
          </div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {marketMidMedian !== null
              ? `${marketMidMedian.toLocaleString()} ${currency}`
              : copy.noValue}
          </div>
        </div>

        <div>
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {copy.kpiDeltaVsMarket}
          </div>
          <div
            className={`mt-1 font-mono text-xl font-bold tabular-nums ${
              deltaPct === null
                ? 'text-slate-400 dark:text-slate-500'
                : deltaPct > 0
                ? 'text-teal-700 dark:text-teal-300'
                : deltaPct < 0
                ? 'text-amber-700 dark:text-amber-300'
                : 'text-slate-900 dark:text-slate-100'
            }`}
          >
            {deltaPct !== null
              ? `${deltaPct > 0 ? '+' : ''}${deltaPct}%`
              : copy.noValue}
          </div>
          {deltaPct !== null && (
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {deltaPct > 0
                ? copy.aboveMarket
                : deltaPct < 0
                ? copy.belowMarket
                : copy.atMarket}
            </div>
          )}
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-600 dark:text-slate-400">
        <div className="inline-flex items-center gap-2">
          <span
            aria-hidden="true"
            className="inline-block w-4 h-2 rounded-sm bg-slate-300 dark:bg-slate-600 border border-slate-400 dark:border-slate-500"
          />
          <span>{copy.legendMarket}</span>
        </div>
        <div className="inline-flex items-center gap-2">
          <span
            aria-hidden="true"
            className="inline-block w-4 h-2 rounded-sm bg-teal-700 dark:bg-teal-500"
          />
          <span>{copy.legendSavedJob}</span>
        </div>
        {targetMid !== null && (
          <div className="inline-flex items-center gap-2">
            <span
              aria-hidden="true"
              className="inline-block w-4 border-t-2 border-dashed border-amber-700 dark:border-amber-400"
            />
            <span>{copy.legendTarget}</span>
          </div>
        )}
      </div>

      {/* Responsive D3 Range/Dumbbell Chart */}
      <div ref={containerRef} className="relative w-full overflow-x-auto">
        {allRows.length > 0 ? (
          <>
            <svg
              id="salary-breakdown-svg"
              width={chartWidth}
              height={svgHeight}
              viewBox={`0 0 ${chartWidth} ${svgHeight}`}
              role="img"
              aria-label={copy.title}
              className="block w-full"
            >
              <g transform={`translate(${marginLeft}, ${marginTop})`}>
                {/* Vertical grid lines & bottom axis ticks */}
                {ticks.map((tick) => {
                  const tx = xScale(tick);
                  return (
                    <g key={tick} transform={`translate(${tx}, 0)`}>
                      <line
                        y1={0}
                        y2={innerHeight}
                        stroke={colors.grid}
                        strokeWidth={1}
                      />
                      <text
                        y={innerHeight + 18}
                        textAnchor="middle"
                        fill={colors.axisText}
                        fontSize={11}
                        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                      >
                        {tick.toLocaleString()}
                      </text>
                    </g>
                  );
                })}

                {/* Axis unit label */}
                <text
                  x={innerWidth}
                  y={innerHeight + 31}
                  textAnchor="end"
                  fill={colors.axisText}
                  fontSize={10}
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                >
                  {currency}
                </text>

                {/* Target Salary Expectation Reference Line */}
                {targetMid !== null && (
                  <g transform={`translate(${xScale(targetMid)}, 0)`}>
                    <line
                      y1={-10}
                      y2={innerHeight}
                      stroke={colors.targetLine}
                      strokeWidth={1.75}
                      strokeDasharray="4 3"
                    />
                    <text
                      y={-14}
                      textAnchor="middle"
                      fill={colors.targetLine}
                      fontSize={10}
                      fontWeight={600}
                      fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                    >
                      {targetMid.toLocaleString()}
                    </text>
                  </g>
                )}

                {/* Horizontal divider between Market Tiers and Saved Jobs */}
                {marketRows.length > 0 && jobRows.length > 0 && (
                  <line
                    x1={-marginLeft}
                    x2={innerWidth}
                    y1={marketRows.length * rowHeight}
                    y2={marketRows.length * rowHeight}
                    stroke={colors.separator}
                    strokeWidth={1}
                    strokeDasharray="3 3"
                  />
                )}

                {/* Rows */}
                {allRows.map((row, idx) => {
                  const cy = idx * rowHeight + rowHeight / 2;
                  const x1 = xScale(row.min);
                  const x2 = xScale(row.max);
                  const xMid = xScale(row.mid);
                  const barW = Math.max(4, x2 - x1);
                  const isMarket = row.kind === 'market';
                  const truncatedLabel =
                    row.label.length > (isCompact ? 13 : 22)
                      ? `${row.label.slice(0, isCompact ? 12 : 21)}…`
                      : row.label;
                  const truncatedSub =
                    row.sublabel && row.sublabel.length > (isCompact ? 14 : 24)
                      ? `${row.sublabel.slice(0, isCompact ? 13 : 23)}…`
                      : row.sublabel;

                  return (
                    <g
                      key={row.id}
                      data-testid={`salary-chart-row-${row.id}`}
                      onMouseEnter={() =>
                        setHoveredRow({
                          row,
                          x: marginLeft + xMid,
                          y: marginTop + cy,
                        })
                      }
                      onMouseLeave={() => setHoveredRow(null)}
                      className="cursor-default"
                    >
                      {/* Hover target */}
                      <rect
                        x={-marginLeft}
                        y={idx * rowHeight}
                        width={marginLeft + innerWidth}
                        height={rowHeight}
                        fill="transparent"
                      />

                      {/* Left labels */}
                      <text
                        x={-12}
                        y={truncatedSub ? cy - 2 : cy + 4}
                        textAnchor="end"
                        fill={colors.labelPrimary}
                        fontSize={isCompact ? 11 : 12}
                        fontWeight={600}
                      >
                        {truncatedLabel}
                      </text>
                      {truncatedSub && (
                        <text
                          x={-12}
                          y={cy + 12}
                          textAnchor="end"
                          fill={colors.labelSecondary}
                          fontSize={10}
                        >
                          {truncatedSub}
                        </text>
                      )}

                      {/* Range Bar */}
                      <rect
                        x={x1}
                        y={cy - (isMarket ? 6 : 4)}
                        width={barW}
                        height={isMarket ? 12 : 8}
                        rx={isMarket ? 3 : 4}
                        fill={isMarket ? colors.marketTrack : colors.jobTrack}
                        opacity={isMarket ? 0.72 : 0.9}
                      />

                      {/* Midpoint dot / tick */}
                      {isMarket ? (
                        <line
                          x1={xMid}
                          x2={xMid}
                          y1={cy - 9}
                          y2={cy + 9}
                          stroke={colors.marketMid}
                          strokeWidth={2}
                        />
                      ) : (
                        <circle
                          cx={xMid}
                          cy={cy}
                          r={4.5}
                          fill={colors.jobMid}
                          stroke={isDark ? '#0f172a' : '#ffffff'}
                          strokeWidth={1.5}
                        />
                      )}
                    </g>
                  );
                })}
              </g>
            </svg>

            {/* Interactive Tooltip */}
            {hoveredRow && (
              <div
                style={{
                  left: Math.min(
                    Math.max(12, hoveredRow.x - 90),
                    Math.max(12, chartWidth - 210)
                  ),
                  top: Math.max(4, hoveredRow.y - 78),
                }}
                className="pointer-events-none absolute z-20 w-52 px-3 py-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 shadow-sm text-xs space-y-0.5"
              >
                <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {hoveredRow.row.label}
                </div>
                {hoveredRow.row.sublabel && (
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {hoveredRow.row.sublabel}
                  </div>
                )}
                <div className="font-mono tabular-nums text-[11px] text-slate-700 dark:text-slate-200 pt-0.5">
                  {copy.tooltipRange}: {hoveredRow.row.rawText}
                </div>
                <div className="font-mono tabular-nums text-[11px] text-teal-700 dark:text-teal-300">
                  {copy.tooltipMid}: {hoveredRow.row.mid.toLocaleString()}{' '}
                  {currency}
                </div>
                {hoveredRow.row.kind === 'job' &&
                  marketMidMedian !== null &&
                  marketMidMedian > 0 && (
                    <div className="font-mono tabular-nums text-[11px] text-slate-600 dark:text-slate-300">
                      {copy.tooltipVsMarket}:{' '}
                      {Math.round(
                        ((hoveredRow.row.mid - marketMidMedian) /
                          marketMidMedian) *
                          100
                      ) > 0
                        ? '+'
                        : ''}
                      {Math.round(
                        ((hoveredRow.row.mid - marketMidMedian) /
                          marketMidMedian) *
                          100
                      )}
                      %
                    </div>
                  )}
              </div>
            )}
          </>
        ) : (
          <div className="py-10 text-center space-y-2 border border-dashed border-slate-200 dark:border-slate-800 rounded-md">
            <BarChart2 className="w-6 h-6 text-slate-400 dark:text-slate-500 mx-auto" />
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {copy.emptyTitle}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              {copy.emptyDesc}
            </p>
          </div>
        )}
      </div>

      {undisclosedCount > 0 && (
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          {copy.noDisclosedHint.replace('{count}', String(undisclosedCount))}
        </p>
      )}

      {/* Grounded Market Insight & Sources */}
      {benchmark?.marketInsight && (
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs">
          <div className="font-semibold uppercase tracking-wider text-[11px] text-slate-500 dark:text-slate-400">
            {copy.insightLabel}
          </div>
          <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
            {benchmark.marketInsight}
          </p>
          {benchmark.sources?.filter((s) => isSafeHttpUrl(s.uri)).length >
            0 && (
            <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1">
              {benchmark.sources
                .filter((s) => isSafeHttpUrl(s.uri))
                .map((src) => (
                  <a
                    key={src.uri}
                    href={src.uri}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-teal-700 hover:underline dark:text-teal-300"
                  >
                    <span className="truncate max-w-[240px]">{src.title}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
