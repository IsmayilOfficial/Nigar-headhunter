import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun,
} from 'docx';

export type DocxTemplateId = 'classic' | 'modern' | 'executive';

interface ExportDocxOptions {
  content: string;
  title: string;
  targetRole?: string;
  versionNumber?: number;
  docType: 'cv' | 'cover_letter';
  template: DocxTemplateId;
}

const TEMPLATE_COLORS: Record<
  DocxTemplateId,
  { accent: string; heading: string; body: string; muted: string; font: string }
> = {
  classic: {
    accent: '0F172A',
    heading: '0F172A',
    body: '1E293B',
    muted: '475569',
    font: 'Calibri',
  },
  modern: {
    accent: '0F766E',
    heading: '0F172A',
    body: '1E293B',
    muted: '475569',
    font: 'Calibri',
  },
  executive: {
    accent: '1E293B',
    heading: '020617',
    body: '1E293B',
    muted: '64748B',
    font: 'Georgia',
  },
};

function parseInlineRuns(
  raw: string,
  color: string,
  font: string,
  sizeHalfPt: number,
  baseBold = false
): TextRun[] {
  const runs: TextRun[] = [];
  const parts = raw.split(/(\*\*[^*]+\*\*)/g);
  for (const part of parts) {
    if (!part) continue;
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      runs.push(
        new TextRun({
          text: part.slice(2, -2),
          bold: true,
          color,
          font,
          size: sizeHalfPt,
        })
      );
    } else {
      runs.push(
        new TextRun({
          text: part.replace(/`([^`]+)`/g, '$1'),
          bold: baseBold,
          color,
          font,
          size: sizeHalfPt,
        })
      );
    }
  }
  return runs;
}

function buildSafeDocxFilename(options: ExportDocxOptions): string {
  const prefix = options.docType === 'cover_letter' ? 'Cover_Letter' : 'ATS_CV';
  const base = (options.targetRole || options.title || prefix)
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 64);
  const ver = options.versionNumber ? `_v${options.versionNumber}` : '';
  return `${base || prefix}${ver}.docx`;
}

export async function downloadDocumentAsDocx(
  options: ExportDocxOptions
): Promise<string> {
  const palette = TEMPLATE_COLORS[options.template] || TEMPLATE_COLORS.classic;
  const lines = options.content.replace(/\r\n/g, '\n').split('\n');
  const paragraphs: Paragraph[] = [];

  for (let i = 0; i < lines.length; i += 1) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      paragraphs.push(new Paragraph({ spacing: { after: 80 } }));
      continue;
    }

    if (/^---+$/.test(trimmed)) {
      paragraphs.push(
        new Paragraph({
          spacing: { before: 80, after: 120 },
          border: {
            bottom: {
              style: BorderStyle.SINGLE,
              size: 6,
              color: palette.accent,
            },
          },
        })
      );
      continue;
    }

    if (trimmed.startsWith('# ')) {
      paragraphs.push(
        new Paragraph({
          heading: HeadingLevel.TITLE,
          alignment:
            options.template === 'executive'
              ? AlignmentType.CENTER
              : AlignmentType.LEFT,
          spacing: { after: 80 },
          border:
            options.template === 'modern'
              ? {
                  bottom: {
                    style: BorderStyle.SINGLE,
                    size: 12,
                    color: palette.accent,
                  },
                }
              : undefined,
          children: parseInlineRuns(
            trimmed.slice(2).trim(),
            palette.heading,
            palette.font,
            34,
            true
          ),
        })
      );
      continue;
    }

    if (trimmed.startsWith('## ')) {
      paragraphs.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 200, after: 80 },
          border: {
            bottom: {
              style: BorderStyle.SINGLE,
              size: 6,
              color: palette.accent,
            },
          },
          children: [
            new TextRun({
              text: trimmed.slice(3).trim().replace(/\*\*/g, '').toUpperCase(),
              bold: true,
              color: palette.accent,
              font: palette.font,
              size: 22,
            }),
          ],
        })
      );
      continue;
    }

    if (trimmed.startsWith('### ')) {
      paragraphs.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_3,
          spacing: { before: 140, after: 40 },
          children: parseInlineRuns(
            trimmed.slice(4).trim(),
            palette.heading,
            palette.font,
            21,
            true
          ),
        })
      );
      continue;
    }

    if (/^[-*•]\s+/.test(trimmed)) {
      const bulletText = trimmed.replace(/^[-*•]\s+/, '').trim();
      paragraphs.push(
        new Paragraph({
          bullet: { level: 0 },
          spacing: { after: 55 },
          children: parseInlineRuns(
            bulletText,
            palette.body,
            palette.font,
            20
          ),
        })
      );
      continue;
    }

    const isMetaLine = i <= 2 && trimmed.includes('|');
    paragraphs.push(
      new Paragraph({
        alignment:
          isMetaLine && options.template === 'executive'
            ? AlignmentType.CENTER
            : AlignmentType.LEFT,
        spacing: { after: isMetaLine ? 120 : 80 },
        children: parseInlineRuns(
          trimmed,
          isMetaLine ? palette.muted : palette.body,
          palette.font,
          isMetaLine ? 18 : 20
        ),
      })
    );
  }

  const doc = new Document({
    creator: 'NIGAR Career Workspace',
    title: options.title,
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 720,
              right: 720,
              bottom: 720,
              left: 720,
            },
          },
        },
        children: paragraphs,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const filename = buildSafeDocxFilename(options);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return filename;
}
