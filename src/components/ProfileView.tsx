import React, { useState, useEffect } from 'react';
import {
  Plus,
  Trash2,
  Save,
  FileUp,
  Check,
  Link2,
  AlertCircle,
  User,
  Upload,
  ArrowRight,
  Download,
  ShieldCheck,
} from 'lucide-react';
import type {
  CandidateProfile,
  EducationItem,
  ExperienceItem,
  UiLanguage,
  WorkspaceState,
} from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';
import { apiJson } from '../lib/apiClient.ts';
import { SalaryExpectationSuggestInput } from './SalaryExpectationSuggestInput.tsx';
import { CvFileDropzone } from './CvFileDropzone.tsx';

type ProfileSubTab = 'details' | 'import';

interface ProfileViewProps {
  uiLang: UiLanguage;
  profile: CandidateProfile;
  workspace?: WorkspaceState;
  onSaveProfile: (updated: CandidateProfile) => void;
  onRestoreWorkspace?: (next: WorkspaceState) => void;
  onOpenInsights?: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  uiLang,
  profile,
  workspace,
  onSaveProfile,
  onRestoreWorkspace,
  onOpenInsights,
}) => {
  const copy = UI_COPY[uiLang].profile;
  const [profileSubTab, setProfileSubTab] = useState<ProfileSubTab>('details');
  const [form, setForm] = useState<CandidateProfile>(profile);
  const [rawCvText, setRawCvText] = useState(profile.rawCvText || '');
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState(profile.linkedin || '');
  const [importingLinkedin, setImportingLinkedin] = useState(false);
  const [linkedinError, setLinkedinError] = useState('');
  const [linkedinSummary, setLinkedinSummary] = useState('');
  const [savedToast, setSavedToast] = useState(false);
  const [toastText, setToastText] = useState('');
  const [backupError, setBackupError] = useState('');
  const [backupSuccess, setBackupSuccess] = useState('');
  const [pendingRestore, setPendingRestore] = useState<{
    filename: string;
    data: WorkspaceState;
    counts: { jobs: number; docs: number; drafts: number; followUps: number; debriefs: number };
  } | null>(null);

  const handleExportBackupJson = () => {
    if (!workspace) return;
    const dateKey = new Date().toISOString().slice(0, 10);
    const payload = {
      schema: 'nigar-workspace-backup-v1',
      exportedAt: new Date().toISOString(),
      workspace,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nigar_backup_${dateKey}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setBackupError('');
    setBackupSuccess(
      uiLang === 'az'
        ? `Yedək yükləndi: nigar_backup_${dateKey}.json`
        : uiLang === 'ru'
        ? `Бэкап скачан: nigar_backup_${dateKey}.json`
        : `Backup exported: nigar_backup_${dateKey}.json`
    );
    setTimeout(() => setBackupSuccess(''), 3500);
  };

  const handleSelectBackupFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !workspace || !onRestoreWorkspace) return;
    setBackupError('');
    setBackupSuccess('');
    setPendingRestore(null);

    if (file.size > 5 * 1024 * 1024) {
      setBackupError(
        uiLang === 'az'
          ? 'Fayl ölçüsü 5 MB limitini keçir.'
          : uiLang === 'ru'
          ? 'Размер файла превышает лимит 5 МБ.'
          : 'Backup file exceeds the 5 MB limit.'
      );
      return;
    }

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Invalid JSON structure');
      }
      const root = parsed as Record<string, unknown>;
      const candidate =
        root.workspace && typeof root.workspace === 'object' && !Array.isArray(root.workspace)
          ? (root.workspace as Record<string, unknown>)
          : root;

      if (!candidate.profile || typeof candidate.profile !== 'object') {
        throw new Error('Missing profile section');
      }

      const safeWorkspace: WorkspaceState = {
        ...workspace,
        profile: {
          ...workspace.profile,
          ...(candidate.profile as Partial<CandidateProfile>),
        },
        documents: Array.isArray(candidate.documents)
          ? (candidate.documents as WorkspaceState['documents'])
          : workspace.documents,
        savedJobs: Array.isArray(candidate.savedJobs)
          ? (candidate.savedJobs as WorkspaceState['savedJobs'])
          : workspace.savedJobs,
        drafts: Array.isArray(candidate.drafts)
          ? (candidate.drafts as WorkspaceState['drafts'])
          : workspace.drafts,
        followUps: Array.isArray(candidate.followUps)
          ? (candidate.followUps as WorkspaceState['followUps'])
          : workspace.followUps,
        interviewChecklist: Array.isArray(candidate.interviewChecklist)
          ? (candidate.interviewChecklist as WorkspaceState['interviewChecklist'])
          : workspace.interviewChecklist,
        postInterviewDebriefs: Array.isArray(candidate.postInterviewDebriefs)
          ? (candidate.postInterviewDebriefs as WorkspaceState['postInterviewDebriefs'])
          : workspace.postInterviewDebriefs,
        scheduledCalendarEvents: Array.isArray(candidate.scheduledCalendarEvents)
          ? (candidate.scheduledCalendarEvents as WorkspaceState['scheduledCalendarEvents'])
          : workspace.scheduledCalendarEvents,
        linkedinPosts: Array.isArray(candidate.linkedinPosts)
          ? (candidate.linkedinPosts as WorkspaceState['linkedinPosts'])
          : workspace.linkedinPosts,
      };

      setPendingRestore({
        filename: file.name,
        data: safeWorkspace,
        counts: {
          jobs: safeWorkspace.savedJobs.length,
          docs: safeWorkspace.documents.length,
          drafts: safeWorkspace.drafts.length,
          followUps: safeWorkspace.followUps.length,
          debriefs: (safeWorkspace.postInterviewDebriefs || []).length,
        },
      });
    } catch {
      setBackupError(
        uiLang === 'az'
          ? 'Yedək faylı oxunmadı. Zəhmət olmasa düzgün NIGAR JSON faylı seçin.'
          : uiLang === 'ru'
          ? 'Не удалось прочитать файл. Выберите корректный JSON-бэкап NIGAR.'
          : 'Could not read backup file. Please choose a valid NIGAR JSON export.'
      );
    }
  };

  const handleConfirmRestore = () => {
    if (!pendingRestore || !onRestoreWorkspace) return;
    onRestoreWorkspace(pendingRestore.data);
    setPendingRestore(null);
    setBackupError('');
    setBackupSuccess(
      uiLang === 'az'
        ? 'İş sahəsi uğurla bərpa edildi.'
        : uiLang === 'ru'
        ? 'Рабочее пространство успешно восстановлено.'
        : 'Workspace restored from backup.'
    );
    setTimeout(() => setBackupSuccess(''), 4000);
  };

  useEffect(() => {
    setForm(profile);
    if (profile.linkedin) {
      setLinkedinUrl(profile.linkedin);
    }
  }, [profile]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const updated = { ...form, updatedAt: new Date().toISOString() };
    onSaveProfile(updated);
    setToastText(copy.savedNotice);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2500);
  };

  const handleImportLinkedIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkedinUrl.trim() || importingLinkedin) return;
    setImportingLinkedin(true);
    setLinkedinError('');
    try {
      const data = await apiJson<{
        profile?: CandidateProfile;
        canonicalUrl?: string;
        error?: string;
      }>('/api/profile/import-linkedin', {
        method: 'POST',
        uiLang,
        body: {
          linkedinUrl: linkedinUrl.trim(),
          currentProfile: form,
          uiLang,
        },
      });
      if (!data.profile) {
        throw new Error(data.error || 'Failed to import LinkedIn profile');
      }
      setForm(data.profile);
      onSaveProfile(data.profile);
      if (data.canonicalUrl) {
        setLinkedinUrl(data.canonicalUrl);
      }
      const p = data.profile;
      const summaryParts = [
        p.fullName,
        p.targetRole,
        `${p.experience.length} ${copy.experienceTitle}`,
        `${p.education.length} ${copy.educationTitle}`,
        `${p.skills.length} ${uiLang === 'az' ? 'bacarıq' : uiLang === 'ru' ? 'навыков' : 'skills'}`,
      ].filter(Boolean);
      setLinkedinSummary(summaryParts.join(' · '));
      setToastText(copy.linkedinImportedNotice);
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 3000);
    } catch (err) {
      setLinkedinError(
        err instanceof Error ? err.message : 'Error importing LinkedIn profile'
      );
    } finally {
      setImportingLinkedin(false);
    }
  };

  const handleParseCv = async () => {
    if (!rawCvText.trim() || parsing) return;
    setParsing(true);
    setParseError('');
    try {
      const data = await apiJson<{
        profile?: CandidateProfile;
        error?: string;
      }>('/api/cv/parse', {
        method: 'POST',
        uiLang,
        body: { rawText: rawCvText, currentProfile: form },
      });
      if (!data.profile) {
        throw new Error(data.error || 'Failed to parse CV');
      }
      setForm(data.profile);
      onSaveProfile(data.profile);
      setToastText(copy.savedNotice);
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 2500);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Error parsing CV');
    } finally {
      setParsing(false);
    }
  };

  const addExperience = () => {
    const item: ExperienceItem = {
      id: `exp_${Date.now()}`,
      role: '',
      company: '',
      location: 'Bakı',
      startDate: '',
      endDate: '',
      highlights: [],
    };
    setForm({ ...form, experience: [...form.experience, item] });
  };

  const updateExperience = (id: string, patch: Partial<ExperienceItem>) => {
    setForm({
      ...form,
      experience: form.experience.map((e) => (e.id === id ? { ...e, ...patch } : e)),
    });
  };

  const removeExperience = (id: string) => {
    setForm({
      ...form,
      experience: form.experience.filter((e) => e.id !== id),
    });
  };

  const addEducation = () => {
    const item: EducationItem = {
      id: `edu_${Date.now()}`,
      degree: '',
      institution: '',
      year: '',
      field: '',
    };
    setForm({ ...form, education: [...form.education, item] });
  };

  const updateEducation = (id: string, patch: Partial<EducationItem>) => {
    setForm({
      ...form,
      education: form.education.map((ed) => (ed.id === id ? { ...ed, ...patch } : ed)),
    });
  };

  const removeEducation = (id: string) => {
    setForm({
      ...form,
      education: form.education.filter((ed) => ed.id !== id),
    });
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="pb-4 border-b border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
              {copy.pageTitle}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{copy.pageSubtitle}</p>
          </div>
          {savedToast && (
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 px-3 py-1.5 rounded-md whitespace-nowrap shrink-0">
              <Check className="w-3.5 h-3.5" />
              <span>{toastText || copy.savedNotice}</span>
            </div>
          )}
        </div>

        {/* Profile Completeness Meter */}
        {(() => {
          const checks: { key: string; label: string; done: boolean }[] = [
            {
              key: 'fullName',
              label: uiLang === 'az' ? 'Ad və Soyad' : uiLang === 'ru' ? 'Имя и фамилия' : 'Full name',
              done: Boolean(form.fullName?.trim()),
            },
            {
              key: 'targetRole',
              label: uiLang === 'az' ? 'Hədəf vəzifə' : uiLang === 'ru' ? 'Целевая роль' : 'Target role',
              done: Boolean(form.targetRole?.trim()),
            },
            {
              key: 'industry',
              label: uiLang === 'az' ? 'Sektor' : uiLang === 'ru' ? 'Индустрия' : 'Industry',
              done: Boolean(form.industry?.trim()),
            },
            {
              key: 'yearsOfExperience',
              label: uiLang === 'az' ? 'Təcrübə ili' : uiLang === 'ru' ? 'Стаж' : 'Years exp.',
              done: Boolean(form.yearsOfExperience?.trim()),
            },
            {
              key: 'salaryExpectation',
              label: uiLang === 'az' ? 'Maaş gözləntisi' : uiLang === 'ru' ? 'Ожидания по ЗП' : 'Salary goal',
              done: Boolean(form.salaryExpectation?.trim()),
            },
            {
              key: 'skills',
              label: uiLang === 'az' ? 'Bacarıqlar' : uiLang === 'ru' ? 'Навыки' : 'Skills',
              done: (form.skills || []).length > 0,
            },
            {
              key: 'experience',
              label: uiLang === 'az' ? 'İş təcrübəsi' : uiLang === 'ru' ? 'Опыт работы' : 'Experience',
              done: (form.experience || []).length > 0,
            },
            {
              key: 'summary',
              label: uiLang === 'az' ? 'Qısa xülasə' : uiLang === 'ru' ? 'О себе' : 'Summary',
              done: Boolean(form.summary?.trim()),
            },
          ];
          const doneCount = checks.filter((c) => c.done).length;
          const pct = Math.round((doneCount / checks.length) * 100);
          const missing = checks.filter((c) => !c.done);

          return (
            <div
              id="profile-completeness-meter"
              data-testid="profile-completeness-meter"
              className="p-3.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {uiLang === 'az'
                    ? 'Profil tamlığı'
                    : uiLang === 'ru'
                    ? 'Заполненность профиля'
                    : 'Profile Completeness'}
                </span>
                <span
                  className={`font-mono tabular-nums font-bold ${
                    pct === 100
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-teal-700 dark:text-teal-300'
                  }`}
                >
                  {pct}% ({doneCount}/{checks.length})
                </span>
              </div>
              <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded overflow-hidden">
                <div
                  className={`h-full rounded transition-all duration-300 ${
                    pct === 100
                      ? 'bg-emerald-600 dark:bg-emerald-500'
                      : 'bg-teal-600 dark:bg-teal-500'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              {missing.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="text-slate-500 dark:text-slate-400">
                    {uiLang === 'az'
                      ? 'Əlavə edin:'
                      : uiLang === 'ru'
                      ? 'Не хватает:'
                      : 'Missing:'}
                  </span>
                  {missing.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        setProfileSubTab('details');
                        setTimeout(() => {
                          document
                            .getElementById('profile-details-form')
                            ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        }, 40);
                      }}
                      className="px-2 py-0.5 font-medium text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 rounded hover:bg-amber-100 dark:hover:bg-amber-900/50 transition-colors"
                    >
                      + {item.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })()}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label={copy.pageTitle}
            className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md"
          >
            <button
              id="profile-subtab-details"
              type="button"
              role="tab"
              aria-selected={profileSubTab === 'details'}
              onClick={() => setProfileSubTab('details')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
                profileSubTab === 'details'
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              <span>{copy.subTabs.details}</span>
            </button>

            <button
              id="profile-subtab-import"
              type="button"
              role="tab"
              aria-selected={profileSubTab === 'import'}
              onClick={() => setProfileSubTab('import')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
                profileSubTab === 'import'
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{copy.subTabs.import}</span>
            </button>
          </div>

          {onOpenInsights && (
            <button
              type="button"
              onClick={onOpenInsights}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 dark:text-teal-300 hover:underline whitespace-nowrap"
            >
              <span>
                {uiLang === 'az'
                  ? 'Yol xəritəsi və Bacarıq xəritəsi'
                  : uiLang === 'ru'
                  ? 'Карта навыков и план роста'
                  : 'Roadmap & Skill Heatmap'}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {profileSubTab === 'import' && (
        <div className="space-y-6">
      {/* Drag-and-Drop PDF / DOCX / TXT CV Upload & Parse */}
      <CvFileDropzone
        uiLang={uiLang}
        currentProfile={form}
        onParsed={({ profile: nextProfile, extractedText }) => {
          setForm(nextProfile);
          if (extractedText) {
            setRawCvText(extractedText);
          }
          onSaveProfile(nextProfile);
          setToastText(copy.savedNotice);
          setSavedToast(true);
          setTimeout(() => setSavedToast(false), 3000);
        }}
      />

      {/* LinkedIn URL Fast Onboarding Import */}
      <form
        onSubmit={handleImportLinkedIn}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-3"
      >
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {copy.linkedinImportTitle}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {copy.linkedinImportHint}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            inputMode="url"
            value={linkedinUrl}
            onChange={(e) => setLinkedinUrl(e.target.value)}
            placeholder={copy.linkedinImportPlaceholder}
            className="flex-1 px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
          />
          <button
            type="submit"
            disabled={importingLinkedin || !linkedinUrl.trim()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-700 dark:bg-teal-600 rounded-md hover:bg-teal-800 dark:hover:bg-teal-500 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>
              {importingLinkedin
                ? copy.linkedinImporting
                : copy.linkedinImportBtn}
            </span>
          </button>
        </div>

        {linkedinSummary && !linkedinError && (
          <div className="flex items-center gap-2 p-3 bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 rounded-md text-xs text-teal-900 dark:text-teal-200">
            <Check className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
            <span>
              <strong className="font-semibold">{copy.linkedinParsedSummary}: </strong>
              <span className="font-mono tabular-nums">{linkedinSummary}</span>
            </span>
          </div>
        )}

        {linkedinError && (
          <div className="flex items-start gap-2 p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-md text-xs text-amber-950 dark:text-amber-200">
            <AlertCircle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
            <span>{linkedinError}</span>
          </div>
        )}

        <p className="text-xs text-slate-500 dark:text-slate-400">{copy.linkedinFallbackHint}</p>
      </form>

      {/* Existing CV Import */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-3">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">{copy.importTitle}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{copy.importHint}</p>
          </div>
          <button
            type="button"
            onClick={handleParseCv}
            disabled={parsing || !rawCvText.trim()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white dark:text-slate-900 bg-slate-900 dark:bg-slate-100 rounded-md hover:bg-slate-800 dark:hover:bg-white disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <FileUp className="w-3.5 h-3.5" />
            <span>{parsing ? copy.parsing : copy.parseBtn}</span>
          </button>
        </div>
        <textarea
          rows={4}
          value={rawCvText}
          onChange={(e) => setRawCvText(e.target.value)}
          placeholder={copy.importPlaceholder}
          className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
        />
        {parseError && <p className="text-xs text-red-600 dark:text-red-400">{parseError}</p>}
      </section>

      {/* Workspace JSON Backup & Restore */}
      {workspace && (
        <section
          id="profile-backup-restore-section"
          data-testid="profile-backup-restore-section"
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {uiLang === 'az'
                    ? 'Yedəkləmə və Bərpa (JSON)'
                    : uiLang === 'ru'
                    ? 'Резервная копия и восстановление (JSON)'
                    : 'Backup & Restore (JSON)'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {uiLang === 'az'
                    ? 'Profil, saxlanılmış vakansiyalar, CV-lər, qaralamalar və debrief tarixçəsini tam ixrac və ya bərpa edin.'
                    : uiLang === 'ru'
                    ? 'Экспортируйте или восстановите профиль, вакансии, резюме, черновики и историю интервью.'
                    : 'Export or restore your profile, saved jobs, CVs, drafts, follow-ups, and interview debriefs.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                id="profile-export-json-btn"
                type="button"
                onClick={handleExportBackupJson}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 dark:bg-teal-600 rounded-md hover:bg-teal-800 dark:hover:bg-teal-500 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>
                  {uiLang === 'az'
                    ? 'Yedək ixrac et (.json)'
                    : uiLang === 'ru'
                    ? 'Экспорт (.json)'
                    : 'Export Backup (.json)'}
                </span>
              </button>

              {onRestoreWorkspace && (
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap">
                  <Upload className="w-3.5 h-3.5" />
                  <span>
                    {uiLang === 'az'
                      ? 'Fayldan bərpa et'
                      : uiLang === 'ru'
                      ? 'Восстановить (.json)'
                      : 'Restore (.json)'}
                  </span>
                  <input
                    id="profile-restore-json-input"
                    type="file"
                    accept="application/json,.json"
                    className="hidden"
                    onChange={(e) => void handleSelectBackupFile(e)}
                  />
                </label>
              )}
            </div>
          </div>

          {pendingRestore && (
            <div className="p-3.5 rounded-md bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 space-y-2.5 text-xs">
              <div className="font-semibold text-amber-900 dark:text-amber-200">
                {uiLang === 'az'
                  ? `Bərpaya hazırdır: ${pendingRestore.filename}`
                  : uiLang === 'ru'
                  ? `Готово к восстановлению: ${pendingRestore.filename}`
                  : `Ready to restore: ${pendingRestore.filename}`}
              </div>
              <div className="flex flex-wrap gap-3 font-mono tabular-nums text-[11px] text-amber-800 dark:text-amber-300">
                <span>{pendingRestore.counts.jobs} jobs</span>
                <span>· {pendingRestore.counts.docs} CVs</span>
                <span>· {pendingRestore.counts.drafts} drafts</span>
                <span>· {pendingRestore.counts.followUps} follow-ups</span>
                <span>· {pendingRestore.counts.debriefs} debriefs</span>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  id="profile-confirm-restore-btn"
                  type="button"
                  onClick={handleConfirmRestore}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-amber-700 hover:bg-amber-800 rounded-md"
                >
                  {uiLang === 'az'
                    ? 'Bərpanı təsdiqlə'
                    : uiLang === 'ru'
                    ? 'Подтвердить восстановление'
                    : 'Confirm Restore'}
                </button>
                <button
                  type="button"
                  onClick={() => setPendingRestore(null)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  {uiLang === 'az' ? 'Ləğv et' : uiLang === 'ru' ? 'Отмена' : 'Cancel'}
                </button>
              </div>
            </div>
          )}

          {backupError && (
            <p className="text-xs text-red-600 dark:text-red-400 flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{backupError}</span>
            </p>
          )}
          {backupSuccess && (
            <p className="text-xs text-teal-700 dark:text-teal-300 flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span>{backupSuccess}</span>
            </p>
          )}
        </section>
      )}
        </div>
      )}

      {/* Main Profile Form */}
      {profileSubTab === 'details' && (
      <form id="profile-details-form" onSubmit={handleSave} className="space-y-6">
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {copy.fields.fullName}
              </label>
              <input
                type="text"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {copy.fields.email}
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {copy.fields.phone}
              </label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {copy.fields.targetRole}
              </label>
              <input
                type="text"
                value={form.targetRole}
                onChange={(e) => setForm({ ...form, targetRole: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {copy.fields.industry}
              </label>
              <input
                type="text"
                value={form.industry}
                onChange={(e) => setForm({ ...form, industry: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {copy.fields.yearsOfExperience}
              </label>
              <input
                type="text"
                value={form.yearsOfExperience}
                onChange={(e) =>
                  setForm({ ...form, yearsOfExperience: e.target.value })
                }
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {copy.fields.location}
              </label>
              <input
                type="text"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
              />
            </div>

            <div>
              <label
                htmlFor="profile-salary-expectation"
                className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1"
              >
                {copy.fields.salaryExpectation}
              </label>
              <SalaryExpectationSuggestInput
                id="profile-salary-expectation"
                uiLang={uiLang}
                value={form.salaryExpectation}
                industry={form.industry}
                targetRole={form.targetRole}
                yearsOfExperience={form.yearsOfExperience}
                location={form.location}
                onChange={(nextVal) =>
                  setForm({ ...form, salaryExpectation: nextVal })
                }
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {copy.fields.workMode}
              </label>
              <select
                value={form.workMode}
                onChange={(e) =>
                  setForm({
                    ...form,
                    workMode: e.target.value as CandidateProfile['workMode'],
                  })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
              >
                <option value="any">{copy.workModes.any}</option>
                <option value="onsite">{copy.workModes.onsite}</option>
                <option value="hybrid">{copy.workModes.hybrid}</option>
                <option value="remote">{copy.workModes.remote}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {copy.fields.linkedin}
              </label>
              <input
                type="text"
                value={form.linkedin}
                onChange={(e) => setForm({ ...form, linkedin: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {copy.fields.dealBreakers}
              </label>
              <input
                type="text"
                value={form.dealBreakers}
                onChange={(e) => setForm({ ...form, dealBreakers: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
              />
            </div>
          </div>

          <div>
            <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={form.relocationWilling}
                onChange={(e) =>
                  setForm({ ...form, relocationWilling: e.target.checked })
                }
                className="rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950 text-teal-700 focus:ring-teal-700"
              />
              <span>{copy.fields.relocationWilling}</span>
            </label>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              {copy.fields.summary}
            </label>
            <textarea
              rows={3}
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {copy.fields.skills}
              </label>
              <input
                type="text"
                value={form.skills.join(', ')}
                onChange={(e) =>
                  setForm({
                    ...form,
                    skills: e.target.value
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {copy.fields.languages}
              </label>
              <input
                type="text"
                value={form.languages.join(', ')}
                onChange={(e) =>
                  setForm({
                    ...form,
                    languages: e.target.value
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {copy.fields.certifications}
              </label>
              <input
                type="text"
                value={form.certifications.join(', ')}
                onChange={(e) =>
                  setForm({
                    ...form,
                    certifications: e.target.value
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
              />
            </div>
          </div>
        </section>

        {/* Experience Section */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {copy.experienceTitle}
            </h2>
            <button
              type="button"
              onClick={addExperience}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 rounded-md hover:bg-teal-100 dark:hover:bg-teal-900/60 whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{copy.addExperience}</span>
            </button>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {form.experience.map((exp) => (
              <div key={exp.id} className="py-4 first:pt-0 last:pb-0 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    placeholder={copy.roleLabel}
                    value={exp.role}
                    onChange={(e) =>
                      updateExperience(exp.id, { role: e.target.value })
                    }
                    className="px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                  />
                  <input
                    type="text"
                    placeholder={copy.companyLabel}
                    value={exp.company}
                    onChange={(e) =>
                      updateExperience(exp.id, { company: e.target.value })
                    }
                    className="px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                  />
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder={copy.periodLabel}
                      value={exp.startDate ? `${exp.startDate}${exp.endDate ? ` - ${exp.endDate}` : ''}` : exp.endDate}
                      onChange={(e) =>
                        updateExperience(exp.id, {
                          startDate: e.target.value,
                          endDate: '',
                        })
                      }
                      className="flex-1 px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                    />
                    <button
                      type="button"
                      onClick={() => removeExperience(exp.id)}
                      className="p-2 text-slate-400 dark:text-slate-500 hover:text-red-600 dark:hover:text-red-400"
                      aria-label="Remove experience"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <textarea
                  rows={3}
                  placeholder={copy.highlightsLabel}
                  value={exp.highlights.join('\n')}
                  onChange={(e) =>
                    updateExperience(exp.id, {
                      highlights: e.target.value.split('\n').filter((l) => l.trim() !== ''),
                    })
                  }
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                />
              </div>
            ))}
          </div>
        </section>

        {/* Education Section */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {copy.educationTitle}
            </h2>
            <button
              type="button"
              onClick={addEducation}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 rounded-md hover:bg-teal-100 dark:hover:bg-teal-900/60 whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{copy.addEducation}</span>
            </button>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {form.education.map((edu) => (
              <div key={edu.id} className="py-3 first:pt-0 last:pb-0 grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
                <input
                  type="text"
                  placeholder={copy.degreeLabel}
                  value={edu.degree}
                  onChange={(e) =>
                    updateEducation(edu.id, { degree: e.target.value })
                  }
                  className="px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                />
                <input
                  type="text"
                  placeholder={copy.institutionLabel}
                  value={edu.institution}
                  onChange={(e) =>
                    updateEducation(edu.id, { institution: e.target.value })
                  }
                  className="px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                />
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder={copy.yearLabel}
                    value={edu.year}
                    onChange={(e) =>
                      updateEducation(edu.id, { year: e.target.value })
                    }
                    className="flex-1 px-3 py-2 text-sm bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-300 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                  />
                  <button
                    type="button"
                    onClick={() => removeEducation(edu.id)}
                    className="p-2 text-slate-400 dark:text-slate-500 hover:text-red-600 dark:hover:text-red-400"
                    aria-label="Remove education"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 dark:bg-teal-600 rounded-md hover:bg-teal-800 dark:hover:bg-teal-500 whitespace-nowrap shrink-0"
          >
            <Save className="w-4 h-4" />
            <span>{copy.saveBtn}</span>
          </button>
        </div>
      </form>
      )}
    </div>
  );
};
