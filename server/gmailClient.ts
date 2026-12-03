import type { InboxEmail } from '../src/types.ts';

interface GmailHeader {
  name: string;
  value: string;
}

interface GmailMessagePart {
  mimeType?: string;
  body?: { data?: string };
  parts?: GmailMessagePart[];
}

interface GmailMessageResponse {
  id: string;
  threadId: string;
  snippet?: string;
  payload?: {
    headers?: GmailHeader[];
    mimeType?: string;
    body?: { data?: string };
    parts?: GmailMessagePart[];
  };
}

function decodeBase64Url(encoded?: string): string {
  if (!encoded) return '';
  try {
    const normalized = encoded.replace(/-/g, '+').replace(/_/g, '/');
    return Buffer.from(normalized, 'base64').toString('utf8');
  } catch {
    return '';
  }
}

function stripHtml(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractBodyText(payload?: GmailMessageResponse['payload']): string {
  if (!payload) return '';
  if (payload.mimeType === 'text/plain' && payload.body?.data) {
    return decodeBase64Url(payload.body.data);
  }
  if (payload.parts && payload.parts.length > 0) {
    for (const part of payload.parts) {
      if (part.mimeType === 'text/plain' && part.body?.data) {
        return decodeBase64Url(part.body.data);
      }
    }
    for (const part of payload.parts) {
      if (part.parts) {
        const nested = extractBodyText({ parts: part.parts });
        if (nested) return nested;
      }
    }
    for (const part of payload.parts) {
      if (part.mimeType === 'text/html' && part.body?.data) {
        return stripHtml(decodeBase64Url(part.body.data));
      }
    }
  }
  if (payload.body?.data) {
    const text = decodeBase64Url(payload.body.data);
    return payload.mimeType === 'text/html' ? stripHtml(text) : text;
  }
  return '';
}

function getHeader(headers: GmailHeader[] | undefined, name: string): string {
  if (!headers) return '';
  const match = headers.find((h) => h.name.toLowerCase() === name.toLowerCase());
  return match?.value || '';
}

const JOB_SIGNAL_REGEX =
  /\b(job|career|vacancy|vacancies|interview|offer|candidate|application|cv|resume|hr|recruit|recruiter|talent|hiring|position|role|onboarding|iş|vakansiya|müsahibə|təklif|namizəd|müraciət|kadr|вакансия|собеседование|интервью|резюме|отклик|работа|рекрутер|оффер|должность|карьера|hh\.az|boss\.az|linkedin|rabota\.az)\b/i;

export async function fetchJobRelevantInbox(
  accessToken: string,
  maxResults = 15
): Promise<InboxEmail[]> {
  const listUrl = `https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=${maxResults}&q=${encodeURIComponent('in:inbox')}`;
  const listRes = await fetch(listUrl, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!listRes.ok) {
    const errText = await listRes.text();
    throw new Error(`Gmail API error (${listRes.status}): ${errText}`);
  }

  const listData = (await listRes.json()) as {
    messages?: Array<{ id: string; threadId: string }>;
  };

  const messages = listData.messages || [];
  if (messages.length === 0) return [];

  const detailed = await Promise.all(
    messages.slice(0, maxResults).map(async (m) => {
      const msgRes = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${m.id}?format=full`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (!msgRes.ok) return null;
      return (await msgRes.json()) as GmailMessageResponse;
    })
  );

  const jobEmails: InboxEmail[] = [];

  for (const msg of detailed) {
    if (!msg) continue;
    const headers = msg.payload?.headers;
    const subject = getHeader(headers, 'Subject') || '(No Subject)';
    const from = getHeader(headers, 'From') || 'Unknown';
    const date = getHeader(headers, 'Date') || '';
    const snippet = msg.snippet || '';
    const body = extractBodyText(msg.payload).slice(0, 4000) || snippet;

    // Privacy rule: filter strictly for job-search relevant emails; ignore & drop personal emails
    const combined = `${from}\n${subject}\n${snippet}\n${body.slice(0, 1200)}`;
    if (!JOB_SIGNAL_REGEX.test(combined)) {
      continue;
    }

    jobEmails.push({
      id: msg.id,
      threadId: msg.threadId,
      from,
      subject,
      date,
      snippet,
      body,
      isJobRelated: true,
    });
  }

  return jobEmails;
}

function encodeRfc2047(text: string): string {
  return `=?UTF-8?B?${Buffer.from(text, 'utf8').toString('base64')}?=`;
}

export async function sendSingleGmailMessage(
  accessToken: string,
  params: {
    to: string;
    subject: string;
    body: string;
    threadId?: string;
  }
): Promise<{ id: string; threadId: string }> {
  const { to, subject, body, threadId } = params;

  if (!to || to.includes(',') || to.includes(';')) {
    throw new Error('Only one recipient per application email is permitted (no bulk sending).');
  }

  const bodyBase64 = Buffer.from(body, 'utf8').toString('base64');
  const lines = [
    `To: ${to.trim()}`,
    `Subject: ${encodeRfc2047(subject.trim())}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    bodyBase64,
  ];

  const rawMessage = lines.join('\r\n');
  const encodedRaw = Buffer.from(rawMessage, 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

  const payload: { raw: string; threadId?: string } = { raw: encodedRaw };
  if (threadId) {
    payload.threadId = threadId;
  }

  const sendRes = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!sendRes.ok) {
    const errText = await sendRes.text();
    throw new Error(`Gmail send failed (${sendRes.status}): ${errText}`);
  }

  return (await sendRes.json()) as { id: string; threadId: string };
}
