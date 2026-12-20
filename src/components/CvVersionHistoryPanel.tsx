import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Columns2,
  Download,
  Eye,
  GitCompare,
  History,
  List,
  RotateCcw,
} from 'lucide-react';
import type {
  DocumentVersion,
  DocumentVersionSource,
  UiLanguage,
} from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';
import {
  buildCompactDiffRows,
  buildCompactSideBySideRows,
  buildSideBySideDiffRows,
  computeLineDiff,
  type InlineWordSegment,
} from '../lib/textDiff.ts';

function formatVersionOptionLabel(v: DocumentVersion): string {
  if (v.label && v.label !== `v${v.versionNumber}`) {
    return `v${v.versionNumber} — ${v.label}`;
  }
  return `v${v.versionNumber}`;
}

function InlineSegments({
  segments,
  tone,
}: {
  segments: InlineWordSegment[];
  tone: 'removed' | 'added';
}) {
  const highlightClass =
    tone === 'removed'
      ? 'bg-rose-200/90 dark:bg-rose-800/70 text-rose-950 dark:text-rose-100 rounded-[2px] px-[1px]'
      : 'bg-emerald-200/90 dark:bg-emerald-800/70 text-emerald-950 dark:text-emerald-100 rounded-[2px] px-[1px]';

  return (
    <>
      {segments.map((seg, i) =>
        seg.changed ? (
          <mark key={i} className={highlightClass}>
            {seg.text}
          </mark>
        ) : (
          <React.Fragment key={i}>{seg.text}</React.Fragment>
        )
      )}
    </>
  );
}

interface CvVersionDiffViewerProps {
  uiLang: UiLanguage;
  versions: DocumentVersion[];
  fromVersionId: string;
  toVersionId: string;
  onChangeFromVersionId: (id: string) => void;
  onChangeToVersionId: (id: string) => void;
}

export const CvVersionDiffViewer: React.FC<CvVersionDiffViewerProps> = ({
  uiLang,
  versions,
  fromVersionId,
  toVersionId,
  onChangeFromVersionId,
  onChangeToVersionId,
}) => {
  const copy = UI_COPY[uiLang].documents.versions;
  const [showFullDocument, setShowFullDocument] = useState(false);
  const [layoutMode, setLayoutMode] = useState<'split' | 'unified'>('split');

  const ascVersions = useMemo(
    () => [...versions].sort((a, b) => a.versionNumber - b.versionNumber),
    [versions]
  );

  const fromVersion =
    versions.find((v) => v.id === fromVersionId) ||
    ascVersions[Math.max(0, ascVersions.length - 2)] ||
    ascVersions[0];

  const toVersion =
    versions.find((v) => v.id === toVersionId) ||
    ascVersions[ascVersions.length - 1] ||
    ascVersions[0];

  const diff = useMemo(() => {
    if (!fromVersion || !toVersion) {
      return computeLineDiff('', '');
    }
    return computeLineDiff(fromVersion.content, toVersion.content);
  }, [fromVersion, toVersion]);

  const unifiedDisplayRows = useMemo(() => {
    if (showFullDocument) return diff.rows;
    return buildCompactDiffRows(diff.rows, 2);
  }, [diff.rows, showFullDocument]);

  const sideBySideRows = useMemo(
    () => buildSideBySideDiffRows(diff.rows),
    [diff.rows]
  );

  const sideBySideDisplayRows = useMemo(() => {
    if (showFullDocument) return sideBySideRows;
    return buildCompactSideBySideRows(sideBySideRows, 2);
  }, [sideBySideRows, showFullDocument]);

  const modifiedRowCount = useMemo(
    () => sideBySideRows.filter((r) => r.kind === 'modified').length,
    [sideBySideRows]
  );

  const handleSwapVersions = () => {
    if (!fromVersion || !toVersion || fromVersion.id === toVersion.id) return;
    onChangeFromVersionId(toVersion.id);
    onChangeToVersionId(fromVersion.id);
  };

  if (versions.length < 2) {
    return (
      <div className="p-8 text-center space-y-2 no-print">
        <GitCompare className="w-7 h-7 text-slate-400 dark:text-slate-500 mx-auto" />
        <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
          {copy.needTwoVersions}
        </p>
      </div>
    );
  }

  return (
    <div
      id="cv-version-diff-viewer"
      className="divide-y divide-slate-200 dark:divide-slate-800 no-print"
    >
      {/* Diff Selector & Controls */}
      <div className="px-6 py-4 bg-slate-50/70 dark:bg-slate-950/60 space-y-3">
        <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-3">
          <div className="flex flex-col sm:flex-row sm:items-end gap-2 flex-1 min-w-0">
            <div className="flex-1 min-w-0">
              <label
                htmlFor="diff-from-version-select"
                className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1"
              >
                {copy.compareFromLabel}
              </label>
              <select
                id="diff-from-version-select"
                aria-label={copy.compareFromLabel}
                value={fromVersion?.id || ''}
                onChange={(e) => onChangeFromVersionId(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500 font-mono tabular-nums"
              >
                {versions.map((v) => (
                  <option key={v.id} value={v.id}>
                    {formatVersionOptionLabel(v)}
                  </option>
                ))}
              </select>
            </div>

            <button
              id="diff-swap-versions-btn"
              type="button"
              onClick={handleSwapVersions}
              aria-label={copy.swapVersionsBtn}
              title={copy.swapVersionsBtn}
              className="self-start sm:self-end inline-flex items-center justify-center p-2 text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
            </button>

            <div className="flex-1 min-w-0">
              <label
                htmlFor="diff-to-version-select"
                className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1"
              >
                {copy.compareToLabel}
              </label>
              <select
                id="diff-to-version-select"
                aria-label={copy.compareToLabel}
                value={toVersion?.id || ''}
                onChange={(e) => onChangeToVersionId(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500 font-mono tabular-nums"
              >
                {versions.map((v) => (
                  <option key={v.id} value={v.id}>
                    {formatVersionOptionLabel(v)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start xl:self-auto shrink-0">
            {/* Layout Mode Toggle: Side-by-Side vs Unified */}
            <div
              role="group"
              aria-label={copy.diffTabLabel}
              className="flex items-center p-0.5 bg-slate-200/70 dark:bg-slate-800 rounded-md"
            >
              <button
                id="diff-layout-split"
                type="button"
                aria-pressed={layoutMode === 'split'}
                onClick={() => setLayoutMode('split')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  layoutMode === 'split'
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Columns2 className="w-3 h-3" />
                <span>{copy.sideBySideToggle}</span>
              </button>
              <button
                id="diff-layout-unified"
                type="button"
                aria-pressed={layoutMode === 'unified'}
                onClick={() => setLayoutMode('unified')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  layoutMode === 'unified'
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <List className="w-3 h-3" />
                <span>{copy.unifiedToggle}</span>
              </button>
            </div>

            {/* Density Toggle: Changes Only vs Full Text */}
            <div className="flex items-center p-0.5 bg-slate-200/70 dark:bg-slate-800 rounded-md">
              <button
                id="diff-scope-changes"
                type="button"
                aria-pressed={!showFullDocument}
                onClick={() => setShowFullDocument(false)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  !showFullDocument
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {copy.onlyChangesToggle}
              </button>
              <button
                id="diff-scope-full"
                type="button"
                aria-pressed={showFullDocument}
                onClick={() => setShowFullDocument(true)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  showFullDocument
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {copy.fullDiffToggle}
              </button>
            </div>
          </div>
        </div>

        {/* Summary Metrics Strip */}
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
          <span className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
            +{diff.linesAdded} {copy.addedLabel}
          </span>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
            ·
          </span>
          <span className="font-mono tabular-nums font-semibold text-rose-700 dark:text-rose-400">
            -{diff.linesRemoved} {copy.removedLabel}
          </span>
          {modifiedRowCount > 0 && (
            <>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                ·
              </span>
              <span className="font-mono tabular-nums text-amber-800 dark:text-amber-300 font-medium">
                {modifiedRowCount} {copy.modifiedLabel}
              </span>
            </>
          )}
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
            ·
          </span>
          <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {diff.unchangedCount} {copy.unchangedLabel}
          </span>
          {diff.changedSections.length > 0 && (
            <>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                ·
              </span>
              <span className="text-slate-600 dark:text-slate-400">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {copy.sectionsChangedLabel}
                </span>{' '}
                {diff.changedSections.join(', ')}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Diff Content Body */}
      {diff.linesAdded === 0 && diff.linesRemoved === 0 ? (
        <div className="px-6 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
          {copy.noDifferences}
        </div>
      ) : layoutMode === 'split' ? (
        <div
          data-testid="diff-side-by-side-view"
          className="overflow-x-auto max-h-[560px] overflow-y-auto bg-white dark:bg-slate-950 font-mono text-xs leading-relaxed"
        >
          <div className="min-w-[680px]">
            {/* Sticky Left / Right Version Headers */}
            <div className="sticky top-0 z-10 grid grid-cols-2 border-b border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 text-[11px] font-semibold">
              <div className="px-3 py-2 border-r border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-slate-700 dark:text-slate-200">
                <span className="truncate">
                  {copy.olderColumnHint}:{' '}
                  <span className="tabular-nums">
                    {fromVersion ? formatVersionOptionLabel(fromVersion) : ''}
                  </span>
                </span>
                <span className="text-rose-700 dark:text-rose-400 tabular-nums shrink-0">
                  -{diff.linesRemoved}
                </span>
              </div>
              <div className="px-3 py-2 flex items-center justify-between gap-2 text-slate-700 dark:text-slate-200">
                <span className="truncate">
                  {copy.newerColumnHint}:{' '}
                  <span className="tabular-nums">
                    {toVersion ? formatVersionOptionLabel(toVersion) : ''}
                  </span>
                </span>
                <span className="text-emerald-700 dark:text-emerald-400 tabular-nums shrink-0">
                  +{diff.linesAdded}
                </span>
              </div>
            </div>

            {sideBySideDisplayRows.map((entry, idx) => {
              if (entry.kind === 'ellipsis') {
                return (
                  <div
                    key={entry.key}
                    className="px-4 py-1.5 bg-slate-50 dark:bg-slate-900 text-[11px] text-slate-400 dark:text-slate-500 border-y border-slate-100 dark:border-slate-800 select-none text-center"
                  >
                    ··· {entry.hiddenCount} {copy.hiddenLinesSuffix}
                  </div>
                );
              }

              const leftBg =
                entry.kind === 'removed' || entry.kind === 'modified'
                  ? 'bg-rose-50/75 dark:bg-rose-950/40 text-rose-950 dark:text-rose-200'
                  : entry.kind === 'added'
                  ? 'bg-slate-50/80 dark:bg-slate-900/50 text-slate-300 dark:text-slate-700'
                  : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300';

              const rightBg =
                entry.kind === 'added' || entry.kind === 'modified'
                  ? 'bg-emerald-50/75 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-200'
                  : entry.kind === 'removed'
                  ? 'bg-slate-50/80 dark:bg-slate-900/50 text-slate-300 dark:text-slate-700'
                  : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300';

              return (
                <div
                  key={`sbs_${entry.kind}_${entry.oldLineNumber ?? 'n'}_${entry.newLineNumber ?? 'n'}_${idx}`}
                  data-testid="diff-side-by-side-row"
                  className="grid grid-cols-2 border-b border-slate-100/80 dark:border-slate-900"
                >
                  {/* Older / Left Cell */}
                  <div
                    className={`grid grid-cols-[2.5rem_1.15rem_1fr] items-baseline px-2 py-0.5 border-r border-slate-200 dark:border-slate-800 ${leftBg}`}
                  >
                    <span className="tabular-nums text-[11px] text-slate-400 dark:text-slate-500 select-none pr-1.5 text-right">
                      {entry.oldLineNumber ?? ''}
                    </span>
                    <span
                      className={`select-none text-center font-bold ${
                        entry.kind === 'removed' || entry.kind === 'modified'
                          ? 'text-rose-700 dark:text-rose-400'
                          : 'text-transparent'
                      }`}
                    >
                      {entry.kind === 'removed' || entry.kind === 'modified'
                        ? '-'
                        : ' '}
                    </span>
                    <span className="whitespace-pre-wrap break-words min-w-0">
                      {entry.oldSegments ? (
                        <InlineSegments
                          segments={entry.oldSegments}
                          tone="removed"
                        />
                      ) : entry.oldText !== null ? (
                        entry.oldText || ' '
                      ) : (
                        ' '
                      )}
                    </span>
                  </div>

                  {/* Newer / Right Cell */}
                  <div
                    className={`grid grid-cols-[2.5rem_1.15rem_1fr] items-baseline px-2 py-0.5 ${rightBg}`}
                  >
                    <span className="tabular-nums text-[11px] text-slate-400 dark:text-slate-500 select-none pr-1.5 text-right">
                      {entry.newLineNumber ?? ''}
                    </span>
                    <span
                      className={`select-none text-center font-bold ${
                        entry.kind === 'added' || entry.kind === 'modified'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-transparent'
                      }`}
                    >
                      {entry.kind === 'added' || entry.kind === 'modified'
                        ? '+'
                        : ' '}
                    </span>
                    <span className="whitespace-pre-wrap break-words min-w-0">
                      {entry.newSegments ? (
                        <InlineSegments
                          segments={entry.newSegments}
                          tone="added"
                        />
                      ) : entry.newText !== null ? (
                        entry.newText || ' '
                      ) : (
                        ' '
                      )}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div
          data-testid="diff-unified-view"
          className="overflow-x-auto max-h-[560px] overflow-y-auto bg-white dark:bg-slate-950 font-mono text-xs leading-relaxed"
        >
          {unifiedDisplayRows.map((row, index) => {
            if (row.kind === 'ellipsis') {
              return (
                <div
                  key={row.key}
                  className="px-4 py-1.5 bg-slate-50 dark:bg-slate-900 text-[11px] text-slate-400 dark:text-slate-500 border-y border-slate-100 dark:border-slate-800 select-none"
                >
                  ··· {row.hiddenCount} {copy.hiddenLinesSuffix}
                </div>
              );
            }

            const rowClasses =
              row.kind === 'added'
                ? 'bg-emerald-50/80 dark:bg-emerald-950/45 text-emerald-950 dark:text-emerald-200'
                : row.kind === 'removed'
                ? 'bg-rose-50/80 dark:bg-rose-950/45 text-rose-950 dark:text-rose-200'
                : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300';

            const marker =
              row.kind === 'added' ? '+' : row.kind === 'removed' ? '-' : ' ';

            const markerClass =
              row.kind === 'added'
                ? 'text-emerald-700 dark:text-emerald-400 font-bold'
                : row.kind === 'removed'
                ? 'text-rose-700 dark:text-rose-400 font-bold'
                : 'text-slate-300 dark:text-slate-600';

            return (
              <div
                key={`${row.kind}_${row.oldLineNumber ?? 'n'}_${row.newLineNumber ?? 'n'}_${index}`}
                className={`grid grid-cols-[2.75rem_2.75rem_1.5rem_1fr] items-baseline px-3 py-0.5 ${rowClasses}`}
              >
                <span className="tabular-nums text-[11px] text-slate-400 dark:text-slate-500 select-none pr-2 text-right">
                  {row.oldLineNumber ?? ''}
                </span>
                <span className="tabular-nums text-[11px] text-slate-400 dark:text-slate-500 select-none pr-2 text-right">
                  {row.newLineNumber ?? ''}
                </span>
                <span className={`select-none text-center ${markerClass}`}>
                  {marker}
                </span>
                <span className="whitespace-pre-wrap break-words">
                  {row.text || ' '}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

interface CvVersionHistoryPanelProps {
  uiLang: UiLanguage;
  versions: DocumentVersion[];
  activeVersionId: string;
  previewVersionId: string | null;
  compareFromVersionId?: string | null;
  compareTargetVersionId?: string | null;
  downloadingPdf: boolean;
  onPreviewVersion: (ver: DocumentVersion) => void;
  onCompareVersion: (ver: DocumentVersion, previousVer?: DocumentVersion) => void;
  onCompareWithCurrent: (olderVer: DocumentVersion) => void;
  onCompareLatest: () => void;
  onDownloadVersionPdf: (ver: DocumentVersion) => void;
  onRestoreVersion: (ver: DocumentVersion) => void;
}

export const CvVersionHistoryPanel: React.FC<CvVersionHistoryPanelProps> = ({
  uiLang,
  versions,
  activeVersionId,
  previewVersionId,
  compareFromVersionId,
  compareTargetVersionId,
  downloadingPdf,
  onPreviewVersion,
  onCompareVersion,
  onCompareWithCurrent,
  onCompareLatest,
  onDownloadVersionPdf,
  onRestoreVersion,
}) => {
  const copy = UI_COPY[uiLang].documents.versions;

  const getSourceLabel = (source?: DocumentVersionSource): string => {
    if (!source) return copy.sources.manual;
    return copy.sources[source] || copy.sources.manual;
  };

  const maxDelta = useMemo(() => {
    let peak = 1;
    for (const v of versions) {
      const total = (v.linesAdded ?? 0) + (v.linesRemoved ?? 0);
      if (total > peak) peak = total;
    }
    return peak;
  }, [versions]);

  return (
    <section
      id="cv-version-history-section"
      aria-label={copy.historyTitle}
      className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/60 space-y-3 no-print"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
          <History className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
          <span>{copy.historyTitle}</span>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-600 font-normal">
            ·
          </span>
          <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums font-normal">
            {versions.length} {copy.versionsCountLabel}
          </span>
        </div>

        {versions.length >= 2 && (
          <button
            type="button"
            onClick={onCompareLatest}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-800 dark:text-teal-300 hover:underline whitespace-nowrap"
          >
            <GitCompare className="w-3.5 h-3.5" />
            <span>{copy.compareLatestBtn}</span>
          </button>
        )}
      </div>

      {/* Visual Connected Timeline */}
      <ol
        data-testid="cv-version-timeline"
        className="relative max-h-96 overflow-y-auto space-y-0.5 pl-1"
      >
        {versions.map((ver, index) => {
          const isCurrent = ver.id === activeVersionId;
          const isPreviewing = ver.id === previewVersionId;
          const isComparing =
            ver.id === compareTargetVersionId ||
            ver.id === compareFromVersionId;
          const isLast = index === versions.length - 1;
          const previousChronological = versions[index + 1];

          const added = ver.linesAdded ?? 0;
          const removed = ver.linesRemoved ?? 0;
          const hasDelta =
            typeof ver.linesAdded === 'number' ||
            typeof ver.linesRemoved === 'number';
          const addedPct = hasDelta ? Math.round((added / maxDelta) * 100) : 0;
          const removedPct = hasDelta
            ? Math.round((removed / maxDelta) * 100)
            : 0;

          const nodeClass = isCurrent
            ? 'bg-teal-700 dark:bg-teal-400 border-teal-700 dark:border-teal-400 ring-4 ring-teal-100 dark:ring-teal-950/80'
            : ver.source === 'ai_revision'
            ? 'bg-white dark:bg-slate-900 border-sky-600 dark:border-sky-400'
            : ver.source === 'restore'
            ? 'bg-white dark:bg-slate-900 border-amber-600 dark:border-amber-400'
            : 'bg-white dark:bg-slate-900 border-slate-400 dark:border-slate-500';

          return (
            <li
              key={ver.id}
              data-testid="cv-version-timeline-item"
              className="relative flex gap-3.5"
            >
              {/* Timeline Spine & Node */}
              <div className="relative flex flex-col items-center shrink-0 w-4 pt-3.5">
                <span
                  aria-hidden="true"
                  className={`relative z-10 w-2.5 h-2.5 rounded-full border-2 ${nodeClass}`}
                />
                {!isLast && (
                  <span
                    aria-hidden="true"
                    className="w-px flex-1 bg-slate-200 dark:bg-slate-700 mt-1"
                  />
                )}
              </div>

              {/* Version Content Row */}
              <div
                className={`flex-1 min-w-0 py-2.5 px-3 rounded-md flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs border transition-colors mb-1.5 ${
                  isPreviewing || isComparing
                    ? 'bg-teal-50/70 dark:bg-teal-950/40 border-teal-200 dark:border-teal-800/70'
                    : 'bg-white dark:bg-slate-900/70 border-slate-200/80 dark:border-slate-800'
                }`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-slate-600 dark:text-slate-400">
                    <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                      v{ver.versionNumber}
                    </span>

                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                      ·
                    </span>
                    <span className="text-slate-700 dark:text-slate-300 font-medium">
                      {getSourceLabel(ver.source)}
                    </span>

                    {ver.restoredFromVersion && (
                      <>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                          ·
                        </span>
                        <span className="text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                          {copy.restoredFromPrefix} v{ver.restoredFromVersion}
                        </span>
                      </>
                    )}

                    {ver.label && ver.label !== `v${ver.versionNumber}` && (
                      <>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                          ·
                        </span>
                        <span className="truncate max-w-[240px] text-slate-800 dark:text-slate-200 font-medium">
                          {ver.label}
                        </span>
                      </>
                    )}

                    {ver.targetCompany && (
                      <>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                          ·
                        </span>
                        <span>{ver.targetCompany}</span>
                      </>
                    )}

                    {isCurrent && (
                      <>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                          ·
                        </span>
                        <span className="font-semibold text-teal-800 dark:text-teal-300">
                          {copy.activeLabel}
                        </span>
                      </>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="font-mono tabular-nums">
                      {new Date(ver.updatedAt || ver.createdAt).toLocaleString([], {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })}
                    </span>

                    {hasDelta && (
                      <>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                          ·
                        </span>
                        <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                          <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                            +{added}
                          </span>
                          <span className="text-slate-400 dark:text-slate-500">/</span>
                          <span className="text-rose-700 dark:text-rose-400 font-semibold">
                            -{removed}
                          </span>
                          {(added > 0 || removed > 0) && (
                            <svg
                              aria-hidden="true"
                              className="w-14 h-1.5 rounded-full overflow-hidden shrink-0"
                              viewBox="0 0 100 6"
                              preserveAspectRatio="none"
                            >
                              <rect
                                x="0"
                                y="0"
                                width="100"
                                height="6"
                                className="fill-slate-200 dark:fill-slate-800"
                              />
                              {addedPct > 0 && (
                                <rect
                                  x="0"
                                  y="0"
                                  width={addedPct}
                                  height="6"
                                  className="fill-emerald-600 dark:fill-emerald-400"
                                />
                              )}
                              {removedPct > 0 && (
                                <rect
                                  x={addedPct}
                                  y="0"
                                  width={removedPct}
                                  height="6"
                                  className="fill-rose-500 dark:fill-rose-400"
                                />
                              )}
                            </svg>
                          )}
                        </span>
                      </>
                    )}

                    {ver.changedSections && ver.changedSections.length > 0 && (
                      <>
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                          ·
                        </span>
                        <span className="truncate max-w-[260px]">
                          {ver.changedSections.join(', ')}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onPreviewVersion(ver)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium border rounded transition-colors whitespace-nowrap ${
                      isPreviewing
                        ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Eye className="w-3 h-3" />
                    <span>
                      {isPreviewing ? copy.previewingLabel : copy.previewBtn}
                    </span>
                  </button>

                  {versions.length >= 2 && (
                    <button
                      type="button"
                      onClick={() =>
                        isCurrent
                          ? onCompareVersion(ver, previousChronological)
                          : onCompareWithCurrent(ver)
                      }
                      className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium border rounded transition-colors whitespace-nowrap ${
                        isComparing
                          ? 'bg-teal-700 text-white border-teal-700'
                          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <GitCompare className="w-3 h-3" />
                      <span>
                        {isCurrent ? copy.compareBtn : copy.compareWithCurrentBtn}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={downloadingPdf}
                    onClick={() => onDownloadVersionPdf(ver)}
                    className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 rounded hover:bg-teal-100 dark:hover:bg-teal-900/60 disabled:opacity-50 whitespace-nowrap"
                  >
                    <Download className="w-3 h-3" />
                    <span>{copy.downloadVersionBtn}</span>
                  </button>

                  {!isCurrent && (
                    <button
                      type="button"
                      onClick={() => onRestoreVersion(ver)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>{copy.revertBtn}</span>
                    </button>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
};
