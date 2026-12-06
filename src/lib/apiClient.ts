import type { UiLanguage } from '../types.ts';
import { getCurrentFirebaseUser, getFirebaseIdToken } from './firebaseAuth.ts';
import { UI_COPY } from './i18n.ts';

export class ApiClientError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly retryAfterSeconds?: number;

  constructor(
    message: string,
    status: number,
    code?: string,
    retryAfterSeconds?: number
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export interface GlobalApiErrorEvent {
  status: number;
  code?: string;
  message: string;
  retryAfterSeconds?: number;
}

type ApiErrorListener = (event: GlobalApiErrorEvent) => void;
let globalErrorListener: ApiErrorListener | null = null;

export function setGlobalApiErrorListener(listener: ApiErrorListener | null) {
  globalErrorListener = listener;
}

export interface ApiFetchOptions extends Omit<RequestInit, 'body'> {
  uiLang?: UiLanguage;
  googleAccessToken?: string | null;
  body?: unknown;
}

function resolveLocalizedError(
  status: number,
  uiLang: UiLanguage,
  serverPayload?: { code?: string; error?: string; retryAfterSeconds?: number },
  retryAfterHeader?: string | null
): { message: string; code?: string; retryAfterSeconds?: number } {
  const t = UI_COPY[uiLang].apiErrors;
  const code = serverPayload?.code;
  const parsedHeaderRetry = retryAfterHeader ? Number(retryAfterHeader) : NaN;
  const retryAfterSeconds =
    typeof serverPayload?.retryAfterSeconds === 'number' &&
    Number.isFinite(serverPayload.retryAfterSeconds)
      ? Math.max(1, Math.ceil(serverPayload.retryAfterSeconds))
      : Number.isFinite(parsedHeaderRetry) && parsedHeaderRetry > 0
      ? Math.ceil(parsedHeaderRetry)
      : undefined;

  if (status === 401) {
    if (code === 'WORKSPACE_AUTH_REQUIRED') {
      return {
        code,
        message: t.workspaceAuthRequired,
      };
    }
    return {
      code: code || 'UNAUTHORIZED',
      message: serverPayload?.error || t.authRequired,
    };
  }

  if (status === 429) {
    if (code === 'DAILY_BUDGET_EXCEEDED') {
      return {
        code,
        retryAfterSeconds,
        message: serverPayload?.error || t.dailyBudgetExceeded,
      };
    }
    const waitSeconds = retryAfterSeconds ?? 30;
    const msg =
      serverPayload?.error ||
      t.rateLimited.replace('{seconds}', String(waitSeconds));
    return {
      code: code || 'RATE_LIMITED',
      retryAfterSeconds: waitSeconds,
      message: msg,
    };
  }

  if (status === 413) {
    return {
      code: code || 'PAYLOAD_TOO_LARGE',
      message: serverPayload?.error || t.payloadTooLarge,
    };
  }

  return {
    code,
    message: serverPayload?.error || t.genericError,
  };
}

export async function apiFetch(
  url: string,
  options: ApiFetchOptions = {}
): Promise<Response> {
  const {
    uiLang = 'az',
    googleAccessToken,
    body,
    headers: customHeaders,
    ...restInit
  } = options;

  const buildRequest = async (forceRefreshToken: boolean) => {
    const headers = new Headers(customHeaders);
    headers.set('X-UI-Lang', uiLang);

    const idToken = await getFirebaseIdToken(forceRefreshToken);
    if (idToken) {
      headers.set('Authorization', `Bearer ${idToken}`);
    }
    if (googleAccessToken) {
      headers.set('X-Google-Access-Token', googleAccessToken);
    }

    let serializedBody: BodyInit | undefined;
    if (body !== undefined) {
      if (typeof body === 'string' || body instanceof FormData || body instanceof Blob) {
        serializedBody = body;
      } else {
        if (!headers.has('Content-Type')) {
          headers.set('Content-Type', 'application/json');
        }
        serializedBody = JSON.stringify(body);
      }
    }

    return fetch(url, {
      ...restInit,
      headers,
      body: serializedBody,
    });
  };

  let res = await buildRequest(false);

  // If Firebase session exists and token expired server-side, refresh once automatically
  if (res.status === 401 && getCurrentFirebaseUser()) {
    const clone = res.clone();
    let payload: { code?: string } | undefined;
    try {
      payload = (await clone.json()) as { code?: string };
    } catch {
      payload = undefined;
    }
    if (payload?.code !== 'WORKSPACE_AUTH_REQUIRED') {
      res = await buildRequest(true);
    }
  }

  if (!res.ok) {
    let payload:
      | { code?: string; error?: string; retryAfterSeconds?: number }
      | undefined;
    try {
      payload = (await res.json()) as {
        code?: string;
        error?: string;
        retryAfterSeconds?: number;
      };
    } catch {
      payload = undefined;
    }

    const resolved = resolveLocalizedError(
      res.status,
      uiLang,
      payload,
      res.headers.get('retry-after')
    );

    if (res.status === 401 || res.status === 429) {
      globalErrorListener?.({
        status: res.status,
        code: resolved.code,
        message: resolved.message,
        retryAfterSeconds: resolved.retryAfterSeconds,
      });
    }

    throw new ApiClientError(
      resolved.message,
      res.status,
      resolved.code,
      resolved.retryAfterSeconds
    );
  }

  return res;
}

export async function apiJson<T>(
  url: string,
  options: ApiFetchOptions = {}
): Promise<T> {
  const res = await apiFetch(url, options);
  return (await res.json()) as T;
}
