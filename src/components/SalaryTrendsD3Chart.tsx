import React, { useState, useEffect, useRef, useCallback } from 'react';
import * as d3 from 'd3';
import { LineChart, ExternalLink, AlertCircle } from 'lucide-react';
import type {
  CandidateProfile,
  JobListing,
  SalaryTrendPoint,
  SalaryTrendsResult,
  UiLanguage,
} from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';

interface SalaryTrendsD3ChartProps {
  uiLang: UiLanguage;
  profile: CandidateProfile;
  availableJobs: JobListing[];
  selectedJob: JobListing | null;
  onSelectJob: (job: JobListing | null) => void;
  defaultCurrency: 'AZN' | 'USD';
  autoTriggerVersion: number;
  onTrendDataChange?: (data: SalaryTrendsResult | null) => void;
}

export const SalaryTrendsD3Chart: React.FC<SalaryTrendsD3ChartProps> = ({
  uiLang,
  profile,
  availableJobs,
  selectedJob,
  onSelectJob,
  defaultCurrency,
  autoTriggerVersion,
  onTrendDataChange,
}) => {
  const copy = UI_COPY[uiLang].jobs.salaryTrends;

  const [role, setRole] = useState(
    () => profile.targetRole || selectedJob?.title || ''
  );
  const [industry, setIndustry] = useState(() => profile.industry || '');
  const [location, setLocation] = useState(
    () => selectedJob?.location || profile.location || 'Bakı, Azərbaycan'
  );
  const [currency, setCurrency] = useState<'AZN' | 'USD'>(defaultCurrency);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [trendData, setTrendData] = useState<SalaryTrendsResult | null>(null);
  const [hoveredPoint, setHoveredPoint] = useState<SalaryTrendPoint | null>(
    null
  );

  const cacheRef = useRef<Record<string, SalaryTrendsResult>>({});
  const chartContainerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [containerWidth, setContainerWidth] = useState<number>(640);

  const fetchTrends = useCallback(
    async (params: {
      roleVal: string;
      industryVal: string;
      locationVal: string;
      currencyVal: 'AZN' | 'USD';
      jobCtx: JobListing | null;
    }) => {
      const cleanRole = params.roleVal.trim();
      if (!cleanRole) return;

      const cacheKey = [
        cleanRole.toLowerCase(),
        params.industryVal.trim().toLowerCase(),
        params.locationVal.trim().toLowerCase(),
        params.currencyVal,
        uiLang,
      ].join('|');

      if (cacheRef.current[cacheKey]) {
        setTrendData(cacheRef.current[cacheKey]);
        onTrendDataChange?.(cacheRef.current[cacheKey]);
        setError('');
        return;
      }

      setLoading(true);
      setError('');
      try {
        const res = await fetch('/api/jobs/salary-trends', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            role: cleanRole,
            selectedJobTitle: params.jobCtx?.title,
            company: params.jobCtx?.company,
            industry: params.industryVal.trim(),
            location: params.locationVal.trim(),
            currency: params.currencyVal,
            uiLang,
          }),
        });
        const data = (await res.json()) as SalaryTrendsResult & {
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data.error || 'Failed to load salary trends');
        }
        cacheRef.current[cacheKey] = data;
        setTrendData(data);
        onTrendDataChange?.(data);
        setHoveredPoint(null);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Failed to load salary trends'
        );
      } finally {
        setLoading(false);
      }
    },
    [uiLang, onTrendDataChange]
  );

  // Sync context and auto-fetch when user selects a job card for D3 Trends
  useEffect(() => {
    if (autoTriggerVersion === 0) return;
    const nextRole = (profile.targetRole || selectedJob?.title || role).trim();
    const nextLocation = (
      selectedJob?.location ||
      profile.location ||
      location ||
      'Bakı, Azərbaycan'
    ).trim();
    const nextIndustry = (profile.industry || industry || '').trim();
    const nextCurrency: 'AZN' | 'USD' =
      selectedJob?.salary && /\$|usd/i.test(selectedJob.salary)
        ? 'USD'
        : currency;

    setRole(nextRole);
    setLocation(nextLocation);
    if (nextIndustry) setIndustry(nextIndustry);
    setCurrency(nextCurrency);

    if (nextRole) {
      void fetchTrends({
        roleVal: nextRole,
        industryVal: nextIndustry,
        locationVal: nextLocation,
        currencyVal: nextCurrency,
        jobCtx: selectedJob,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoTriggerVersion]);

  // Responsive SVG width observer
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
  }, [trendData]);

  // Render D3 multi-series band & median curve chart
  useEffect(() => {
    const svgEl = svgRef.current;
    if (!svgEl || !trendData || trendData.points.length === 0) return;

    const points = trendData.points;
    const width = Math.max(containerWidth, 320);
    const height = 264;
    const margin = { top: 20, right: 20, bottom: 32, left: 58 };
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

    const xScale = d3
      .scalePoint<string>()
      .domain(points.map((p) => p.period))
      .range([0, innerWidth])
      .padding(0.2);

    const minVal = d3.min(points, (d) => d.minSalary) ?? 0;
    const maxVal = d3.max(points, (d) => d.maxSalary) ?? 1000;
    const yScale = d3
      .scaleLinear()
      .domain([Math.max(0, minVal * 0.85), maxVal * 1.1])
      .nice()
      .range([innerHeight, 0]);

    // Subtle horizontal gridlines
    g.append('g')
      .attr('class', 'y-grid')
      .selectAll('line')
      .data(yScale.ticks(5))
      .enter()
      .append('line')
      .attr('x1', 0)
      .attr('x2', innerWidth)
      .attr('y1', (d) => yScale(d))
      .attr('y2', (d) => yScale(d))
      .attr('stroke', '#E2E8F0')
      .attr('stroke-dasharray', '3,3');

    // Area band between Min & Max
    const bandArea = d3
      .area<SalaryTrendPoint>()
      .x((d) => xScale(d.period) ?? 0)
      .y0((d) => yScale(d.minSalary))
      .y1((d) => yScale(d.maxSalary))
      .curve(d3.curveMonotoneX);

    g.append('path')
      .datum(points)
      .attr('fill', '#0F766E')
      .attr('fill-opacity', 0.11)
      .attr('d', bandArea);

    // Min boundary line
    const minLine = d3
      .line<SalaryTrendPoint>()
      .x((d) => xScale(d.period) ?? 0)
      .y((d) => yScale(d.minSalary))
      .curve(d3.curveMonotoneX);

    g.append('path')
      .datum(points)
      .attr('fill', 'none')
      .attr('stroke', '#94A3B8')
      .attr('stroke-width', 1.5)
      .attr('stroke-dasharray', '4,3')
      .attr('d', minLine);

    // Max boundary line
    const maxLine = d3
      .line<SalaryTrendPoint>()
      .x((d) => xScale(d.period) ?? 0)
      .y((d) => yScale(d.maxSalary))
      .curve(d3.curveMonotoneX);

    g.append('path')
      .datum(points)
      .attr('fill', 'none')
      .attr('stroke', '#475569')
      .attr('stroke-width', 1.5)
      .attr('stroke-dasharray', '4,3')
      .attr('d', maxLine);

    // Dominant Median line
    const medianLine = d3
      .line<SalaryTrendPoint>()
      .x((d) => xScale(d.period) ?? 0)
      .y((d) => yScale(d.medianSalary))
      .curve(d3.curveMonotoneX);

    g.append('path')
      .datum(points)
      .attr('fill', 'none')
      .attr('stroke', '#0F766E')
      .attr('stroke-width', 2.5)
      .attr('d', medianLine);

    // Axes
    const xAxis = d3.axisBottom(xScale).tickSizeOuter(0);
    const yAxis = d3
      .axisLeft(yScale)
      .ticks(5)
      .tickSize(0)
      .tickPadding(10)
      .tickFormat((val) => {
        const num = Number(val);
        return num >= 1000 ? `${(num / 1000).toFixed(num % 1000 === 0 ? 0 : 1)}k` : `${num}`;
      });

    g.append('g')
      .attr('transform', `translate(0,${innerHeight})`)
      .call(xAxis)
      .call((axisG) => {
        axisG.select('.domain').attr('stroke', '#CBD5E1');
        axisG.selectAll('.tick line').attr('stroke', '#CBD5E1');
        axisG
          .selectAll('.tick text')
          .attr('fill', '#475569')
          .style('font-size', '11px')
          .style('font-family', 'ui-monospace, SFMono-Regular, Menlo, monospace');
      });

    g.append('g')
      .call(yAxis)
      .call((axisG) => {
        axisG.select('.domain').remove();
        axisG
          .selectAll('.tick text')
          .attr('fill', '#64748B')
          .style('font-size', '11px')
          .style('font-family', 'ui-monospace, SFMono-Regular, Menlo, monospace');
      });

    // Data point dots on Median line
    const dotsGroup = g.append('g');
    dotsGroup
      .selectAll('circle')
      .data(points)
      .enter()
      .append('circle')
      .attr('cx', (d) => xScale(d.period) ?? 0)
      .attr('cy', (d) => yScale(d.medianSalary))
      .attr('r', 4)
      .attr('fill', '#FFFFFF')
      .attr('stroke', '#0F766E')
      .attr('stroke-width', 2);

    // Interactive crosshair + nearest point hover capture
    const hoverGuide = g
      .append('line')
      .attr('y1', 0)
      .attr('y2', innerHeight)
      .attr('stroke', '#0F766E')
      .attr('stroke-width', 1)
      .attr('stroke-opacity', 0.4)
      .style('display', 'none');

    const hoverDot = g
      .append('circle')
      .attr('r', 6)
      .attr('fill', '#0F766E')
      .attr('stroke', '#FFFFFF')
      .attr('stroke-width', 2)
      .style('display', 'none');

    g.append('rect')
      .attr('width', innerWidth)
      .attr('height', innerHeight)
      .attr('fill', 'transparent')
      .style('cursor', 'crosshair')
      .on('mousemove', (event: MouseEvent) => {
        const [mx] = d3.pointer(event);
        let closest = points[0];
        let bestDist = Infinity;
        for (const p of points) {
          const px = xScale(p.period) ?? 0;
          const dist = Math.abs(mx - px);
          if (dist < bestDist) {
            bestDist = dist;
            closest = p;
          }
        }
        const cx = xScale(closest.period) ?? 0;
        const cy = yScale(closest.medianSalary);
        hoverGuide.attr('x1', cx).attr('x2', cx).style('display', null);
        hoverDot.attr('cx', cx).attr('cy', cy).style('display', null);
        setHoveredPoint(closest);
      })
      .on('mouseleave', () => {
        hoverGuide.style('display', 'none');
        hoverDot.style('display', 'none');
        setHoveredPoint(null);
      });
  }, [trendData, containerWidth]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || !role.trim()) return;
    void fetchTrends({
      roleVal: role,
      industryVal: industry,
      locationVal: location,
      currencyVal: currency,
      jobCtx: selectedJob,
    });
  };

  const handleJobDropdownChange = (jobId: string) => {
    if (!jobId) {
      onSelectJob(null);
      return;
    }
    const found = availableJobs.find((j) => j.id === jobId) || null;
    onSelectJob(found);
    if (found) {
      const nextLoc = found.location || location;
      const nextRole = profile.targetRole || found.title || role;
      const nextCur: 'AZN' | 'USD' =
        found.salary && /\$|usd/i.test(found.salary) ? 'USD' : currency;
      setLocation(nextLoc);
      setRole(nextRole);
      setCurrency(nextCur);
      void fetchTrends({
        roleVal: nextRole,
        industryVal: industry,
        locationVal: nextLoc,
        currencyVal: nextCur,
        jobCtx: found,
      });
    }
  };

  const activeReadout =
    hoveredPoint ||
    (trendData && trendData.points.length > 0
      ? trendData.points[trendData.points.length - 1]
      : null);

  return (
    <section
      id="salary-trends-d3-section"
      className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <LineChart className="w-4 h-4 text-teal-700 mt-1 shrink-0" />
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {copy.sectionTitle}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {copy.sectionSubtitle}
            </p>
          </div>
        </div>

        {trendData?.yoyChangePercent && (
          <div className="text-xs font-mono tabular-nums text-slate-700 whitespace-nowrap shrink-0">
            <span className="text-slate-500 mr-1.5">{copy.yoyLabel}:</span>
            <span className="font-semibold text-teal-800">
              {trendData.yoyChangePercent}
            </span>
          </div>
        )}
      </div>

      {/* Job Context & Parameter Controls */}
      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end"
      >
        {availableJobs.length > 0 && (
          <div className="md:col-span-12">
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {copy.selectedJobLabel}
            </label>
            <select
              value={selectedJob?.id || ''}
              onChange={(e) => handleJobDropdownChange(e.target.value)}
              className="w-full px-3 py-1.5 text-sm bg-slate-50 border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
            >
              <option value="">{copy.noJobSelectedOption}</option>
              {availableJobs.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.title} — {j.company} ({j.location})
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="md:col-span-3">
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            {copy.roleLabel}
          </label>
          <input
            type="text"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            placeholder={copy.rolePlaceholder}
            className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
          />
        </div>

        <div className="md:col-span-3">
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            {copy.industryLabel}
          </label>
          <input
            type="text"
            value={industry}
            onChange={(e) => setIndustry(e.target.value)}
            placeholder={copy.industryPlaceholder}
            className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
          />
        </div>

        <div className="md:col-span-3">
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            {copy.locationLabel}
          </label>
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder={copy.locationPlaceholder}
            className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
          />
        </div>

        <div className="md:col-span-3 flex items-center gap-2">
          <select
            value={currency}
            onChange={(e) =>
              setCurrency(e.target.value === 'USD' ? 'USD' : 'AZN')
            }
            aria-label={copy.currencyLabel}
            className="px-2.5 py-1.5 text-sm font-semibold bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
          >
            <option value="AZN">AZN</option>
            <option value="USD">USD</option>
          </select>
          <button
            type="submit"
            disabled={loading || !role.trim()}
            className="flex-1 px-4 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
          >
            {loading ? copy.loadingBtn : copy.loadBtn}
          </button>
        </div>
      </form>

      {error && (
        <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-900">
          <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {loading && (
        <div className="py-6 space-y-3 animate-pulse">
          <div className="h-4 w-56 bg-slate-200 rounded" />
          <div className="h-52 w-full bg-slate-100 rounded" />
        </div>
      )}

      {!loading && trendData && trendData.points.length > 0 && (
        <div className="space-y-3 pt-2 border-t border-slate-100">
          {/* Interactive Tabular Readout & Legend Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-3 text-slate-600">
              <span className="font-semibold text-slate-900">
                {trendData.role}
              </span>
              <span aria-hidden="true">·</span>
              <span>{trendData.industry}</span>
              <span aria-hidden="true">·</span>
              <span>{trendData.location}</span>
            </div>

            {activeReadout && (
              <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums text-xs">
                <span className="text-slate-600">
                  {copy.periodLabel}:{' '}
                  <strong className="text-slate-900">
                    {activeReadout.period}
                  </strong>
                </span>
                <span className="text-slate-500">
                  {copy.minLegend}:{' '}
                  <strong className="text-slate-800">
                    {activeReadout.minSalary.toLocaleString()} {trendData.currency}
                  </strong>
                </span>
                <span className="text-teal-800">
                  {copy.medianLegend}:{' '}
                  <strong>
                    {activeReadout.medianSalary.toLocaleString()}{' '}
                    {trendData.currency}
                  </strong>
                </span>
                <span className="text-slate-600">
                  {copy.maxLegend}:{' '}
                  <strong className="text-slate-900">
                    {activeReadout.maxSalary.toLocaleString()} {trendData.currency}
                  </strong>
                </span>
              </div>
            )}
          </div>

          {/* Responsive D3 SVG Viewport */}
          <div ref={chartContainerRef} className="w-full overflow-x-auto">
            <svg ref={svgRef} className="block w-full select-none" />
          </div>

          {trendData.trendSummary && (
            <p className="text-xs text-slate-700 leading-relaxed">
              {trendData.trendSummary}
            </p>
          )}

          {trendData.sources.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
              <span className="font-semibold text-slate-600">
                {copy.sourcesLabel}:
              </span>
              {trendData.sources.map((src, idx) => (
                <a
                  key={idx}
                  href={src.uri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-teal-700 hover:underline"
                >
                  <span>{src.title}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              ))}
            </div>
          )}
        </div>
      )}

      {!loading && !trendData && !error && (
        <div className="py-6 text-center space-y-1 border-t border-slate-100">
          <div className="text-sm font-semibold text-slate-900">
            {copy.emptyTitle}
          </div>
          <p className="text-xs text-slate-500 max-w-xl mx-auto">
            {copy.emptyDesc}
          </p>
        </div>
      )}
    </section>
  );
};
