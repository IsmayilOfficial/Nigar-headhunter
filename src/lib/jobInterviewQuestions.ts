import type { DocLanguage, JobListing } from '../types.ts';

export interface DerivedJobQuestion {
  kind: 'gap' | 'requirement' | 'role';
  sourceTerm: string;
  question: string;
}

function cleanPhrase(value: string): string {
  return value.replace(/\s+/g, ' ').trim().replace(/[.;:]+$/, '');
}

export function buildJobDerivedQuestions(
  job: JobListing | null | undefined,
  lang: DocLanguage
): DerivedJobQuestion[] {
  if (!job) return [];

  const company = cleanPhrase(job.company || '') || (lang === 'ru' ? 'компании' : lang === 'az' ? 'şirkət' : 'the company');
  const title = cleanPhrase(job.title || '') || (lang === 'ru' ? 'эту роль' : lang === 'az' ? 'bu vəzifə' : 'this role');

  const seen = new Set<string>();
  const out: DerivedJobQuestion[] = [];

  for (const rawIntelQ of (job.companyIntel?.likelyQuestions || []).slice(0, 4)) {
    const cleanQ = cleanPhrase(rawIntelQ);
    if (!cleanQ) continue;
    const key = cleanQ.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ kind: 'role', sourceTerm: company, question: rawIntelQ.trim() });
  }

  for (const rawGap of (job.missingGaps || []).slice(0, 4)) {
    const gap = cleanPhrase(rawGap);
    if (!gap) continue;
    const key = gap.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    const question =
      lang === 'az'
        ? `"${company}" şirkətindəki "${title}" rolu üçün "${gap}" üzrə boşluğu necə sürətlə bağlayardınız və yaxın təcrübənizdən hansı nümunəni göstərərdiniz?`
        : lang === 'ru'
        ? `Для роли «${title}» в ${company} отмечен пробел по требованию «${gap}». Как вы закроете его в первые недели и какой смежный опыт это подтверждает?`
        : `For the ${title} role at ${company}, "${gap}" was flagged as a gap. How would you ramp up quickly, and what adjacent work demonstrates your readiness?`;

    out.push({ kind: 'gap', sourceTerm: gap, question });
  }

  for (const rawReq of (job.requirements || []).slice(0, 5)) {
    const req = cleanPhrase(rawReq);
    if (!req) continue;
    const key = req.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    const question =
      lang === 'az'
        ? `"${company}" vakansiyasında "${req}" tələb olunur. Bu bacarığı real işdə tətbiq edib ölçülə bilən nəticə aldığınız layihəni danışın.`
        : lang === 'ru'
        ? `В требованиях ${company} к позиции «${title}» указано «${req}». Расскажите о конкретном кейсе, где вы применили это на практике и получили измеримый результат.`
        : `${company}'s ${title} posting highlights "${req}". Walk me through a concrete project where you applied this and its measurable outcome.`;

    out.push({ kind: 'requirement', sourceTerm: req, question });
  }

  if (out.length === 0) {
    const fallbackQuestion =
      lang === 'az'
        ? `"${company}" şirkətində "${title}" vəzifəsində ilk 90 gündə əsas prioritetlərinizi və uğur metriklərinizi necə qurardınız?`
        : lang === 'ru'
        ? `Как бы вы выстроили приоритеты и ключевые метрики первых 90 дней на позиции «${title}» в ${company}?`
        : `How would you structure your first 90 days and key success metrics as ${title} at ${company}?`;
    out.push({ kind: 'role', sourceTerm: title, question: fallbackQuestion });
  }

  return out;
}
