import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { TrendingUp } from 'lucide-react';
import type {
  InterviewPerformanceRating,
  PostInterviewDebriefEntry,
  UiLanguage,
} from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';
import { getDebriefRating } from '../lib/storage.ts';
import { useIsDarkTheme } from '../lib/useIsDarkTheme.ts';

interface InterviewProgressChartProps {
  uiLang: UiLanguage;
  debriefs: PostInterviewDebriefEntry[];
  selectedDebriefId?: string | null;
  onSelectDebrief?: (id: string) => void;
}

interface ChartPoint {
  id: string;
  index: number;
  label: string;
  dateLabel: string;
  company: string;
  role: string;
  stage: string;
  rating: InterviewPerformanceRating;
  entry: PostInterviewDebriefEntry;
}

function formatShortDate(rawDate: string): string {
  if (!rawDate) return '';
  const parts = rawDate.split('-');
  if (parts.length === 3) {
    return `${parts[1]}/${parts[2]}`;
  }
  return rawDate.slice(0, 10);
}

export const InterviewProgressChart: React.FC<InterviewProgressChartProps> = ({
  uiLang,
  debriefs,
  selectedDebriefId,
  onSelectDebrief,
}) => {
  const copy = UI_COPY[uiLang].interview.debrief.progressChart;
  const ratingLabels = UI_COPY[uiLang].interview.debrief.ratingScale;
  const isDark = useIsDarkTheme();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [containerWidth, setContainerWidth] = useState<number>(640);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const points: ChartPoint[] = useMemo(() => {
    const sorted = [...debriefs].sort((a, b) => {
      const dateCmp = (a.interviewDate || '').localeCompare(
        b.interviewDate || ''
      );
      if (dateCmp !== 0) return dateCmp;
      return (a.createdAt || '').localeCompare(b.createdAt || '');
    });

    return sorted.map((entry, idx) => {
      const shortDate = formatShortDate(entry.interviewDate);
      const shortCompany = (entry.company || '').trim().slice(0, 12);
      const axisLabel = shortCompany
        ? `${shortDate} ${shortCompany}`
        : shortDate || `#${idx + 1}`;
      return {
        id: entry.id,
        index: idx,
        label: axisLabel,
        dateLabel: entry.interviewDate || '',
        company: entry.company || '',
        role: entry.role || '',
        stage: entry.interviewStage || '',
        rating: getDebriefRating(entry),
        entry,
      };
    });
  }, [debriefs]);

  const stats = useMemo(() => {
    if (points.length === 0) {
      return { count: 0, average: 0, latest: 0, delta: 0 };
    }
    const sum = points.reduce((acc, p) => acc + p.rating, 0);
    const average = sum / points.length;
    const first = points[0].rating;
    const latest = points[points.length - 1].rating;
    return {
      count: points.length,
      average,
      latest,
      delta: latest - first,
    };
  }, [points]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.floor(entry.contentRect.width);
        if (w > 220) {
          setContainerWidth(w);
        }
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl) return;
    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    if (points.length === 0) return;

    const height = 220;
    const margin = { top: 18, right: 24, bottom: 38, left: 40 };
    const width = Math.max(containerWidth, 320);
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    svg
      .attr('viewBox', `0 0 ${width} ${height}`)
      .attr('width', '100%')
      .attr('height', height);

    const g = svg
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    const xDomain = points.map((p) => String(p.index));
    const xScale = d3
      .scalePoint<string>()
      .domain(xDomain)
      .range([0, innerWidth])
      .padding(points.length === 1 ? 0.5 : 0.35);

    const yScale = d3
      .scaleLinear()
      .domain([1, 5])
      .range([innerHeight, 0]);

    const gridStroke = isDark ? '#1E293B' : '#E2E8F0';
    const domainStroke = isDark ? '#334155' : '#CBD5E1';
    const tickFill = isDark ? '#94A3B8' : '#64748B';
    const areaFill = isDark
      ? 'rgba(45, 212, 191, 0.12)'
      : 'rgba(15, 118, 110, 0.08)';
    const lineStroke = isDark ? '#2DD4BF' : '#0F766E';
    const inactiveNodeFill = isDark ? '#0F172A' : '#FFFFFF';
    const labelFill = isDark ? '#F1F5F9' : '#0F172A';

    // Horizontal reference grid lines for 1..5 scale
    const yTicks = [1, 2, 3, 4, 5];
    g.append('g')
      .selectAll('line')
      .data(yTicks)
      .enter()
      .append('line')
      .attr('x1', 0)
      .attr('x2', innerWidth)
      .attr('y1', (d) => yScale(d))
      .attr('y2', (d) => yScale(d))
      .attr('stroke', gridStroke)
      .attr('stroke-dasharray', (d) => (d === 1 ? 'none' : '3 3'));

    // Y-Axis (1 to 5 integer ticks)
    const yAxis = d3
      .axisLeft(yScale)
      .tickValues(yTicks)
      .tickFormat((d) => `${d}`)
      .tickSize(0);

    const yAxisG = g.append('g').call(yAxis);
    yAxisG.select('.domain').remove();
    yAxisG
      .selectAll('text')
      .attr('fill', tickFill)
      .attr('font-size', '11px')
      .attr('font-family', 'ui-monospace, SFMono-Regular, Menlo, monospace')
      .attr('dx', '-6');

    // X-Axis (session date / company)
    const xAxis = d3
      .axisBottom(xScale)
      .tickFormat((idxStr) => {
        const pt = points[Number(idxStr)];
        if (!pt) return '';
        if (points.length > 6 && pt.index % 2 === 1 && pt.index !== points.length - 1) {
          return '';
        }
        return pt.label;
      })
      .tickSize(0);

    const xAxisG = g
      .append('g')
      .attr('transform', `translate(0,${innerHeight})`)
      .call(xAxis);
    xAxisG.select('.domain').attr('stroke', domainStroke);
    xAxisG
      .selectAll('text')
      .attr('fill', tickFill)
      .attr('font-size', '11px')
      .attr('dy', '14');

    // Area and line when 2+ points exist
    if (points.length >= 2) {
      const areaGen = d3
        .area<ChartPoint>()
        .x((d) => xScale(String(d.index)) ?? 0)
        .y0(innerHeight)
        .y1((d) => yScale(d.rating))
        .curve(d3.curveMonotoneX);

      g.append('path')
        .datum(points)
        .attr('d', areaGen)
        .attr('fill', areaFill);

      const lineGen = d3
        .line<ChartPoint>()
        .x((d) => xScale(String(d.index)) ?? 0)
        .y((d) => yScale(d.rating))
        .curve(d3.curveMonotoneX);

      g.append('path')
        .datum(points)
        .attr('d', lineGen)
        .attr('fill', 'none')
        .attr('stroke', lineStroke)
        .attr('stroke-width', 2.25);
    }

    // Nodes + direct numeric labels
    const activeNodeId = hoveredId || selectedDebriefId || points[points.length - 1]?.id;

    const nodes = g
      .selectAll('g.progress-node')
      .data(points)
      .enter()
      .append('g')
      .attr('class', 'progress-node')
      .style('cursor', 'pointer')
      .on('mouseenter', (_evt, d) => setHoveredId(d.id))
      .on('mouseleave', () => setHoveredId(null))
      .on('click', (_evt, d) => {
        setHoveredId(d.id);
        onSelectDebrief?.(d.id);
      });

    nodes
      .append('circle')
      .attr('cx', (d) => xScale(String(d.index)) ?? 0)
      .attr('cy', (d) => yScale(d.rating))
      .attr('r', (d) => (d.id === activeNodeId ? 6 : 4.5))
      .attr('fill', (d) => (d.id === activeNodeId ? lineStroke : inactiveNodeFill))
      .attr('stroke', lineStroke)
      .attr('stroke-width', 2.25);

    nodes
      .append('text')
      .attr('x', (d) => xScale(String(d.index)) ?? 0)
      .attr('y', (d) => yScale(d.rating) - 10)
      .attr('text-anchor', 'middle')
      .attr('fill', labelFill)
      .attr('font-size', '11px')
      .attr('font-weight', '600')
      .attr('font-family', 'ui-monospace, SFMono-Regular, Menlo, monospace')
      .text((d) => `${d.rating}/5`);
  }, [points, containerWidth, hoveredId, selectedDebriefId, onSelectDebrief, isDark]);

  const activePoint =
    points.find((p) => p.id === hoveredId) ||
    points.find((p) => p.id === selectedDebriefId) ||
    points[points.length - 1] ||
    null;

  const deltaDisplay =
    stats.count < 2
      ? '—'
      : stats.delta > 0
      ? `+${stats.delta}`
      : `${stats.delta}`;

  return (
    <section
      aria-label={copy.title}
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-md bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300 shrink-0 mt-0.5">
            <TrendingUp className="w-4 h-4" />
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

        {points.length > 0 && (
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-400 pt-1 lg:pt-0">
            <div>
              <span className="text-slate-500 dark:text-slate-400">
                {copy.sessionsLabel}:{' '}
              </span>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {stats.count}
              </span>
            </div>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
              ·
            </span>
            <div>
              <span className="text-slate-500 dark:text-slate-400">
                {copy.averageLabel}:{' '}
              </span>
              <span className="font-mono tabular-nums font-semibold text-teal-800 dark:text-teal-300">
                {stats.average.toFixed(1)}/5
              </span>
            </div>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
              ·
            </span>
            <div>
              <span className="text-slate-500 dark:text-slate-400">
                {copy.latestLabel}:{' '}
              </span>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {stats.latest}/5
              </span>
            </div>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
              ·
            </span>
            <div>
              <span className="text-slate-500 dark:text-slate-400">
                {copy.trendLabel}:{' '}
              </span>
              <span
                className={`font-mono tabular-nums font-semibold ${
                  stats.delta > 0
                    ? 'text-teal-800 dark:text-teal-300'
                    : stats.delta < 0
                    ? 'text-amber-700 dark:text-amber-300'
                    : 'text-slate-700 dark:text-slate-300'
                }`}
              >
                {deltaDisplay}
              </span>
            </div>
          </div>
        )}
      </div>

      {points.length === 0 ? (
        <div className="p-6 bg-slate-50 dark:bg-slate-950/60 rounded-md text-center space-y-1.5">
          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {copy.emptyTitle}
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 max-w-lg mx-auto leading-relaxed">
            {copy.emptyDesc}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {activePoint && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-slate-50 dark:bg-slate-950/60 rounded-md text-xs text-slate-700 dark:text-slate-300">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {activePoint.company || activePoint.role || `#${activePoint.index + 1}`}
                </span>
                {activePoint.role && activePoint.company && (
                  <>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                      ·
                    </span>
                    <span>{activePoint.role}</span>
                  </>
                )}
                {activePoint.stage && (
                  <>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                      ·
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">
                      {activePoint.stage}
                    </span>
                  </>
                )}
                {activePoint.dateLabel && (
                  <>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                      ·
                    </span>
                    <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {activePoint.dateLabel}
                    </span>
                  </>
                )}
              </div>
              <div className="font-mono tabular-nums font-semibold text-teal-800 dark:text-teal-300">
                {ratingLabels[activePoint.rating]}
              </div>
            </div>
          )}

          <div ref={containerRef} className="w-full overflow-hidden">
            <svg ref={svgRef} className="block w-full select-none" />
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            {copy.selectedHint}
          </p>
        </div>
      )}
    </section>
  );
};
