import React, { useState, useEffect } from 'react';
import {
  Copy,
  Check,
  Printer,
  Trash2,
  FileText,
  Download,
  Edit3,
  RotateCcw,
  GitBranch,
  History,
} from 'lucide-react';
import type {
  CandidateProfile,
  DocLanguage,
  DocumentVersion,
  GeneratedDocument,
  UiLanguage,
} from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';

interface DocumentsViewProps {
  uiLang: UiLanguage;
  profile: CandidateProfile;
  documents: GeneratedDocument[];
  selectedDocId: string | null;
  prefillRole?: string;
  prefillCompany?: string;
  prefillJobDesc?: string;
  onSelectDoc: (id: string | null) => void;
  onDocumentCreated: (doc: GeneratedDocument) => void;
  onUpdateDocument: (doc: GeneratedDocument) => void;
  onDeleteDocument: (id: string) => void;
}

function stripOuterCodeFences(markdown: string): string {
  const trimmed = markdown.trim();
  if (trimmed.startsWith('```')) {
    return trimmed
      .replace(/^```[a-zA-Z0-9_-]*\s*\n?/, '')
      .replace(/\n?```\s*$/, '')
      .trim();
  }
  return trimmed;
}

function getNormalizedVersions(doc: GeneratedDocument): DocumentVersion[] {
  if (Array.isArray(doc.versions) && doc.versions.length > 0) {
    return [...doc.versions].sort((a, b) => b.versionNumber - a.versionNumber);
  }
  return [
    {
      id: `${doc.id}_v1`,
      versionNumber: 1,
      label: doc.targetCompany || 'v1',
      content: doc.content,
      targetRole: doc.targetRole,
      targetCompany: doc.targetCompany,
      language: doc.language,
      createdAt: doc.createdAt,
    },
  ];
}

function renderInlineMarkdown(text: string): React.ReactNode {
  const cleaned = text
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)')
    .replace(/`([^`]+)`/g, '$1');
  const parts = cleaned.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part.replace(/\*/g, '')}</React.Fragment>;
  });
}

function AtsFormattedDocument({ content }: { content: string }) {
  const lines = stripOuterCodeFences(content).split(/\r?\n/);

  return (
    <div className="p-6 sm:p-10 space-y-1.5 text-slate-800 max-w-3xl mx-auto">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();

        if (!line) {
          return <div key={idx} className="h-2" />;
        }

        if (/^---+$/.test(line) || /^\*\*\*+$/.test(line)) {
          return <hr key={idx} className="my-3 border-slate-200" />;
        }

        if (line.startsWith('# ')) {
          return (
            <h1
              key={idx}
              className="text-2xl font-bold tracking-tight text-slate-950 pb-1"
            >
              {renderInlineMarkdown(line.slice(2))}
            </h1>
          );
        }

        if (line.startsWith('## ')) {
          return (
            <h2
              key={idx}
              className="text-xs font-bold uppercase tracking-wider text-slate-900 border-b border-slate-300 pb-1 pt-4 mb-2"
            >
              {renderInlineMarkdown(line.slice(3))}
            </h2>
          );
        }

        if (line.startsWith('### ') || line.startsWith('#### ')) {
          return (
            <h3
              key={idx}
              className="text-sm font-semibold text-slate-900 pt-2"
            >
              {renderInlineMarkdown(line.replace(/^#{3,4}\s+/, ''))}
            </h3>
          );
        }

        if (/^[-*•]\s+/.test(line)) {
          return (
            <div
              key={idx}
              className="flex items-start gap-2.5 pl-2 text-sm leading-relaxed text-slate-800"
            >
              <span aria-hidden="true" className="text-slate-500 mt-0.5">
                •
              </span>
              <span>{renderInlineMarkdown(line.replace(/^[-*•]\s+/, ''))}</span>
            </div>
          );
        }

        return (
          <p key={idx} className="text-sm leading-relaxed text-slate-800">
            {renderInlineMarkdown(line)}
          </p>
        );
      })}
    </div>
  );
}

export const DocumentsView: React.FC<DocumentsViewProps> = ({
  uiLang,
  profile,
  documents,
  selectedDocId,
  prefillRole,
  prefillCompany,
  prefillJobDesc,
  onSelectDoc,
  onDocumentCreated,
  onUpdateDocument,
  onDeleteDocument,
}) => {
  const copy = UI_COPY[uiLang].documents;
  const [docType, setDocType] = useState<'cv' | 'cover_letter'>('cv');
  const [language, setLanguage] = useState<DocLanguage>(uiLang);
  const [targetRole, setTargetRole] = useState(
    prefillRole || profile.targetRole || ''
  );
  const [targetCompany, setTargetCompany] = useState(prefillCompany || '');
  const [jobDescription, setJobDescription] = useState(prefillJobDesc || '');
  const [generating, setGenerating] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [pdfError, setPdfError] = useState('');
  const [previewMode, setPreviewMode] = useState<'formatted' | 'raw'>(
    'formatted'
  );
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Version management states
  const [editMode, setEditMode] = useState<'none' | 'manual' | 'ai'>('none');
  const [draftContent, setDraftContent] = useState('');
  const [versionLabel, setVersionLabel] = useState('');
  const [revisionPrompt, setRevisionPrompt] = useState('');
  const [revisionCompany, setRevisionCompany] = useState('');
  const [creatingRevision, setCreatingRevision] = useState(false);
  const [versionNotice, setVersionNotice] = useState('');

  useEffect(() => {
    if (prefillRole) setTargetRole(prefillRole);
    if (prefillCompany) setTargetCompany(prefillCompany);
    if (prefillJobDesc) setJobDescription(prefillJobDesc);
  }, [prefillRole, prefillCompany, prefillJobDesc]);

  const activeDoc =
    documents.find((d) => d.id === selectedDocId) || documents[0] || null;

  useEffect(() => {
    setEditMode('none');
    setVersionNotice('');
    setPdfError('');
  }, [activeDoc?.id]);

  const activeVersions = activeDoc ? getNormalizedVersions(activeDoc) : [];
  const activeVersionId =
    activeDoc?.activeVersionId || activeVersions[0]?.id || '';
  const activeVersionObj =
    activeVersions.find((v) => v.id === activeVersionId) || activeVersions[0];
  const activeContent = activeVersionObj?.content || activeDoc?.content || '';

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (generating || !targetRole.trim()) return;
    setGenerating(true);
    setError('');
    try {
      const res = await fetch('/api/cv/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          docType,
          language,
          profile,
          targetRole: targetRole.trim(),
          targetCompany: targetCompany.trim() || undefined,
          jobDescription: jobDescription.trim() || undefined,
        }),
      });
      const data = (await res.json()) as {
        document?: GeneratedDocument;
        error?: string;
      };
      if (!res.ok || !data.document) {
        throw new Error(data.error || 'Failed to generate document');
      }
      onDocumentCreated(data.document);
      onSelectDoc(data.document.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Generation error');
    } finally {
      setGenerating(false);
    }
  };

  const openManualEditor = () => {
    if (!activeDoc) return;
    setDraftContent(activeContent);
    setVersionLabel('');
    setVersionNotice('');
    setEditMode(editMode === 'manual' ? 'none' : 'manual');
  };

  const openAiRevision = () => {
    if (!activeDoc) return;
    setRevisionPrompt('');
    setRevisionCompany(activeDoc.targetCompany || '');
    setVersionNotice('');
    setEditMode(editMode === 'ai' ? 'none' : 'ai');
  };

  const handleSaveManualVersion = (asNew: boolean) => {
    if (!activeDoc || !draftContent.trim()) return;
    const baseVersions = getNormalizedVersions(activeDoc);
    const nowIso = new Date().toISOString();

    if (asNew) {
      const maxNum = baseVersions.reduce(
        (max, v) => Math.max(max, v.versionNumber),
        0
      );
      const nextNum = maxNum + 1;
      const newVerId = `${activeDoc.id}_v${nextNum}_${Date.now()}`;
      const newVersion: DocumentVersion = {
        id: newVerId,
        versionNumber: nextNum,
        label: versionLabel.trim() || `v${nextNum}`,
        content: draftContent.trim(),
        targetRole: activeDoc.targetRole,
        targetCompany: activeDoc.targetCompany,
        language: activeDoc.language,
        createdAt: nowIso,
      };
      onUpdateDocument({
        ...activeDoc,
        content: newVersion.content,
        activeVersionId: newVerId,
        versions: [newVersion, ...baseVersions],
      });
      setVersionNotice(copy.versions.savedVersionNotice);
    } else {
      const updatedVersions = baseVersions.map((v) =>
        v.id === activeVersionId
          ? {
              ...v,
              content: draftContent.trim(),
              label: versionLabel.trim() || v.label,
            }
          : v
      );
      onUpdateDocument({
        ...activeDoc,
        content: draftContent.trim(),
        activeVersionId,
        versions: updatedVersions,
      });
      setVersionNotice(copy.versions.updatedCurrentNotice);
    }
    setEditMode('none');
  };

  const handleCreateAiRevision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDoc || creatingRevision) return;
    if (!revisionPrompt.trim() && !revisionCompany.trim()) return;
    setCreatingRevision(true);
    setPdfError('');
    setVersionNotice('');
    try {
      const res = await fetch('/api/cv/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          docType: activeDoc.type,
          language: activeDoc.language,
          profile,
          targetRole: activeDoc.targetRole,
          targetCompany: revisionCompany.trim() || activeDoc.targetCompany,
          baseContent: activeDoc.content,
          revisionNote: revisionPrompt.trim() || undefined,
        }),
      });
      const data = (await res.json()) as {
        document?: GeneratedDocument;
        error?: string;
      };
      if (!res.ok || !data.document) {
        throw new Error(data.error || 'Failed to create revision');
      }

      const baseVersions = getNormalizedVersions(activeDoc);
      const maxNum = baseVersions.reduce(
        (max, v) => Math.max(max, v.versionNumber),
        0
      );
      const nextNum = maxNum + 1;
      const newVerId = `${activeDoc.id}_v${nextNum}_${Date.now()}`;
      const newVersion: DocumentVersion = {
        id: newVerId,
        versionNumber: nextNum,
        label:
          revisionPrompt.trim().slice(0, 48) ||
          revisionCompany.trim() ||
          `v${nextNum}`,
        content: data.document.content,
        targetRole: activeDoc.targetRole,
        targetCompany: revisionCompany.trim() || activeDoc.targetCompany,
        language: activeDoc.language,
        createdAt: new Date().toISOString(),
      };

      onUpdateDocument({
        ...activeDoc,
        content: newVersion.content,
        targetCompany: newVersion.targetCompany,
        activeVersionId: newVerId,
        versions: [newVersion, ...baseVersions],
      });
      setEditMode('none');
      setRevisionPrompt('');
      setVersionNotice(copy.versions.savedVersionNotice);
    } catch (err) {
      setPdfError(
        err instanceof Error ? err.message : 'Failed to create revision'
      );
    } finally {
      setCreatingRevision(false);
    }
  };

  const handleRevertToVersion = (ver: DocumentVersion) => {
    if (!activeDoc) return;
    let baseVersions = getNormalizedVersions(activeDoc);

    // Ensure current content is never lost if modified outside saved versions
    const matchesAny = baseVersions.some(
      (v) => v.content.trim() === activeDoc.content.trim()
    );
    if (!matchesAny && activeDoc.content.trim()) {
      const maxNum = baseVersions.reduce(
        (max, v) => Math.max(max, v.versionNumber),
        0
      );
      const snapNum = maxNum + 1;
      baseVersions = [
        {
          id: `${activeDoc.id}_v${snapNum}_${Date.now()}`,
          versionNumber: snapNum,
          label: `v${snapNum}`,
          content: activeDoc.content,
          targetRole: activeDoc.targetRole,
          targetCompany: activeDoc.targetCompany,
          language: activeDoc.language,
          createdAt: new Date().toISOString(),
        },
        ...baseVersions,
      ];
    }

    onUpdateDocument({
      ...activeDoc,
      content: ver.content,
      targetRole: ver.targetRole,
      targetCompany: ver.targetCompany,
      language: ver.language,
      activeVersionId: ver.id,
      versions: baseVersions,
    });
    setEditMode('none');
    setVersionNotice(`${copy.versions.revertedNotice} (v${ver.versionNumber})`);
  };

  const handleCopy = async (doc: GeneratedDocument) => {
    await navigator.clipboard.writeText(activeContent || doc.content);
    setCopiedId(doc.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleDownloadAtsPdf = async (
    doc: GeneratedDocument,
    version?: DocumentVersion
  ) => {
    if (downloadingPdf) return;
    const selectedVersion = version || activeVersionObj;
    const exportContent = selectedVersion?.content || doc.content;
    const exportRole = selectedVersion?.targetRole || doc.targetRole;
    const exportCompany = selectedVersion?.targetCompany || doc.targetCompany;
    const exportVersionNum = selectedVersion?.versionNumber;

    setDownloadingPdf(true);
    setPdfError('');
    try {
      const res = await fetch('/api/cv/pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: exportContent,
          title: exportVersionNum
            ? `${doc.title} (v${exportVersionNum})`
            : doc.title,
          targetRole: exportRole,
          targetCompany: exportCompany,
          versionNumber: exportVersionNum,
          docType: doc.type,
          fullName: profile.fullName,
        }),
      });
      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(errJson.error || 'Failed to generate ATS PDF');
      }
      const blob = await res.blob();
      const headerName = res.headers.get('X-Pdf-Filename');
      const fallbackVer = exportVersionNum ? `_v${exportVersionNum}` : '';
      const fallbackName = `${(exportRole || 'ATS_CV').replace(/[^a-zA-Z0-9_-]+/g, '_')}${fallbackVer}.pdf`;
      const filename = headerName || fallbackName;

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      setPdfError(
        err instanceof Error ? err.message : 'Failed to download PDF'
      );
    } finally {
      setDownloadingPdf(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="pb-4 border-b border-slate-200 no-print">
        <h1 className="font-display text-2xl font-bold text-slate-900">
          {copy.pageTitle}
        </h1>
        <p className="text-sm text-slate-600 mt-1">{copy.pageSubtitle}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Generator & Saved List */}
        <div className="lg:col-span-4 space-y-5 no-print">
          <form
            onSubmit={handleGenerate}
            className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
          >
            <h2 className="text-base font-semibold text-slate-900">
              {copy.createTitle}
            </h2>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {copy.docType}
              </label>
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-md">
                <button
                  type="button"
                  onClick={() => setDocType('cv')}
                  className={`py-1.5 px-2 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                    docType === 'cv'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {copy.cvOption}
                </button>
                <button
                  type="button"
                  onClick={() => setDocType('cover_letter')}
                  className={`py-1.5 px-2 text-xs font-medium rounded transition-colors whitespace-nowrap truncate ${
                    docType === 'cover_letter'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {docType === 'cover_letter' ? copy.coverLetterOption : 'Cover Letter'}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {copy.languageLabel}
              </label>
              <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-md">
                {(['az', 'ru', 'en'] as DocLanguage[]).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLanguage(lang)}
                    className={`py-1.5 text-xs font-semibold rounded uppercase transition-colors ${
                      language === lang
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {copy.targetRoleLabel}
              </label>
              <input
                type="text"
                required
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                placeholder="Product Manager"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {copy.targetCompanyLabel}
              </label>
              <input
                type="text"
                value={targetCompany}
                onChange={(e) => setTargetCompany(e.target.value)}
                placeholder="PASHA Bank / ABB / Kapital Bank"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {copy.jobDescLabel}
              </label>
              <textarea
                rows={4}
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
              />
            </div>

            {error && <p className="text-xs text-red-600">{error}</p>}

            <button
              type="submit"
              disabled={generating || !targetRole.trim()}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-teal-700 rounded-md hover:bg-teal-800 disabled:opacity-50 transition-colors"
            >
              {generating ? copy.generating : copy.generateBtn}
            </button>
          </form>

          {documents.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
              {documents.map((doc) => {
                const isSelected = activeDoc?.id === doc.id;
                const docVersions = getNormalizedVersions(doc);
                return (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => onSelectDoc(doc.id)}
                    className={`w-full text-left px-4 py-3 transition-colors flex items-start justify-between gap-2 ${
                      isSelected ? 'bg-slate-50' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <div
                        className={`text-sm font-semibold truncate ${
                          isSelected ? 'text-teal-800' : 'text-slate-900'
                        }`}
                      >
                        {doc.title}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                        {doc.language.toUpperCase()} · {docVersions.length}{' '}
                        {copy.versions.versionsCountLabel} ·{' '}
                        {new Date(doc.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Clean ATS-Formatted Preview, Versioning & PDF Download */}
        <div className="lg:col-span-8">
          {activeDoc ? (
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden print-document">
              <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-slate-200 bg-slate-50 no-print">
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-slate-900 truncate">
                    {activeDoc.title}
                  </h3>
                  <div className="text-xs text-slate-500 font-mono tabular-nums">
                    {activeDoc.type === 'cv' ? 'ATS CV' : 'Cover Letter'} ·{' '}
                    {activeDoc.language.toUpperCase()} · v
                    {activeVersionObj?.versionNumber || 1}
                    {activeVersionObj?.label ? ` (${activeVersionObj.label})` : ''}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center p-0.5 bg-slate-200/70 rounded-md">
                    <button
                      type="button"
                      onClick={() => setPreviewMode('formatted')}
                      className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                        previewMode === 'formatted'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {copy.previewFormatted}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewMode('raw')}
                      className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                        previewMode === 'raw'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {copy.previewRaw}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={openManualEditor}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      editMode === 'manual'
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>{copy.versions.editSaveBtn}</span>
                  </button>

                  <button
                    type="button"
                    onClick={openAiRevision}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      editMode === 'ai'
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <GitBranch className="w-3.5 h-3.5" />
                    <span>{copy.versions.aiReviseBtn}</span>
                  </button>

                  <button
                    type="button"
                    disabled={downloadingPdf}
                    onClick={() =>
                      void handleDownloadAtsPdf(activeDoc, activeVersionObj)
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-700 rounded-md hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>
                      {downloadingPdf
                        ? copy.downloadingPdf
                        : `${copy.downloadPdfBtn} (v${activeVersionObj?.versionNumber || 1})`}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCopy(activeDoc)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
                  >
                    {copiedId === activeDoc.id ? (
                      <Check className="w-3.5 h-3.5 text-teal-700" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {copiedId === activeDoc.id ? copy.copied : copy.copyBtn}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>{copy.printBtn}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteDocument(activeDoc.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 bg-white border border-slate-300 rounded-md hover:bg-red-50 whitespace-nowrap shrink-0"
                    aria-label={copy.deleteBtn}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {pdfError && (
                <div className="px-6 py-2.5 bg-red-50 border-b border-red-200 text-xs text-red-800 no-print">
                  {pdfError}
                </div>
              )}

              {versionNotice && (
                <div className="px-6 py-2.5 bg-teal-50 border-b border-teal-200 text-xs text-teal-900 no-print">
                  {versionNotice}
                </div>
              )}

              {/* Inline AI Revision Panel */}
              {editMode === 'ai' && (
                <form
                  onSubmit={handleCreateAiRevision}
                  className="px-6 py-4 bg-slate-50 border-b border-slate-200 space-y-3 no-print"
                >
                  <div className="text-xs font-semibold text-slate-800">
                    {copy.versions.revisionPromptLabel}
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      type="text"
                      value={revisionPrompt}
                      onChange={(e) => setRevisionPrompt(e.target.value)}
                      placeholder={copy.versions.revisionPromptPlaceholder}
                      className="flex-1 px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
                    />
                    <input
                      type="text"
                      value={revisionCompany}
                      onChange={(e) => setRevisionCompany(e.target.value)}
                      placeholder={copy.targetCompanyLabel}
                      className="sm:w-48 px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="submit"
                      disabled={
                        creatingRevision ||
                        (!revisionPrompt.trim() && !revisionCompany.trim())
                      }
                      className="px-4 py-1.5 text-xs font-semibold text-white bg-teal-700 rounded-md hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap"
                    >
                      {creatingRevision
                        ? copy.versions.creatingAiVersion
                        : copy.versions.createAiVersionBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditMode('none')}
                      className="px-3 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
                    >
                      {copy.versions.cancelBtn}
                    </button>
                  </div>
                </form>
              )}

              {/* Inline Manual Editor / Save as New Version */}
              {editMode === 'manual' ? (
                <div className="p-6 space-y-3 no-print">
                  <input
                    type="text"
                    value={versionLabel}
                    onChange={(e) => setVersionLabel(e.target.value)}
                    placeholder={copy.versions.versionLabelInput}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
                  />
                  <textarea
                    rows={15}
                    value={draftContent}
                    onChange={(e) => setDraftContent(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm font-mono leading-relaxed border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={!draftContent.trim()}
                      onClick={() => handleSaveManualVersion(true)}
                      className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 rounded-md hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap"
                    >
                      {copy.versions.saveAsNewBtn}
                    </button>
                    <button
                      type="button"
                      disabled={!draftContent.trim()}
                      onClick={() => handleSaveManualVersion(false)}
                      className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
                    >
                      {copy.versions.updateCurrentBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditMode('none')}
                      className="px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap"
                    >
                      {copy.versions.cancelBtn}
                    </button>
                  </div>
                </div>
              ) : previewMode === 'formatted' ? (
                <AtsFormattedDocument content={activeContent} />
              ) : (
                <pre className="p-6 sm:p-8 text-sm leading-relaxed text-slate-900 whitespace-pre-wrap font-mono">
                  {activeContent}
                </pre>
              )}

              {/* Version History Section */}
              <div className="px-6 py-4 border-t border-slate-200 bg-slate-50/50 space-y-3 no-print">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                    <History className="w-3.5 h-3.5 text-slate-500" />
                    <span>{copy.versions.historyTitle}</span>
                  </div>
                  <span className="text-xs text-slate-500 font-mono tabular-nums">
                    {activeVersions.length} {copy.versions.versionsCountLabel}
                  </span>
                </div>

                <div className="divide-y divide-slate-200/80 max-h-56 overflow-y-auto">
                  {activeVersions.map((ver) => {
                    const isCurrent = ver.id === activeVersionId;
                    return (
                      <div
                        key={ver.id}
                        className="py-2.5 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0 flex flex-wrap items-center gap-2 text-slate-600">
                          <span className="font-mono tabular-nums font-semibold text-slate-900">
                            v{ver.versionNumber}
                          </span>
                          {ver.label && ver.label !== `v${ver.versionNumber}` && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="truncate max-w-[220px] text-slate-800 font-medium">
                                {ver.label}
                              </span>
                            </>
                          )}
                          {ver.targetCompany && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{ver.targetCompany}</span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums text-slate-500">
                            {new Date(ver.createdAt).toLocaleString([], {
                              dateStyle: 'short',
                              timeStyle: 'short',
                            })}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={downloadingPdf}
                            onClick={() =>
                              void handleDownloadAtsPdf(activeDoc, ver)
                            }
                            className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded hover:bg-teal-100 disabled:opacity-50 whitespace-nowrap"
                          >
                            <Download className="w-3 h-3" />
                            <span>{copy.versions.downloadVersionBtn}</span>
                          </button>

                          {isCurrent ? (
                            <span className="text-xs font-semibold text-teal-800 whitespace-nowrap">
                              {copy.versions.activeLabel}
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleRevertToVersion(ver)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50 whitespace-nowrap"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>{copy.versions.revertBtn}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="px-6 py-3 border-t border-slate-100 bg-slate-50/70 text-xs text-slate-500 no-print">
                {copy.atsReadyNote}
              </div>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-lg p-12 text-center space-y-2">
              <FileText className="w-8 h-8 text-slate-400 mx-auto" />
              <h3 className="text-base font-semibold text-slate-900">
                {copy.emptyTitle}
              </h3>
              <p className="text-sm text-slate-500 max-w-md mx-auto">
                {copy.emptyDesc}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
