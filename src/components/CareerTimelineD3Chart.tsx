import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Calendar, ArrowUpRight, Milestone, Activity } from 'lucide-react';
import type {
  CandidateProfile,
  EmailDraft,
  FollowUpRecord,
  GeneratedDocument,
  JobListing,
  PostInterviewDebriefEntry,
  ScheduledJobEvent,
  UiLanguage,
  WorkspaceTab,
} from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';
import { useIsDarkTheme } from '../lib/useIsDarkTheme.ts';
import {
  buildCareerTimelineDataset,
  type CareerTimelineEvent,
  type CareerTimelineEventKind,
} from '../lib/careerTimeline.ts';

interface CareerTimelineD3ChartProps {
  uiLang: UiLanguage;
  profile: CandidateProfile;
  documents: GeneratedDocument[];
  savedJobs: JobListing[];
  followUps: FollowUpRecord[];
  drafts: EmailDraft[];
  scheduledCalendarEvents: ScheduledJobEvent[];
  postInterviewDebriefs?: PostInterviewDebriefEntry[];
  onNavigate: (tab: WorkspaceTab) => void;
}

type TimelineLaneFilter = 'all' | 'milestone' | 'activity';

interface PositionedTimelineEvent {
  event: CareerTimelineEvent;
  x: number;
  y: number;
  tier: number;
}

function getKindColor(kind: CareerTimelineEventKind, isDark: boolean): string {
  switch (kind) {
    case 'offer':
      return isDark ? '#34D399' : '#059669';
    case 'interview':
      return isDark ? '#FBBF24' : '#D97706';
    case 'experience_start':
      return isDark ? '#2DD4BF' : '#0F766E';
    case 'education_milestone':
      return isDark ? '#818CF8' : '#4F46E5';
    case 'reply':
      return isDark ? '#2DD4BF' : '#0D9488';
    case 'application':
      return isDark ? '#38BDF8' : '#0284C7';
    case 'document':
      return isDark ? '#A78BFA' : '#7C3AED';
    case 'job_saved':
    default:
      return isDark ? '#94A3B8' : '#64748B';
  }
}

function getKindTextClass(kind: CareerTimelineEventKind): string {
  switch (kind) {
    case 'offer':
      return 'text-emerald-700 dark:text-emerald-300';
    case 'interview':
      return 'text-amber-700 dark:text-amber-300';
    case 'experience_start':
      return 'text-teal-700 dark:text-teal-300';
    case 'education_milestone':
      return 'text-indigo-700 dark:text-indigo-300';
    case 'reply':
      return 'text-teal-700 dark:text-teal-300';
    case 'application':
      return 'text-sky-700 dark:text-sky-300';
    case 'document':
      return 'text-violet-700 dark:text-violet-300';
    case 'job_saved':
    default:
      return 'text-slate-600 dark:text-slate-400';
  }
}

export const CareerTimelineD3Chart: React.FC<CareerTimelineD3ChartProps> = ({
  uiLang,
  profile,
  documents,
  savedJobs,
  followUps,
  drafts,
  scheduledCalendarEvents,
  postInterviewDebriefs = [],
  onNavigate,
}) => {
  const copy = UI_COPY[uiLang].insights.timeline;
  const isDark = useIsDarkTheme();

  const [laneFilter, setLaneFilter] = useState<TimelineLaneFilter>('all');
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [containerWidth, setContainerWidth] = useState<number>(720);

  const dataset = useMemo(
    () =>
      buildCareerTimelineDataset({
        profile,
        documents,
        savedJobs,
        followUps,
        drafts,
        scheduledCalendarEvents,
        postInterviewDebriefs,
        uiLang,
      }),
    [
      profile,
      documents,
      savedJobs,
      followUps,
      drafts,
      scheduledCalendarEvents,
      postInterviewDebriefs,
      uiLang,
    ]
  );

  const visibleEvents = useMemo(() => {
    if (laneFilter === 'all') return dataset.events;
    return dataset.events.filter((ev) => ev.lane === laneFilter);
  }, [dataset.events, laneFilter]);

  const activeEvent = useMemo(() => {
    if (visibleEvents.length === 0) return null;
    if (selectedEventId) {
      const match = visibleEvents.find((ev) => ev.id === selectedEventId);
      if (match) return match;
    }
    return visibleEvents[visibleEvents.length - 1];
  }, [visibleEvents, selectedEventId]);

  // Observe responsive container width
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateWidth = () => {
      const w = el.getBoundingClientRect().width;
      if (w > 0) setContainerWidth(Math.round(w));
    };
    updateWidth();

    const ro = new ResizeObserver(updateWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, [dataset.events.length, laneFilter]);

  // Render D3 Career Timeline SVG
  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl || visibleEvents.length === 0) return;

    const width = Math.max(containerWidth, 340);
    const height = 286;
    const margin = { top: 24, right: 26, bottom: 36, left: 26 };
    const innerWidth = Math.max(width - margin.left - margin.right, 200);
    const innerHeight = height - margin.top - margin.bottom;
    const ySpine = Math.round(innerHeight * 0.5);

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();
    svg
      .attr('viewBox', `0 0 ${width} ${height}`)
      .attr('width', width)
      .attr('height', height);

    const g = svg
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    const minMs = d3.min(visibleEvents, (d) => d.date.getTime()) ?? Date.now();
    const maxMs = d3.max(visibleEvents, (d) => d.date.getTime()) ?? Date.now();
    const rawSpan = Math.max(0, maxMs - minMs);
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    const padMs =
      rawSpan < sevenDaysMs
        ? Math.max(sevenDaysMs / 2, rawSpan * 0.25)
        : Math.round(rawSpan * 0.06);

    const xScale = d3
      .scaleTime()
      .domain([new Date(minMs - padMs), new Date(maxMs + padMs)])
      .range([12, innerWidth - 12]);

    const spineStroke = isDark ? '#334155' : '#CBD5E1';
    const guideStroke = isDark ? '#1E293B' : '#F1F5F9';
    const tickColor = isDark ? '#94A3B8' : '#475569';
    const laneTextColor = isDark ? '#64748B' : '#94A3B8';
    const ringBg = isDark ? '#0F172A' : '#FFFFFF';
    const activeHaloStroke = isDark ? '#F8FAFC' : '#0F172A';

    // Swimlane subtle horizontal labels
    g.append('text')
      .attr('x', 0)
      .attr('y', 10)
      .attr('fill', laneTextColor)
      .attr('font-size', '10px')
      .attr('font-weight', '600')
      .text(copy.milestonesLaneLabel);

    g.append('text')
      .attr('x', 0)
      .attr('y', innerHeight - 6)
      .attr('fill', laneTextColor)
      .attr('font-size', '10px')
      .attr('font-weight', '600')
      .text(copy.activityLaneLabel);

    // Subtle tier guide rules
    for (const offset of [-58, 58]) {
      g.append('line')
        .attr('x1', 0)
        .attr('x2', innerWidth)
        .attr('y1', ySpine + offset)
        .attr('y2', ySpine + offset)
        .attr('stroke', guideStroke)
        .attr('stroke-dasharray', '2,4');
    }

    // Time ticks + vertical grid lines
    const maxTicks = Math.max(3, Math.floor(innerWidth / 105));
    const ticks = xScale.ticks(maxTicks);
    const totalDomainMs =
      xScale.domain()[1].getTime() - xScale.domain()[0].getTime();
    const azShortMonths = [
      'Yan',
      'Fev',
      'Mar',
      'Apr',
      'May',
      'İyn',
      'İyl',
      'Avq',
      'Sen',
      'Okt',
      'Noy',
      'Dek',
    ];

    const formatAxisDate = (d: Date) => {
      if (uiLang === 'az') {
        const mon = azShortMonths[d.getMonth()] || String(d.getMonth() + 1);
        if (totalDomainMs > 730 * 24 * 60 * 60 * 1000) {
          return `${mon} ${d.getFullYear()}`;
        }
        if (totalDomainMs > 120 * 24 * 60 * 60 * 1000) {
          return `${mon} '${String(d.getFullYear()).slice(-2)}`;
        }
        return `${String(d.getDate()).padStart(2, '0')} ${mon}`;
      }
      try {
        if (totalDomainMs > 730 * 24 * 60 * 60 * 1000) {
          return new Intl.DateTimeFormat('ru-RU', {
            month: 'short',
            year: 'numeric',
          }).format(d);
        }
        if (totalDomainMs > 120 * 24 * 60 * 60 * 1000) {
          return new Intl.DateTimeFormat('ru-RU', {
            month: 'short',
            year: '2-digit',
          }).format(d);
        }
        return new Intl.DateTimeFormat('ru-RU', {
          day: '2-digit',
          month: 'short',
        }).format(d);
      } catch {
        return d.toISOString().slice(0, 10);
      }
    };

    const tickGroup = g.append('g').attr('class', 'timeline-ticks');
    ticks.forEach((tickDate) => {
      const tx = xScale(tickDate);
      tickGroup
        .append('line')
        .attr('x1', tx)
        .attr('x2', tx)
        .attr('y1', 18)
        .attr('y2', innerHeight - 18)
        .attr('stroke', guideStroke)
        .attr('stroke-width', 1);

      tickGroup
        .append('text')
        .attr('x', tx)
        .attr('y', innerHeight + 20)
        .attr('text-anchor', 'middle')
        .attr('fill', tickColor)
        .attr('font-size', '10px')
        .attr('font-family', 'ui-monospace, SFMono-Regular, monospace')
        .text(formatAxisDate(tickDate));
    });

    // Central horizontal timeline spine
    g.append('line')
      .attr('x1', 0)
      .attr('x2', innerWidth)
      .attr('y1', ySpine)
      .attr('y2', ySpine)
      .attr('stroke', spineStroke)
      .attr('stroke-width', 2);

    // Anti-collision stagger per swimlane
    const offsets = [34, 62, 88];
    const lastXByLaneAndTier: Record<'milestone' | 'activity', number[]> = {
      milestone: [-999, -999, -999],
      activity: [-999, -999, -999],
    };

    const positioned: PositionedTimelineEvent[] = visibleEvents.map((ev) => {
      const x = xScale(ev.date);
      const tracker = lastXByLaneAndTier[ev.lane];
      let chosenTier = 0;
      for (let t = 0; t < offsets.length; t += 1) {
        if (x - tracker[t] >= 26) {
          chosenTier = t;
          break;
        }
        if (t === offsets.length - 1) {
          // Pick tier with smallest recent x if all collide
          chosenTier = tracker.reduce(
            (bestIdx, val, idx, arr) => (val < arr[bestIdx] ? idx : bestIdx),
            0
          );
        }
      }
      tracker[chosenTier] = x;
      const offset = offsets[chosenTier];
      const y = ev.lane === 'milestone' ? ySpine - offset : ySpine + offset;
      return { event: ev, x, y, tier: chosenTier };
    });

    // Stems connecting each event to the central spine
    g.append('g')
      .attr('class', 'timeline-stems')
      .selectAll('line')
      .data(positioned)
      .enter()
      .append('line')
      .attr('x1', (d) => d.x)
      .attr('x2', (d) => d.x)
      .attr('y1', ySpine)
      .attr('y2', (d) => d.y)
      .attr('stroke', (d) => getKindColor(d.event.kind, isDark))
      .attr('stroke-width', (d) =>
        activeEvent?.id === d.event.id ? 2 : 1.25
      )
      .attr('stroke-opacity', (d) =>
        activeEvent?.id === d.event.id ? 0.95 : 0.45
      );

    // Event marker nodes
    const nodes = g
      .append('g')
      .attr('class', 'timeline-nodes')
      .selectAll('g')
      .data(positioned)
      .enter()
      .append('g')
      .attr('transform', (d) => `translate(${d.x},${d.y})`)
      .attr('role', 'button')
      .attr('tabindex', 0)
      .attr(
        'aria-label',
        (d) =>
          `${d.event.formattedDate} · ${copy.kindLabels[d.event.kind]} · ${d.event.title}`
      )
      .style('cursor', 'pointer')
      .on('mouseenter', (_event, d) => setSelectedEventId(d.event.id))
      .on('click', (_event, d) => setSelectedEventId(d.event.id))
      .on('keydown', (event: KeyboardEvent, d) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          setSelectedEventId(d.event.id);
        }
      });

    // Active focus ring
    nodes
      .filter((d) => activeEvent?.id === d.event.id)
      .append('circle')
      .attr('r', 10)
      .attr('fill', 'none')
      .attr('stroke', activeHaloStroke)
      .attr('stroke-width', 1.5)
      .attr('stroke-opacity', 0.65);

    // Diamond markers for milestones, circles for application activity
    nodes.each(function (d) {
      const sel = d3.select(this);
      const fill = getKindColor(d.event.kind, isDark);
      const isActive = activeEvent?.id === d.event.id;
      if (d.event.lane === 'milestone') {
        const symbolGen = d3
          .symbol()
          .type(d3.symbolDiamond)
          .size(isActive ? 115 : 80);
        sel
          .append('path')
          .attr('d', symbolGen() || '')
          .attr('fill', fill)
          .attr('stroke', ringBg)
          .attr('stroke-width', 1.75);
      } else {
        sel
          .append('circle')
          .attr('r', isActive ? 6.5 : 5)
          .attr('fill', fill)
          .attr('stroke', ringBg)
          .attr('stroke-width', 1.75);
      }
    });
  }, [visibleEvents, containerWidth, isDark, uiLang, activeEvent?.id, copy]);

  const recentChronological = useMemo(
    () => [...visibleEvents].reverse(),
    [visibleEvents]
  );

  return (
    <section
      aria-labelledby="career-timeline-heading"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 sm:p-6 space-y-5"
    >
      {/* Section Header & Lane Filter Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <h2
            id="career-timeline-heading"
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100"
          >
            {copy.title}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {copy.subtitle}
          </p>
        </div>

        <div
          className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md self-start"
          role="group"
          aria-label="Timeline lane filter"
        >
          {(
            [
              { id: 'all', label: copy.filterAll },
              { id: 'milestone', label: copy.filterMilestones },
              { id: 'activity', label: copy.filterActivity },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setLaneFilter(item.id)}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                laneFilter === item.id
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Compact Numeric KPI Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-3.5 border-y border-slate-100 dark:border-slate-800">
        <div>
          <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {copy.totalEventsLabel}
          </div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {dataset.events.length}
          </div>
        </div>
        <div>
          <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {copy.milestonesCountLabel}
          </div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-teal-700 dark:text-teal-300">
            {dataset.milestonesCount}
          </div>
        </div>
        <div>
          <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {copy.applicationsCountLabel}
          </div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-sky-700 dark:text-sky-300">
            {dataset.applicationsCount}
          </div>
        </div>
        <div>
          <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {copy.offersCountLabel}
          </div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
            {dataset.offersCount}
          </div>
        </div>
      </div>

      {visibleEvents.length === 0 ? (
        <div className="py-8 text-center space-y-3">
          <div className="mx-auto w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-400">
            <Calendar className="w-5 h-5" />
          </div>
          <div className="space-y-1 max-w-lg mx-auto">
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {copy.emptyTitle}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {copy.emptyDesc}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md bg-slate-900 text-white hover:bg-slate-800 dark:bg-teal-700 dark:hover:bg-teal-600 transition-colors"
            >
              <span>{copy.goProfileBtn}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('jobs')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              <span>{copy.goJobsBtn}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {/* D3 Responsive Timeline SVG */}
          <div ref={containerRef} className="w-full overflow-x-auto">
            <svg
              ref={svgRef}
              className="w-full block select-none"
              role="img"
              aria-label={copy.title}
            />
          </div>

          {/* Unboxed Legend Strip */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-slate-600 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Milestone className="w-3.5 h-3.5 text-teal-700 dark:text-teal-300" />
              <span>{copy.kindLabels.experience_start}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rotate-45 inline-block bg-indigo-600 dark:bg-indigo-400" />
              <span>{copy.kindLabels.education_milestone}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rotate-45 inline-block bg-amber-600 dark:bg-amber-400" />
              <span>{copy.kindLabels.interview}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rotate-45 inline-block bg-emerald-600 dark:bg-emerald-400" />
              <span>{copy.kindLabels.offer}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span>{copy.kindLabels.application}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full inline-block bg-violet-600 dark:bg-violet-400" />
              <span>{copy.kindLabels.document}</span>
            </span>
          </div>

          {/* Selected Event Inspector Strip */}
          {activeEvent && (
            <div className="border-t border-slate-200 dark:border-slate-800 pt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div className="space-y-0.5 min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                  <span className="uppercase tracking-wider font-semibold text-slate-500 dark:text-slate-400">
                    {copy.selectedEventLabel}
                  </span>
                  <span className="text-slate-300 dark:text-slate-700">·</span>
                  <span className="font-mono tabular-nums font-medium text-slate-700 dark:text-slate-200">
                    {activeEvent.formattedDate}
                  </span>
                  <span className="text-slate-300 dark:text-slate-700">·</span>
                  <span
                    className={`font-semibold ${getKindTextClass(activeEvent.kind)}`}
                  >
                    {copy.kindLabels[activeEvent.kind]}
                  </span>
                </div>
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {activeEvent.title}
                  {activeEvent.subtitle ? ` — ${activeEvent.subtitle}` : ''}
                </div>
                {activeEvent.detail && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                    {activeEvent.detail}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Chronological Ledger */}
          <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {copy.ledgerTitle}
            </div>
            <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {recentChronological.map((ev) => {
                const isSelected = activeEvent?.id === ev.id;
                return (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => setSelectedEventId(ev.id)}
                    className={`w-full text-left py-2.5 px-2.5 flex items-start sm:items-center justify-between gap-3 transition-colors rounded ${
                      isSelected
                        ? 'bg-slate-50 dark:bg-slate-800/70'
                        : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-x-2 text-xs">
                        <span
                          className={`font-semibold ${getKindTextClass(ev.kind)}`}
                        >
                          {copy.kindLabels[ev.kind]}
                        </span>
                        {ev.subtitle && (
                          <>
                            <span className="text-slate-300 dark:text-slate-700">
                              ·
                            </span>
                            <span className="text-slate-500 dark:text-slate-400 truncate">
                              {ev.subtitle}
                            </span>
                          </>
                        )}
                      </div>
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {ev.title}
                      </div>
                    </div>
                    <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                      {ev.formattedDate}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
