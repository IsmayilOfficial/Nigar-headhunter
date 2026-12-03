import React, { useState, useEffect } from 'react';
import { Plus, Trash2, Save, FileUp, Check, Link2, AlertCircle } from 'lucide-react';
import type {
  CandidateProfile,
  EducationItem,
  ExperienceItem,
  GeneratedDocument,
  UiLanguage,
} from '../types.ts';
import { UI_COPY } from '../lib/i18n.ts';
import { SkillMarketHeatmap } from './SkillMarketHeatmap.tsx';
import { CareerRoadmap } from './CareerRoadmap.tsx';
import { CareerAdviceCard } from './CareerAdviceCard.tsx';

interface ProfileViewProps {
  uiLang: UiLanguage;
  profile: CandidateProfile;
  documents: GeneratedDocument[];
  onSaveProfile: (updated: CandidateProfile) => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  uiLang,
  profile,
  documents,
  onSaveProfile,
}) => {
  const copy = UI_COPY[uiLang].profile;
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
      const res = await fetch('/api/profile/import-linkedin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          linkedinUrl: linkedinUrl.trim(),
          currentProfile: form,
          uiLang,
        }),
      });
      const data = (await res.json()) as {
        profile?: CandidateProfile;
        canonicalUrl?: string;
        error?: string;
      };
      if (!res.ok || !data.profile) {
        if (data.canonicalUrl && !form.linkedin) {
          const withUrl = { ...form, linkedin: data.canonicalUrl };
          setForm(withUrl);
          onSaveProfile(withUrl);
          setLinkedinUrl(data.canonicalUrl);
        }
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
        `${p.skills.length} ${uiLang === 'az' ? 'bacarıq' : 'навыков'}`,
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
      const res = await fetch('/api/cv/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawText: rawCvText, currentProfile: form }),
      });
      const data = (await res.json()) as {
        profile?: CandidateProfile;
        error?: string;
      };
      if (!res.ok || !data.profile) {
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            {copy.pageTitle}
          </h1>
          <p className="text-sm text-slate-600 mt-1">{copy.pageSubtitle}</p>
        </div>
        {savedToast && (
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 px-3 py-1.5 rounded-md whitespace-nowrap shrink-0">
            <Check className="w-3.5 h-3.5" />
            <span>{toastText || copy.savedNotice}</span>
          </div>
        )}
      </div>

      {/* LinkedIn URL Fast Onboarding Import */}
      <form
        onSubmit={handleImportLinkedIn}
        className="bg-white border border-slate-200 rounded-lg p-5 space-y-3"
      >
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            {copy.linkedinImportTitle}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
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
            className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
          />
          <button
            type="submit"
            disabled={importingLinkedin || !linkedinUrl.trim()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-700 rounded-md hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap shrink-0"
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
          <div className="flex items-center gap-2 p-3 bg-teal-50 border border-teal-200 rounded-md text-xs text-teal-900">
            <Check className="w-4 h-4 text-teal-700 shrink-0" />
            <span>
              <strong className="font-semibold">{copy.linkedinParsedSummary}: </strong>
              <span className="font-mono tabular-nums">{linkedinSummary}</span>
            </span>
          </div>
        )}

        {linkedinError && (
          <div className="flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 rounded-md text-xs text-amber-950">
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <span>{linkedinError}</span>
          </div>
        )}

        <p className="text-xs text-slate-500">{copy.linkedinFallbackHint}</p>
      </form>

      {/* Existing CV Import */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">{copy.importTitle}</h2>
            <p className="text-xs text-slate-500 mt-0.5">{copy.importHint}</p>
          </div>
          <button
            type="button"
            onClick={handleParseCv}
            disabled={parsing || !rawCvText.trim()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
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
          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
        />
        {parseError && <p className="text-xs text-red-600">{parseError}</p>}
      </section>

      {/* AI Career Advice: Top 3 Skill Gaps & Recommended Courses */}
      <CareerAdviceCard
        uiLang={uiLang}
        profile={form}
        documents={documents}
      />

      {/* Skill-to-Market Density Heat Map */}
      <SkillMarketHeatmap uiLang={uiLang} profile={form} />

      {/* Career Roadmap Vertical Timeline */}
      <CareerRoadmap
        uiLang={uiLang}
        profile={form}
        onJumpToProfile={() => {
          const el = document.getElementById('profile-details-form');
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }}
      />

      {/* Main Profile Form */}
      <form id="profile-details-form" onSubmit={handleSave} className="space-y-6">
        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {copy.fields.fullName}
              </label>
              <input
                type="text"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {copy.fields.email}
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {copy.fields.phone}
              </label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {copy.fields.targetRole}
              </label>
              <input
                type="text"
                value={form.targetRole}
                onChange={(e) => setForm({ ...form, targetRole: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {copy.fields.industry}
              </label>
              <input
                type="text"
                value={form.industry}
                onChange={(e) => setForm({ ...form, industry: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {copy.fields.yearsOfExperience}
              </label>
              <input
                type="text"
                value={form.yearsOfExperience}
                onChange={(e) =>
                  setForm({ ...form, yearsOfExperience: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {copy.fields.location}
              </label>
              <input
                type="text"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {copy.fields.salaryExpectation}
              </label>
              <input
                type="text"
                value={form.salaryExpectation}
                onChange={(e) =>
                  setForm({ ...form, salaryExpectation: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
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
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-teal-700"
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
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {copy.fields.linkedin}
              </label>
              <input
                type="text"
                value={form.linkedin}
                onChange={(e) => setForm({ ...form, linkedin: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {copy.fields.dealBreakers}
              </label>
              <input
                type="text"
                value={form.dealBreakers}
                onChange={(e) => setForm({ ...form, dealBreakers: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
              />
            </div>
          </div>

          <div>
            <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.relocationWilling}
                onChange={(e) =>
                  setForm({ ...form, relocationWilling: e.target.checked })
                }
                className="rounded border-slate-300 text-teal-700 focus:ring-teal-700"
              />
              <span>{copy.fields.relocationWilling}</span>
            </label>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {copy.fields.summary}
            </label>
            <textarea
              rows={3}
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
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
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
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
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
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
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
              />
            </div>
          </div>
        </section>

        {/* Experience Section */}
        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              {copy.experienceTitle}
            </h2>
            <button
              type="button"
              onClick={addExperience}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 rounded-md hover:bg-teal-100 whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{copy.addExperience}</span>
            </button>
          </div>

          <div className="divide-y divide-slate-200">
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
                    className="px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
                  />
                  <input
                    type="text"
                    placeholder={copy.companyLabel}
                    value={exp.company}
                    onChange={(e) =>
                      updateExperience(exp.id, { company: e.target.value })
                    }
                    className="px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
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
                      className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
                    />
                    <button
                      type="button"
                      onClick={() => removeExperience(exp.id)}
                      className="p-2 text-slate-400 hover:text-red-600"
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
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
                />
              </div>
            ))}
          </div>
        </section>

        {/* Education Section */}
        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              {copy.educationTitle}
            </h2>
            <button
              type="button"
              onClick={addEducation}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 rounded-md hover:bg-teal-100 whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{copy.addEducation}</span>
            </button>
          </div>

          <div className="divide-y divide-slate-200">
            {form.education.map((edu) => (
              <div key={edu.id} className="py-3 first:pt-0 last:pb-0 grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
                <input
                  type="text"
                  placeholder={copy.degreeLabel}
                  value={edu.degree}
                  onChange={(e) =>
                    updateEducation(edu.id, { degree: e.target.value })
                  }
                  className="px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
                />
                <input
                  type="text"
                  placeholder={copy.institutionLabel}
                  value={edu.institution}
                  onChange={(e) =>
                    updateEducation(edu.id, { institution: e.target.value })
                  }
                  className="px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
                />
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder={copy.yearLabel}
                    value={edu.year}
                    onChange={(e) =>
                      updateEducation(edu.id, { year: e.target.value })
                    }
                    className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-teal-700"
                  />
                  <button
                    type="button"
                    onClick={() => removeEducation(edu.id)}
                    className="p-2 text-slate-400 hover:text-red-600"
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
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 rounded-md hover:bg-teal-800 whitespace-nowrap shrink-0"
          >
            <Save className="w-4 h-4" />
            <span>{copy.saveBtn}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
