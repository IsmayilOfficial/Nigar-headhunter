import type { InterviewSimulatorTurn, UiLanguage } from '../types.ts';

function triggerDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildVoiceCoachingMarkdown(
  turns: InterviewSimulatorTurn[],
  role: string,
  uiLang: UiLanguage
): string {
  const now = new Date().toISOString().slice(0, 10);
  const avgClarity =
    turns.length > 0
      ? Math.round(turns.reduce((a, t) => a + t.feedback.clarityScore, 0) / turns.length)
      : 0;
  const avgTone =
    turns.length > 0
      ? Math.round(turns.reduce((a, t) => a + t.feedback.toneScore, 0) / turns.length)
      : 0;
  const totalWords = turns.reduce((a, t) => a + t.wordCount, 0);
  const totalSec = turns.reduce((a, t) => a + t.estimatedSeconds, 0);
  const avgWpm = totalSec > 0 ? Math.round((totalWords / totalSec) * 60) : 0;

  const title =
    uiLang === 'ru'
      ? `Отчёт по голосовой тренировке интервью — ${role || 'Общая позиция'}`
      : uiLang === 'az'
      ? `Səsli müsahibə məşqi hesabatı — ${role || 'Ümumi vəzifə'}`
      : `Voice Mock Interview Coaching Report — ${role || 'General Role'}`;

  const lines: string[] = [
    `# ${title}`,
    ``,
    `- Date: ${now}`,
    `- Rounds Completed: ${turns.length}`,
    `- Average Clarity Score: ${avgClarity}/100`,
    `- Average Tone Score: ${avgTone}/100`,
    `- Estimated Pace: ${avgWpm} WPM`,
    ``,
    `---`,
    ``,
  ];

  const chronological = [...turns].reverse();
  chronological.forEach((t, i) => {
    lines.push(`## Round ${String(i + 1).padStart(2, '0')}`);
    lines.push(`**Question:** ${t.question}`);
    lines.push(``);
    lines.push(`**Your Answer** (${t.wordCount} words · ~${t.estimatedSeconds}s):`);
    lines.push(t.answer);
    lines.push(``);
    lines.push(`- **Clarity:** ${t.feedback.clarityScore}/100 — ${t.feedback.clarityFeedback}`);
    lines.push(`- **Tone:** ${t.feedback.toneScore}/100 (${t.feedback.toneLabel}) — ${t.feedback.toneFeedback}`);
    if (t.feedback.strengths.length > 0) {
      lines.push(`- **Strengths:**`);
      t.feedback.strengths.forEach((s) => lines.push(`  - ${s}`));
    }
    if (t.feedback.improvements.length > 0) {
      lines.push(`- **Improvements:**`);
      t.feedback.improvements.forEach((imp) => lines.push(`  - ${imp}`));
    }
    if (t.feedback.polishedVersion) {
      lines.push(``);
      lines.push(`**Polished Version:**`);
      lines.push(t.feedback.polishedVersion);
    }
    lines.push(``);
    lines.push(`---`);
    lines.push(``);
  });

  return lines.join('\n');
}

export function downloadVoiceCoachingMarkdown(
  turns: InterviewSimulatorTurn[],
  role: string,
  uiLang: UiLanguage
): void {
  const safeRole = (role || 'interview').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32);
  const md = buildVoiceCoachingMarkdown(turns, role, uiLang);
  triggerDownload(`nigar-coaching-report-${safeRole}.md`, md, 'text/markdown;charset=utf-8');
}

export function downloadVoiceCoachingPrintableHtml(
  turns: InterviewSimulatorTurn[],
  role: string,
  uiLang: UiLanguage
): void {
  const now = new Date().toISOString().slice(0, 10);
  const avgClarity =
    turns.length > 0
      ? Math.round(turns.reduce((a, t) => a + t.feedback.clarityScore, 0) / turns.length)
      : 0;
  const avgTone =
    turns.length > 0
      ? Math.round(turns.reduce((a, t) => a + t.feedback.toneScore, 0) / turns.length)
      : 0;
  const safeRole = (role || 'interview').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32);

  const roundsHtml = [...turns]
    .reverse()
    .map(
      (t, i) => `
      <section class="round">
        <h3>Round ${String(i + 1).padStart(2, '0')} · ${t.wordCount} words · ~${t.estimatedSeconds}s</h3>
        <p class="q"><strong>Question:</strong> ${escapeHtml(t.question)}</p>
        <p class="a">${escapeHtml(t.answer)}</p>
        <div class="scores">
          <div><strong>Clarity: ${t.feedback.clarityScore}/100</strong><br/>${escapeHtml(t.feedback.clarityFeedback)}</div>
          <div><strong>Tone: ${t.feedback.toneScore}/100 (${escapeHtml(t.feedback.toneLabel)})</strong><br/>${escapeHtml(t.feedback.toneFeedback)}</div>
        </div>
        ${
          t.feedback.polishedVersion
            ? `<div class="polished"><strong>Polished Version</strong><p>${escapeHtml(t.feedback.polishedVersion)}</p></div>`
            : ''
        }
      </section>`
    )
    .join('\n');

  const html = `<!doctype html>
<html lang="${uiLang}">
<head>
<meta charset="utf-8" />
<title>NIGAR Coaching Report</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; max-width: 820px; margin: 32px auto; padding: 0 24px; line-height: 1.5; }
  header { border-bottom: 2px solid #0f766e; padding-bottom: 16px; margin-bottom: 24px; }
  h1 { margin: 0 0 6px; font-size: 24px; }
  .meta { color: #475569; font-size: 13px; }
  .round { border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin-bottom: 18px; page-break-inside: avoid; }
  .round h3 { margin: 0 0 8px; color: #0f766e; font-size: 14px; }
  .q { margin: 0 0 8px; font-size: 14px; }
  .a { background: #f8fafc; padding: 10px 12px; border-radius: 6px; font-size: 13px; }
  .scores { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 12px; font-size: 12px; }
  .polished { margin-top: 12px; border-top: 1px solid #e2e8f0; padding-top: 10px; font-size: 12px; }
  @media print { body { margin: 0; } }
</style>
</head>
<body>
  <header>
    <h1>NIGAR — Voice Interview Coaching Report</h1>
    <div class="meta">${escapeHtml(role || 'General Role')} · ${now} · ${turns.length} rounds · Avg Clarity ${avgClarity}/100 · Avg Tone ${avgTone}/100</div>
  </header>
  ${roundsHtml}
</body>
</html>`;

  triggerDownload(`nigar-coaching-report-${safeRole}.html`, html, 'text/html;charset=utf-8');
}
