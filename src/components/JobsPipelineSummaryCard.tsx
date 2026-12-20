import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { PieChart } from 'lucide-react';
import type {
  JobListing,
  SavedJobApplicationStatus,
  UiLanguage,
} from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';
import type { SavedStatusFilterValue } from './SavedJobStatusFilter.tsx';
import { useIsDarkTheme } from '../lib/useIsDarkTheme.ts';

interface JobsPipelineSummaryCardProps {
  uiLang: UiLanguage;
  savedJobs: JobListing[];
  activeFilter: SavedStatusFilterValue;
  isSavedTabActive: boolean;
  onSelectStage: (stage: SavedJobApplicationStatus) => void;
}

interface StageDatum {
  key: SavedJobApplicationStatus;
  label: string;
  count: number;
  percent: number;
  color: string;
  swatchClass: string;
}

const STAGE_META: Record<
  SavedJobApplicationStatus,
  { lightColor: string; darkColor: string; swatchClass: string }
> = {
  saved: {
    lightColor: '#64748B',
    darkColor: '#94A3B8',
    swatchClass: 'bg-slate-500 dark:bg-slate-400',
  },
  applied: {
    lightColor: '#0284C7',
    darkColor: '#38BDF8',
    swatchClass: 'bg-sky-600 dark:bg-sky-400',
  },
  interviewing: {
    lightColor: '#D97706',
    darkColor: '#F59E0B',
    swatchClass: 'bg-amber-600 dark:bg-amber-500',
  },
  offer: {
    lightColor: '#0F766E',
    darkColor: '#2DD4BF',
    swatchClass: 'bg-teal-700 dark:bg-teal-400',
  },
  rejected: {
    lightColor: '#BE123C',
    darkColor: '#FB7185',
    swatchClass: 'bg-rose-700 dark:bg-rose-400',
  },
  withdrawn: {
    lightColor: '#94A3B8',
    darkColor: '#64748B',
    swatchClass: 'bg-slate-400 dark:bg-slate-500',
  },
};

export const JobsPipelineSummaryCard: React.FC<
  JobsPipelineSummaryCardProps
> = ({ uiLang, savedJobs, activeFilter, isSavedTabActive, onSelectStage }) => {
  const copy = UI_COPY[uiLang].jobs.pipelineSummary;
  const isDark = useIsDarkTheme();
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [hoveredStage, setHoveredStage] =
    useState<SavedJobApplicationStatus | null>(null);

  const totalCount = savedJobs.length;

  const stages: StageDatum[] = useMemo(() => {
    const counts: Record<SavedJobApplicationStatus, number> = {
      saved: 0,
      applied: 0,
      interviewing: 0,
      offer: 0,
      rejected: 0,
      withdrawn: 0,
    };

    for (const job of savedJobs) {
      const st: SavedJobApplicationStatus = job.applicationStatus || 'saved';
      counts[st] = (counts[st] || 0) + 1;
    }

    const keys: SavedJobApplicationStatus[] = [
      'saved',
      'applied',
      'interviewing',
      'offer',
      'rejected',
      'withdrawn',
    ];

    return keys.map((key) => {
      const count = counts[key];
      const percent =
        totalCount > 0 ? Math.round((count / totalCount) * 100) : 0;
      return {
        key,
        label: copy.stages[key],
        count,
        percent,
        color: isDark ? STAGE_META[key].darkColor : STAGE_META[key].lightColor,
        swatchClass: STAGE_META[key].swatchClass,
      };
    });
  }, [savedJobs, totalCount, copy.stages, isDark]);

  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    const size = 200;
    const radius = 84;
    const innerRadius = 56;

    svg
      .attr('viewBox', `0 0 ${size} ${size}`)
      .attr('width', size)
      .attr('height', size);

    const g = svg
      .append('g')
      .attr('transform', `translate(${size / 2}, ${size / 2})`);

    const nonZeroStages = stages.filter((s) => s.count > 0);

    if (nonZeroStages.length === 0) {
      const trackArc = d3
        .arc<unknown>()
        .innerRadius(innerRadius)
        .outerRadius(radius)
        .startAngle(0)
        .endAngle(Math.PI * 2);

      g.append('path')
        .attr('d', trackArc({}) || '')
        .attr('fill', isDark ? '#1E293B' : '#E2E8F0');
      return;
    }

    const pie = d3
      .pie<StageDatum>()
      .value((d) => d.count)
      .sort(null)
      .padAngle(nonZeroStages.length > 1 ? 0.03 : 0);

    const baseArc = d3
      .arc<d3.PieArcDatum<StageDatum>>()
      .innerRadius(innerRadius)
      .outerRadius(radius)
      .cornerRadius(3);

    const activeArc = d3
      .arc<d3.PieArcDatum<StageDatum>>()
      .innerRadius(innerRadius)
      .outerRadius(radius + 5)
      .cornerRadius(3);

    const activeStageKey =
      hoveredStage ||
      (isSavedTabActive && activeFilter !== 'all' ? activeFilter : null);

    g.selectAll('path.donut-slice')
      .data(pie(nonZeroStages))
      .enter()
      .append('path')
      .attr('class', 'donut-slice')
      .attr('d', (d) =>
        d.data.key === activeStageKey ? activeArc(d) : baseArc(d)
      )
      .attr('fill', (d) => d.data.color)
      .attr('opacity', (d) =>
        activeStageKey && d.data.key !== activeStageKey ? 0.45 : 1
      )
      .style('cursor', 'pointer')
      .style('transition', 'opacity 150ms ease')
      .on('mouseenter', (_evt, d) => setHoveredStage(d.data.key))
      .on('mouseleave', () => setHoveredStage(null))
      .on('click', (_evt, d) => onSelectStage(d.data.key));
  }, [stages, hoveredStage, activeFilter, isSavedTabActive, onSelectStage, isDark]);

  const focusedStage = useMemo(() => {
    if (hoveredStage) {
      return stages.find((s) => s.key === hoveredStage) || null;
    }
    if (isSavedTabActive && activeFilter !== 'all') {
      return stages.find((s) => s.key === activeFilter) || null;
    }
    return null;
  }, [hoveredStage, isSavedTabActive, activeFilter, stages]);

  return (
    <section
      id="jobs-pipeline-summary-section"
      aria-label={copy.title}
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-5"
    >
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-md bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 shrink-0 mt-0.5">
            <PieChart className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {copy.title}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{copy.subtitle}</p>
          </div>
        </div>

        <div className="text-xs text-slate-600 dark:text-slate-400 shrink-0 self-start sm:self-center">
          <span className="text-slate-500 dark:text-slate-400">{copy.totalLabel}: </span>
          <strong className="font-mono tabular-nums text-sm text-slate-900 dark:text-slate-100">
            {totalCount}
          </strong>
        </div>
      </div>

      {/* Donut Chart + 4 Summary Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-6 items-center">
        {/* Donut Chart Container */}
        <div className="flex flex-col items-center justify-center">
          <div className="relative w-[200px] h-[200px] flex items-center justify-center">
            <svg
              ref={svgRef}
              role="img"
              aria-label={copy.title}
              className="block w-[200px] h-[200px] select-none"
            />
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-6">
              <span className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-slate-100 leading-none">
                {focusedStage ? focusedStage.count : totalCount}
              </span>
              <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400 mt-1 leading-tight truncate max-w-[100px]">
                {focusedStage ? focusedStage.label : copy.centerTotalCaption}
              </span>
              {focusedStage && totalCount > 0 && (
                <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {focusedStage.percent}%
                </span>
              )}
            </div>
          </div>
        </div>

        {/* 6 Summary Cards Grid */}
        <div className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {stages.map((stage) => {
              const isSelected = isSavedTabActive && activeFilter === stage.key;
              const isHighlighted = isSelected || hoveredStage === stage.key;
              return (
                <button
                  key={stage.key}
                  type="button"
                  onClick={() => onSelectStage(stage.key)}
                  onMouseEnter={() => setHoveredStage(stage.key)}
                  onMouseLeave={() => setHoveredStage(null)}
                  className={`text-left p-3.5 rounded-md border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                    isSelected
                      ? 'border-teal-700 dark:border-teal-500 bg-teal-50/40 dark:bg-teal-950/40'
                      : isHighlighted
                      ? 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/50 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      aria-hidden="true"
                      className={`w-2.5 h-2.5 rounded-sm shrink-0 ${stage.swatchClass}`}
                    />
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300 truncate">
                      {stage.label}
                    </span>
                  </div>

                  <div className="mt-2.5 flex items-baseline justify-between gap-2">
                    <span className="font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-slate-100 leading-none">
                      {stage.count}
                    </span>
                    <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                      {stage.percent}%
                    </span>
                  </div>

                  <svg
                    aria-hidden="true"
                    className="mt-2.5 block w-full h-1 rounded-full overflow-hidden"
                    viewBox="0 0 100 4"
                    preserveAspectRatio="none"
                  >
                    <rect
                      x="0"
                      y="0"
                      width="100"
                      height="4"
                      fill={isDark ? '#1E293B' : '#F1F5F9'}
                    />
                    {stage.percent > 0 && (
                      <rect
                        x="0"
                        y="0"
                        width={stage.percent}
                        height="4"
                        fill={stage.color}
                      />
                    )}
                  </svg>
                </button>
              );
            })}
          </div>

          {totalCount === 0 && (
            <p className="text-xs text-slate-500 dark:text-slate-400">{copy.emptyHint}</p>
          )}
        </div>
      </div>
    </section>
  );
};
