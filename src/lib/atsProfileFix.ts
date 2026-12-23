import type { CandidateProfile, DocLanguage } from '../types.ts';
import { computeAtsKeywordMatch } from './atsMatch.ts';

export interface ProfileKeywordEvidence {
  groundedKeywords: string[];
  unverifiedKeywords: string[];
  matchedSkills: string[];
  matchedHighlights: string[];
}

export function findProfileEvidenceForMissingKeywords(
  missingKeywords: string[],
  profile: CandidateProfile
): ProfileKeywordEvidence {
  const cleanMissing = missingKeywords.map((k) => k.trim()).filter(Boolean);
  if (cleanMissing.length === 0) {
    return {
      groundedKeywords: [],
      unverifiedKeywords: [],
      matchedSkills: [],
      matchedHighlights: [],
    };
  }

  const skillItems = [
    ...(profile.skills || []),
    ...(profile.certifications || []),
    ...(profile.languages || []),
  ].filter(Boolean);

  const highlightItems = [
    profile.targetRole || '',
    profile.summary || '',
    ...(profile.experience || []).flatMap((exp) => [
      `${exp.role} at ${exp.company}`,
      ...(exp.highlights || []),
    ]),
  ]
    .map((s) => s.trim())
    .filter(Boolean);

  const fullProfileText = [...skillItems, ...highlightItems].join('\n');
  if (!fullProfileText.trim()) {
    return {
      groundedKeywords: [],
      unverifiedKeywords: cleanMissing,
      matchedSkills: [],
      matchedHighlights: [],
    };
  }

  const groundedKeywords: string[] = [];
  const unverifiedKeywords: string[] = [];
  const matchedSkillsSet = new Set<string>();
  const matchedHighlightsSet = new Set<string>();

  for (const kw of cleanMissing) {
    const res = computeAtsKeywordMatch({
      documentContent: fullProfileText,
      customJobText: kw,
    });
    if (res.matchedKeywords.length > 0) {
      groundedKeywords.push(kw);
      for (const sk of skillItems) {
        const skRes = computeAtsKeywordMatch({
          documentContent: sk,
          customJobText: kw,
        });
        if (skRes.matchedKeywords.length > 0) {
          matchedSkillsSet.add(sk);
        }
      }
      for (const hl of highlightItems) {
        const hlRes = computeAtsKeywordMatch({
          documentContent: hl,
          customJobText: kw,
        });
        if (hlRes.matchedKeywords.length > 0) {
          matchedHighlightsSet.add(hl);
        }
      }
    } else {
      unverifiedKeywords.push(kw);
    }
  }

  return {
    groundedKeywords,
    unverifiedKeywords,
    matchedSkills: [...matchedSkillsSet].slice(0, 12),
    matchedHighlights: [...matchedHighlightsSet].slice(0, 8),
  };
}

export function applyDeterministicProfileAtsFix(
  cvContent: string,
  missingKeywords: string[],
  profile: CandidateProfile,
  lang: DocLanguage
): {
  updatedContent: string;
  appliedKeywords: string[];
  unverifiedKeywords: string[];
} {
  const evidence = findProfileEvidenceForMissingKeywords(
    missingKeywords,
    profile
  );

  if (evidence.groundedKeywords.length === 0) {
    return {
      updatedContent: cvContent,
      appliedKeywords: [],
      unverifiedKeywords: evidence.unverifiedKeywords,
    };
  }

  const lines = cvContent.split(/\r?\n/);
  const lowerContent = cvContent.toLowerCase();

  // Pick grounded terms/skills not literally in the CV text yet
  const additionsToAdd: string[] = [];
  for (const skill of evidence.matchedSkills) {
    if (!lowerContent.includes(skill.toLowerCase())) {
      additionsToAdd.push(skill);
    }
  }
  for (const kw of evidence.groundedKeywords) {
    if (
      !lowerContent.includes(kw.toLowerCase()) &&
      !additionsToAdd.some((a) => a.toLowerCase() === kw.toLowerCase())
    ) {
      additionsToAdd.push(kw);
    }
  }

  const highlightAdditions = evidence.matchedHighlights.filter(
    (hl) => !lowerContent.includes(hl.toLowerCase().slice(0, 40))
  );

  if (additionsToAdd.length === 0 && highlightAdditions.length === 0) {
    return {
      updatedContent: cvContent,
      appliedKeywords: [],
      unverifiedKeywords: evidence.unverifiedKeywords,
    };
  }

  const skillsHeadingRegex =
    /^##\s+(core skills|skills|key skills|competencies|bacarıqlar|əsas bacarıqlar|ключевые навыки|ключевые компетенции|навыки)/i;
  const skillsIdx = lines.findIndex((l) => skillsHeadingRegex.test(l.trim()));

  const bulletLines = additionsToAdd.map((item) => `- ${item}`);

  if (skillsIdx >= 0) {
    // Insert right after the Skills heading
    lines.splice(skillsIdx + 1, 0, ...bulletLines);
  } else {
    const skillsTitle =
      lang === 'az'
        ? '## Əsas bacarıqlar'
        : lang === 'ru'
        ? '## Ключевые компетенции'
        : '## Core Skills';
    lines.push('', skillsTitle, ...bulletLines);
  }

  if (highlightAdditions.length > 0) {
    const expHeadingRegex =
      /^##\s+(experience|work experience|professional experience|iş təcrübəsi|təcrübə|опыт работы|опыт)/i;
    const expIdx = lines.findIndex((l) => expHeadingRegex.test(l.trim()));
    const hlBullets = highlightAdditions.slice(0, 3).map((h) => `- ${h}`);
    if (expIdx >= 0) {
      // Insert after first subsection or right after heading
      let insertPos = expIdx + 1;
      while (
        insertPos < lines.length &&
        (lines[insertPos].trim() === '' ||
          lines[insertPos].trim().startsWith('###'))
      ) {
        insertPos++;
      }
      lines.splice(insertPos, 0, ...hlBullets);
    }
  }

  return {
    updatedContent: lines.join('\n').replace(/\n{3,}/g, '\n\n').trim(),
    appliedKeywords: evidence.groundedKeywords,
    unverifiedKeywords: evidence.unverifiedKeywords,
  };
}
