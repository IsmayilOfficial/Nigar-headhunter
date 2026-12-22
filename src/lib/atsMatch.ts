import type { JobListing } from '../types.ts';

export type AtsTemplateId = 'classic' | 'modern' | 'executive';

export interface AtsSectionChecks {
  hasContact: boolean;
  hasSummary: boolean;
  hasExperience: boolean;
  hasSkills: boolean;
  hasEducation: boolean;
  wordCount: number;
}

export interface AtsMatchResult {
  score: number;
  tier: 'strong' | 'good' | 'fair' | 'low';
  matchedKeywords: string[];
  missingKeywords: string[];
  totalKeywords: number;
  sectionChecks: AtsSectionChecks;
}

const STOPWORDS = new Set([
  // English
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'have', 'has', 'are', 'was',
  'were', 'will', 'would', 'shall', 'should', 'can', 'could', 'may', 'might', 'must',
  'our', 'your', 'their', 'about', 'into', 'over', 'under', 'between', 'after', 'before',
  'through', 'during', 'above', 'below', 'while', 'where', 'when', 'which', 'what', 'who',
  'how', 'why', 'all', 'any', 'both', 'each', 'few', 'more', 'most', 'other', 'some',
  'such', 'only', 'own', 'same', 'than', 'too', 'very', 'just', 'also', 'well', 'work',
  'working', 'role', 'team', 'company', 'experience', 'years', 'year', 'ability', 'strong',
  'good', 'excellent', 'skills', 'skill', 'required', 'requirements', 'preferred', 'plus',
  'responsibilities', 'responsible', 'including', 'across', 'within', 'using', 'based',
  'related', 'degree', 'bachelor', 'master', 'knowledge', 'understanding', 'high', 'level',
  'full', 'time', 'part', 'remote', 'hybrid', 'onsite', 'office', 'baku', 'azerbaijan',
  'job', 'position', 'candidate', 'looking', 'join', 'new', 'help', 'build', 'drive',
  'ensure', 'support', 'manage', 'management', 'develop', 'development', 'business',
  // Azerbaijani
  'və', 'ile', 'ilə', 'üçün', 'olan', 'olaraq', 'kimi', 'daha', 'həm', 'lakin', 'amma',
  'tələblər', 'vəzifə', 'öhdəliklər', 'təcrübə', 'bacarıqlar', 'şirkət', 'komanda',
  'iş', 'üzrə', 'haqqında', 'qədər', 'sonra', 'əvvəl', 'bütün', 'hər', 'çox', 'əsas',
  'yüksək', 'yaxşı', 'bilik', 'bilikləri', 'təhsil', 'ali', 'işçi', 'namizəd', 'bakı',
  'azərbaycan', 'tələb', 'olunur', 'sahəsində', 'minimum', 'ən', 'az', 'il', 'ay',
  // Russian
  'и', 'в', 'во', 'не', 'что', 'он', 'на', 'я', 'с', 'со', 'как', 'а', 'то', 'все',
  'она', 'так', 'его', 'но', 'да', 'ты', 'к', 'у', 'же', 'вы', 'за', 'бы', 'по',
  'только', 'ее', 'мне', 'было', 'вот', 'от', 'меня', 'еще', 'нет', 'о', 'из', 'ему',
  'теперь', 'когда', 'даже', 'ну', 'вдруг', 'ли', 'если', 'уже', 'или', 'ни', 'быть',
  'был', 'него', 'до', 'вас', 'нибудь', 'опять', 'уж', 'вам', 'ведь', 'там', 'потом',
  'для', 'при', 'без', 'под', 'над', 'про', 'опыт', 'работы', 'лет', 'года', 'знание',
  'навыки', 'требования', 'обязанности', 'команда', 'компания', 'баку', 'азербайджан',
  'умение', 'готовность', 'высшее', 'образование', 'уровень', 'владение', 'работа',
  'задачи', 'условия', 'плюсом', 'будет', 'приветствуется', 'отличное', 'хорошее',
]);

const KNOWN_PHRASES = [
  'power bi',
  'google analytics',
  'project management',
  'product management',
  'data analysis',
  'machine learning',
  'deep learning',
  'ci/cd',
  'unit economics',
  'financial modeling',
  'risk management',
  'stakeholder management',
  'supply chain',
  'customer success',
  'a/b testing',
  'rest api',
  'node.js',
  'next.js',
  'vue.js',
  'react native',
  'spring boot',
  'c#',
  'c++',
  'asp.net',
  'ms excel',
  'sql server',
  'human resources',
  'talent acquisition',
  'digital marketing',
  'business intelligence',
  'agile',
  'scrum',
  'kanban',
  'sap',
  'erp',
  'crm',
  'kpi',
  'okr',
  'b2b',
  'b2c',
  'saas',
  'etl',
  'aws',
  'gcp',
  'azure',
  'docker',
  'kubernetes',
  'terraform',
  'python',
  'typescript',
  'javascript',
  'java',
  'golang',
  'kotlin',
  'swift',
  'flutter',
  'sql',
  'postgresql',
  'mysql',
  'mongodb',
  'redis',
  'tableau',
  'excel',
  'figma',
  'jira',
  'confluence',
  'git',
  'linux',
  'ifrs',
  'acca',
  'cfa',
  'pmp',
  'seo',
  'sem',
  'ppc',
];

function normalizeForSearch(text: string): string {
  return text
    .toLowerCase()
    .replace(/[`*_~>#]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function keywordMatchesText(keyword: string, normalizedDoc: string): boolean {
  const target = keyword.toLowerCase().trim();
  if (!target) return false;
  if (target.includes(' ') || target.includes('+') || target.includes('#') || target.includes('/')) {
    return normalizedDoc.includes(target);
  }
  const escaped = escapeRegExp(target);
  const re = new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}($|[^\\p{L}\\p{N}])`, 'u');
  if (re.test(normalizedDoc)) return true;
  // Soft prefix check for inflected AZ/RU tokens (length >= 6)
  if (target.length >= 6) {
    const stem = escapeRegExp(target.slice(0, Math.min(target.length - 1, 7)));
    const stemRe = new RegExp(`(^|[^\\p{L}\\p{N}])${stem}`, 'u');
    return stemRe.test(normalizedDoc);
  }
  return false;
}

export function extractTargetKeywords(options: {
  job?: JobListing | null;
  customJobText?: string;
  maxKeywords?: number;
}): string[] {
  const maxKeywords = options.maxKeywords ?? 24;
  const parts: string[] = [];

  if (options.job) {
    if (options.job.title) parts.push(options.job.title);
    if (Array.isArray(options.job.requirements)) {
      parts.push(options.job.requirements.join('\n'));
    }
    if (Array.isArray(options.job.missingGaps)) {
      parts.push(options.job.missingGaps.join('\n'));
    }
    if (options.job.whyItFits) parts.push(options.job.whyItFits);
  }

  if (options.customJobText?.trim()) {
    parts.push(options.customJobText.trim());
  }

  const combinedRaw = parts.join('\n');
  if (!combinedRaw.trim()) return [];

  const normalizedSource = normalizeForSearch(combinedRaw);
  const scored = new Map<string, { display: string; weight: number }>();

  const addCandidate = (rawToken: string, weight: number) => {
    const clean = rawToken.trim().replace(/^[,.;:()[\]{}"'«»-]+|[,.;:()[\]{}"'«»-]+$/g, '');
    if (!clean) return;
    const key = clean.toLowerCase();
    if (key.length < 2 || /^\d+$/.test(key)) return;
    if (STOPWORDS.has(key)) return;
    const existing = scored.get(key);
    if (existing) {
      existing.weight += weight;
      if (/[A-Z]/.test(clean) && !/[A-Z]/.test(existing.display)) {
        existing.display = clean;
      }
    } else {
      scored.set(key, { display: clean, weight });
    }
  };

  // 1. Prioritize known technical/domain phrases found in the JD
  for (const phrase of KNOWN_PHRASES) {
    if (keywordMatchesText(phrase, normalizedSource)) {
      const display = phrase.length <= 4 ? phrase.toUpperCase() : phrase;
      addCandidate(display, 5);
    }
  }

  // 2. Boost explicit missingGaps from the saved job (already extracted by search)
  if (options.job && Array.isArray(options.job.missingGaps)) {
    for (const gap of options.job.missingGaps) {
      const trimmed = gap.trim();
      if (trimmed.length >= 2 && trimmed.length <= 36) {
        addCandidate(trimmed, 4);
      }
    }
  }

  // 3. Extract meaningful words/acronyms from the text (Unicode-aware for AZ & RU)
  const rawTokens = combinedRaw.match(/[\p{L}\p{N}][+\-#/.\p{L}\p{N}]{1,28}/gu) || [];
  for (const token of rawTokens) {
    const lower = token.toLowerCase();
    if (STOPWORDS.has(lower)) continue;
    // Skip URLs or long dashed IDs
    if (/^https?:/.test(lower) || /^\d+[-\d]*$/.test(lower)) continue;
    const isAcronym = /^[A-Z0-9]{2,6}$/.test(token);
    const hasTechPunct = /[+#.]/.test(token);
    const weight = isAcronym ? 3 : hasTechPunct ? 3 : lower.length >= 5 ? 1.4 : 0.8;
    addCandidate(token, weight);
  }

  return [...scored.values()]
    .sort((a, b) => b.weight - a.weight || a.display.localeCompare(b.display))
    .slice(0, maxKeywords)
    .map((item) => item.display);
}

export function analyzeDocumentSections(content: string): AtsSectionChecks {
  const lower = content.toLowerCase();
  const hasEmail = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(content);
  const hasPhone = /(\+?\d[\d\s\-()]{6,}\d)/.test(content);
  const words = content
    .replace(/[`*_#>-]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  return {
    hasContact: hasEmail || hasPhone,
    hasSummary: /(summary|profile|about|xülasə|haqqında|о себе|профиль|резюме)/i.test(lower),
    hasExperience: /(experience|employment|career|iş təcrübəsi|təcrübə|опыт работы|опыт)/i.test(lower),
    hasSkills: /(skills|competenc|texnologiy|bacarıq|навыки|компетенци|стек)/i.test(lower),
    hasEducation: /(education|university|bachelor|master|təhsil|universitet|образование|университет)/i.test(lower),
    wordCount: words.length,
  };
}

export function computeAtsKeywordMatch(options: {
  documentContent: string;
  job?: JobListing | null;
  customJobText?: string;
}): AtsMatchResult {
  const docContent = options.documentContent || '';
  const sectionChecks = analyzeDocumentSections(docContent);
  const keywords = extractTargetKeywords({
    job: options.job,
    customJobText: options.customJobText,
    maxKeywords: 24,
  });

  if (keywords.length === 0) {
    return {
      score: 0,
      tier: 'low',
      matchedKeywords: [],
      missingKeywords: [],
      totalKeywords: 0,
      sectionChecks,
    };
  }

  const normalizedDoc = normalizeForSearch(docContent);
  const matchedKeywords: string[] = [];
  const missingKeywords: string[] = [];

  for (const kw of keywords) {
    if (keywordMatchesText(kw, normalizedDoc)) {
      matchedKeywords.push(kw);
    } else {
      missingKeywords.push(kw);
    }
  }

  const score = Math.round((matchedKeywords.length / keywords.length) * 100);
  const tier: AtsMatchResult['tier'] =
    score >= 75 ? 'strong' : score >= 55 ? 'good' : score >= 35 ? 'fair' : 'low';

  return {
    score,
    tier,
    matchedKeywords,
    missingKeywords,
    totalKeywords: keywords.length,
    sectionChecks,
  };
}
