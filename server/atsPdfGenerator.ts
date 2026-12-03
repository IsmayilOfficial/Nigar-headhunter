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

  const ascii = baseParts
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

export async function generateAtsPdfBuffer(options: {
  content: string;
  title?: string;
  authorName?: string;
}): Promise<Buffer> {
  const content = stripCodeFences(options.content || '');

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 42, bottom: 42, left: 48, right: 48 },
      info: {
        Title: options.title || 'ATS Resume',
        Author: options.authorName || 'Candidate',
        Subject: 'ATS-Optimized Resume',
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
        ensureSpace(40);
        const headingText = cleanInlineMarkdown(raw.slice(2));
        doc
          .font(fontBold)
          .fontSize(17)
          .fillColor('#0F172A')
          .text(headingText, { width: contentWidth, lineGap: 2 });
        sawFirstHeading = true;
        doc.moveDown(0.2);
        continue;
      }

      // H2: Section Heading with clean ATS rule
      if (raw.startsWith('## ')) {
        ensureSpace(55);
        if (sawFirstHeading) {
          doc.moveDown(0.45);
        }
        const sectionText = cleanInlineMarkdown(raw.slice(3)).toUpperCase();
        doc
          .font(fontBold)
          .fontSize(10.5)
          .fillColor('#0F172A')
          .text(sectionText, { width: contentWidth });
        const ruleY = doc.y + 2;
        doc
          .moveTo(doc.page.margins.left, ruleY)
          .lineTo(doc.page.width - doc.page.margins.right, ruleY)
          .lineWidth(0.7)
          .strokeColor('#94A3B8')
          .stroke();
        doc.y = ruleY + 6;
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
          .fillColor('#1E293B')
          .text(subText, { width: contentWidth, lineGap: 1.5 });
        continue;
      }

      // Bullet points (-, *, •)
      if (/^[-*•]\s+/.test(raw)) {
        ensureSpace(18);
        const bulletBody = raw.replace(/^[-*•]\s+/, '');
        drawInlineBoldLine(`•  ${bulletBody}`, 9.5, '#1E293B', {
          indent: 8,
          lineGap: 2,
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
          .fillColor('#0F172A')
          .text(cleanInlineMarkdown(raw), { width: contentWidth, lineGap: 1.5 });
        continue;
      }

      // Regular paragraph / contact line
      ensureSpace(18);
      drawInlineBoldLine(raw, 9.5, '#1E293B', { lineGap: 2.2 });
      doc.moveDown(0.15);
    }

    doc.end();
  });
}
