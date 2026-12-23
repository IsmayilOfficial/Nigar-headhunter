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
  matchedViaSynonym: Record<string, string>;
}

const STOPWORDS = new Set([
  // English (core + JD/commentary prose noise)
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
  'direct', 'match', 'matches', 'slight', 'stretch', 'record', 'track', 'wins', 'win',
  'background', 'exposure', 'managing', 'reports', 'report', 'local', 'people', 'fluent',
  'async', 'ecosystem', 'on', 'in', 'at', 'to', 'by', 'of', 'or', 'an', 'as', 'is', 'it',
  'be', 'proven', 'hands', 'ability', 'solid', 'deep', 'wide', 'minimum', 'bonus',
  'nice', 'ideal', 'great', 'fast', 'paced', 'dynamic', 'ability', 'must', 'need',
  // Azerbaijani
  'və', 'ile', 'ilə', 'üçün', 'olan', 'olaraq', 'kimi', 'daha', 'həm', 'lakin', 'amma',
  'tələblər', 'vəzifə', 'öhdəliklər', 'təcrübə', 'bacarıqlar', 'şirkət', 'komanda',
  'iş', 'üzrə', 'haqqında', 'qədər', 'sonra', 'əvvəl', 'bütün', 'hər', 'çox', 'əsas',
  'yüksək', 'yaxşı', 'bilik', 'bilikləri', 'təhsil', 'ali', 'işçi', 'namizəd', 'bakı',
  'azərbaycan', 'tələb', 'olunur', 'sahəsində', 'minimum', 'ən', 'az', 'il', 'ay',
  'uyğun', 'güclü', 'səlis', 'üstünlükdür', 'verilir',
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
  'сильный', 'сильные', 'подтверждённый', 'свободный', 'прямое', 'совпадение',
]);

// Deterministic synonym equivalence groups (case-insensitive)
const SYNONYM_GROUPS: string[][] = [
  ['pm', 'product manager', 'product management'],
  ['a/b testing', 'a/b tests', 'experimentation', 'ab testing'],
  ['sql', 'postgresql', 'mysql', 'sql server'],
  ['js', 'javascript'],
  ['ts', 'typescript'],
  ['k8s', 'kubernetes'],
  ['ci/cd', 'cicd', 'github actions', 'gitlab ci', 'jenkins'],
  ['bi', 'business intelligence', 'power bi', 'tableau', 'looker'],
  ['ml', 'machine learning'],
  ['dl', 'deep learning'],
  ['okr', 'okrs'],
  ['kpi', 'kpis', 'metrics'],
  ['hr', 'human resources', 'talent acquisition'],
  ['qa', 'quality assurance', 'automated testing'],
  ['api', 'rest api', 'apis', 'openapi'],
  ['b2b', 'enterprise', 'merchant'],
  ['saas', 'software as a service', 'cloud platform'],
  ['english', 'eng', 'c1', 'c2', 'b2'],
  ['azerbaijani', 'azərbaycan', 'az/en'],
  ['funnel', 'onboarding', 'activation', 'retention'],
  ['agile', 'scrum', 'kanban', 'pspo'],
  ['roadmap', 'roadmapping', 'product strategy'],
  ['analytics', 'data analysis', 'funnel analytics'],
  ['stakeholder management', 'stakeholders', 'cross-functional'],
  ['risk', 'compliance', 'regulatory'],
];

const KNOWN_PHRASES = [
  'power bi',
  'google analytics',
  'project management',
  'product management',
  'product manager',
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
  'open banking',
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
  'plg',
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

function directKeywordMatchesText(keyword: string, normalizedDoc: string): boolean {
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

function matchKeywordWithSynonyms(
  keyword: string,
  normalizedDoc: string
): { matched: boolean; via?: string } {
  if (directKeywordMatchesText(keyword, normalizedDoc)) {
    return { matched: true };
  }
  const lower = keyword.toLowerCase().trim();
  // Composite slash language tokens like "AZ/EN"
  if (lower.includes('/')) {
    const parts = lower.split('/').map((p) => p.trim()).filter(Boolean);
    if (parts.length === 2 && parts.every((p) => p.length >= 2)) {
      const partHits = parts.map((p) => matchKeywordWithSynonyms(p, normalizedDoc));
      if (partHits.every((h) => h.matched)) {
        return { matched: true, via: partHits.map((h, i) => h.via || parts[i].toUpperCase()).join(' + ') };
      }
    }
  }
  for (const group of SYNONYM_GROUPS) {
    if (!group.includes(lower)) continue;
    for (const candidate of group) {
      if (candidate === lower) continue;
      if (directKeywordMatchesText(candidate, normalizedDoc)) {
        return { matched: true, via: candidate };
      }
    }
  }
  return { matched: false };
}

function isNoisyToken(token: string): boolean {
  const key = token.toLowerCase().trim();
  if (!key || key.length < 2) return true;
  // Skip bare numbers and "5+", "3+" style year counts
  if (/^\d+\+?$/.test(key) || /^\d+[-\d]*$/.test(key)) return true;
  if (/^https?:/.test(key)) return true;
  return STOPWORDS.has(key);
}

export function extractTargetKeywords(options: {
  job?: JobListing | null;
  customJobText?: string;
  maxKeywords?: number;
}): string[] {
  const maxKeywords = options.maxKeywords ?? 24;
  const parts: string[] = [];

  if (options.job) {
    // Only extract from factual job fields — NEVER from whyItFits commentary
    if (options.job.title) parts.push(options.job.title);
    if (Array.isArray(options.job.requirements)) {
      parts.push(options.job.requirements.join('\n'));
    }
    if (Array.isArray(options.job.missingGaps)) {
      parts.push(options.job.missingGaps.join('\n'));
    }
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
    if (!clean || isNoisyToken(clean)) return;
    const key = clean.toLowerCase();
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

  // 1. Prioritize known technical/domain phrases found in factual JD fields
  for (const phrase of KNOWN_PHRASES) {
    if (directKeywordMatchesText(phrase, normalizedSource)) {
      const display = phrase.length <= 4 ? phrase.toUpperCase() : phrase;
      addCandidate(display, 5);
    }
  }

  // 2. Keep concise gap terms (<= 3 words) directly; longer gap sentences contribute via tokenization below
  if (options.job && Array.isArray(options.job.missingGaps)) {
    for (const gap of options.job.missingGaps) {
      const trimmed = gap.trim();
      const wordCount = trimmed.split(/\s+/).filter(Boolean).length;
      if (wordCount >= 1 && wordCount <= 3 && trimmed.length >= 2 && trimmed.length <= 32) {
        addCandidate(trimmed, 4);
      }
    }
  }

  // 3. Extract meaningful words/acronyms (Unicode-aware for AZ & RU)
  const rawTokens = combinedRaw.match(/[\p{L}\p{N}][+\-#/.\p{L}\p{N}]{1,28}/gu) || [];
  for (const token of rawTokens) {
    if (isNoisyToken(token)) continue;
    const lower = token.toLowerCase();
    const isAcronym = /^[A-Z0-9]{2,6}$/.test(token);
    const hasTechPunct = /[+#.]/.test(token);
    const weight = isAcronym ? 3 : hasTechPunct ? 3 : lower.length >= 5 ? 1.4 : 0.8;
    addCandidate(token, weight);
  }

  const sorted = [...scored.values()].sort(
    (a, b) => b.weight - a.weight || a.display.localeCompare(b.display)
  );

  // Track multi-word phrases first so sub-words don't double-count the same JD phrase
  const selectedPhrases: string[] = [];
  for (const item of sorted) {
    if (item.display.includes(' ')) {
      selectedPhrases.push(item.display.toLowerCase());
    }
  }

  let residualSource = normalizedSource;
  for (const phrase of selectedPhrases) {
    residualSource = residualSource.replace(new RegExp(escapeRegExp(phrase), 'g'), ' ');
  }

  const deduped = sorted.filter((item) => {
    const lower = item.display.toLowerCase();
    if (lower.includes(' ')) return true;
    const isSubwordOfPhrase = selectedPhrases.some((phrase) =>
      phrase.split(/\s+/).includes(lower)
    );
    if (!isSubwordOfPhrase) return true;
    return directKeywordMatchesText(lower, residualSource);
  });

  return deduped.slice(0, maxKeywords).map((item) => item.display);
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
      matchedViaSynonym: {},
    };
  }

  const normalizedDoc = normalizeForSearch(docContent);
  const matchedKeywords: string[] = [];
  const missingKeywords: string[] = [];
  const matchedViaSynonym: Record<string, string> = {};

  for (const kw of keywords) {
    const result = matchKeywordWithSynonyms(kw, normalizedDoc);
    if (result.matched) {
      matchedKeywords.push(kw);
      if (result.via) {
        matchedViaSynonym[kw] = result.via;
      }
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
    matchedViaSynonym,
  };
}
