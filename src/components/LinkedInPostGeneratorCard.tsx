import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Edit3,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  CandidateProfile,
  DocLanguage,
  LinkedInPostDraft,
  LinkedInPostFormat,
  LinkedInPostTone,
  UiLanguage,
} from '../types.ts';
import { apiJson } from '../lib/apiClient.ts';
import { recordDailyActivity } from '../lib/activityStreak.ts';

const SAVED_POSTS_STORAGE_KEY = 'nigar_linkedin_posts_v1';
const LINKEDIN_MAX_CHARS = 3000;
const LINKEDIN_FOLD_CHARS = 210;

interface LinkedInPostGeneratorCardProps {
  uiLang: UiLanguage;
  profile: CandidateProfile;
  activeCvContent?: string;
  activeCvTitle?: string;
  linkedinPosts: LinkedInPostDraft[];
  onChangeLinkedinPosts: (nextPosts: LinkedInPostDraft[]) => void;
  isSignedIn: boolean;
  onGoogleSignIn: () => void;
}

interface ExtractedAchievement {
  id: string;
  text: string;
  sourceLabel: string;
}

const COPY: Record<
  UiLanguage,
  {
    title: string;
    subtitle: string;
    roleLabel: string;
    rolePlaceholder: string;
    topicLabel: string;
    topicPlaceholder: string;
    toneLabel: string;
    formatLabel: string;
    achievementsLabel: string;
    achievementsHint: string;
    noAchievements: string;
    addCustomPlaceholder: string;
    addBtn: string;
    generateBtn: string;
    regeneratingBtn: string;
    regenerateBtn: string;
    signInNotice: string;
    signInBtn: string;
    cvGroundingNote: string;
    copyFull: string;
    copyHook: string;
    copied: string;
    editBtn: string;
    doneEditBtn: string;
    groundedIn: string;
    charsLabel: string;
    foldGood: string;
    foldLong: string;
    savedHeading: string;
    deleteAria: string;
    loadSaved: string;
    tones: Record<LinkedInPostTone, string>;
    formats: Record<LinkedInPostFormat, string>;
  }
> = {
  en: {
    title: 'LinkedIn Thought-Leadership Post Generator',
    subtitle:
      'Turn your target role and real CV achievements into sharp, credible posts without inventing metrics.',
    roleLabel: 'Target Role',
    rolePlaceholder: 'e.g. Senior Product Manager',
    topicLabel: 'Focus Angle (optional)',
    topicPlaceholder: 'e.g. What actually lowered onboarding drop-off in our launch',
    toneLabel: 'Voice & Tone',
    formatLabel: 'Post Structure',
    achievementsLabel: 'Anchor Achievements from Profile & CV',
    achievementsHint: 'Select 1–3 wins to ground the post in real work.',
    noAchievements:
      'No experience bullets found yet. Add an achievement below or complete your profile.',
    addCustomPlaceholder: 'Add a recent win or metric (e.g. Cut API latency by 35%...)',
    addBtn: 'Add',
    generateBtn: 'Generate Post',
    regeneratingBtn: 'Writing post…',
    regenerateBtn: 'Write another angle',
    signInNotice: 'Sign in with Google to generate grounded LinkedIn posts with AI.',
    signInBtn: 'Sign in with Google',
    cvGroundingNote: 'Grounded with active CV',
    copyFull: 'Copy full post',
    copyHook: 'Copy hook',
    copied: 'Copied',
    editBtn: 'Edit',
    doneEditBtn: 'Done',
    groundedIn: 'Grounded in',
    charsLabel: 'chars',
    foldGood: 'Hook fits above "See more"',
    foldLong: 'Hook is long — consider trimming under 210 chars',
    savedHeading: 'Recent Drafts',
    deleteAria: 'Delete draft',
    loadSaved: 'Open',
    tones: {
      insightful: 'Insightful',
      storytelling: 'Storytelling',
      contrarian: 'Contrarian',
      tactical: 'Tactical',
    },
    formats: {
      post: 'Thought Piece',
      lessons_list: 'Lessons List',
      case_study: 'Mini Case Study',
    },
  },
  ru: {
    title: 'Генератор экспертных постов для LinkedIn',
    subtitle:
      'Превращает вашу целевую роль и реальные достижения из резюме в сильные посты без выдуманных цифр.',
    roleLabel: 'Целевая роль',
    rolePlaceholder: 'напр. Senior Product Manager',
    topicLabel: 'Угол / тема (необязательно)',
    topicPlaceholder: 'напр. Как мы снизили отток на онбординге в финтех-продукте',
    toneLabel: 'Тон и подача',
    formatLabel: 'Формат поста',
    achievementsLabel: 'Опорные достижения из профиля и CV',
    achievementsHint: 'Выберите 1–3 результата, чтобы пост опирался на реальный опыт.',
    noAchievements:
      'Пока нет пунктов опыта. Добавьте достижение ниже или заполните профиль.',
    addCustomPlaceholder: 'Добавьте недавний результат (напр. Ускорили релиз на 30%...)',
    addBtn: 'Добавить',
    generateBtn: 'Сгенерировать пост',
    regeneratingBtn: 'Пишем пост…',
    regenerateBtn: 'Другой вариант',
    signInNotice: 'Войдите через Google, чтобы генерировать посты с помощью ИИ.',
    signInBtn: 'Войти через Google',
    cvGroundingNote: 'С опорой на активное CV',
    copyFull: 'Копировать пост',
    copyHook: 'Копировать хук',
    copied: 'Скопировано',
    editBtn: 'Изменить',
    doneEditBtn: 'Готово',
    groundedIn: 'Основано на',
    charsLabel: 'симв.',
    foldGood: 'Хук помещается до «Ещё»',
    foldLong: 'Хук длинноват — лучше до 210 симв.',
    savedHeading: 'Недавние черновики',
    deleteAria: 'Удалить черновик',
    loadSaved: 'Открыть',
    tones: {
      insightful: 'Экспертный',
      storytelling: 'История',
      contrarian: 'Свежий взгляд',
      tactical: 'Практичный',
    },
    formats: {
      post: 'Короткое эссе',
      lessons_list: 'Список уроков',
      case_study: 'Мини-кейс',
    },
  },
  az: {
    title: 'LinkedIn ekspert paylaşımları generatoru',
    subtitle:
      'Hədəf vəzifənizi və real CV nailiyyətlərinizi uydurma rəqəmlər olmadan güclü LinkedIn yazılarına çevirir.',
    roleLabel: 'Hədəf vəzifə',
    rolePlaceholder: 'məs. Senior Product Manager',
    topicLabel: 'Fokus mövzu (istəyə bağlı)',
    topicPlaceholder: 'məs. Onboarding prosesində itkini necə azaltdıq',
    toneLabel: 'Üslub və ton',
    formatLabel: 'Paylaşım formatı',
    achievementsLabel: 'Profil və CV-dən seçilmiş nailiyyətlər',
    achievementsHint: 'Yazının real təcrübəyə əsaslanması üçün 1–3 nəticə seçin.',
    noAchievements:
      'Hələ təcrübə bəndi tapılmadı. Aşağıda nailiyyət əlavə edin və ya profili doldurun.',
    addCustomPlaceholder: 'Son nəticə əlavə edin (məs. API gecikməsini 35% azaltdıq...)',
    addBtn: 'Əlavə et',
    generateBtn: 'Paylaşım hazırla',
    regeneratingBtn: 'Yazı hazırlanır…',
    regenerateBtn: 'Başqa yanaşma',
    signInNotice: 'AI ilə LinkedIn yazısı hazırlamaq üçün Google ilə daxil olun.',
    signInBtn: 'Google ilə daxil ol',
    cvGroundingNote: 'Aktiv CV-yə əsaslanır',
    copyFull: 'Tam yazını kopyala',
    copyHook: 'Girişi kopyala',
    copied: 'Kopyalandı',
    editBtn: 'Redaktə et',
    doneEditBtn: 'Hazırdır',
    groundedIn: 'Əsaslandığı nəticə',
    charsLabel: 'simvol',
    foldGood: 'Giriş «Daha çox»dan əvvəl sığır',
    foldLong: 'Giriş uzundur — 210 simvoldan qısa saxlayın',
    savedHeading: 'Son qaralamalar',
    deleteAria: 'Qaralamanı sil',
    loadSaved: 'Aç',
    tones: {
      insightful: 'Analitik',
      storytelling: 'Hekayə',
      contrarian: 'Fərqli baxış',
      tactical: 'Praktiki',
    },
    formats: {
      post: 'Fikir yazısı',
      lessons_list: 'Dərslər siyahısı',
      case_study: 'Mini keys',
    },
  },
};

function extractAchievements(
  profile: CandidateProfile,
  cvContent?: string
): ExtractedAchievement[] {
  const items: ExtractedAchievement[] = [];
  const seen = new Set<string>();

  const pushUnique = (raw: string, sourceLabel: string, prefix: string) => {
    const cleaned = raw.replace(/^[-*•]\s+/, '').replace(/\*\*/g, '').trim();
    if (cleaned.length < 18 || cleaned.length > 260) return;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    items.push({ id: `${prefix}_${items.length}`, text: cleaned, sourceLabel });
  };

  for (const exp of profile.experience || []) {
    const label = [exp.role, exp.company].filter(Boolean).join(' · ') || 'Experience';
    for (const h of exp.highlights || []) {
      pushUnique(h, label, 'exp');
    }
  }

  if (cvContent) {
    const lines = cvContent.split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (/^[-*•]\s+/.test(trimmed) && /\d|[%$€£+]|launched|led|built|reduced|increased|grew|artırdı|azaltdı|запустил|увеличил|снизил/i.test(trimmed)) {
        pushUnique(trimmed, 'CV', 'cv');
      }
      if (items.length >= 10) break;
    }
  }

  return items.slice(0, 10);
}

function assembleFullPost(post: LinkedInPostDraft): string {
  const parts = [post.hook.trim(), post.body.trim(), post.callToAction.trim()].filter(
    Boolean
  );
  if (post.hashtags.length > 0) {
    parts.push(post.hashtags.join(' '));
  }
  return parts.join('\n\n');
}

export const LinkedInPostGeneratorCard: React.FC<LinkedInPostGeneratorCardProps> = ({
  uiLang,
  profile,
  activeCvContent,
  activeCvTitle,
  linkedinPosts,
  onChangeLinkedinPosts,
  isSignedIn,
  onGoogleSignIn,
}) => {
  const t = COPY[uiLang];
  const [targetRole, setTargetRole] = useState(profile.targetRole || '');
  const [language, setLanguage] = useState<DocLanguage>(uiLang);
  const [tone, setTone] = useState<LinkedInPostTone>('insightful');
  const [format, setFormat] = useState<LinkedInPostFormat>('post');
  const [topic, setTopic] = useState('');
  const [customInput, setCustomInput] = useState('');
  const [customAchievements, setCustomAchievements] = useState<ExtractedAchievement[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [activePost, setActivePost] = useState<LinkedInPostDraft | null>(null);
  const [editedText, setEditedText] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [savedSearchQuery, setSavedSearchQuery] = useState('');
  const savedPosts = linkedinPosts;

  const downloadMarkdownFile = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDownloadActivePostMd = () => {
    if (!activePost) return;
    const text = isEditing ? editedText : assembleFullPost(activePost);
    const md = [
      `# LinkedIn Post Draft`,
      `**Tone:** ${t.tones[activePost.tone]} | **Language:** ${activePost.language.toUpperCase()} | **Created:** ${new Date(activePost.createdAt).toLocaleDateString()}`,
      '',
      text,
    ].join('\n');
    const dateKey = new Date().toISOString().slice(0, 10);
    downloadMarkdownFile(`linkedin_post_${dateKey}.md`, md);
  };

  const handleDownloadAllPostsMd = (posts: LinkedInPostDraft[]) => {
    if (posts.length === 0) return;
    const sections = posts.map((p, idx) =>
      [
        `## ${idx + 1}. ${p.hook.slice(0, 80)}`,
        `*${p.language.toUpperCase()} · ${t.tones[p.tone]} · ${new Date(p.createdAt).toLocaleDateString()}*`,
        '',
        assembleFullPost(p),
      ].join('\n')
    );
    const md = [`# LinkedIn Post Drafts (${posts.length})`, '', ...sections].join('\n\n---\n\n');
    const dateKey = new Date().toISOString().slice(0, 10);
    downloadMarkdownFile(`linkedin_posts_${dateKey}.md`, md);
  };

  // One-time migration of legacy localStorage drafts into workspace/cloud state
  useEffect(() => {
    if (linkedinPosts.length > 0) return;
    try {
      const raw = window.localStorage.getItem(SAVED_POSTS_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        onChangeLinkedinPosts(parsed.slice(0, 50));
        window.localStorage.removeItem(SAVED_POSTS_STORAGE_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, [linkedinPosts.length, onChangeLinkedinPosts]);

  useEffect(() => {
    if (!targetRole && profile.targetRole) {
      setTargetRole(profile.targetRole);
    }
  }, [profile.targetRole, targetRole]);

  const extracted = useMemo(
    () => extractAchievements(profile, activeCvContent),
    [profile, activeCvContent]
  );

  const allAchievements = useMemo(
    () => [...customAchievements, ...extracted],
    [customAchievements, extracted]
  );

  // Auto-select first 2 achievements once available so the user gets immediate value
  useEffect(() => {
    if (selectedIds.length === 0 && allAchievements.length > 0) {
      setSelectedIds(allAchievements.slice(0, 2).map((a) => a.id));
    }
  }, [allAchievements, selectedIds.length]);

  const persistSaved = (next: LinkedInPostDraft[]) => {
    onChangeLinkedinPosts(next.slice(0, 50));
  };

  const toggleAchievement = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleAddCustom = () => {
    const text = customInput.trim();
    if (!text) return;
    const id = `custom_${Date.now()}`;
    const item: ExtractedAchievement = {
      id,
      text,
      sourceLabel: uiLang === 'ru' ? 'Свой пункт' : uiLang === 'az' ? 'Öz qeydim' : 'Custom',
    };
    setCustomAchievements((prev) => [item, ...prev]);
    setSelectedIds((prev) => [id, ...prev]);
    setCustomInput('');
  };

  const handleGenerate = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (generating || !targetRole.trim()) return;
    if (!isSignedIn) {
      setError(t.signInNotice);
      return;
    }

    setGenerating(true);
    setError('');
    setIsEditing(false);

    const chosenTexts = allAchievements
      .filter((a) => selectedIds.includes(a.id))
      .map((a) => a.text)
      .slice(0, 6);

    try {
      const data = await apiJson<{ post?: LinkedInPostDraft; error?: string }>(
        '/api/linkedin/post',
        {
          method: 'POST',
          uiLang,
          body: {
            language,
            targetRole: targetRole.trim(),
            topic: topic.trim() || undefined,
            tone,
            format,
            selectedAchievements: chosenTexts.length > 0 ? chosenTexts : undefined,
            profile: {
              fullName: profile.fullName,
              industry: profile.industry,
              location: profile.location,
              yearsOfExperience: profile.yearsOfExperience,
              skills: profile.skills.slice(0, 15),
              experience: profile.experience.slice(0, 4),
            },
            cvContent: activeCvContent ? activeCvContent.slice(0, 10000) : undefined,
            uiLang,
          },
        }
      );

      if (!data.post) {
        throw new Error(data.error || 'Could not generate post');
      }

      setActivePost(data.post);
      setEditedText(assembleFullPost(data.post));
      persistSaved([data.post, ...savedPosts.filter((p) => p.id !== data.post!.id)]);
      recordDailyActivity('document');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Generation failed');
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  const displayedPostText = isEditing
    ? editedText
    : activePost
    ? editedText || assembleFullPost(activePost)
    : '';
  const charCount = displayedPostText.length;
  const hookLength = activePost?.hook.length || 0;

  return (
    <section
      id="linkedin-post-generator-card"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 sm:p-6 space-y-5 no-print"
    >
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white">
            {t.title}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
            {t.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-md self-start shrink-0">
          {(['az', 'ru', 'en'] as DocLanguage[]).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => setLanguage(code)}
              className={`px-2.5 py-1 text-xs font-semibold uppercase rounded transition-colors ${
                language === code
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {code}
            </button>
          ))}
        </div>
      </div>

      {!isSignedIn && (
        <div className="p-3.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-700 dark:text-slate-300">
          <span>{t.signInNotice}</span>
          <button
            type="button"
            onClick={onGoogleSignIn}
            className="px-3.5 py-1.5 rounded-md bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 text-white font-semibold whitespace-nowrap self-start sm:self-auto"
          >
            {t.signInBtn}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Controls Column */}
        <form onSubmit={handleGenerate} className="lg:col-span-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {t.roleLabel}
            </label>
            <input
              type="text"
              required
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              placeholder={t.rolePlaceholder}
              className="w-full px-3 py-2 text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t.toneLabel}
              </label>
              <select
                value={tone}
                onChange={(e) => setTone(e.target.value as LinkedInPostTone)}
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
              >
                {(['insightful', 'storytelling', 'contrarian', 'tactical'] as LinkedInPostTone[]).map(
                  (key) => (
                    <option key={key} value={key}>
                      {t.tones[key]}
                    </option>
                  )
                )}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t.formatLabel}
              </label>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as LinkedInPostFormat)}
                className="w-full px-3 py-2 text-xs sm:text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
              >
                {(['post', 'lessons_list', 'case_study'] as LinkedInPostFormat[]).map((key) => (
                  <option key={key} value={key}>
                    {t.formats[key]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {t.topicLabel}
            </label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder={t.topicPlaceholder}
              className="w-full px-3 py-2 text-xs sm:text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
            />
          </div>

          {/* Achievement Picker */}
          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t.achievementsLabel}
              </label>
              <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                {selectedIds.length}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {t.achievementsHint}
              {activeCvTitle ? ` · ${t.cvGroundingNote}: ${activeCvTitle}` : ''}
            </p>

            {allAchievements.length > 0 ? (
              <div className="max-h-52 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-md bg-slate-50/70 dark:bg-slate-950/60">
                {allAchievements.map((item) => {
                  const checked = selectedIds.includes(item.id);
                  return (
                    <label
                      key={item.id}
                      className={`flex items-start gap-2.5 p-2.5 cursor-pointer text-xs transition-colors ${
                        checked
                          ? 'bg-teal-50/70 dark:bg-teal-950/30 text-slate-900 dark:text-slate-100'
                          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/70 dark:hover:bg-slate-900'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleAchievement(item.id)}
                        className="mt-0.5 accent-teal-700 shrink-0"
                      />
                      <span className="min-w-0 leading-snug">
                        <span className="block">{item.text}</span>
                        <span className="block text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">
                          {item.sourceLabel}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400 p-3 rounded-md border border-dashed border-slate-300 dark:border-slate-700">
                {t.noAchievements}
              </p>
            )}

            <div className="flex gap-2">
              <input
                type="text"
                value={customInput}
                onChange={(e) => setCustomInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustom();
                  }
                }}
                placeholder={t.addCustomPlaceholder}
                className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-teal-700"
              />
              <button
                type="button"
                onClick={handleAddCustom}
                disabled={!customInput.trim()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t.addBtn}</span>
              </button>
            </div>
          </div>

          {error && (
            <p className="text-xs text-red-600 dark:text-red-400 leading-relaxed">
              {error}
            </p>
          )}

          <button
            id="linkedin-post-generate-btn"
            type="submit"
            disabled={generating || !targetRole.trim() || !isSignedIn}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded-md disabled:opacity-50 transition-colors"
          >
            {generating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{t.regeneratingBtn}</span>
              </>
            ) : activePost ? (
              <>
                <RefreshCw className="w-4 h-4" />
                <span>{t.regenerateBtn}</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>{t.generateBtn}</span>
              </>
            )}
          </button>
        </form>

        {/* Preview Column */}
        <div className="lg:col-span-7 space-y-4">
          {activePost ? (
            <article className="border border-slate-200 dark:border-slate-800 rounded-lg bg-slate-50/70 dark:bg-slate-950/70 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-slate-900">
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-950 dark:text-white truncate">
                    {profile.fullName || targetRole}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {activePost.targetRole} · {activePost.language.toUpperCase()} ·{' '}
                    {t.tones[activePost.tone]} · {t.formats[activePost.format]}
                  </div>
                </div>
                <div className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  <span
                    className={
                      charCount > LINKEDIN_MAX_CHARS
                        ? 'text-red-600 dark:text-red-400 font-semibold'
                        : ''
                    }
                  >
                    {charCount}
                  </span>
                  /{LINKEDIN_MAX_CHARS} {t.charsLabel}
                </div>
              </div>

              <div className="p-4 sm:p-5 space-y-3">
                {isEditing ? (
                  <textarea
                    rows={12}
                    value={editedText}
                    onChange={(e) => setEditedText(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm leading-relaxed rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-700 font-sans"
                  />
                ) : (
                  <div className="text-sm leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap font-sans">
                    {displayedPostText}
                  </div>
                )}

                <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 space-y-2 text-[11px]">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-slate-500 dark:text-slate-400">
                    <span
                      className={
                        hookLength <= LINKEDIN_FOLD_CHARS
                          ? 'text-teal-800 dark:text-teal-300'
                          : 'text-amber-800 dark:text-amber-300'
                      }
                    >
                      {hookLength <= LINKEDIN_FOLD_CHARS ? t.foldGood : t.foldLong} (
                      <span className="font-mono tabular-nums">{hookLength}</span>)
                    </span>
                    {activePost.sourceAchievement && (
                      <span className="truncate max-w-full">
                        {t.groundedIn}: {activePost.sourceAchievement}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => void handleCopy('full', displayedPostText)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 rounded-md transition-colors"
                    >
                      {copiedKey === 'full' ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedKey === 'full' ? t.copied : t.copyFull}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleCopy('hook', activePost.hook)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      {copiedKey === 'hook' ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedKey === 'hook' ? t.copied : t.copyHook}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleDownloadActivePostMd}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 rounded-md hover:bg-teal-100 dark:hover:bg-teal-900/60 transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>
                        {uiLang === 'az'
                          ? '.md yüklə'
                          : uiLang === 'ru'
                          ? 'Скачать .md'
                          : 'Download .md'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsEditing((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-800 dark:text-teal-300 hover:underline ml-auto"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>{isEditing ? t.doneEditBtn : t.editBtn}</span>
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ) : (
            <div className="border border-dashed border-slate-300 dark:border-slate-700 rounded-lg p-8 sm:p-10 text-center space-y-2 bg-slate-50/50 dark:bg-slate-950/40">
              <Sparkles className="w-6 h-6 text-slate-400 dark:text-slate-500 mx-auto" />
              <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                {uiLang === 'ru'
                  ? 'Здесь появится готовый пост'
                  : uiLang === 'az'
                    ? 'Hazır paylaşım burada görünəcək'
                    : 'Your drafted post will appear here'}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                {uiLang === 'ru'
                  ? 'Выберите 1–3 достижения слева, задайте тон и нажмите «Сгенерировать пост».'
                  : uiLang === 'az'
                    ? 'Soldan 1–3 nailiyyət seçin, üslubu müəyyən edin və «Paylaşım hazırla» düyməsini sıxın.'
                    : 'Pick 1–3 real wins on the left, choose your voice and format, and generate.'}
              </p>
            </div>
          )}

          {savedPosts.length > 0 && (() => {
            const normQ = savedSearchQuery.trim().toLowerCase();
            const filteredPosts = normQ
              ? savedPosts.filter((p) => {
                  const hay = [
                    p.hook,
                    p.body,
                    p.callToAction,
                    (p.hashtags || []).join(' '),
                    p.tone,
                    t.tones[p.tone],
                    p.language,
                  ]
                    .join(' ')
                    .toLowerCase();
                  return hay.includes(normQ);
                })
              : savedPosts;

            return (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-600 dark:text-slate-400">
                  <span>
                    {t.savedHeading}{' '}
                    <span className="font-mono tabular-nums">({savedPosts.length})</span>
                    {isSignedIn && (
                      <span className="font-normal text-teal-700 dark:text-teal-400">
                        {' '}
                        · {uiLang === 'ru' ? 'синхронизировано' : uiLang === 'az' ? 'buludla sinxron' : 'synced'}
                      </span>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDownloadAllPostsMd(filteredPosts)}
                    disabled={filteredPosts.length === 0}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 rounded hover:bg-teal-100 dark:hover:bg-teal-900/60 disabled:opacity-50 whitespace-nowrap"
                  >
                    <Download className="w-3 h-3" />
                    <span>
                      {uiLang === 'az'
                        ? 'Hamısını .md yüklə'
                        : uiLang === 'ru'
                        ? 'Скачать все .md'
                        : 'Export .md'}
                    </span>
                  </button>
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={savedSearchQuery}
                    onChange={(e) => setSavedSearchQuery(e.target.value)}
                    placeholder={
                      uiLang === 'az'
                        ? 'Saxlanmış paylaşımlarda axtar...'
                        : uiLang === 'ru'
                        ? 'Поиск по сохранённым постам...'
                        : 'Search saved posts...'
                    }
                    aria-label={
                      uiLang === 'az'
                        ? 'Saxlanmış paylaşımlarda axtar'
                        : uiLang === 'ru'
                        ? 'Поиск по сохранённым постам'
                        : 'Search saved posts'
                    }
                    className="w-full pl-8 pr-7 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-slate-700 rounded-md focus:outline-none focus:border-teal-700 dark:focus:border-teal-500"
                  />
                  {savedSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setSavedSearchQuery('')}
                      aria-label={uiLang === 'az' ? 'Təmizlə' : uiLang === 'ru' ? 'Очистить' : 'Clear'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {filteredPosts.length > 0 ? (
                  <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-md bg-white dark:bg-slate-900">
                    {filteredPosts.map((item) => (
                      <div
                        key={item.id}
                        className={`flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs ${
                          activePost?.id === item.id
                            ? 'bg-teal-50/50 dark:bg-teal-950/20'
                            : ''
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setActivePost(item);
                            setEditedText(assembleFullPost(item));
                            setIsEditing(false);
                          }}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                            {item.hook}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                            {item.language.toUpperCase()} · {t.tones[item.tone]} ·{' '}
                            {new Date(item.createdAt).toLocaleDateString()}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            persistSaved(savedPosts.filter((p) => p.id !== item.id));
                            if (activePost?.id === item.id) {
                              setActivePost(null);
                              setEditedText('');
                            }
                          }}
                          aria-label={t.deleteAria}
                          className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="py-4 text-xs text-center text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-800 rounded-md bg-white dark:bg-slate-900">
                    {uiLang === 'az'
                      ? 'Axtarışa uyğun paylaşım tapılmadı.'
                      : uiLang === 'ru'
                      ? 'Посты по вашему запросу не найдены.'
                      : 'No saved posts match your search.'}
                  </p>
                )}
              </div>
            );
          })()}
        </div>
      </div>
    </section>
  );
};
