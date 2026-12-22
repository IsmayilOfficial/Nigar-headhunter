import fs from 'fs';
import PDFDocument from 'pdfkit';

const DEJAVU_REGULAR = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf';
const DEJAVU_BOLD = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf';

function stripCodeFences(markdown: string): string {
  const trimmed = markdown.trim();
  if (trimmed.startsWith('```')) {
    return trimmed
      .replace(/^```[a-zA-Z0-9_-]*\s*\n?/, '')
      .replace(/\n?```\s*$/, '')
      .trim();
  }
  return trimmed;
}

function cleanInlineMarkdown(text: string): string {
  return text
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .trim();
}

const CYRILLIC_TO_LATIN: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'zh',
  з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o',
  п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts',
  ч: 'ch', ш: 'sh', щ: 'shch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu',
  я: 'ya',
  А: 'A', Б: 'B', В: 'V', Г: 'G', Д: 'D', Е: 'E', Ё: 'Yo', Ж: 'Zh',
  З: 'Z', И: 'I', Й: 'Y', К: 'K', Л: 'L', М: 'M', Н: 'N', О: 'O',
  П: 'P', Р: 'R', С: 'S', Т: 'T', У: 'U', Ф: 'F', Х: 'Kh', Ц: 'Ts',
  Ч: 'Ch', Ш: 'Sh', Щ: 'Shch', Ъ: '', Ы: 'Y', Ь: '', Э: 'E', Ю: 'Yu',
  Я: 'Ya',
};

export function buildSafePdfFilename(
  fullName?: string,
  targetRole?: string,
  docType: 'cv' | 'cover_letter' = 'cv',
  targetCompany?: string,
  versionNumber?: number
): string {
  const versionTag =
    typeof versionNumber === 'number' && Number.isFinite(versionNumber) && versionNumber > 0
      ? `v${Math.round(versionNumber)}`
      : '';
  const baseParts = [
    fullName?.trim() || '',
    targetRole?.trim() || '',
    targetCompany?.trim() || '',
    versionTag,
    docType === 'cv' ? 'ATS_CV' : 'Cover_Letter',
  ]
    .filter(Boolean)
    .join('_');

  const transliterated = baseParts
    .split('')
    .map((ch) => CYRILLIC_TO_LATIN[ch] ?? ch)
    .join('');

  const ascii = transliterated
    .replace(/ə/g, 'e')
    .replace(/Ə/g, 'E')
    .replace(/ı/g, 'i')
    .replace(/İ/g, 'I')
    .replace(/ö/g, 'o')
    .replace(/Ö/g, 'O')
    .replace(/ü/g, 'u')
    .replace(/Ü/g, 'U')
    .replace(/ş/g, 'sh')
    .replace(/Ş/g, 'Sh')
    .replace(/ç/g, 'ch')
    .replace(/Ç/g, 'Ch')
    .replace(/ğ/g, 'gh')
    .replace(/Ğ/g, 'Gh')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');

  return `${ascii || (docType === 'cv' ? 'ATS_CV' : 'Cover_Letter')}.pdf`;
}

export type AtsPdfTemplate = 'classic' | 'modern' | 'executive';

export async function generateAtsPdfBuffer(options: {
  content: string;
  title?: string;
  authorName?: string;
  docType?: 'cv' | 'cover_letter';
  template?: AtsPdfTemplate;
}): Promise<Buffer> {
  const content = stripCodeFences(options.content || '');
  const isCoverLetter = options.docType === 'cover_letter';
  const template: AtsPdfTemplate = options.template || 'classic';
  const isModern = template === 'modern';
  const isExecutive = template === 'executive';

  const bodyFontSize = isCoverLetter ? 10.2 : isExecutive ? 9.4 : 9.5;
  const bodyLineGap = isCoverLetter ? 3.4 : isExecutive ? 2.6 : isModern ? 2.4 : 2.2;
  const paragraphGap = isCoverLetter ? 0.35 : isExecutive ? 0.2 : 0.15;

  const palette = isModern
    ? {
        name: '#0F172A',
        section: '#0F766E',
        rule: '#0F766E',
        ruleSoft: '#CCFBF1',
        subHeading: '#0F172A',
        body: '#1E293B',
        accentBar: '#0F766E',
      }
    : isExecutive
    ? {
        name: '#0F172A',
        section: '#0F172A',
        rule: '#1E293B',
        ruleSoft: '#CBD5E1',
        subHeading: '#0F172A',
        body: '#1E293B',
        accentBar: '#0F172A',
      }
    : {
        name: '#0F172A',
        section: '#0F172A',
        rule: '#94A3B8',
        ruleSoft: '#CBD5E1',
        subHeading: '#1E293B',
        body: '#1E293B',
        accentBar: '',
      };

  const margins = isCoverLetter
    ? { top: 54, bottom: 54, left: 56, right: 56 }
    : isExecutive
    ? { top: 52, bottom: 48, left: 54, right: 54 }
    : { top: 42, bottom: 42, left: 48, right: 48 };

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins,
      info: {
        Title: options.title || (isCoverLetter ? 'Cover Letter' : 'ATS Resume'),
        Author: options.authorName || 'Candidate',
        Subject: isCoverLetter ? 'Cover Letter' : 'ATS-Optimized Resume',
        Creator: 'NIGAR Career Platform',
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', (err: Error) => reject(err));

    const hasUnicodeFonts =
      fs.existsSync(DEJAVU_REGULAR) && fs.existsSync(DEJAVU_BOLD);

    const fontRegular = hasUnicodeFonts ? 'ATSRegular' : 'Helvetica';
    const fontBold = hasUnicodeFonts ? 'ATSBold' : 'Helvetica-Bold';

    if (hasUnicodeFonts) {
      doc.registerFont('ATSRegular', DEJAVU_REGULAR);
      doc.registerFont('ATSBold', DEJAVU_BOLD);
    }

    const pageBottom = () => doc.page.height - doc.page.margins.bottom;
    const contentWidth =
      doc.page.width - doc.page.margins.left - doc.page.margins.right;

    const ensureSpace = (neededPoints: number) => {
      if (doc.y + neededPoints > pageBottom()) {
        doc.addPage();
      }
    };

    const drawInlineBoldLine = (
      rawLine: string,
      fontSize: number,
      color: string,
      extraOptions: { indent?: number; lineGap?: number } = {}
    ) => {
      const cleaned = rawLine
        .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)')
        .replace(/`([^`]+)`/g, '$1');

      const segments = cleaned.split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
      if (segments.length <= 1 && !cleaned.includes('**')) {
        doc
          .font(fontRegular)
          .fontSize(fontSize)
          .fillColor(color)
          .text(cleanInlineMarkdown(cleaned), {
            width: contentWidth - (extraOptions.indent || 0),
            indent: extraOptions.indent,
            lineGap: extraOptions.lineGap ?? 2,
          });
        return;
      }

      segments.forEach((seg, idx) => {
        const isLast = idx === segments.length - 1;
        const isBold = seg.startsWith('**') && seg.endsWith('**');
        const text = isBold ? seg.slice(2, -2) : cleanInlineMarkdown(seg);
        if (!text) return;

        doc
          .font(isBold ? fontBold : fontRegular)
          .fontSize(fontSize)
          .fillColor(color)
          .text(text, {
            width: contentWidth - (extraOptions.indent || 0),
            indent: idx === 0 ? extraOptions.indent : 0,
            lineGap: extraOptions.lineGap ?? 2,
            continued: !isLast,
          });
      });
    };

    const lines = content.split(/\r?\n/);
    let sawFirstHeading = false;

    for (let i = 0; i < lines.length; i++) {
      const raw = lines[i].trim();

      if (!raw) {
        doc.moveDown(0.35);
        continue;
      }

      if (/^---+$/.test(raw) || /^\*\*\*+$/.test(raw)) {
        doc.moveDown(0.2);
        doc
          .moveTo(doc.page.margins.left, doc.y)
          .lineTo(doc.page.width - doc.page.margins.right, doc.y)
          .lineWidth(0.5)
          .strokeColor('#CBD5E1')
          .stroke();
        doc.moveDown(0.45);
        continue;
      }

      // H1: Candidate Name
      if (raw.startsWith('# ')) {
        ensureSpace(44);
        const headingText = cleanInlineMarkdown(raw.slice(2));
        if (isModern) {
          doc
            .rect(doc.page.margins.left, doc.y, 38, 3)
            .fill(palette.accentBar);
          doc.y += 10;
        }
        doc
          .font(fontBold)
          .fontSize(isExecutive ? 19 : 17)
          .fillColor(palette.name)
          .text(isExecutive ? headingText.toUpperCase() : headingText, {
            width: contentWidth,
            lineGap: 2,
            align: isExecutive ? 'center' : 'left',
          });
        if (isExecutive) {
          const lineY = doc.y + 4;
          doc
            .moveTo(doc.page.margins.left + contentWidth * 0.25, lineY)
            .lineTo(doc.page.margins.left + contentWidth * 0.75, lineY)
            .lineWidth(1)
            .strokeColor(palette.rule)
            .stroke();
          doc.y = lineY + 8;
        } else {
          doc.moveDown(0.2);
        }
        sawFirstHeading = true;
        continue;
      }

      // H2: Section Heading with template-specific ATS rule
      if (raw.startsWith('## ')) {
        ensureSpace(55);
        if (sawFirstHeading) {
          doc.moveDown(isExecutive ? 0.55 : 0.45);
        }
        const sectionText = cleanInlineMarkdown(raw.slice(3)).toUpperCase();
        doc
          .font(fontBold)
          .fontSize(isModern ? 10 : 10.5)
          .fillColor(palette.section)
          .text(sectionText, { width: contentWidth });
        const ruleY = doc.y + 2;
        doc
          .moveTo(doc.page.margins.left, ruleY)
          .lineTo(doc.page.width - doc.page.margins.right, ruleY)
          .lineWidth(isExecutive ? 1.1 : isModern ? 0.85 : 0.7)
          .strokeColor(palette.rule)
          .stroke();
        if (isExecutive) {
          doc
            .moveTo(doc.page.margins.left, ruleY + 2)
            .lineTo(doc.page.width - doc.page.margins.right, ruleY + 2)
            .lineWidth(0.35)
            .strokeColor(palette.ruleSoft)
            .stroke();
          doc.y = ruleY + 8;
        } else {
          doc.y = ruleY + 6;
        }
        sawFirstHeading = true;
        continue;
      }

      // H3 / H4: Role / Subheading
      if (raw.startsWith('### ') || raw.startsWith('#### ')) {
        ensureSpace(34);
        const subText = cleanInlineMarkdown(raw.replace(/^#{3,4}\s+/, ''));
        doc.moveDown(0.25);
        doc
          .font(fontBold)
          .fontSize(10)
          .fillColor(palette.subHeading)
          .text(subText, { width: contentWidth, lineGap: 1.5 });
        continue;
      }

      // Bullet points (-, *, •)
      if (/^[-*•]\s+/.test(raw)) {
        ensureSpace(18);
        const bulletBody = raw.replace(/^[-*•]\s+/, '');
        drawInlineBoldLine(`•  ${bulletBody}`, bodyFontSize, palette.body, {
          indent: 8,
          lineGap: bodyLineGap,
        });
        doc.moveDown(0.12);
        continue;
      }

      // Standalone bold line (often Role | Company | Date if LLM didn't use ###)
      if (/^\*\*[^*]+\*\*$/.test(raw)) {
        ensureSpace(24);
        doc.moveDown(0.18);
        doc
          .font(fontBold)
          .fontSize(9.8)
          .fillColor(palette.name)
          .text(cleanInlineMarkdown(raw), { width: contentWidth, lineGap: 1.5 });
        continue;
      }

      // Regular paragraph / contact line
      ensureSpace(18);
      drawInlineBoldLine(raw, bodyFontSize, palette.body, { lineGap: bodyLineGap });
      doc.moveDown(paragraphGap);
    }

    doc.end();
  });
}
