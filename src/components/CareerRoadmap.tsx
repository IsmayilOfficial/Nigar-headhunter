import React, { useMemo, useState } from 'react';
import {
  ArrowDownUp,
  Award,
  Briefcase,
  Compass,
  GraduationCap,
  Layers,
  Target,
} from 'lucide-react';
import type { CandidateProfile, UiLanguage } from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';

interface CareerRoadmapProps {
  uiLang: UiLanguage;
  profile: CandidateProfile;
  onJumpToProfile?: () => void;
}

type MilestoneKind = 'goal' | 'role' | 'education' | 'certification' | 'skill';
type FilterMode = 'all' | 'role' | 'education' | 'certification' | 'skill';

interface RoadmapMilestone {
  id: string;
  kind: MilestoneKind;
  title: string;
  subtitle?: string;
  periodLabel: string;
  location?: string;
  details: string[];
  inlineSkills?: string[];
  sortKey: number | null;
  isCurrent?: boolean;
}

function parseSortKeyFromText(raw: string): { key: number | null; isCurrent: boolean } {
  const clean = (raw || '').trim();
  if (!clean) return { key: null, isCurrent: false };

  const isCurrent =
    /\b(present|current|now|ongoing|hazırda|indi|настоящ|н\.в\.)\b/i.test(clean);
  const yearMatches = Array.from(clean.matchAll(/\b(19\d{2}|20\d{2})\b/g)).map(
    (m) => Number(m[1])
  );

  if (isCurrent) {
    const startYear = yearMatches[0] || 2026;
    return { key: 299900 + startYear, isCurrent: true };
  }

  if (yearMatches.length === 0) {
    return { key: null, isCurrent: false };
  }

  const endYear = yearMatches[yearMatches.length - 1];
  const monthMatch = clean.match(/\b(0?[1-9]|1[0-2])[./-](19\d{2}|20\d{2})\b/);
  const month = monthMatch ? Number(monthMatch[1]) : 6;
  return { key: endYear * 100 + month, isCurrent: false };
}

export const CareerRoadmap: React.FC<CareerRoadmapProps> = ({
  uiLang,
  profile,
  onJumpToProfile,
}) => {
  const copy = UI_COPY[uiLang].profile.roadmap;
  const [filter, setFilter] = useState<FilterMode>('all');
  const [sortOrder, setSortOrder] = useState<'latest' | 'earliest'>('latest');

  const allMilestones = useMemo(() => {
    const items: RoadmapMilestone[] = [];
    const profileSkills = (profile.skills || [])
      .map((s) => s.trim())
      .filter(Boolean);

    // 1. Target role destination
    if (profile.targetRole?.trim()) {
      const metaParts = [profile.industry?.trim(), profile.location?.trim()].filter(
        Boolean
      );
      items.push({
        id: 'milestone_goal',
        kind: 'goal',
        title: profile.targetRole.trim(),
        subtitle: metaParts.join(' · ') || copy.goalSubtitle,
        periodLabel: copy.kindLabels.goal,
        details: profile.summary?.trim() ? [profile.summary.trim()] : [],
        sortKey: 999999,
      });
    }

    // 2. Jobs held
    for (const exp of profile.experience || []) {
      const role = (exp.role || '').trim();
      const company = (exp.company || '').trim();
      if (!role && !company) continue;

      const rawStart = (exp.startDate || '').trim();
      const rawEnd = (exp.endDate || '').trim();
      const combinedPeriod =
        rawStart && rawEnd
          ? `${rawStart} – ${rawEnd}`
          : rawStart || rawEnd || copy.undatedLabel;

      const { key, isCurrent } = parseSortKeyFromText(
        exp.current ? `${combinedPeriod} present` : combinedPeriod
      );

      const roleText = `${role} ${(exp.highlights || []).join(' ')}`.toLowerCase();
      const matchedSkills = profileSkills.filter((skill) => {
        const cleanSkill = skill.toLowerCase();
        return cleanSkill.length >= 2 && roleText.includes(cleanSkill);
      });

      items.push({
        id: `milestone_role_${exp.id}`,
        kind: 'role',
        title: role || company,
        subtitle: role && company ? company : undefined,
        periodLabel:
          isCurrent && !rawEnd && rawStart
            ? `${rawStart} – ${copy.presentLabel}`
            : combinedPeriod,
        location: (exp.location || '').trim() || undefined,
        details: (exp.highlights || []).map((h) => h.trim()).filter(Boolean).slice(0, 4),
        inlineSkills: matchedSkills.slice(0, 6),
        sortKey: key,
        isCurrent,
      });
    }

    // 3. Education
    for (const edu of profile.education || []) {
      const degree = (edu.degree || '').trim();
      const institution = (edu.institution || '').trim();
      const field = (edu.field || '').trim();
      if (!degree && !institution && !field) continue;

      const title =
        degree && field && !degree.toLowerCase().includes(field.toLowerCase())
          ? `${degree} — ${field}`
          : degree || field || institution;
      const yearStr = (edu.year || '').trim();
      const { key } = parseSortKeyFromText(yearStr);

      items.push({
        id: `milestone_edu_${edu.id}`,
        kind: 'education',
        title,
        subtitle: institution || undefined,
        periodLabel: yearStr || copy.undatedLabel,
        details: [],
        sortKey: key,
      });
    }

    // 4. Certifications
    (profile.certifications || []).forEach((rawCert, idx) => {
      const cert = rawCert.trim();
      if (!cert) return;
      const { key } = parseSortKeyFromText(cert);
      const yearHint = cert.match(/\b(19\d{2}|20\d{2})\b/)?.[1];
      items.push({
        id: `milestone_cert_${idx}_${cert}`,
        kind: 'certification',
        title: cert,
        periodLabel: yearHint || copy.kindLabels.certification,
        details: [],
        sortKey: key,
      });
    });

    // 5. Skills & languages milestone
    const profileLanguages = (profile.languages || [])
      .map((l) => l.trim())
      .filter(Boolean);
    if (profileSkills.length > 0) {
      items.push({
        id: 'milestone_skills',
        kind: 'skill',
        title:
          uiLang === 'az'
            ? `${profileSkills.length} əsas peşəkar bacarıq`
            : `${profileSkills.length} ключевых профессиональных навыков`,
        subtitle:
          profileLanguages.length > 0
            ? `${copy.languagesPrefix}: ${profileLanguages.join(' · ')}`
            : undefined,
        periodLabel: copy.kindLabels.skill,
        details: [],
        inlineSkills: profileSkills,
        sortKey: null,
      });
    }

    return items;
  }, [profile, copy, uiLang]);

  const sortedAndFiltered = useMemo(() => {
    const filtered =
      filter === 'all'
        ? allMilestones
        : allMilestones.filter((m) => m.kind === filter);

    return [...filtered].sort((a, b) => {
      // Keep Target Role destination anchored at top (latest-first) or bottom (earliest-first)
      if (a.kind === 'goal' && b.kind !== 'goal') {
        return sortOrder === 'latest' ? -1 : 1;
      }
      if (b.kind === 'goal' && a.kind !== 'goal') {
        return sortOrder === 'latest' ? 1 : -1;
      }

      if (a.sortKey !== null && b.sortKey !== null) {
        return sortOrder === 'latest'
          ? b.sortKey - a.sortKey
          : a.sortKey - b.sortKey;
      }
      if (a.sortKey !== null && b.sortKey === null) return -1;
      if (a.sortKey === null && b.sortKey !== null) return 1;

      const orderWeight: Record<MilestoneKind, number> = {
        goal: 0,
        role: 1,
        certification: 2,
        education: 3,
        skill: 4,
      };
      return orderWeight[a.kind] - orderWeight[b.kind];
    });
  }, [allMilestones, filter, sortOrder]);

  const counts = useMemo(() => {
    return {
      all: allMilestones.length,
      role: allMilestones.filter((m) => m.kind === 'role').length,
      education: allMilestones.filter((m) => m.kind === 'education').length,
      certification: allMilestones.filter((m) => m.kind === 'certification')
        .length,
      skill: allMilestones.filter((m) => m.kind === 'skill').length,
    };
  }, [allMilestones]);

  const renderNodeIcon = (kind: MilestoneKind) => {
    switch (kind) {
      case 'goal':
        return <Target className="w-3.5 h-3.5" />;
      case 'role':
        return <Briefcase className="w-3.5 h-3.5" />;
      case 'education':
        return <GraduationCap className="w-3.5 h-3.5" />;
      case 'certification':
        return <Award className="w-3.5 h-3.5" />;
      case 'skill':
        return <Layers className="w-3.5 h-3.5" />;
    }
  };

  const getNodeStyle = (kind: MilestoneKind, isCurrent?: boolean) => {
    if (kind === 'goal' || isCurrent) {
      return 'bg-teal-700 text-white border-teal-700';
    }
    if (kind === 'role') {
      return 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100';
    }
    return 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700';
  };

  return (
    <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-md bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 shrink-0 mt-0.5">
            <Compass className="w-4 h-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {copy.title}
              </h2>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                ·
              </span>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {allMilestones.length} {copy.statsLabel}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{copy.subtitle}</p>
          </div>
        </div>

        {allMilestones.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
            <div
              className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md overflow-x-auto"
              role="group"
              aria-label="Roadmap milestone filter"
            >
              {(
                ['all', 'role', 'education', 'certification', 'skill'] as const
              ).map((key) => {
                const active = filter === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFilter(key)}
                    className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    {copy.filters[key]}{' '}
                    <span className="font-mono tabular-nums text-slate-400 dark:text-slate-500">
                      ({counts[key]})
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() =>
                setSortOrder((prev) =>
                  prev === 'latest' ? 'earliest' : 'latest'
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <ArrowDownUp className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <span>
                {sortOrder === 'latest' ? copy.sortLatest : copy.sortEarliest}
              </span>
            </button>
          </div>
        )}
      </div>

      {allMilestones.length === 0 ? (
        <div className="p-6 bg-slate-50 dark:bg-slate-950/60 rounded-md text-center space-y-2.5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {copy.emptyTitle}
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 max-w-lg mx-auto">
            {copy.emptyDesc}
          </p>
          {onJumpToProfile && (
            <button
              type="button"
              onClick={onJumpToProfile}
              className="inline-flex items-center px-3.5 py-1.5 text-xs font-semibold text-teal-800 dark:text-teal-300 bg-white dark:bg-slate-900 border border-teal-300 dark:border-teal-700 rounded-md hover:bg-teal-50 dark:hover:bg-teal-950/60 whitespace-nowrap"
            >
              {copy.emptyActionBtn}
            </button>
          )}
        </div>
      ) : sortedAndFiltered.length === 0 ? (
        <div className="p-4 bg-slate-50 dark:bg-slate-950/60 rounded-md text-xs text-slate-600 dark:text-slate-400">
          {copy.filteredEmpty}
        </div>
      ) : (
        <ol className="relative pl-1">
          {sortedAndFiltered.map((item, idx) => {
            const isLast = idx === sortedAndFiltered.length - 1;
            return (
              <li key={item.id} className="relative flex gap-4">
                {/* Vertical Timeline Rail & Marker */}
                <div className="flex flex-col items-center shrink-0">
                  <div
                    className={`relative z-10 w-7 h-7 rounded-md border flex items-center justify-center shrink-0 ${getNodeStyle(
                      item.kind,
                      item.isCurrent
                    )}`}
                    aria-hidden="true"
                  >
                    {renderNodeIcon(item.kind)}
                  </div>
                  {!isLast && (
                    <div
                      className="w-px flex-1 bg-slate-200 dark:bg-slate-800 my-1"
                      aria-hidden="true"
                    />
                  )}
                </div>

                {/* Milestone Content (unboxed clean typography + hairline divider) */}
                <div
                  className={`flex-1 min-w-0 ${
                    !isLast ? 'pb-5 mb-1 border-b border-slate-100 dark:border-slate-800' : 'pb-1'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {item.title}
                      </h3>
                      {(item.subtitle || item.location) && (
                        <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-1.5">
                          {item.subtitle && (
                            <span className="font-medium text-slate-700 dark:text-slate-300">
                              {item.subtitle}
                            </span>
                          )}
                          {item.subtitle && item.location && (
                            <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                              ·
                            </span>
                          )}
                          {item.location && <span>{item.location}</span>}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 shrink-0">
                      <span
                        className={
                          item.kind === 'goal' || item.isCurrent
                            ? 'text-teal-800 dark:text-teal-300 font-semibold'
                            : 'text-slate-600 dark:text-slate-400 font-medium'
                        }
                      >
                        {copy.kindLabels[item.kind]}
                      </span>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                        ·
                      </span>
                      <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                        {item.periodLabel}
                      </span>
                    </div>
                  </div>

                  {item.details.length > 0 && (
                    <ul className="mt-2 space-y-1 text-xs text-slate-700 dark:text-slate-300 list-disc list-inside leading-relaxed">
                      {item.details.map((line, lineIdx) => (
                        <li key={lineIdx}>{line}</li>
                      ))}
                    </ul>
                  )}

                  {item.inlineSkills && item.inlineSkills.length > 0 && (
                    <div className="mt-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {item.kind === 'role' && (
                        <span className="font-semibold text-slate-700 dark:text-slate-300 mr-1.5">
                          {copy.appliedSkillsPrefix}:
                        </span>
                      )}
                      <span>{item.inlineSkills.join(' · ')}</span>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
};
