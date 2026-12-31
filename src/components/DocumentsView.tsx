import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Copy,
  Check,
  Printer,
  Trash2,
  FileText,
  Download,
  Edit3,
  GitBranch,
  History,
  RotateCcw,
  Target,
  PenSquare,
  Columns2,
  Search,
  X,
} from 'lucide-react';
import type {
  CandidateProfile,
  DocLanguage,
  DocumentVersion,
  GeneratedDocument,
  JobListing,
  LinkedInPostDraft,
  UiLanguage,
} from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';
import { apiFetch, apiJson } from '../lib/apiClient.ts';
import { computeLineDiff } from '../lib/textDiff.ts';
import { recordDailyActivity } from '../lib/activityStreak.ts';
import { computeAtsKeywordMatch, type AtsTemplateId } from '../lib/atsMatch.ts';
import { downloadDocumentAsDocx } from '../lib/cvDocxExport.ts';
import {
  applyDeterministicProfileAtsFix,
  findProfileEvidenceForMissingKeywords,
} from '../lib/atsProfileFix.ts';
import {
  CvVersionDiffViewer,
  CvVersionHistoryPanel,
} from './CvVersionHistoryPanel.tsx';
import { CvAtsMatchPanel, type AtsFixDeltaReport } from './CvAtsMatchPanel.tsx';
import { LinkedInOptimizerCard } from './LinkedInOptimizerCard.tsx';
import { LinkedInPostGeneratorCard } from './LinkedInPostGeneratorCard.tsx';

const PDF_TEMPLATE_STORAGE_KEY = 'baku_career_pdf_template_v1';

interface DocumentsViewProps {
  uiLang: UiLanguage;
  profile: CandidateProfile;
  documents: GeneratedDocument[];
  savedJobs?: JobListing[];
  selectedDocId: string | null;
  prefillRole?: string;
  prefillCompany?: string;
  prefillJobDesc?: string;
  initialSubTab?: 'create' | 'ats' | 'history' | 'linkedin';
  onSelectDoc: (id: string | null) => void;
  onDocumentCreated: (doc: GeneratedDocument) => void;
  onUpdateDocument: (doc: GeneratedDocument) => void;
  onDeleteDocument: (id: string) => void;
  linkedinPosts?: LinkedInPostDraft[];
  onChangeLinkedinPosts?: (posts: LinkedInPostDraft[]) => void;
  isSignedIn?: boolean;
  onGoogleSignIn?: () => void;
  onOpenApplicationKitForJob?: (job: JobListing) => void;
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
        <strong key={idx} className="font-semibold text-slate-900 dark:text-slate-100">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part.replace(/\*/g, '')}</React.Fragment>;
  });
}

function AtsFormattedDocument({
  content,
  template = 'classic',
  className = '',
}: {
  content: string;
  template?: AtsTemplateId;
  className?: string;
}) {
  const lines = stripOuterCodeFences(content).split(/\r?\n/);
  const isModern = template === 'modern';
  const isExecutive = template === 'executive';

  const containerPadding = isExecutive
    ? 'p-8 sm:p-12 space-y-2'
    : 'p-6 sm:p-10 space-y-1.5';

  return (
    <div
      data-pdf-template={template}
      className={`${containerPadding} text-slate-800 dark:text-slate-200 max-w-3xl mx-auto ${className}`}
    >
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();

        if (!line) {
          return <div key={idx} className="h-2" />;
        }

        if (/^---+$/.test(line) || /^\*\*\*+$/.test(line)) {
          return (
            <hr
              key={idx}
              className={`my-3 ${
                isModern
                  ? 'border-teal-200 dark:border-teal-800'
                  : 'border-slate-200 dark:border-slate-700'
              }`}
            />
          );
        }

        if (line.startsWith('# ')) {
          if (isModern) {
            return (
              <div key={idx} className="pb-1">
                <div
                  aria-hidden="true"
                  className="h-1 w-10 bg-teal-700 dark:bg-teal-400 mb-2.5"
                />
                <h1 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
                  {renderInlineMarkdown(line.slice(2))}
                </h1>
              </div>
            );
          }

          if (isExecutive) {
            return (
              <div key={idx} className="text-center pb-2">
                <h1 className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-wider text-slate-950 dark:text-white">
                  {renderInlineMarkdown(line.slice(2))}
                </h1>
                <div
                  aria-hidden="true"
                  className="mx-auto mt-2.5 w-1/2 border-b border-slate-800 dark:border-slate-200"
                />
              </div>
            );
          }

          return (
            <h1
              key={idx}
              className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white pb-1"
            >
              {renderInlineMarkdown(line.slice(2))}
            </h1>
          );
        }

        if (line.startsWith('## ')) {
          return (
            <h2
              key={idx}
              className={`text-xs font-bold uppercase tracking-wider pb-1 pt-4 mb-2 ${
                isModern
                  ? 'text-teal-800 dark:text-teal-300 border-b border-teal-700/70 dark:border-teal-500/70'
                  : isExecutive
                  ? 'text-slate-950 dark:text-white border-b-2 border-double border-slate-800 dark:border-slate-300'
                  : 'text-slate-900 dark:text-slate-100 border-b border-slate-300 dark:border-slate-700'
              }`}
            >
              {renderInlineMarkdown(line.slice(3))}
            </h2>
          );
        }

        if (line.startsWith('### ') || line.startsWith('#### ')) {
          return (
            <h3
              key={idx}
              className={`text-sm font-semibold pt-2 ${
                isModern
                  ? 'text-slate-950 dark:text-white'
                  : 'text-slate-900 dark:text-slate-100'
              }`}
            >
              {renderInlineMarkdown(line.replace(/^#{3,4}\s+/, ''))}
            </h3>
          );
        }

        if (/^[-*•]\s+/.test(line)) {
          return (
            <div
              key={idx}
              className="cv-bullet-row flex items-start gap-2.5 pl-2 text-sm leading-relaxed text-slate-800 dark:text-slate-200"
            >
              <span
                aria-hidden="true"
                className={`mt-0.5 ${
                  isModern
                    ? 'text-teal-700 dark:text-teal-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                •
              </span>
              <span>{renderInlineMarkdown(line.replace(/^[-*•]\s+/, ''))}</span>
            </div>
          );
        }

        return (
          <p key={idx} className="text-sm leading-relaxed text-slate-800 dark:text-slate-200">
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
  savedJobs = [],
  selectedDocId,
  prefillRole,
  prefillCompany,
  prefillJobDesc,
  initialSubTab,
  onSelectDoc,
  onDocumentCreated,
  onUpdateDocument,
  onDeleteDocument,
  linkedinPosts = [],
  onChangeLinkedinPosts = () => {},
  isSignedIn = false,
  onGoogleSignIn = () => {},
  onOpenApplicationKitForJob,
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
  const [downloadingDocx, setDownloadingDocx] = useState(false);
  const [downloadingDocId, setDownloadingDocId] = useState<string | null>(null);
  const [splitLiveEditor, setSplitLiveEditor] = useState(true);
  const [docTypeFilter, setDocTypeFilter] = useState<'all' | 'cv' | 'cover_letter'>('all');
  const [docSearchQuery, setDocSearchQuery] = useState('');
  const [renamingDocId, setRenamingDocId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [pdfError, setPdfError] = useState('');
  const [pdfSuccessNotice, setPdfSuccessNotice] = useState('');
  const [previewMode, setPreviewMode] = useState<'formatted' | 'raw' | 'diff'>(
    'formatted'
  );
  const [pdfTemplate, setPdfTemplate] = useState<AtsTemplateId>(() => {
    try {
      const saved = window.localStorage.getItem(PDF_TEMPLATE_STORAGE_KEY);
      if (saved === 'modern' || saved === 'executive' || saved === 'classic') {
        return saved;
      }
    } catch {
      // Ignore storage failures
    }
    return 'classic';
  });
  const [studioSubTab, setStudioSubTab] = useState<'create' | 'ats' | 'history' | 'linkedin'>(
    initialSubTab || 'create'
  );
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleSelectTemplate = (next: AtsTemplateId) => {
    setPdfTemplate(next);
    try {
      window.localStorage.setItem(PDF_TEMPLATE_STORAGE_KEY, next);
    } catch {
      // Ignore storage failures
    }
  };

  // Version management & history comparison states
  const [editMode, setEditMode] = useState<'none' | 'manual' | 'ai'>('none');
  const [draftContent, setDraftContent] = useState('');
  const [versionLabel, setVersionLabel] = useState('');
  const [revisionPrompt, setRevisionPrompt] = useState('');
  const [revisionCompany, setRevisionCompany] = useState('');
  const [creatingRevision, setCreatingRevision] = useState(false);
  const [versionNotice, setVersionNotice] = useState('');
  const [previewVersionId, setPreviewVersionId] = useState<string | null>(null);
  const [diffFromVersionId, setDiffFromVersionId] = useState<string>('');
  const [diffToVersionId, setDiffToVersionId] = useState<string>('');
  const [atsFixing, setAtsFixing] = useState(false);
  const [lastAtsFixReport, setLastAtsFixReport] = useState<AtsFixDeltaReport | null>(null);
  const previewCardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (prefillRole) setTargetRole(prefillRole);
    if (prefillCompany) setTargetCompany(prefillCompany);
    if (prefillJobDesc) setJobDescription(prefillJobDesc);
    if (initialSubTab) {
      setStudioSubTab(initialSubTab);
    } else if (prefillCompany || prefillJobDesc) {
      setStudioSubTab('ats');
    }
  }, [prefillRole, prefillCompany, prefillJobDesc, initialSubTab]);

  const activeDoc =
    documents.find((d) => d.id === selectedDocId) || documents[0] || null;

  const activeVersions = useMemo(
    () => (activeDoc ? getNormalizedVersions(activeDoc) : []),
    [activeDoc]
  );
  const activeVersionId =
    activeDoc?.activeVersionId || activeVersions[0]?.id || '';
  const activeVersionObj =
    activeVersions.find((v) => v.id === activeVersionId) || activeVersions[0];
  const activeContent = activeVersionObj?.content || activeDoc?.content || '';

  const previewVersionObj = useMemo(() => {
    if (!previewVersionId) return null;
    return activeVersions.find((v) => v.id === previewVersionId) || null;
  }, [activeVersions, previewVersionId]);

  const displayedVersionObj = previewVersionObj || activeVersionObj;
  const displayedContent = displayedVersionObj?.content || activeContent;
  const isViewingSnapshot = Boolean(
    previewVersionObj &&
      activeVersionObj &&
      previewVersionObj.id !== activeVersionObj.id
  );

  useEffect(() => {
    setEditMode('none');
    setVersionNotice('');
    setPdfError('');
    setPdfSuccessNotice('');
    setPreviewVersionId(null);
    setLastAtsFixReport(null);
    setPreviewMode((prev) => (prev === 'diff' ? 'formatted' : prev));
  }, [activeDoc?.id]);

  // Keep default diff endpoints valid when document or version list changes
  useEffect(() => {
    if (activeVersions.length === 0) {
      setDiffFromVersionId('');
      setDiffToVersionId('');
      return;
    }
    const hasFrom = activeVersions.some((v) => v.id === diffFromVersionId);
    const hasTo = activeVersions.some((v) => v.id === diffToVersionId);
    if (!hasFrom || !hasTo) {
      const latest = activeVersions[0];
      const prev = activeVersions[1] || activeVersions[0];
      setDiffFromVersionId(prev.id);
      setDiffToVersionId(latest.id);
    }
  }, [activeVersions, diffFromVersionId, diffToVersionId]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (generating || !targetRole.trim()) return;
    setGenerating(true);
    setError('');
    try {
      const data = await apiJson<{
        document?: GeneratedDocument;
        error?: string;
      }>('/api/cv/generate', {
        method: 'POST',
        uiLang,
        body: {
          docType,
          language,
          profile,
          targetRole: targetRole.trim(),
          targetCompany: targetCompany.trim() || undefined,
          jobDescription: jobDescription.trim() || undefined,
        },
      });
      if (!data.document) {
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
    setPreviewVersionId(null);
    if (previewMode === 'diff') setPreviewMode('formatted');
    setEditMode(editMode === 'manual' ? 'none' : 'manual');
  };

  const openAiRevision = () => {
    if (!activeDoc) return;
    setRevisionPrompt('');
    setRevisionCompany(activeDoc.targetCompany || '');
    setVersionNotice('');
    setPreviewVersionId(null);
    if (previewMode === 'diff') setPreviewMode('formatted');
    setEditMode(editMode === 'ai' ? 'none' : 'ai');
  };

  const handleSaveManualVersion = (asNew: boolean) => {
    if (!activeDoc || !draftContent.trim()) return;
    const baseVersions = getNormalizedVersions(activeDoc);
    const nowIso = new Date().toISOString();
    const cleanedDraft = draftContent.trim();

    if (asNew) {
      const maxNum = baseVersions.reduce(
        (max, v) => Math.max(max, v.versionNumber),
        0
      );
      const nextNum = maxNum + 1;
      const newVerId = `${activeDoc.id}_v${nextNum}_${Date.now()}`;
      const diff = computeLineDiff(activeContent, cleanedDraft);
      const newVersion: DocumentVersion = {
        id: newVerId,
        versionNumber: nextNum,
        label: versionLabel.trim() || `v${nextNum}`,
        content: cleanedDraft,
        targetRole: activeDoc.targetRole,
        targetCompany: activeDoc.targetCompany,
        language: activeDoc.language,
        createdAt: nowIso,
        source: 'manual',
        linesAdded: diff.linesAdded,
        linesRemoved: diff.linesRemoved,
        changedSections: diff.changedSections,
      };
      onUpdateDocument({
        ...activeDoc,
        content: newVersion.content,
        activeVersionId: newVerId,
        versions: [newVersion, ...baseVersions],
      });
      setDiffFromVersionId(activeVersionId);
      setDiffToVersionId(newVerId);
      setVersionNotice(copy.versions.savedVersionNotice);
    } else {
      const currentIdx = baseVersions.findIndex((v) => v.id === activeVersionId);
      const predecessor =
        currentIdx >= 0 ? baseVersions[currentIdx + 1] : undefined;
      const diff = predecessor
        ? computeLineDiff(predecessor.content, cleanedDraft)
        : null;

      const updatedVersions = baseVersions.map((v) =>
        v.id === activeVersionId
          ? {
              ...v,
              content: cleanedDraft,
              label: versionLabel.trim() || v.label,
              updatedAt: nowIso,
              ...(diff
                ? {
                    linesAdded: diff.linesAdded,
                    linesRemoved: diff.linesRemoved,
                    changedSections: diff.changedSections,
                  }
                : {}),
            }
          : v
      );
      onUpdateDocument({
        ...activeDoc,
        content: cleanedDraft,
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
      const data = await apiJson<{
        document?: GeneratedDocument;
        error?: string;
      }>('/api/cv/generate', {
        method: 'POST',
        uiLang,
        body: {
          docType: activeDoc.type,
          language: activeDoc.language,
          profile,
          targetRole: activeDoc.targetRole,
          targetCompany: revisionCompany.trim() || activeDoc.targetCompany,
          baseContent: activeContent,
          revisionNote: revisionPrompt.trim() || undefined,
        },
      });
      if (!data.document) {
        throw new Error(data.error || 'Failed to create revision');
      }

      const baseVersions = getNormalizedVersions(activeDoc);
      const maxNum = baseVersions.reduce(
        (max, v) => Math.max(max, v.versionNumber),
        0
      );
      const nextNum = maxNum + 1;
      const newVerId = `${activeDoc.id}_v${nextNum}_${Date.now()}`;
      const diff = computeLineDiff(activeContent, data.document.content);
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
        source: 'ai_revision',
        linesAdded: diff.linesAdded,
        linesRemoved: diff.linesRemoved,
        changedSections: diff.changedSections,
      };

      onUpdateDocument({
        ...activeDoc,
        content: newVersion.content,
        targetCompany: newVersion.targetCompany,
        activeVersionId: newVerId,
        versions: [newVersion, ...baseVersions],
      });
      setDiffFromVersionId(activeVersionId);
      setDiffToVersionId(newVerId);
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

  const handleOneClickAtsFix = async (
    missingKeywords: string[],
    job: JobListing | null,
    customText: string
  ) => {
    if (!activeDoc || atsFixing) return;
    setAtsFixing(true);
    try {
      const beforeResult = computeAtsKeywordMatch({
        documentContent: activeContent,
        job,
        customJobText: customText,
      });
      const evidence = findProfileEvidenceForMissingKeywords(
        missingKeywords,
        profile
      );

      if (evidence.groundedKeywords.length === 0) {
        setLastAtsFixReport({
          beforeScore: beforeResult.score,
          afterScore: beforeResult.score,
          appliedKeywords: [],
          unverifiedCount: evidence.unverifiedKeywords.length,
        });
        return;
      }

      let updatedContent = '';
      let usedAi = false;

      if (isSignedIn) {
        try {
          const evidenceSummary = [
            `Grounded keywords allowed to weave in: ${evidence.groundedKeywords.join(', ')}`,
            evidence.matchedSkills.length > 0
              ? `Verified profile skills: ${evidence.matchedSkills.join(', ')}`
              : '',
            evidence.matchedHighlights.length > 0
              ? `Verified profile highlights: ${evidence.matchedHighlights.join(' | ')}`
              : '',
            evidence.unverifiedKeywords.length > 0
              ? `DO NOT ADD OR INVENT these unverified terms: ${evidence.unverifiedKeywords.join(', ')}`
              : '',
          ]
            .filter(Boolean)
            .join('\n');

          const data = await apiJson<{ document?: GeneratedDocument }>(
            '/api/cv/generate',
            {
              method: 'POST',
              uiLang,
              body: {
                docType: activeDoc.type,
                language: activeDoc.language,
                profile,
                targetRole: job?.title || activeDoc.targetRole,
                targetCompany: job?.company || activeDoc.targetCompany,
                baseContent: activeContent,
                revisionNote: `Perform a targeted ATS keyword upgrade using ONLY verified candidate facts below.\n${evidenceSummary}`,
              },
            }
          );
          if (data.document?.content?.trim()) {
            updatedContent = data.document.content.trim();
            usedAi = true;
          }
        } catch {
          // Fall back cleanly to deterministic profile-grounded updater
        }
      }

      if (!updatedContent) {
        const det = applyDeterministicProfileAtsFix(
          activeContent,
          missingKeywords,
          profile,
          activeDoc.language
        );
        updatedContent = det.updatedContent;
      }

      const afterResult = computeAtsKeywordMatch({
        documentContent: updatedContent,
        job,
        customJobText: customText,
      });

      const baseVersions = getNormalizedVersions(activeDoc);
      const maxNum = baseVersions.reduce(
        (max, v) => Math.max(max, v.versionNumber),
        0
      );
      const nextNum = maxNum + 1;
      const newVerId = `${activeDoc.id}_v${nextNum}_${Date.now()}`;
      const diff = computeLineDiff(activeContent, updatedContent);
      const newVersion: DocumentVersion = {
        id: newVerId,
        versionNumber: nextNum,
        label: `ATS Fix (${beforeResult.score}% → ${afterResult.score}%)`,
        content: updatedContent,
        targetRole: activeDoc.targetRole,
        targetCompany: job?.company || activeDoc.targetCompany,
        language: activeDoc.language,
        createdAt: new Date().toISOString(),
        source: usedAi ? 'ai_revision' : 'manual',
        linesAdded: diff.linesAdded,
        linesRemoved: diff.linesRemoved,
        changedSections: diff.changedSections,
      };

      onUpdateDocument({
        ...activeDoc,
        content: updatedContent,
        targetCompany: job?.company || activeDoc.targetCompany,
        activeVersionId: newVerId,
        versions: [newVersion, ...baseVersions],
      });
      setPreviewVersionId(null);
      setDiffFromVersionId(activeVersionId);
      setDiffToVersionId(newVerId);
      setLastAtsFixReport({
        beforeScore: beforeResult.score,
        afterScore: afterResult.score,
        appliedKeywords: evidence.groundedKeywords,
        unverifiedCount: evidence.unverifiedKeywords.length,
      });
    } finally {
      setAtsFixing(false);
    }
  };

  const handleRestoreVersion = (ver: DocumentVersion) => {
    if (!activeDoc) return;
    let baseVersions = getNormalizedVersions(activeDoc);

    // Preserve unsaved active text if it differs from all tracked versions
    const matchesAny = baseVersions.some(
      (v) => v.content.trim() === activeContent.trim()
    );
    if (!matchesAny && activeContent.trim()) {
      const snapNum =
        baseVersions.reduce((max, v) => Math.max(max, v.versionNumber), 0) + 1;
      baseVersions = [
        {
          id: `${activeDoc.id}_v${snapNum}_${Date.now()}`,
          versionNumber: snapNum,
          label: `v${snapNum}`,
          content: activeContent,
          targetRole: activeDoc.targetRole,
          targetCompany: activeDoc.targetCompany,
          language: activeDoc.language,
          createdAt: new Date().toISOString(),
          source: 'manual',
        },
        ...baseVersions,
      ];
    }

    const nextNum =
      baseVersions.reduce((max, v) => Math.max(max, v.versionNumber), 0) + 1;
    const restoredId = `${activeDoc.id}_v${nextNum}_${Date.now()}`;
    const diff = computeLineDiff(activeContent, ver.content);

    const restoredVersion: DocumentVersion = {
      id: restoredId,
      versionNumber: nextNum,
      label: ver.label && ver.label !== `v${ver.versionNumber}` ? ver.label : undefined,
      content: ver.content,
      targetRole: ver.targetRole,
      targetCompany: ver.targetCompany,
      language: ver.language,
      createdAt: new Date().toISOString(),
      source: 'restore',
      restoredFromVersion: ver.versionNumber,
      linesAdded: diff.linesAdded,
      linesRemoved: diff.linesRemoved,
      changedSections: diff.changedSections,
    };

    onUpdateDocument({
      ...activeDoc,
      content: ver.content,
      targetRole: ver.targetRole,
      targetCompany: ver.targetCompany,
      language: ver.language,
      activeVersionId: restoredId,
      versions: [restoredVersion, ...baseVersions],
    });
    setPreviewVersionId(null);
    setEditMode('none');
    if (previewMode === 'diff') setPreviewMode('formatted');
    setDiffFromVersionId(activeVersionId);
    setDiffToVersionId(restoredId);
    setVersionNotice(
      `${copy.versions.revertedNotice} (v${ver.versionNumber} → v${nextNum})`
    );
  };

  const handlePreviewVersion = (ver: DocumentVersion) => {
    setEditMode('none');
    if (previewMode === 'diff') {
      setPreviewMode('formatted');
    }
    if (ver.id === activeVersionId || previewVersionId === ver.id) {
      setPreviewVersionId(null);
    } else {
      setPreviewVersionId(ver.id);
    }
    previewCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const handleCompareVersion = (
    ver: DocumentVersion,
    previousVer?: DocumentVersion
  ) => {
    setEditMode('none');
    setPreviewVersionId(null);
    if (previousVer) {
      setDiffFromVersionId(previousVer.id);
      setDiffToVersionId(ver.id);
    } else {
      setDiffFromVersionId(ver.id);
      setDiffToVersionId(activeVersionId || activeVersions[0]?.id || ver.id);
    }
    setPreviewMode('diff');
    previewCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const handleCompareWithCurrent = (olderVer: DocumentVersion) => {
    setEditMode('none');
    setPreviewVersionId(null);
    const currentId = activeVersionId || activeVersions[0]?.id || olderVer.id;
    setDiffFromVersionId(olderVer.id);
    setDiffToVersionId(currentId);
    setPreviewMode('diff');
    previewCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const handleCompareLatest = () => {
    if (activeVersions.length < 2) return;
    setEditMode('none');
    setPreviewVersionId(null);
    setDiffFromVersionId(activeVersions[1].id);
    setDiffToVersionId(activeVersions[0].id);
    setPreviewMode('diff');
    previewCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const handlePrintFormattedPdf = (
    doc: GeneratedDocument,
    version?: DocumentVersion
  ) => {
    recordDailyActivity('document');
    const previousTitle = document.title;
    const prefix = doc.type === 'cover_letter' ? 'Cover_Letter' : 'ATS_CV';
    const rawName = [
      profile.fullName || '',
      version?.targetRole || doc.targetRole || prefix,
      version?.versionNumber ? `v${version.versionNumber}` : '',
    ]
      .filter(Boolean)
      .join('_')
      .replace(/[^a-zA-Z0-9\u0400-\u04FFəğışçöüƏĞİŞÇÖÜ_-]+/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_|_$/g, '');

    if (rawName) {
      document.title = rawName;
    }

    const restoreTitle = () => {
      document.title = previousTitle;
      window.removeEventListener('afterprint', restoreTitle);
    };
    window.addEventListener('afterprint', restoreTitle);
    window.print();
    window.setTimeout(restoreTitle, 2000);
  };

  const handleCopy = async (doc: GeneratedDocument) => {
    await navigator.clipboard.writeText(displayedContent || doc.content);
    recordDailyActivity('document');
    setCopiedId(doc.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleDownloadAtsPdf = async (
    doc: GeneratedDocument,
    version?: DocumentVersion
  ) => {
    if (downloadingPdf) return;
    const docVersions = getNormalizedVersions(doc);
    const resolvedActiveId = doc.activeVersionId || docVersions[0]?.id;
    const resolvedDocActiveVer =
      docVersions.find((v) => v.id === resolvedActiveId) || docVersions[0];
    const selectedVersion = version || resolvedDocActiveVer;
    const exportContent = selectedVersion?.content || doc.content;
    const exportRole = selectedVersion?.targetRole || doc.targetRole;
    const exportCompany = selectedVersion?.targetCompany || doc.targetCompany;
    const exportVersionNum = selectedVersion?.versionNumber;

    setDownloadingPdf(true);
    setDownloadingDocId(doc.id);
    setPdfError('');
    setPdfSuccessNotice('');
    try {
      const res = await apiFetch('/api/cv/pdf', {
        method: 'POST',
        uiLang,
        body: {
          content: exportContent,
          title: exportVersionNum
            ? `${doc.title} (v${exportVersionNum})`
            : doc.title,
          targetRole: exportRole,
          targetCompany: exportCompany,
          versionNumber: exportVersionNum,
          docType: doc.type,
          fullName: profile.fullName,
          template: pdfTemplate,
        },
      });
      const blob = await res.blob();
      const headerName = res.headers.get('X-Pdf-Filename');
      const fallbackVer = exportVersionNum ? `_v${exportVersionNum}` : '';
      const fallbackPrefix = doc.type === 'cover_letter' ? 'Cover_Letter' : 'ATS_CV';
      const fallbackName = `${(exportRole || fallbackPrefix).replace(/[^a-zA-Z0-9_-]+/g, '_')}${fallbackVer}.pdf`;
      const filename = headerName || fallbackName;

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      setPdfSuccessNotice(`${copy.pdfExportedNotice}: ${filename}`);
      recordDailyActivity('document');
    } catch (err) {
      setPdfError(
        err instanceof Error ? err.message : 'Failed to download PDF'
      );
    } finally {
      setDownloadingPdf(false);
      setDownloadingDocId(null);
    }
  };

  const handleDownloadDocx = async (
    doc: GeneratedDocument,
    version?: DocumentVersion
  ) => {
    const docVersions = getNormalizedVersions(doc);
    const resolvedActiveId = doc.activeVersionId || docVersions[0]?.id;
    const resolvedDocActiveVer =
      docVersions.find((v) => v.id === resolvedActiveId) || docVersions[0];
    const selectedVersion = version || resolvedDocActiveVer;
    const exportContent = selectedVersion?.content || doc.content;
    const exportRole = selectedVersion?.targetRole || doc.targetRole;
    const exportVersionNum = selectedVersion?.versionNumber;

    setDownloadingDocx(true);
    setPdfError('');
    setPdfSuccessNotice('');
    try {
      const filename = await downloadDocumentAsDocx({
        content: exportContent,
        title: exportVersionNum ? `${doc.title} (v${exportVersionNum})` : doc.title,
        targetRole: exportRole,
        versionNumber: exportVersionNum,
        docType: doc.type,
        template: pdfTemplate,
      });
      setPdfSuccessNotice(`DOCX: ${filename}`);
      recordDailyActivity('document');
    } catch (err) {
      setPdfError(
        err instanceof Error ? err.message : 'Failed to export DOCX'
      );
    } finally {
      setDownloadingDocx(false);
    }
  };

  const handleDuplicateDocument = (
    doc: GeneratedDocument,
    activeVersion?: DocumentVersion | null
  ) => {
    const nowIso = new Date().toISOString();
    const newId = `doc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const copySuffix =
      uiLang === 'az' ? '(Nüsxə)' : uiLang === 'ru' ? '(Копия)' : '(Copy)';
    const sourceContent = activeVersion?.content ?? doc.content;
    const clonedVersion: DocumentVersion = {
      id: `ver_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      versionNumber: 1,
      label: copySuffix.replace(/[()]/g, ''),
      content: sourceContent,
      targetRole: activeVersion?.targetRole || doc.targetRole,
      targetCompany: activeVersion?.targetCompany || doc.targetCompany,
      language: activeVersion?.language || doc.language,
      createdAt: nowIso,
      source: 'manual',
    };
    const cloned: GeneratedDocument = {
      ...doc,
      id: newId,
      title: `${doc.title} ${copySuffix}`.slice(0, 120),
      content: sourceContent,
      createdAt: nowIso,
      versions: [clonedVersion],
    };
    onDocumentCreated(cloned);
    onSelectDoc(newId);
    recordDailyActivity('document');
    setPdfSuccessNotice(
      uiLang === 'az'
        ? `Nüsxə yaradıldı: ${cloned.title}`
        : uiLang === 'ru'
        ? `Создана копия: ${cloned.title}`
        : `Duplicated: ${cloned.title}`
    );
    setTimeout(() => setPdfSuccessNotice(''), 3000);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6 print:max-w-none print:p-0 print:m-0 print:space-y-0">
      <div className="pb-4 border-b border-slate-200 dark:border-slate-800 space-y-4 no-print">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
            {copy.pageTitle}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{copy.pageSubtitle}</p>
        </div>

        <div
          role="tablist"
          aria-label={copy.pageTitle}
          className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md overflow-x-auto max-w-full"
        >
          <button
            id="documents-subtab-create"
            type="button"
            role="tab"
            aria-selected={studioSubTab === 'create'}
            onClick={() => setStudioSubTab('create')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 ${
              studioSubTab === 'create'
                ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>{copy.subTabs.create}</span>
            <span className="font-mono tabular-nums text-slate-400 dark:text-slate-500">
              {documents.length}
            </span>
          </button>

          <button
            id="documents-subtab-ats"
            type="button"
            role="tab"
            aria-selected={studioSubTab === 'ats'}
            onClick={() => setStudioSubTab('ats')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 ${
              studioSubTab === 'ats'
                ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Target className="w-3.5 h-3.5" />
            <span>{copy.subTabs.ats}</span>
          </button>

          <button
            id="documents-subtab-history"
            type="button"
            role="tab"
            aria-selected={studioSubTab === 'history'}
            onClick={() => setStudioSubTab('history')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 ${
              studioSubTab === 'history'
                ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>{copy.subTabs.history}</span>
            {activeDoc && (
              <span className="font-mono tabular-nums text-slate-400 dark:text-slate-500">
                {activeVersions.length}
              </span>
            )}
          </button>

          <button
            id="documents-subtab-linkedin"
            type="button"
            role="tab"
            aria-selected={studioSubTab === 'linkedin'}
            onClick={() => setStudioSubTab('linkedin')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded transition-colors whitespace-nowrap shrink-0 ${
              studioSubTab === 'linkedin'
                ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <PenSquare className="w-3.5 h-3.5" />
            <span>LinkedIn</span>
          </button>
        </div>
      </div>

      {/* Document selector strip shared by ATS Match and History tabs */}
      {studioSubTab !== 'create' && documents.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 no-print">
          {documents.map((doc) => {
            const isSelected = activeDoc?.id === doc.id;
            const docVerCount = getNormalizedVersions(doc).length;
            return (
              <button
                key={doc.id}
                type="button"
                onClick={() => {
                  onSelectDoc(doc.id);
                  setPreviewVersionId(null);
                }}
                className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs rounded-md border transition-colors whitespace-nowrap max-w-full ${
                  isSelected
                    ? 'bg-teal-50 dark:bg-teal-950/60 border-teal-300 dark:border-teal-700 text-teal-900 dark:text-teal-200 font-semibold'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <span className="truncate max-w-[200px]">{doc.title}</span>
                <span className="font-mono tabular-nums text-slate-400 dark:text-slate-500">
                  {doc.language.toUpperCase()} · v{docVerCount}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* SUB-TAB 2: ATS Match */}
      {studioSubTab === 'ats' && (
        <div
          id="documents-panel-ats"
          role="tabpanel"
          aria-labelledby="documents-subtab-ats"
          className="no-print"
        >
          {activeDoc ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
              <CvAtsMatchPanel
                uiLang={uiLang}
                documentContent={displayedContent}
                savedJobs={savedJobs}
                defaultCompany={
                  displayedVersionObj?.targetCompany || activeDoc.targetCompany
                }
                initialCustomText={jobDescription}
                fixing={atsFixing}
                lastFixReport={lastAtsFixReport}
                onOneClickAtsFix={(missing, job, custom) =>
                  void handleOneClickAtsFix(missing, job, custom)
                }
                onLaunchApplicationKit={onOpenApplicationKitForJob}
                onTailorMissingKeywords={(missingKeywords, company) => {
                  const kwList = missingKeywords.join(', ');
                  const prompt =
                    uiLang === 'az'
                      ? `Yalnız real təcrübəmə əsaslanaraq bu açar sözləri uyğun yerlərdə əlavə et: ${kwList}`
                      : uiLang === 'ru'
                        ? `Опираясь строго на мой реальный опыт, органично интегрируй эти ключевые слова: ${kwList}`
                        : `Based strictly on my real experience, naturally incorporate these keywords where relevant: ${kwList}`;
                  setRevisionPrompt(prompt);
                  if (company) {
                    setRevisionCompany(company);
                  }
                  setStudioSubTab('create');
                  setEditMode('ai');
                }}
              />
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-12 text-center space-y-3">
              <Target className="w-8 h-8 text-slate-400 dark:text-slate-500 mx-auto" />
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {copy.emptyTitle}
              </h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                {copy.emptyDesc}
              </p>
              <button
                type="button"
                onClick={() => setStudioSubTab('create')}
                className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 dark:bg-teal-600 rounded-md hover:bg-teal-800 dark:hover:bg-teal-500"
              >
                {copy.subTabs.create}
              </button>
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 3: Version History & Diff */}
      {studioSubTab === 'history' && (
        <div
          id="documents-panel-history"
          role="tabpanel"
          aria-labelledby="documents-subtab-history"
          className="space-y-6 no-print"
        >
          {activeDoc ? (
            <>
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                <CvVersionHistoryPanel
                  uiLang={uiLang}
                  versions={activeVersions}
                  activeVersionId={activeVersionId}
                  previewVersionId={previewVersionId}
                  compareFromVersionId={diffFromVersionId || null}
                  compareTargetVersionId={diffToVersionId || null}
                  downloadingPdf={downloadingPdf}
                  onPreviewVersion={(ver) => {
                    handlePreviewVersion(ver);
                    setStudioSubTab('create');
                  }}
                  onCompareVersion={(fromVer, toVer) => {
                    handleCompareVersion(fromVer, toVer);
                  }}
                  onCompareWithCurrent={handleCompareWithCurrent}
                  onCompareLatest={handleCompareLatest}
                  onDownloadVersionPdf={(ver) =>
                    void handleDownloadAtsPdf(activeDoc, ver)
                  }
                  onRestoreVersion={(ver) => {
                    handleRestoreVersion(ver);
                    setStudioSubTab('create');
                  }}
                />
              </div>

              {activeVersions.length > 1 && (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                  <CvVersionDiffViewer
                    uiLang={uiLang}
                    versions={activeVersions}
                    fromVersionId={diffFromVersionId}
                    toVersionId={diffToVersionId}
                    onChangeFromVersionId={setDiffFromVersionId}
                    onChangeToVersionId={setDiffToVersionId}
                  />
                </div>
              )}
            </>
          ) : (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-12 text-center space-y-3">
              <History className="w-8 h-8 text-slate-400 dark:text-slate-500 mx-auto" />
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {copy.emptyTitle}
              </h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                {copy.emptyDesc}
              </p>
              <button
                type="button"
                onClick={() => setStudioSubTab('create')}
                className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 dark:bg-teal-600 rounded-md hover:bg-teal-800 dark:hover:bg-teal-500"
              >
                {copy.subTabs.create}
              </button>
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 4: LinkedIn Posts & Profile Optimizer */}
      {studioSubTab === 'linkedin' && (
        <div
          id="documents-panel-linkedin"
          role="tabpanel"
          aria-labelledby="documents-subtab-linkedin"
          className="space-y-6 no-print"
        >
          <LinkedInPostGeneratorCard
            uiLang={uiLang}
            profile={profile}
            activeCvContent={activeContent || undefined}
            activeCvTitle={activeDoc?.title}
            linkedinPosts={linkedinPosts}
            onChangeLinkedinPosts={onChangeLinkedinPosts}
            isSignedIn={isSignedIn}
            onGoogleSignIn={onGoogleSignIn}
          />

          <LinkedInOptimizerCard
            uiLang={uiLang}
            profile={profile}
            activeCvContent={activeContent || undefined}
            isSignedIn={isSignedIn}
            onGoogleSignIn={onGoogleSignIn}
          />
        </div>
      )}

      {/* SUB-TAB 1: Create & Live Preview */}
      {studioSubTab === 'create' && (
      <div className="space-y-6">
      <div
        id="documents-panel-create"
        role="tabpanel"
        aria-labelledby="documents-subtab-create"
        className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start print:block"
      >
        {/* Left Column: Generator & Saved List */}
        <div className="lg:col-span-4 space-y-5 no-print">
          <form
            onSubmit={handleGenerate}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4"
          >
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {copy.createTitle}
            </h2>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {copy.docType}
              </label>
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md">
                <button
                  type="button"
                  onClick={() => setDocType('cv')}
                  className={`py-1.5 px-2 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                    docType === 'cv'
                      ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {copy.cvOption}
                </button>
                <button
                  type="button"
                  onClick={() => setDocType('cover_letter')}
                  className={`py-1.5 px-2 text-xs font-medium rounded transition-colors whitespace-nowrap truncate ${
                    docType === 'cover_letter'
                      ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {docType === 'cover_letter' ? copy.coverLetterOption : 'Cover Letter'}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {copy.languageLabel}
              </label>
              <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md">
                {(['az', 'ru', 'en'] as DocLanguage[]).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setLanguage(lang)}
                    className={`py-1.5 text-xs font-semibold rounded uppercase transition-colors ${
                      language === lang
                        ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {copy.targetRoleLabel}
              </label>
              <input
                type="text"
                required
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                placeholder="Product Manager"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {copy.targetCompanyLabel}
              </label>
              <input
                type="text"
                value={targetCompany}
                onChange={(e) => setTargetCompany(e.target.value)}
                placeholder="PASHA Bank / ABB / Kapital Bank"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {copy.jobDescLabel}
              </label>
              <textarea
                rows={4}
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
              />
            </div>

            {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}

            <button
              type="submit"
              disabled={generating || !targetRole.trim()}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-teal-700 dark:bg-teal-600 rounded-md hover:bg-teal-800 dark:hover:bg-teal-500 disabled:opacity-50 transition-colors"
            >
              {generating ? copy.generating : copy.generateBtn}
            </button>
          </form>

          {documents.length > 0 && (() => {
            const cvCount = documents.filter((d) => d.type === 'cv').length;
            const clCount = documents.filter((d) => d.type === 'cover_letter').length;
            const normalizedQuery = docSearchQuery.trim().toLowerCase();
            const filteredDocuments = documents.filter((doc) => {
              if (docTypeFilter !== 'all' && doc.type !== docTypeFilter) return false;
              if (!normalizedQuery) return true;
              const haystack = `${doc.title} ${doc.language} ${copy.docTypeShort[doc.type]}`.toLowerCase();
              return haystack.includes(normalizedQuery);
            });
            const filterLabels = {
              all: uiLang === 'az' ? 'Hamısı' : uiLang === 'ru' ? 'Все' : 'All',
              cv: 'CV',
              cover_letter:
                uiLang === 'az'
                  ? 'Məktub'
                  : uiLang === 'ru'
                  ? 'Письмо'
                  : 'Cover Letter',
            };
            const searchPlaceholder =
              uiLang === 'az'
                ? 'Sənəd axtar...'
                : uiLang === 'ru'
                ? 'Поиск документа...'
                : 'Search documents...';
            const emptyMatchText =
              uiLang === 'az'
                ? 'Filtrə uyğun sənəd tapılmadı.'
                : uiLang === 'ru'
                ? 'Документы по фильтру не найдены.'
                : 'No documents match your filter.';

            return (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                <div className="p-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 space-y-2.5">
                  <div className="flex items-center gap-1 p-0.5 bg-slate-200/70 dark:bg-slate-800 rounded-md">
                    {(
                      [
                        { id: 'all', count: documents.length },
                        { id: 'cv', count: cvCount },
                        { id: 'cover_letter', count: clCount },
                      ] as const
                    ).map((tab) => {
                      const active = docTypeFilter === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setDocTypeFilter(tab.id)}
                          className={`flex-1 inline-flex items-center justify-center gap-1 px-2 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm font-semibold'
                              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                          }`}
                        >
                          <span>{filterLabels[tab.id]}</span>
                          <span className="font-mono tabular-nums text-[10px] text-slate-400 dark:text-slate-500">
                            {tab.count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={docSearchQuery}
                      onChange={(e) => setDocSearchQuery(e.target.value)}
                      placeholder={searchPlaceholder}
                      aria-label={searchPlaceholder}
                      className="w-full pl-8 pr-7 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                    />
                    {docSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setDocSearchQuery('')}
                        aria-label={uiLang === 'az' ? 'Təmizlə' : uiLang === 'ru' ? 'Очистить' : 'Clear'}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {filteredDocuments.length > 0 ? (
                  <div className="divide-y divide-slate-200 dark:divide-slate-800">
                    {filteredDocuments.map((doc) => {
                      const isSelected = activeDoc?.id === doc.id;
                      const docVersions = getNormalizedVersions(doc);
                      const isExportingThis = downloadingPdf && downloadingDocId === doc.id;
                      return (
                        <div
                          key={doc.id}
                          className={`flex items-center justify-between gap-2 px-4 py-3 transition-colors ${
                            isSelected ? 'bg-slate-50 dark:bg-slate-800/70' : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              if (renamingDocId && renamingDocId !== doc.id) {
                                setRenamingDocId(null);
                              }
                              onSelectDoc(doc.id);
                            }}
                            className="min-w-0 flex-1 text-left"
                          >
                            <div
                              className={`text-sm font-semibold truncate ${
                                isSelected ? 'text-teal-800 dark:text-teal-300' : 'text-slate-900 dark:text-slate-100'
                              }`}
                            >
                              {doc.title}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                              {copy.docTypeShort[doc.type]} · {doc.language.toUpperCase()} · {docVersions.length}{' '}
                              {copy.versions.versionsCountLabel} ·{' '}
                              {new Date(doc.createdAt).toLocaleDateString()}
                            </div>
                          </button>
                          <button
                            type="button"
                            disabled={downloadingPdf}
                            onClick={() => void handleDownloadAtsPdf(doc)}
                            aria-label={`${copy.quickExportPdfAria}: ${doc.title}`}
                            title={copy.downloadPdfBtn}
                            className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-teal-700 dark:text-teal-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded hover:bg-teal-50 dark:hover:bg-teal-950/40 disabled:opacity-50 shrink-0"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>{isExportingThis ? '...' : 'PDF'}</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="px-4 py-5 text-xs text-center text-slate-500 dark:text-slate-400">
                    {emptyMatchText}
                  </p>
                )}
              </div>
            );
          })()}
        </div>

        {/* Right Column: Clean ATS-Formatted Preview, Versioning & PDF Download */}
        <div className="lg:col-span-8 print:w-full">
          {activeDoc ? (
            <div
              ref={previewCardRef}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden print-document"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 no-print">
                <div className="min-w-0 flex-1">
                  {renamingDocId === activeDoc.id ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const trimmed = renameDraft.trim();
                        if (trimmed && trimmed !== activeDoc.title) {
                          onUpdateDocument({ ...activeDoc, title: trimmed });
                        }
                        setRenamingDocId(null);
                      }}
                      className="flex items-center gap-1.5"
                    >
                      <input
                        type="text"
                        value={renameDraft}
                        onChange={(e) => setRenameDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') {
                            setRenamingDocId(null);
                          }
                        }}
                        autoFocus
                        aria-label={
                          uiLang === 'az'
                            ? 'Sənədin adını dəyiş'
                            : uiLang === 'ru'
                            ? 'Переименовать документ'
                            : 'Rename document'
                        }
                        className="min-w-0 flex-1 max-w-xs px-2 py-1 text-sm font-semibold bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-teal-600 dark:border-teal-500 rounded focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={!renameDraft.trim()}
                        aria-label={uiLang === 'az' ? 'Yadda saxla' : uiLang === 'ru' ? 'Сохранить' : 'Save'}
                        className="p-1 text-teal-700 dark:text-teal-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded hover:bg-teal-50 dark:hover:bg-teal-950/40 disabled:opacity-50"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setRenamingDocId(null)}
                        aria-label={uiLang === 'az' ? 'Ləğv et' : uiLang === 'ru' ? 'Отмена' : 'Cancel'}
                        className="p-1 text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </form>
                  ) : (
                    <div className="flex items-center gap-1.5 min-w-0">
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {activeDoc.title}
                      </h3>
                      <button
                        type="button"
                        onClick={() => {
                          setRenameDraft(activeDoc.title);
                          setRenamingDocId(activeDoc.id);
                        }}
                        title={
                          uiLang === 'az'
                            ? 'Adını dəyiş'
                            : uiLang === 'ru'
                            ? 'Переименовать'
                            : 'Rename'
                        }
                        aria-label={
                          uiLang === 'az'
                            ? 'Sənədin adını dəyiş'
                            : uiLang === 'ru'
                            ? 'Переименовать документ'
                            : 'Rename document'
                        }
                        className="p-1 text-slate-400 hover:text-teal-700 dark:hover:text-teal-300 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 shrink-0 transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                    {activeDoc.type === 'cv' ? 'ATS CV' : 'Cover Letter'} ·{' '}
                    {activeDoc.language.toUpperCase()} · v
                    {displayedVersionObj?.versionNumber || 1}
                    {displayedVersionObj?.label &&
                    displayedVersionObj.label !==
                      `v${displayedVersionObj.versionNumber}`
                      ? ` (${displayedVersionObj.label})`
                      : ''}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center p-0.5 bg-slate-200/70 dark:bg-slate-800 rounded-md">
                    <button
                      type="button"
                      onClick={() => {
                        setEditMode('none');
                        setPreviewMode('formatted');
                      }}
                      className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                        previewMode === 'formatted'
                          ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      {copy.previewFormatted}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditMode('none');
                        setPreviewMode('raw');
                      }}
                      className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                        previewMode === 'raw'
                          ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      {copy.previewRaw}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditMode('none');
                        setPreviewVersionId(null);
                        setPreviewMode('diff');
                      }}
                      className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                        previewMode === 'diff'
                          ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      {copy.versions.diffTabLabel}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={openManualEditor}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      editMode === 'manual'
                        ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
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
                        ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <GitBranch className="w-3.5 h-3.5" />
                    <span>{copy.versions.aiReviseBtn}</span>
                  </button>

                  <button
                    type="button"
                    disabled={downloadingPdf}
                    onClick={() =>
                      void handleDownloadAtsPdf(activeDoc, displayedVersionObj)
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-700 dark:bg-teal-600 rounded-md hover:bg-teal-800 dark:hover:bg-teal-500 disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>
                      {downloadingPdf
                        ? copy.downloadingPdf
                        : `${copy.downloadPdfBtn} (v${displayedVersionObj?.versionNumber || 1})`}
                    </span>
                  </button>

                  <button
                    id="download-docx-btn"
                    type="button"
                    disabled={downloadingDocx}
                    onClick={() =>
                      void handleDownloadDocx(activeDoc, displayedVersionObj)
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 rounded-md hover:bg-teal-100 dark:hover:bg-teal-900/60 disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>
                      {downloadingDocx
                        ? '...'
                        : `DOCX (v${displayedVersionObj?.versionNumber || 1})`}
                    </span>
                  </button>

                  <button
                    id="duplicate-doc-btn"
                    type="button"
                    onClick={() =>
                      handleDuplicateDocument(activeDoc, displayedVersionObj)
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                  >
                    <Copy className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                    <span>
                      {uiLang === 'az'
                        ? 'Nüsxələ'
                        : uiLang === 'ru'
                        ? 'Дублировать'
                        : 'Duplicate'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCopy(activeDoc)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                  >
                    {copiedId === activeDoc.id ? (
                      <Check className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {copiedId === activeDoc.id ? copy.copied : copy.copyBtn}
                    </span>
                  </button>

                  <button
                    id="print-save-pdf-btn"
                    type="button"
                    title={copy.printSaveHint}
                    onClick={() =>
                      handlePrintFormattedPdf(activeDoc, displayedVersionObj)
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>{copy.printBtn}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteDocument(activeDoc.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 dark:text-red-400 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-red-50 dark:hover:bg-red-950/50 whitespace-nowrap shrink-0"
                    aria-label={copy.deleteBtn}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* PDF Design Template Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 no-print">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {copy.templates.label}:
                  </span>
                  <div
                    role="tablist"
                    aria-label={copy.templates.label}
                    className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-md"
                  >
                    {(['classic', 'modern', 'executive'] as AtsTemplateId[]).map(
                      (tpl) => (
                        <button
                          key={tpl}
                          id={`pdf-template-${tpl}`}
                          type="button"
                          role="tab"
                          aria-selected={pdfTemplate === tpl}
                          onClick={() => handleSelectTemplate(tpl)}
                          className={`px-2.5 py-1 text-[11px] font-semibold rounded transition-colors whitespace-nowrap ${
                            pdfTemplate === tpl
                              ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                          }`}
                        >
                          {copy.templates[tpl]}
                        </button>
                      )
                    )}
                  </div>
                </div>

                <button
                  id="cv-ats-match-toggle-btn"
                  type="button"
                  onClick={() => setStudioSubTab('ats')}
                  className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  <Target className="w-3.5 h-3.5" />
                  <span>{copy.atsMatch.toggleBtn}</span>
                </button>
              </div>

              {pdfError && (
                <div className="px-6 py-2.5 bg-red-50 dark:bg-red-950/40 border-b border-red-200 dark:border-red-900 text-xs text-red-800 dark:text-red-300 flex flex-wrap items-center justify-between gap-2 no-print">
                  <span>{pdfError}</span>
                  <button
                    type="button"
                    onClick={() =>
                      handlePrintFormattedPdf(activeDoc, displayedVersionObj)
                    }
                    className="inline-flex items-center gap-1 font-semibold underline hover:text-red-950 dark:hover:text-red-100 whitespace-nowrap"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>{copy.exportPrintFallbackBtn}</span>
                  </button>
                </div>
              )}

              {pdfSuccessNotice && (
                <div className="px-6 py-2.5 bg-teal-50 dark:bg-teal-950/50 border-b border-teal-200 dark:border-teal-800 text-xs text-teal-900 dark:text-teal-200 font-mono no-print">
                  {pdfSuccessNotice}
                </div>
              )}

              {versionNotice && (
                <div className="px-6 py-2.5 bg-teal-50 dark:bg-teal-950/50 border-b border-teal-200 dark:border-teal-800 text-xs text-teal-900 dark:text-teal-200 no-print">
                  {versionNotice}
                </div>
              )}

              {isViewingSnapshot && previewVersionObj && editMode === 'none' && previewMode !== 'diff' && (
                <div className="px-6 py-2.5 bg-amber-50/80 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-800 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950 dark:text-amber-200 no-print">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">
                      {copy.versions.snapshotBannerPrefix}{' '}
                      <span className="font-mono tabular-nums">
                        v{previewVersionObj.versionNumber}
                      </span>
                    </span>
                    <span aria-hidden="true" className="text-amber-400 dark:text-amber-500">
                      ·
                    </span>
                    <span className="text-amber-800 dark:text-amber-300">
                      {copy.versions.snapshotReadonlyHint}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleRestoreVersion(previewVersionObj)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-teal-700 dark:bg-teal-600 rounded hover:bg-teal-800 dark:hover:bg-teal-500 whitespace-nowrap"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>{copy.versions.restoreAsNewBtn}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewVersionId(null)}
                      className="px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      {copy.versions.backToActiveBtn}
                    </button>
                  </div>
                </div>
              )}

              {/* Inline AI Revision Panel */}
              {editMode === 'ai' && (
                <form
                  onSubmit={handleCreateAiRevision}
                  className="px-6 py-4 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 space-y-3 no-print"
                >
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {copy.versions.revisionPromptLabel}
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      type="text"
                      value={revisionPrompt}
                      onChange={(e) => setRevisionPrompt(e.target.value)}
                      placeholder={copy.versions.revisionPromptPlaceholder}
                      className="flex-1 px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                    />
                    <input
                      type="text"
                      value={revisionCompany}
                      onChange={(e) => setRevisionCompany(e.target.value)}
                      placeholder={copy.targetCompanyLabel}
                      className="sm:w-48 px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="submit"
                      disabled={
                        creatingRevision ||
                        (!revisionPrompt.trim() && !revisionCompany.trim())
                      }
                      className="px-4 py-1.5 text-xs font-semibold text-white bg-teal-700 dark:bg-teal-600 rounded-md hover:bg-teal-800 dark:hover:bg-teal-500 disabled:opacity-50 whitespace-nowrap"
                    >
                      {creatingRevision
                        ? copy.versions.creatingAiVersion
                        : copy.versions.createAiVersionBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditMode('none')}
                      className="px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                    >
                      {copy.versions.cancelBtn}
                    </button>
                  </div>
                </form>
              )}

              {/* Inline Manual Editor with Side-by-Side Live Preview */}
              {editMode === 'manual' ? (
                <div className="p-5 sm:p-6 space-y-3 no-print">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <input
                      type="text"
                      value={versionLabel}
                      onChange={(e) => setVersionLabel(e.target.value)}
                      placeholder={copy.versions.versionLabelInput}
                      className="flex-1 min-w-[200px] px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                    />
                    <div className="flex items-center gap-2">
                      <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {draftContent.trim() ? draftContent.trim().split(/\s+/).length : 0}{' '}
                        {uiLang === 'ru' ? 'слов' : uiLang === 'az' ? 'söz' : 'words'}
                      </span>
                      <button
                        id="toggle-split-live-editor-btn"
                        type="button"
                        onClick={() => setSplitLiveEditor((prev) => !prev)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap ${
                          splitLiveEditor
                            ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border-teal-300 dark:border-teal-700'
                            : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        <Columns2 className="w-3.5 h-3.5" />
                        <span>
                          {uiLang === 'ru'
                            ? 'Рядом с предпросмотром'
                            : uiLang === 'az'
                            ? 'Canlı önizləmə ilə'
                            : 'Live split preview'}
                        </span>
                      </button>
                    </div>
                  </div>
                  <div
                    className={`grid gap-4 ${
                      splitLiveEditor ? 'grid-cols-1 xl:grid-cols-2' : 'grid-cols-1'
                    }`}
                  >
                    <textarea
                      rows={18}
                      value={draftContent}
                      onChange={(e) => setDraftContent(e.target.value)}
                      className="w-full h-full min-h-[420px] px-3 py-2.5 text-sm font-mono leading-relaxed bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                    />
                    {splitLiveEditor && (
                      <div className="border border-slate-200 dark:border-slate-800 rounded-md bg-white dark:bg-slate-900 max-h-[540px] overflow-y-auto">
                        <AtsFormattedDocument
                          content={draftContent}
                          template={pdfTemplate}
                        />
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={!draftContent.trim()}
                      onClick={() => handleSaveManualVersion(true)}
                      className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 dark:bg-teal-600 rounded-md hover:bg-teal-800 dark:hover:bg-teal-500 disabled:opacity-50 whitespace-nowrap"
                    >
                      {copy.versions.saveAsNewBtn}
                    </button>
                    <button
                      type="button"
                      disabled={!draftContent.trim()}
                      onClick={() => handleSaveManualVersion(false)}
                      className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
                    >
                      {copy.versions.updateCurrentBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditMode('none')}
                      className="px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap"
                    >
                      {copy.versions.cancelBtn}
                    </button>
                  </div>
                </div>
              ) : previewMode === 'diff' ? (
                <CvVersionDiffViewer
                  uiLang={uiLang}
                  versions={activeVersions}
                  fromVersionId={diffFromVersionId}
                  toVersionId={diffToVersionId}
                  onChangeFromVersionId={setDiffFromVersionId}
                  onChangeToVersionId={setDiffToVersionId}
                />
              ) : previewMode === 'formatted' ? (
                <AtsFormattedDocument
                  content={displayedContent}
                  template={pdfTemplate}
                  className="cv-print-sheet"
                />
              ) : (
                <pre className="p-6 sm:p-8 text-sm leading-relaxed text-slate-900 dark:text-slate-100 whitespace-pre-wrap font-mono no-print">
                  {displayedContent}
                </pre>
              )}

              {/* Dedicated print-only formatted A4 sheet when user prints from Raw / Diff / Editor */}
              {(editMode !== 'none' || previewMode !== 'formatted') && (
                <AtsFormattedDocument
                  content={displayedContent}
                  template={pdfTemplate}
                  className="hidden print:block cv-print-sheet"
                />
              )}

              <div className="px-6 py-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-xs text-slate-500 dark:text-slate-400 no-print">
                {copy.atsReadyNote}
              </div>
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-12 text-center space-y-2">
              <FileText className="w-8 h-8 text-slate-400 dark:text-slate-500 mx-auto" />
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {copy.emptyTitle}
              </h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                {copy.emptyDesc}
              </p>
            </div>
          )}
        </div>
      </div>
      </div>
      )}

      {/* Print-only fallback sheet when user prints while on ATS or History sub-tab */}
      {studioSubTab !== 'create' && activeDoc && (
        <AtsFormattedDocument
          content={displayedContent}
          template={pdfTemplate}
          className="hidden print:block cv-print-sheet"
        />
      )}
    </div>
  );
};
