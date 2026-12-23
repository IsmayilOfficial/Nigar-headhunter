import type express from 'express';
import { AsyncLocalStorage } from 'node:async_hooks';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import type { UiLanguage } from '../src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function loadFirebaseProjectId(): string {
  if (process.env.FIREBASE_PROJECT_ID?.trim()) {
    return process.env.FIREBASE_PROJECT_ID.trim();
  }
  try {
    const cfgPath = path.join(ROOT_DIR, 'firebase-applet-config.json');
    const raw = fs.readFileSync(cfgPath, 'utf-8');
    const parsed = JSON.parse(raw) as { projectId?: string };
    if (parsed.projectId?.trim()) {
      return parsed.projectId.trim();
    }
  } catch {
    // fallback handled below
  }
  return '';
}

const FIREBASE_PROJECT_ID = loadFirebaseProjectId();
if (getApps().length === 0) {
  initializeApp(
    FIREBASE_PROJECT_ID ? { projectId: FIREBASE_PROJECT_ID } : undefined
  );
}

export interface AuthenticatedUser {
  uid: string;
  email?: string;
}

export interface AuthenticatedRequest extends express.Request {
  user?: AuthenticatedUser;
}

export function detectRequestLang(req: express.Request): UiLanguage {
  const headerLang = String(req.headers['x-ui-lang'] || '')
    .trim()
    .toLowerCase();
  if (headerLang === 'ru') return 'ru';
  if (headerLang === 'en') return 'en';
  if (headerLang === 'az') return 'az';
  const body = req.body as { uiLang?: unknown; language?: unknown } | undefined;
  if (body?.uiLang === 'ru' || body?.language === 'ru') return 'ru';
  if (body?.uiLang === 'en' || body?.language === 'en') return 'en';
  return 'az';
}

export function extractBearerToken(req: express.Request): string | null {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return null;
  const token = auth.slice('Bearer '.length).trim();
  return token || null;
}

export function extractGoogleAccessToken(req: express.Request): string | null {
  const headerVal = req.headers['x-google-access-token'];
  if (typeof headerVal === 'string' && headerVal.trim()) {
    return headerVal.trim();
  }
  return null;
}

/**
 * Redacts sensitive tokens, keys, and long PII from error strings before logging.
 */
export function redactSensitiveText(input: string): string {
  return input
    .replace(/Bearer\s+[A-Za-z0-9._~+/-]+=*/gi, 'Bearer [REDACTED]')
    .replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, '[JWT_REDACTED]')
    .replace(/\bya29\.[A-Za-z0-9._-]+\b/g, '[OAUTH_REDACTED]')
    .replace(/\bAIza[0-9A-Za-z_-]{20,}\b/g, '[API_KEY_REDACTED]')
    .slice(0, 300);
}

export function logSafeError(context: string, err: unknown, uid?: string) {
  const rawMsg = err instanceof Error ? err.message : 'Unexpected server error';
  const safeMsg = redactSensitiveText(rawMsg);
  const uidLabel = uid ? ` [uid:${uid.slice(0, 8)}...]` : '';
  console.error(`[${context}]${uidLabel}: ${safeMsg}`);
}

export async function requireFirebaseAuth(
  req: AuthenticatedRequest,
  res: express.Response,
  next: express.NextFunction
) {
  if (req.path === '/health' || req.originalUrl === '/api/health') {
    next();
    return;
  }

  const lang = detectRequestLang(req);
  const idToken = extractBearerToken(req);
  if (!idToken) {
    res.status(401).json({
      code: 'UNAUTHORIZED',
      error:
        lang === 'ru'
          ? 'Требуется вход через Google для доступа к API (401).'
          : lang === 'en'
          ? 'Google sign-in is required to access the API (401).'
          : 'API xidmətlərindən istifadə etmək üçün Google hesabınızla daxil olun (401).',
    });
    return;
  }

  try {
    const decoded = await getAuth().verifyIdToken(idToken);
    req.user = {
      uid: decoded.uid,
      email: typeof decoded.email === 'string' ? decoded.email : undefined,
    };
    next();
  } catch {
    res.status(401).json({
      code: 'UNAUTHORIZED',
      error:
        lang === 'ru'
          ? 'Сессия истекла или токен недействителен. Войдите через Google заново (401).'
          : lang === 'en'
          ? 'Your session has expired or the token is invalid. Please sign in with Google again (401).'
          : 'Sessiya müddəti bitib və ya token etibarsızdır. Yenidən Google ilə daxil olun (401).',
    });
  }
}

function buildAllowedOrigins(): Set<string> {
  const origins = new Set<string>([
    'http://localhost:3000',
    'http://127.0.0.1:3000',
  ]);

  const addOrigin = (candidate?: string) => {
    const clean = (candidate || '').trim();
    if (!clean || clean === 'MY_APP_URL') return;
    try {
      const parsed = new URL(clean);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        origins.add(parsed.origin);
        if (parsed.hostname.startsWith('ais-dev-')) {
          origins.add(
            `${parsed.protocol}//${parsed.hostname.replace(/^ais-dev-/, 'ais-pre-')}${parsed.port ? `:${parsed.port}` : ''}`
          );
        } else if (parsed.hostname.startsWith('ais-pre-')) {
          origins.add(
            `${parsed.protocol}//${parsed.hostname.replace(/^ais-pre-/, 'ais-dev-')}${parsed.port ? `:${parsed.port}` : ''}`
          );
        }
      }
    } catch {
      // ignore invalid URL entries
    }
  };

  addOrigin(process.env.APP_URL);
  const extras = (process.env.CORS_ALLOWED_ORIGINS || '').split(',');
  for (const item of extras) {
    addOrigin(item);
  }
  return origins;
}

const ALLOWED_ORIGINS = buildAllowedOrigins();

export const corsMiddleware = cors({
  origin: (origin, callback) => {
    if (!origin) {
      callback(null, true);
      return;
    }
    if (ALLOWED_ORIGINS.has(origin)) {
      callback(null, true);
      return;
    }
    callback(new Error('CORS_ORIGIN_NOT_ALLOWED'));
  },
  methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'X-Google-Access-Token',
    'X-UI-Lang',
  ],
  exposedHeaders: ['Retry-After', 'Content-Disposition', 'X-Pdf-Filename'],
  credentials: true,
  maxAge: 600,
});

export function corsErrorHandler(
  err: unknown,
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  if (err instanceof Error && err.message === 'CORS_ORIGIN_NOT_ALLOWED') {
    const lang = detectRequestLang(req);
    res.status(403).json({
      code: 'CORS_FORBIDDEN',
      error:
        lang === 'ru'
          ? 'Доступ с данного домена запрещён политикой CORS.'
          : lang === 'en'
          ? 'Access from this origin is blocked by CORS policy.'
          : 'Bu domendən sorğu göndərmək CORS siyasəti ilə məhdudlaşdırılıb.',
    });
    return;
  }
  next(err);
}

export function createHelmetMiddleware() {
  const isProd = process.env.NODE_ENV === 'production';
  return helmet({
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    crossOriginEmbedderPolicy: false,
    contentSecurityPolicy: isProd
      ? {
          directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'", 'https://apis.google.com'],
            styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
            fontSrc: ["'self'", 'https://fonts.gstatic.com'],
            imgSrc: ["'self'", 'data:', 'https:'],
            connectSrc: [
              "'self'",
              'https://*.googleapis.com',
              'https://*.firebaseapp.com',
              'https://identitytoolkit.googleapis.com',
              'https://securetoken.googleapis.com',
            ],
            frameSrc: [
              "'self'",
              'https://*.firebaseapp.com',
              'https://accounts.google.com',
            ],
            objectSrc: ["'none'"],
            baseUri: ["'self'"],
          },
        }
      : false,
  });
}

function createUidKeyGenerator() {
  return (req: AuthenticatedRequest): string => {
    return req.user?.uid || req.ip || 'unauthenticated';
  };
}

function getRetryAfterSeconds(req: express.Request, windowMs: number): number {
  const rateInfo = (req as express.Request & { rateLimit?: { resetTime?: Date } })
    .rateLimit;
  if (rateInfo?.resetTime instanceof Date) {
    const diffSec = Math.ceil((rateInfo.resetTime.getTime() - Date.now()) / 1000);
    if (diffSec > 0) return diffSec;
  }
  return Math.max(1, Math.ceil(windowMs / 1000));
}

export const generalApiLimiter = rateLimit({
  windowMs: 60_000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: createUidKeyGenerator(),
  validate: { keyGeneratorIpFallback: false },
  skip: (req) => req.path === '/health' || req.originalUrl === '/api/health',
  handler: (req, res) => {
    const lang = detectRequestLang(req);
    const retryAfterSec = getRetryAfterSeconds(req, 60_000);
    res.setHeader('Retry-After', String(retryAfterSec));
    res.status(429).json({
      code: 'RATE_LIMITED',
      retryAfterSeconds: retryAfterSec,
      error:
        lang === 'ru'
          ? `Слишком много запросов (лимит 30/мин). Повторите попытку через ${retryAfterSec} сек.`
          : lang === 'en'
          ? `Too many requests (limit 30/min). Please try again in ${retryAfterSec}s.`
          : `Çox sayda sorğu göndərildi (limit 30/dəq). Zəhmət olmasa ${retryAfterSec} saniyə sonra yenidən cəhd edin.`,
    });
  },
});

export const searchGroundedLimiter = rateLimit({
  windowMs: 60_000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: createUidKeyGenerator(),
  validate: { keyGeneratorIpFallback: false },
  handler: (req, res) => {
    const lang = detectRequestLang(req);
    const retryAfterSec = getRetryAfterSeconds(req, 60_000);
    res.setHeader('Retry-After', String(retryAfterSec));
    res.status(429).json({
      code: 'SEARCH_RATE_LIMITED',
      retryAfterSeconds: retryAfterSec,
      error:
        lang === 'ru'
          ? `Превышен лимит поисковых запросов (10/мин). Повторите через ${retryAfterSec} сек.`
          : lang === 'en'
          ? `Search-grounded request rate limit reached (10/min). Please retry in ${retryAfterSec}s.`
          : `Veb-axtarış əsaslı sorğu limiti dolub (10/dəq). Zəhmət olmasa ${retryAfterSec} saniyə sonra cəhd edin.`,
    });
  },
});

// Per-user daily Gemini API call budget
const DEFAULT_DAILY_GEMINI_BUDGET = 100;
const parsedDailyBudget = Number(process.env.GEMINI_DAILY_BUDGET_PER_USER);
export const DAILY_GEMINI_BUDGET_PER_USER =
  Number.isFinite(parsedDailyBudget) && parsedDailyBudget > 0
    ? Math.floor(parsedDailyBudget)
    : DEFAULT_DAILY_GEMINI_BUDGET;

interface DailyUsageEntry {
  dayKey: string;
  count: number;
}

const dailyUsageByUid = new Map<string, DailyUsageEntry>();

function getUtcDayKey(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function secondsUntilUtcMidnight(now = new Date()): number {
  const tomorrowUtc = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1,
    0,
    0,
    0,
    0
  );
  return Math.max(1, Math.ceil((tomorrowUtc - now.getTime()) / 1000));
}

export class DailyBudgetExceededError extends Error {
  readonly retryAfterSeconds: number;
  constructor(retryAfterSeconds: number) {
    super('DAILY_GEMINI_BUDGET_EXCEEDED');
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export const geminiUserContext = new AsyncLocalStorage<{ uid: string }>();

export function runWithUserBudgetContext(
  req: AuthenticatedRequest,
  _res: express.Response,
  next: express.NextFunction
) {
  const uid = req.user?.uid;
  if (!uid) {
    next();
    return;
  }
  geminiUserContext.run({ uid }, () => next());
}

export function assertWithinDailyGeminiBudget(uid?: string) {
  if (!uid) return;
  const todayKey = getUtcDayKey();
  const entry = dailyUsageByUid.get(uid);
  if (entry && entry.dayKey === todayKey && entry.count >= DAILY_GEMINI_BUDGET_PER_USER) {
    throw new DailyBudgetExceededError(secondsUntilUtcMidnight());
  }
}

export function consumeDailyGeminiCall(uid?: string) {
  if (!uid) return;
  const todayKey = getUtcDayKey();

  // Prune stale days periodically to prevent unbounded map growth
  if (dailyUsageByUid.size > 1000) {
    for (const [k, v] of dailyUsageByUid.entries()) {
      if (v.dayKey !== todayKey) {
        dailyUsageByUid.delete(k);
      }
    }
  }

  const existing = dailyUsageByUid.get(uid);
  if (!existing || existing.dayKey !== todayKey) {
    dailyUsageByUid.set(uid, { dayKey: todayKey, count: 1 });
    return;
  }
  if (existing.count >= DAILY_GEMINI_BUDGET_PER_USER) {
    throw new DailyBudgetExceededError(secondsUntilUtcMidnight());
  }
  existing.count += 1;
}

export function requireDailyGeminiBudget(
  req: AuthenticatedRequest,
  res: express.Response,
  next: express.NextFunction
) {
  try {
    assertWithinDailyGeminiBudget(req.user?.uid);
    next();
  } catch (err) {
    if (err instanceof DailyBudgetExceededError) {
      const lang = detectRequestLang(req);
      res.setHeader('Retry-After', String(err.retryAfterSeconds));
      res.status(429).json({
        code: 'DAILY_BUDGET_EXCEEDED',
        retryAfterSeconds: err.retryAfterSeconds,
        error:
          lang === 'ru'
            ? `Дневной лимит AI-запросов (${DAILY_GEMINI_BUDGET_PER_USER}/день) исчерпан. Повторите завтра.`
            : lang === 'en'
            ? `Daily AI request budget (${DAILY_GEMINI_BUDGET_PER_USER}/day) reached. Please try again tomorrow.`
            : `Gündəlik AI sorğu büdcəsi (${DAILY_GEMINI_BUDGET_PER_USER}/gün) dolub. Sabah yenidən cəhd edin.`,
      });
      return;
    }
    next(err);
  }
}
