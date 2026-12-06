import React, { useMemo, useState } from 'react';
import {
  Download,
  Eye,
  GitCompare,
  History,
  RotateCcw,
} from 'lucide-react';
import type {
  DocumentVersion,
  DocumentVersionSource,
  UiLanguage,
} from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';
import { buildCompactDiffRows, computeLineDiff } from '../lib/textDiff.ts';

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

  const displayRows = useMemo(() => {
    if (showFullDocument) return diff.rows;
    return buildCompactDiffRows(diff.rows, 2);
  }, [diff.rows, showFullDocument]);

  if (versions.length < 2) {
    return (
      <div className="p-8 text-center space-y-2">
        <GitCompare className="w-7 h-7 text-slate-400 dark:text-slate-500 mx-auto" />
        <p className="text-sm text-slate-600 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
          {copy.needTwoVersions}
        </p>
      </div>
    );
  }

  return (
    <div id="cv-version-diff-viewer" className="divide-y divide-slate-200 dark:divide-slate-800">
      {/* Diff Selector & Controls */}
      <div className="px-6 py-4 bg-slate-50/70 dark:bg-slate-950/60 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {copy.compareFromLabel}
              </label>
              <select
                aria-label={copy.compareFromLabel}
                value={fromVersion?.id || ''}
                onChange={(e) => onChangeFromVersionId(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500 font-mono tabular-nums"
              >
                {versions.map((v) => (
                  <option key={v.id} value={v.id}>
                    v{v.versionNumber}
                    {v.label && v.label !== `v${v.versionNumber}`
                      ? ` — ${v.label}`
                      : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {copy.compareToLabel}
              </label>
              <select
                aria-label={copy.compareToLabel}
                value={toVersion?.id || ''}
                onChange={(e) => onChangeToVersionId(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500 font-mono tabular-nums"
              >
                {versions.map((v) => (
                  <option key={v.id} value={v.id}>
                    v{v.versionNumber}
                    {v.label && v.label !== `v${v.versionNumber}`
                      ? ` — ${v.label}`
                      : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center p-0.5 bg-slate-200/70 dark:bg-slate-800 rounded-md self-start sm:self-auto">
            <button
              type="button"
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
              type="button"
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

      {/* Line-by-Line Diff Content */}
      {diff.linesAdded === 0 && diff.linesRemoved === 0 ? (
        <div className="px-6 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
          {copy.noDifferences}
        </div>
      ) : (
        <div className="overflow-x-auto max-h-[540px] overflow-y-auto bg-white dark:bg-slate-950 font-mono text-xs leading-relaxed">
          {displayRows.map((row, index) => {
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
  compareTargetVersionId?: string | null;
  downloadingPdf: boolean;
  onPreviewVersion: (ver: DocumentVersion) => void;
  onCompareVersion: (ver: DocumentVersion, previousVer?: DocumentVersion) => void;
  onCompareLatest: () => void;
  onDownloadVersionPdf: (ver: DocumentVersion) => void;
  onRestoreVersion: (ver: DocumentVersion) => void;
}

export const CvVersionHistoryPanel: React.FC<CvVersionHistoryPanelProps> = ({
  uiLang,
  versions,
  activeVersionId,
  previewVersionId,
  compareTargetVersionId,
  downloadingPdf,
  onPreviewVersion,
  onCompareVersion,
  onCompareLatest,
  onDownloadVersionPdf,
  onRestoreVersion,
}) => {
  const copy = UI_COPY[uiLang].documents.versions;

  const getSourceLabel = (source?: DocumentVersionSource): string => {
    if (!source) return copy.sources.manual;
    return copy.sources[source] || copy.sources.manual;
  };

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

      <div className="divide-y divide-slate-200/80 dark:divide-slate-800 max-h-80 overflow-y-auto">
        {versions.map((ver, index) => {
          const isCurrent = ver.id === activeVersionId;
          const isPreviewing = ver.id === previewVersionId;
          const isComparing = ver.id === compareTargetVersionId;
          // Versions are sorted descending (vN -> v1), so chronological predecessor is index + 1
          const previousChronological = versions[index + 1];

          return (
            <div
              key={ver.id}
              className={`py-3 px-2.5 rounded flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
                isPreviewing || isComparing ? 'bg-teal-50/60 dark:bg-teal-950/40' : ''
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

                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="font-mono tabular-nums">
                    {new Date(ver.updatedAt || ver.createdAt).toLocaleString([], {
                      dateStyle: 'short',
                      timeStyle: 'short',
                    })}
                  </span>

                  {(typeof ver.linesAdded === 'number' ||
                    typeof ver.linesRemoved === 'number') && (
                    <>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                        ·
                      </span>
                      <span className="font-mono tabular-nums">
                        <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                          +{ver.linesAdded ?? 0}
                        </span>{' '}
                        <span className="text-slate-400 dark:text-slate-500">/</span>{' '}
                        <span className="text-rose-700 dark:text-rose-400 font-semibold">
                          -{ver.linesRemoved ?? 0}
                        </span>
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
                    onClick={() => onCompareVersion(ver, previousChronological)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium border rounded transition-colors whitespace-nowrap ${
                      isComparing
                        ? 'bg-teal-700 text-white border-teal-700'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <GitCompare className="w-3 h-3" />
                    <span>{copy.compareBtn}</span>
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
          );
        })}
      </div>
    </section>
  );
};
