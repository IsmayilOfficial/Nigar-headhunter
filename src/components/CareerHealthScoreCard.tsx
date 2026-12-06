import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Activity, TrendingDown, TrendingUp } from 'lucide-react';
import type {
  EmailDraft,
  FollowUpRecord,
  JobListing,
  PostInterviewDebriefEntry,
  ScheduledJobEvent,
  UiLanguage,
} from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';
import { useIsDarkTheme } from '../lib/useIsDarkTheme.ts';
import {
  computeCareerHealthSummary,
  type CareerHealthTier,
  type CareerHealthTimeframe,
  type CareerHealthTrendPoint,
} from '../lib/careerHealthScore.ts';

interface CareerHealthScoreCardProps {
  uiLang: UiLanguage;
  savedJobs: JobListing[];
  followUps: FollowUpRecord[];
  drafts: EmailDraft[];
  scheduledCalendarEvents: ScheduledJobEvent[];
  postInterviewDebriefs?: PostInterviewDebriefEntry[];
}

type SeriesFilterMode = 'both' | 'success' | 'invites';

function getTierColors(tier: CareerHealthTier, isDark: boolean) {
  switch (tier) {
    case 'strong':
    case 'healthy':
      return {
        arc: isDark ? '#2DD4BF' : '#0F766E',
        textClass: 'text-teal-800 dark:text-teal-300',
        bar: isDark ? '#2DD4BF' : '#0F766E',
      };
    case 'building':
      return {
        arc: isDark ? '#F59E0B' : '#D97706',
        textClass: 'text-amber-700 dark:text-amber-400',
        bar: isDark ? '#F59E0B' : '#D97706',
      };
    case 'starting':
      return {
        arc: isDark ? '#38BDF8' : '#0284C7',
        textClass: 'text-sky-700 dark:text-sky-300',
        bar: isDark ? '#38BDF8' : '#0284C7',
      };
    case 'empty':
    default:
      return {
        arc: isDark ? '#475569' : '#94A3B8',
        textClass: 'text-slate-500 dark:text-slate-400',
        bar: isDark ? '#475569' : '#94A3B8',
      };
  }
}

export const CareerHealthScoreCard: React.FC<CareerHealthScoreCardProps> = ({
  uiLang,
  savedJobs,
  followUps,
  drafts,
  scheduledCalendarEvents,
  postInterviewDebriefs = [],
}) => {
  const copy = UI_COPY[uiLang].jobs.careerHealth;
  const isDark = useIsDarkTheme();

  const [timeframe, setTimeframe] = useState<CareerHealthTimeframe>('12w');
  const [seriesMode, setSeriesMode] = useState<SeriesFilterMode>('both');
  const [hoveredPeriodKey, setHoveredPeriodKey] = useState<string | null>(null);

  const gaugeSvgRef = useRef<SVGSVGElement | null>(null);
  const chartContainerRef = useRef<HTMLDivElement | null>(null);
  const trendSvgRef = useRef<SVGSVGElement | null>(null);
  const [containerWidth, setContainerWidth] = useState<number>(640);

  const summary = useMemo(
    () =>
      computeCareerHealthSummary({
        savedJobs,
        followUps,
        drafts,
        scheduledCalendarEvents,
        postInterviewDebriefs,
        timeframe,
        uiLang,
      }),
    [
      savedJobs,
      followUps,
      drafts,
      scheduledCalendarEvents,
      postInterviewDebriefs,
      timeframe,
      uiLang,
    ]
  );

  const tierColors = useMemo(
    () => getTierColors(summary.tier, isDark),
    [summary.tier, isDark]
  );

  // Render D3 Circular Career Health Gauge
  useEffect(() => {
    const svgEl = gaugeSvgRef.current;
    if (!svgEl) return;

    const size = 140;
    const outerRadius = 60;
    const innerRadius = 46;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();
    svg
      .attr('viewBox', `0 0 ${size} ${size}`)
      .attr('width', size)
      .attr('height', size);

    const g = svg
      .append('g')
      .attr('transform', `translate(${size / 2}, ${size / 2})`);

    const trackArc = d3
      .arc<unknown>()
      .innerRadius(innerRadius)
      .outerRadius(outerRadius)
      .startAngle(0)
      .endAngle(Math.PI * 2);

    g.append('path')
      .attr('d', trackArc({}) || '')
      .attr('fill', isDark ? '#1E293B' : '#E2E8F0');

    if (summary.overallScore > 0) {
      const clamped = Math.max(2, Math.min(100, summary.overallScore));
      const endAngle = (clamped / 100) * Math.PI * 2;
      const progressArc = d3
        .arc<unknown>()
        .innerRadius(innerRadius)
        .outerRadius(outerRadius)
        .startAngle(0)
        .endAngle(endAngle)
        .cornerRadius(6);

      g.append('path')
        .attr('d', progressArc({}) || '')
        .attr('fill', tierColors.arc);
    }
  }, [summary.overallScore, tierColors.arc, isDark]);

  // Observe trend chart container width
  useEffect(() => {
    const el = chartContainerRef.current;
    if (!el) return;

    const updateWidth = () => {
      const w = el.getBoundingClientRect().width;
      if (w > 0) setContainerWidth(Math.round(w));
    };
    updateWidth();

    const ro = new ResizeObserver(updateWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, [summary.hasActivity, summary.timeframe]);

  // Render D3 Dual-Series Time Trend Chart (Bars: Interview Invitations, Line: Application Success Rate %)
  useEffect(() => {
    const svgEl = trendSvgRef.current;
    if (!svgEl || !summary.hasActivity || summary.trend.length === 0) return;

    const points = summary.trend;
    const width = Math.max(containerWidth, 320);
    const height = 228;
    const showSuccess = seriesMode === 'both' || seriesMode === 'success';
    const showInvites = seriesMode === 'both' || seriesMode === 'invites';

    const margin = {
      top: 18,
      right: showInvites ? 42 : 16,
      bottom: 30,
      left: showSuccess ? 44 : 18,
    };
    const innerWidth = Math.max(width - margin.left - margin.right, 160);
    const innerHeight = height - margin.top - margin.bottom;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();
    svg
      .attr('viewBox', `0 0 ${width} ${height}`)
      .attr('width', width)
      .attr('height', height);

    const g = svg
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    const xBand = d3
      .scaleBand<string>()
      .domain(points.map((p) => p.periodKey))
      .range([0, innerWidth])
      .paddingInner(0.32)
      .paddingOuter(0.18);

    const xCenter = (key: string) =>
      (xBand(key) ?? 0) + xBand.bandwidth() / 2;

    const ySuccess = d3.scaleLinear().domain([0, 100]).range([innerHeight, 0]);

    const maxInvitesRaw = d3.max(points, (d) => d.interviewInvitesCount) ?? 0;
    const maxInvitesDomain = Math.max(2, maxInvitesRaw + 1);
    const yInvites = d3
      .scaleLinear()
      .domain([0, maxInvitesDomain])
      .nice()
      .range([innerHeight, 0]);

    const gridStroke = isDark ? '#1E293B' : '#E2E8F0';
    const axisStroke = isDark ? '#334155' : '#CBD5E1';
    const tickFill = isDark ? '#94A3B8' : '#475569';
    const successColor = isDark ? '#2DD4BF' : '#0F766E';
    const inviteColor = isDark ? '#F59E0B' : '#D97706';
    const pointBg = isDark ? '#0F172A' : '#FFFFFF';

    // Horizontal gridlines (based on primary visible Y scale)
    const gridTicks = showSuccess
      ? [0, 25, 50, 75, 100]
      : yInvites.ticks(Math.min(5, maxInvitesDomain));

    g.append('g')
      .attr('class', 'career-health-grid')
      .selectAll('line')
      .data(gridTicks)
      .enter()
      .append('line')
      .attr('x1', 0)
      .attr('x2', innerWidth)
      .attr('y1', (d) => (showSuccess ? ySuccess(d) : yInvites(d)))
      .attr('y2', (d) => (showSuccess ? ySuccess(d) : yInvites(d)))
      .attr('stroke', gridStroke)
      .attr('stroke-dasharray', '3,3');

    // Bars for Interview Invitation Frequency
    if (showInvites) {
      const barWidth = Math.min(28, Math.max(10, xBand.bandwidth() * 0.72));
      g.append('g')
        .attr('class', 'invites-bars')
        .selectAll('rect')
        .data(points)
        .enter()
        .append('rect')
        .attr('x', (d) => xCenter(d.periodKey) - barWidth / 2)
        .attr('y', (d) => yInvites(d.interviewInvitesCount))
        .attr('width', barWidth)
        .attr('height', (d) =>
          Math.max(0, innerHeight - yInvites(d.interviewInvitesCount))
        )
        .attr('rx', 3)
        .attr('fill', inviteColor)
        .attr('fill-opacity', (d) => {
          if (hoveredPeriodKey === d.periodKey) return 0.9;
          return seriesMode === 'invites' ? 0.78 : 0.34;
        });
    }

    // Area + Line for Application Success Rate (%)
    if (showSuccess) {
      const areaGen = d3
        .area<CareerHealthTrendPoint>()
        .x((d) => xCenter(d.periodKey))
        .y0(innerHeight)
        .y1((d) => ySuccess(d.applicationSuccessRate))
        .curve(d3.curveMonotoneX);

      g.append('path')
        .datum(points)
        .attr('fill', successColor)
        .attr('fill-opacity', isDark ? 0.14 : 0.1)
        .attr('d', areaGen);

      const lineGen = d3
        .line<CareerHealthTrendPoint>()
        .x((d) => xCenter(d.periodKey))
        .y((d) => ySuccess(d.applicationSuccessRate))
        .curve(d3.curveMonotoneX);

      g.append('path')
        .datum(points)
        .attr('fill', 'none')
        .attr('stroke', successColor)
        .attr('stroke-width', 2.5)
        .attr('d', lineGen);

      g.append('g')
        .attr('class', 'success-dots')
        .selectAll('circle')
        .data(points)
        .enter()
        .append('circle')
        .attr('cx', (d) => xCenter(d.periodKey))
        .attr('cy', (d) => ySuccess(d.applicationSuccessRate))
        .attr('r', (d) => (hoveredPeriodKey === d.periodKey ? 5.5 : 3.5))
        .attr('fill', (d) =>
          hoveredPeriodKey === d.periodKey ? successColor : pointBg
        )
        .attr('stroke', successColor)
        .attr('stroke-width', 2);
    }

    // Bottom X-axis with smart tick thinning for 12-week mode on smaller screens
    const showEveryNth =
      points.length > 8 && width < 560 ? 3 : points.length > 8 ? 2 : 1;
    const xAxis = d3
      .axisBottom(xBand)
      .tickSizeOuter(0)
      .tickFormat((periodKey, index) => {
        if (index % showEveryNth !== 0 && index !== points.length - 1) return '';
        const found = points.find((p) => p.periodKey === periodKey);
        return found ? found.label : '';
      });

    g.append('g')
      .attr('transform', `translate(0,${innerHeight})`)
      .call(xAxis)
      .call((axisG) => {
        axisG.select('.domain').attr('stroke', axisStroke);
        axisG.selectAll('.tick line').attr('stroke', axisStroke);
        axisG
          .selectAll('.tick text')
          .attr('fill', tickFill)
          .style('font-size', '11px')
          .style(
            'font-family',
            'ui-monospace, SFMono-Regular, Menlo, monospace'
          );
      });

    // Left Y-axis (%)
    if (showSuccess) {
      const yLeftAxis = d3
        .axisLeft(ySuccess)
        .tickValues([0, 25, 50, 75, 100])
        .tickSize(0)
        .tickPadding(8)
        .tickFormat((v) => `${v}%`);

      g.append('g')
        .call(yLeftAxis)
        .call((axisG) => {
          axisG.select('.domain').remove();
          axisG
            .selectAll('.tick text')
            .attr('fill', successColor)
            .style('font-size', '10px')
            .style(
              'font-family',
              'ui-monospace, SFMono-Regular, Menlo, monospace'
            );
        });
    }

    // Right Y-axis (Interview invites count)
    if (showInvites) {
      const integerTicks = yInvites
        .ticks(Math.min(5, maxInvitesDomain))
        .filter((v) => Number.isInteger(v));
      const yRightAxis = d3
        .axisRight(yInvites)
        .tickValues(integerTicks)
        .tickSize(0)
        .tickPadding(8)
        .tickFormat((v) => `${v}`);

      g.append('g')
        .attr('transform', `translate(${innerWidth},0)`)
        .call(yRightAxis)
        .call((axisG) => {
          axisG.select('.domain').remove();
          axisG
            .selectAll('.tick text')
            .attr('fill', inviteColor)
            .style('font-size', '10px')
            .style(
              'font-family',
              'ui-monospace, SFMono-Regular, Menlo, monospace'
            );
        });
    }

    // Hover crosshair guide
    if (hoveredPeriodKey) {
      const cx = xCenter(hoveredPeriodKey);
      g.append('line')
        .attr('x1', cx)
        .attr('x2', cx)
        .attr('y1', 0)
        .attr('y2', innerHeight)
        .attr('stroke', isDark ? '#94A3B8' : '#64748B')
        .attr('stroke-width', 1)
        .attr('stroke-dasharray', '2,2')
        .attr('pointer-events', 'none');
    }

    // Full-column hover/click hit targets
    const step = xBand.step();
    g.append('g')
      .attr('class', 'hover-columns')
      .selectAll('rect')
      .data(points)
      .enter()
      .append('rect')
      .attr('x', (d) => xCenter(d.periodKey) - step / 2)
      .attr('y', 0)
      .attr('width', step)
      .attr('height', innerHeight)
      .attr('fill', 'transparent')
      .style('cursor', 'pointer')
      .on('mouseenter', (_event, d) => setHoveredPeriodKey(d.periodKey))
      .on('click', (_event, d) =>
        setHoveredPeriodKey((prev) =>
          prev === d.periodKey ? null : d.periodKey
        )
      );
  }, [
    summary.hasActivity,
    summary.trend,
    containerWidth,
    isDark,
    seriesMode,
    hoveredPeriodKey,
  ]);

  const activePoint: CareerHealthTrendPoint | null = useMemo(() => {
    if (!summary.trend.length) return null;
    if (hoveredPeriodKey) {
      return (
        summary.trend.find((p) => p.periodKey === hoveredPeriodKey) ||
        summary.trend[summary.trend.length - 1]
      );
    }
    return summary.trend[summary.trend.length - 1];
  }, [summary.trend, hoveredPeriodKey]);

  const timeframeOptions: CareerHealthTimeframe[] = ['4w', '12w', '6m'];

  return (
    <section
      id="career-health-score-section"
      aria-label={copy.title}
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-5"
    >
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-md bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 shrink-0 mt-0.5">
            <Activity className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {copy.title}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {copy.subtitle}
            </p>
          </div>
        </div>

        {/* Timeframe Segmented Control */}
        <div
          className="flex items-center gap-0.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-md self-start sm:self-center shrink-0"
          role="group"
          aria-label={copy.chart.periodLabel}
        >
          {timeframeOptions.map((tf) => {
            const active = timeframe === tf;
            return (
              <button
                key={tf}
                type="button"
                onClick={() => {
                  setTimeframe(tf);
                  setHoveredPeriodKey(null);
                }}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {copy.timeframes[tf]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Top Row: D3 Circular Score Gauge + Breakdown + KPI Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-6 items-center">
        {/* Left: Score Gauge + 4 Weighted Components */}
        <div className="flex flex-col sm:flex-row lg:flex-col items-center sm:items-start lg:items-center gap-5 lg:border-r lg:border-slate-100 lg:dark:border-slate-800 lg:pr-6">
          <div className="relative w-[140px] h-[140px] flex items-center justify-center shrink-0">
            <svg
              ref={gaugeSvgRef}
              role="img"
              aria-label={`${copy.title}: ${summary.overallScore}/100`}
              className="block w-[140px] h-[140px] select-none"
            />
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-4">
              <div className="flex items-baseline justify-center gap-0.5">
                <span className="font-mono tabular-nums text-3xl font-bold text-slate-900 dark:text-slate-100 leading-none">
                  {summary.overallScore}
                </span>
                <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                  {copy.outOf100}
                </span>
              </div>
              <span
                className={`text-[11px] font-semibold mt-1 leading-tight ${tierColors.textClass}`}
              >
                {copy.tiers[summary.tier]}
              </span>
            </div>
          </div>

          {/* Component Breakdown Bars */}
          <div className="w-full space-y-2.5 flex-1">
            {summary.components.map((comp) => (
              <div key={comp.key} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-600 dark:text-slate-400 truncate">
                    {copy.components[comp.key]}
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200 shrink-0">
                    {comp.score}/{comp.maxScore}
                  </span>
                </div>
                <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${comp.percent}%`,
                      backgroundColor: tierColors.bar,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Headline KPI Readouts + D3 Dual-Series Trend Chart */}
        <div className="space-y-4 min-w-0">
          {/* 3 Clean Tabular KPI Columns (no nested card borders) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-0 sm:divide-x divide-slate-200 dark:divide-slate-800 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="sm:pr-4">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {copy.metrics.successRateLabel}
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="font-mono tabular-nums text-2xl font-bold text-teal-800 dark:text-teal-300 leading-none">
                  {summary.applicationSuccessRate}%
                </span>
                {summary.trendDeltaSuccessRate !== null &&
                  summary.trendDeltaSuccessRate !== 0 && (
                    <span
                      className={`inline-flex items-center gap-0.5 font-mono tabular-nums text-xs font-semibold ${
                        summary.trendDeltaSuccessRate > 0
                          ? 'text-teal-700 dark:text-teal-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {summary.trendDeltaSuccessRate > 0 ? (
                        <TrendingUp className="w-3 h-3" />
                      ) : (
                        <TrendingDown className="w-3 h-3" />
                      )}
                      {summary.trendDeltaSuccessRate > 0
                        ? `+${summary.trendDeltaSuccessRate}%`
                        : `${summary.trendDeltaSuccessRate}%`}
                    </span>
                  )}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                {copy.metrics.successRateHint}
              </div>
            </div>

            <div className="sm:px-4">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {copy.metrics.interviewFreqLabel}
              </div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="font-mono tabular-nums text-2xl font-bold text-amber-700 dark:text-amber-400 leading-none">
                  {summary.invitesPerActiveWeek.toFixed(1)}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {copy.metrics.interviewFreqUnit}
                </span>
                {summary.trendDeltaInvites !== null &&
                  summary.trendDeltaInvites !== 0 && (
                    <span
                      className={`ml-1 font-mono tabular-nums text-xs font-semibold ${
                        summary.trendDeltaInvites > 0
                          ? 'text-teal-700 dark:text-teal-400'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {summary.trendDeltaInvites > 0
                        ? `+${summary.trendDeltaInvites.toFixed(1)}`
                        : summary.trendDeltaInvites.toFixed(1)}
                    </span>
                  )}
              </div>
              <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-1">
                {summary.interviewInvitesTotal} · {summary.interviewInviteRate}%{' '}
                {copy.metrics.interviewConvLabel}
              </div>
            </div>

            <div className="sm:pl-4">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {copy.metrics.applicationsLabel}
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-slate-100 leading-none">
                  {summary.totalApplications}
                </span>
                <span className="text-xs text-slate-400 dark:text-slate-500">
                  ·
                </span>
                <span className="font-mono tabular-nums text-sm font-semibold text-slate-700 dark:text-slate-300">
                  {summary.offersTotal} {copy.metrics.offersLabel}
                </span>
              </div>
              <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-1">
                {followUps.length} follow-up · {summary.followUpComplianceRate}%
              </div>
            </div>
          </div>

          {/* Chart Header + Series Switcher + Hover Readout */}
          {summary.hasActivity ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {copy.chart.sectionTitle}
                </h3>

                <div
                  className="flex items-center gap-0.5 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-md"
                  role="group"
                  aria-label={copy.chart.sectionTitle}
                >
                  {(
                    [
                      { key: 'both', label: copy.chart.seriesBoth },
                      { key: 'success', label: copy.chart.seriesSuccessRate },
                      { key: 'invites', label: copy.chart.seriesInvites },
                    ] as Array<{ key: SeriesFilterMode; label: string }>
                  ).map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setSeriesMode(opt.key)}
                      className={`px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap ${
                        seriesMode === opt.key
                          ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Active / Hovered Period Tabular Readout */}
              {activePoint && (
                <div className="flex flex-wrap items-center justify-between gap-3 text-xs bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-md px-3 py-2">
                  <div className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    <span className="text-slate-500 dark:text-slate-400 mr-1.5">
                      {copy.chart.periodLabel}:
                    </span>
                    <strong className="text-slate-900 dark:text-slate-100">
                      {activePoint.fullRangeLabel}
                    </strong>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono tabular-nums">
                    <span className="text-teal-800 dark:text-teal-300">
                      {copy.chart.successRateReadoutLabel}:{' '}
                      <strong>{activePoint.applicationSuccessRate}%</strong>
                    </span>
                    <span className="text-amber-700 dark:text-amber-400">
                      {copy.chart.invitesCountLabel}:{' '}
                      <strong>{activePoint.interviewInvitesCount}</strong>
                    </span>
                    <span className="text-slate-600 dark:text-slate-400">
                      {copy.chart.applicationsCountLabel}:{' '}
                      <strong className="text-slate-900 dark:text-slate-100">
                        {activePoint.applicationsCount}
                      </strong>
                    </span>
                    <span className="text-slate-600 dark:text-slate-400">
                      {copy.chart.offersCountLabel}:{' '}
                      <strong className="text-slate-900 dark:text-slate-100">
                        {activePoint.offersCount}
                      </strong>
                    </span>
                  </div>
                </div>
              )}

              {/* D3 Responsive SVG Canvas */}
              <div
                ref={chartContainerRef}
                onMouseLeave={() => setHoveredPeriodKey(null)}
                className="w-full overflow-x-auto"
              >
                <svg
                  ref={trendSvgRef}
                  role="img"
                  aria-label={copy.chart.sectionTitle}
                  className="block w-full select-none"
                />
              </div>

              {/* Clean Inline Legend (zero pill clutter) */}
              <div className="flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-600 dark:text-slate-400">
                <div className="flex flex-wrap items-center gap-4">
                  {(seriesMode === 'both' || seriesMode === 'success') && (
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        aria-hidden="true"
                        className="w-3.5 h-0.5 bg-teal-700 dark:bg-teal-400 inline-block"
                      />
                      <span>{copy.chart.successRateSeriesLabel}</span>
                    </span>
                  )}
                  {(seriesMode === 'both' || seriesMode === 'invites') && (
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        aria-hidden="true"
                        className="w-2.5 h-2.5 rounded-sm bg-amber-600 dark:bg-amber-500 inline-block"
                      />
                      <span>{copy.chart.invitesSeriesLabel}</span>
                    </span>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="py-5 px-4 bg-slate-50 dark:bg-slate-950/60 border border-dashed border-slate-200 dark:border-slate-800 rounded-md space-y-1.5">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {copy.emptyTitle}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed max-w-2xl">
                {copy.emptyDesc}
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
