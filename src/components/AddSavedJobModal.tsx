import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  BookmarkPlus,
  CheckCircle2,
  ClipboardPaste,
  Link2,
  Loader2,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  CandidateProfile,
  JobListing,
  QuickImportJobResult,
  SavedJobApplicationStatus,
  UiLanguage,
} from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';
import { apiJson } from '../lib/apiClient.ts';

interface AddSavedJobModalProps {
  open: boolean;
  uiLang: UiLanguage;
  profile: CandidateProfile;
  onClose: () => void;
  onSaveJob: (job: JobListing) => void;
}

function normalizeHttpUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export const AddSavedJobModal: React.FC<AddSavedJobModalProps> = ({
  open,
  uiLang,
  profile,
  onClose,
  onSaveJob,
}) => {
  const copy = UI_COPY[uiLang].jobs.quickImport;
  const statusCopy = UI_COPY[uiLang].jobs.statusFilter;

  const [importUrl, setImportUrl] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState('');
  const [extractSuccess, setExtractSuccess] = useState(false);

  const [company, setCompany] = useState('');
  const [title, setTitle] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [location, setLocation] = useState(profile.location || 'Bakı, Azərbaycan');
  const [workMode, setWorkMode] = useState('');
  const [salary, setSalary] = useState('');
  const [applicationStatus, setApplicationStatus] =
    useState<SavedJobApplicationStatus>('saved');
  const [requirementsText, setRequirementsText] = useState('');
  const [whyItFits, setWhyItFits] = useState('');
  const [missingGaps, setMissingGaps] = useState<string[]>([]);
  const [fitLevel, setFitLevel] = useState<'strong' | 'good' | 'stretch'>('good');
  const [sourceName, setSourceName] = useState('');
  const [postedAt, setPostedAt] = useState<string | undefined>(undefined);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (open) {
      setImportUrl('');
      setExtracting(false);
      setExtractError('');
      setExtractSuccess(false);
      setCompany('');
      setTitle('');
      setSourceUrl('');
      setLocation(profile.location || 'Bakı, Azərbaycan');
      setWorkMode('');
      setSalary('');
      setApplicationStatus('saved');
      setRequirementsText('');
      setWhyItFits('');
      setMissingGaps([]);
      setFitLevel('good');
      setSourceName('');
      setPostedAt(undefined);
      setFormError('');
    }
  }, [open, profile.location]);

  if (!open) return null;

  const handlePasteFromClipboard = async () => {
    setExtractError('');
    try {
      if (!navigator.clipboard?.readText) {
        setExtractError(copy.clipboardEmptyError);
        return;
      }
      const clipText = (await navigator.clipboard.readText()).trim();
      if (!clipText) {
        setExtractError(copy.clipboardEmptyError);
        return;
      }
      setImportUrl(clipText);
    } catch {
      setExtractError(copy.clipboardEmptyError);
    }
  };

  const handleExtractFromUrl = async () => {
    if (extracting) return;
    const normalized = normalizeHttpUrl(importUrl);
    if (!normalized) {
      setExtractError(copy.invalidUrlError);
      return;
    }

    setExtracting(true);
    setExtractError('');
    setExtractSuccess(false);
    setFormError('');

    try {
      const data = await apiJson<QuickImportJobResult>('/api/jobs/quick-import', {
        method: 'POST',
        uiLang,
        body: {
          url: normalized,
          profile,
          uiLang,
        },
      });

      setCompany(data.company || '');
      setTitle(data.title || '');
      setSourceUrl(data.sourceUrl || normalized);
      setLocation(data.location || profile.location || 'Bakı, Azərbaycan');
      setWorkMode(data.workMode || '');
      setSalary(data.salary || '');
      setRequirementsText((data.requirements || []).join('\n'));
      setWhyItFits(data.whyItFits || '');
      setMissingGaps(Array.isArray(data.missingGaps) ? data.missingGaps : []);
      setFitLevel(data.fitLevel || 'good');
      setSourceName(data.sourceName || '');
      setPostedAt(data.postedAt);
      setExtractSuccess(true);
    } catch (err) {
      setExtractError(
        err instanceof Error ? err.message : copy.invalidUrlError
      );
      if (!sourceUrl.trim()) {
        setSourceUrl(normalized);
      }
    } finally {
      setExtracting(false);
    }
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCompany = company.trim();
    const cleanTitle = title.trim();
    const safeUrl = normalizeHttpUrl(sourceUrl || importUrl);

    if (!cleanCompany || !cleanTitle || !safeUrl) {
      setFormError(copy.requiredFieldsError);
      return;
    }

    const parsedRequirements = requirementsText
      .split('\n')
      .map((line) => line.replace(/^[-•*]\s*/, '').trim())
      .filter(Boolean)
      .slice(0, 15);

    let resolvedHost = sourceName.trim();
    if (!resolvedHost) {
      try {
        resolvedHost = new URL(safeUrl).hostname.replace(/^www\./i, '');
      } catch {
        resolvedHost = 'custom';
      }
    }

    const nowIso = new Date().toISOString();
    const newJob: JobListing = {
      id: `job_import_${Date.now()}`,
      title: cleanTitle,
      company: cleanCompany,
      location: location.trim() || profile.location || 'Bakı, Azərbaycan',
      workMode: workMode.trim() || undefined,
      salary: salary.trim() || undefined,
      sourceName: resolvedHost,
      sourceUrl: safeUrl,
      postedAt: postedAt || undefined,
      fitLevel,
      whyItFits:
        whyItFits.trim() ||
        (parsedRequirements.length > 0
          ? parsedRequirements.slice(0, 3).join(' · ')
          : `${cleanTitle} — ${cleanCompany}`),
      missingGaps,
      requirements:
        parsedRequirements.length > 0 ? parsedRequirements : undefined,
      saved: true,
      applicationStatus,
      savedAt: nowIso,
      statusUpdatedAt: nowIso,
    };

    onSaveJob(newJob);
  };

  return (
    <div
      id="add-saved-job-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-slate-950/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-import-modal-title"
    >
      <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h3
              id="quick-import-modal-title"
              className="text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              {copy.modalTitle}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {copy.modalSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={extracting}
            aria-label={copy.cancelBtn}
            className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <form
          id="add-saved-job-form"
          onSubmit={handleSubmitForm}
          className="flex-1 overflow-y-auto p-6 space-y-5"
        >
          {/* Step 1: Quick Import URL Extractor */}
          <div className="p-4 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg space-y-3">
            <label
              htmlFor="quick-import-url-input"
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              <Link2 className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
              <span>{copy.urlLabel}</span>
            </label>

            <div className="flex flex-col sm:flex-row gap-2">
              <div className="flex-1 flex items-center gap-1.5">
                <input
                  id="quick-import-url-input"
                  type="url"
                  value={importUrl}
                  onChange={(e) => setImportUrl(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleExtractFromUrl();
                    }
                  }}
                  placeholder={copy.urlPlaceholder}
                  className="flex-1 px-3 py-2 text-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                />
                <button
                  type="button"
                  onClick={() => void handlePasteFromClipboard()}
                  disabled={extracting}
                  title={copy.pasteBtn}
                  aria-label={copy.pasteBtn}
                  className="p-2 text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 shrink-0"
                >
                  <ClipboardPaste className="w-4 h-4" />
                </button>
              </div>

              <button
                id="quick-import-extract-btn"
                type="button"
                onClick={() => void handleExtractFromUrl()}
                disabled={extracting || !importUrl.trim()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 dark:bg-teal-600 rounded-md hover:bg-teal-800 dark:hover:bg-teal-500 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {extracting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>{extracting ? copy.extractingBtn : copy.extractBtn}</span>
              </button>
            </div>

            {extractError && (
              <div className="flex items-start gap-2 p-2.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-md text-xs text-red-900 dark:text-red-200">
                <AlertCircle className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0 mt-0.5" />
                <span>{extractError}</span>
              </div>
            )}

            {extractSuccess && (
              <div className="flex items-start gap-2 p-2.5 bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 rounded-md text-xs text-teal-900 dark:text-teal-200">
                <CheckCircle2 className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
                <span>{copy.extractedNotice}</span>
              </div>
            )}
          </div>

          {/* Step 2: Auto-populated 'Add Saved Job' Form */}
          <div className="space-y-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 pb-1 border-b border-slate-100 dark:border-slate-800">
              {copy.formSectionTitle}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="saved-job-company-input"
                  className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1"
                >
                  {copy.companyLabel}
                </label>
                <input
                  id="saved-job-company-input"
                  type="text"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder={copy.companyPlaceholder}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                />
              </div>

              <div>
                <label
                  htmlFor="saved-job-title-input"
                  className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1"
                >
                  {copy.titleLabel}
                </label>
                <input
                  id="saved-job-title-input"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={copy.titlePlaceholder}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="saved-job-source-url-input"
                className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1"
              >
                {copy.sourceUrlLabel}
              </label>
              <input
                id="saved-job-source-url-input"
                type="url"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder={copy.urlPlaceholder}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="lg:col-span-2">
                <label
                  htmlFor="saved-job-location-input"
                  className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1"
                >
                  {copy.locationLabel}
                </label>
                <input
                  id="saved-job-location-input"
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder={copy.locationPlaceholder}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                />
              </div>

              <div>
                <label
                  htmlFor="saved-job-workmode-select"
                  className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1"
                >
                  {copy.workModeLabel}
                </label>
                <select
                  id="saved-job-workmode-select"
                  value={workMode}
                  onChange={(e) => setWorkMode(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                >
                  <option value="">{copy.workModeOptions.unspecified}</option>
                  <option value="onsite">{copy.workModeOptions.onsite}</option>
                  <option value="hybrid">{copy.workModeOptions.hybrid}</option>
                  <option value="remote">{copy.workModeOptions.remote}</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="saved-job-status-select"
                  className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1"
                >
                  {copy.statusLabel}
                </label>
                <select
                  id="saved-job-status-select"
                  value={applicationStatus}
                  onChange={(e) =>
                    setApplicationStatus(
                      e.target.value as SavedJobApplicationStatus
                    )
                  }
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                >
                  <option value="saved">{statusCopy.saved}</option>
                  <option value="applied">{statusCopy.applied}</option>
                  <option value="interviewing">{statusCopy.interviewing}</option>
                  <option value="offer">{statusCopy.offer}</option>
                  <option value="rejected">{statusCopy.rejected}</option>
                  <option value="withdrawn">{statusCopy.withdrawn}</option>
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="saved-job-salary-input"
                className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1"
              >
                {copy.salaryLabel}
              </label>
              <input
                id="saved-job-salary-input"
                type="text"
                value={salary}
                onChange={(e) => setSalary(e.target.value)}
                placeholder={copy.salaryPlaceholder}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
              />
            </div>

            <div>
              <label
                htmlFor="saved-job-requirements-input"
                className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1"
              >
                {copy.requirementsLabel}
              </label>
              <textarea
                id="saved-job-requirements-input"
                rows={4}
                value={requirementsText}
                onChange={(e) => setRequirementsText(e.target.value)}
                placeholder={copy.requirementsPlaceholder}
                className="w-full px-3 py-2 text-sm leading-relaxed bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
              />
            </div>

            <div>
              <label
                htmlFor="saved-job-whyfits-input"
                className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1"
              >
                {copy.whyFitsLabel}
              </label>
              <textarea
                id="saved-job-whyfits-input"
                rows={2}
                value={whyItFits}
                onChange={(e) => setWhyItFits(e.target.value)}
                placeholder={copy.whyFitsPlaceholder}
                className="w-full px-3 py-2 text-sm leading-relaxed bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
              />
            </div>

            {formError && (
              <div className="flex items-start gap-2 p-2.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-md text-xs text-red-900 dark:text-red-200">
                <AlertCircle className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}
          </div>
        </form>

        {/* Modal Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 bg-slate-50 dark:bg-slate-950/60 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            disabled={extracting}
            className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            {copy.cancelBtn}
          </button>
          <button
            id="save-imported-job-btn"
            type="submit"
            form="add-saved-job-form"
            disabled={extracting || !company.trim() || !title.trim() || !(sourceUrl || importUrl).trim()}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-slate-900 dark:bg-teal-600 rounded-md hover:bg-slate-800 dark:hover:bg-teal-500 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <BookmarkPlus className="w-4 h-4" />
            <span>{copy.saveBtn}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
