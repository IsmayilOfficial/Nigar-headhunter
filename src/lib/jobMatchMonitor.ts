import type { JobListing, UiLanguage } from '../types.ts';

export function filterRelevantNewJobs(
  candidates: JobListing[],
  seenUrls: string[],
  onlyStrongOrGoodFit: boolean
): JobListing[] {
  const seen = new Set(seenUrls.map((u) => u.trim()).filter(Boolean));
  const uniqueNew: JobListing[] = [];

  for (const job of candidates) {
    const url = (job.sourceUrl || '').trim();
    if (!url || seen.has(url)) continue;
    if (onlyStrongOrGoodFit && job.fitLevel === 'stretch') continue;
    seen.add(url);
    uniqueNew.push(job);
  }

  return uniqueNew;
}

export function dispatchJobMatchDesktopNotifications(
  newJobs: JobListing[],
  uiLang: UiLanguage,
  options?: {
    onSelectJobTab?: () => void;
  }
): number {
  if (typeof window === 'undefined' || !('Notification' in window)) return 0;
  if (window.Notification.permission !== 'granted') return 0;
  if (newJobs.length === 0) return 0;

  let dispatched = 0;

  if (newJobs.length <= 3) {
    for (const job of newJobs) {
      const title =
        uiLang === 'ru'
          ? `Новая вакансия: ${job.title}`
          : `Yeni uyğun vakansiya: ${job.title}`;
      const bodyParts = [job.company, job.location];
      if (job.salary) bodyParts.push(job.salary);
      const body = bodyParts.filter(Boolean).join(' · ');

      try {
        const notif = new window.Notification(title, {
          body,
          tag: `nigar-job-match-${job.id || job.sourceUrl}`,
        });
        notif.onclick = () => {
          try {
            window.focus();
          } catch {
            // ignore focus restrictions
          }
          options?.onSelectJobTab?.();
          notif.close();
        };
        dispatched += 1;
      } catch {
        // ignore OS notification creation errors in restricted contexts
      }
    }
  } else {
    const lead = newJobs[0];
    const title =
      uiLang === 'ru'
        ? `Найдено ${newJobs.length} новых подходящих вакансий`
        : `${newJobs.length} yeni uyğun vakansiya tapıldı`;
    const body =
      uiLang === 'ru'
        ? `${lead.title} — ${lead.company} и ещё ${newJobs.length - 1} вакансий`
        : `${lead.title} — ${lead.company} və daha ${newJobs.length - 1} elan`;

    try {
      const notif = new window.Notification(title, {
        body,
        tag: `nigar-job-match-batch-${Date.now()}`,
      });
      notif.onclick = () => {
        try {
          window.focus();
        } catch {
          // ignore
        }
        options?.onSelectJobTab?.();
        notif.close();
      };
      dispatched += 1;
    } catch {
      // ignore
    }
  }

  return dispatched;
}
