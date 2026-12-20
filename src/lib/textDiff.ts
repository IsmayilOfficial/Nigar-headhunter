export type DiffRowKind = 'unchanged' | 'added' | 'removed';

export interface DiffRow {
  kind: DiffRowKind;
  oldLineNumber: number | null;
  newLineNumber: number | null;
  text: string;
}

export interface LineDiffResult {
  rows: DiffRow[];
  linesAdded: number;
  linesRemoved: number;
  unchangedCount: number;
  changedSections: string[];
}

function normalizeTextLines(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  return trimmed.replace(/\r\n/g, '\n').split('\n');
}

function extractSectionHeading(line: string): string | null {
  const trimmed = line.trim();
  const match = /^#{1,3}\s+(.+)$/.exec(trimmed);
  if (!match) return null;
  return match[1].replace(/\*+/g, '').trim();
}

/**
 * Computes an exact line-by-line diff (LCS) between two CV/document revisions,
 * along with summary metrics and touched markdown section headings.
 */
export function computeLineDiff(
  olderText: string,
  newerText: string
): LineDiffResult {
  const oldLines = normalizeTextLines(olderText);
  const newLines = normalizeTextLines(newerText);

  const m = oldLines.length;
  const n = newLines.length;

  // Guard against unexpectedly huge documents by trimming common prefix/suffix first
  let prefixLen = 0;
  while (
    prefixLen < m &&
    prefixLen < n &&
    oldLines[prefixLen] === newLines[prefixLen]
  ) {
    prefixLen++;
  }

  let suffixLen = 0;
  while (
    suffixLen < m - prefixLen &&
    suffixLen < n - prefixLen &&
    oldLines[m - 1 - suffixLen] === newLines[n - 1 - suffixLen]
  ) {
    suffixLen++;
  }

  const midOld = oldLines.slice(prefixLen, m - suffixLen);
  const midNew = newLines.slice(prefixLen, n - suffixLen);
  const mm = midOld.length;
  const nn = midNew.length;

  const rows: DiffRow[] = [];

  // Push common prefix
  for (let i = 0; i < prefixLen; i++) {
    rows.push({
      kind: 'unchanged',
      oldLineNumber: i + 1,
      newLineNumber: i + 1,
      text: oldLines[i],
    });
  }

  // Build DP table on the differing middle slice
  if (mm === 0 && nn === 0) {
    // Identical
  } else if (mm * nn > 250000) {
    // Fallback for extremely large inputs (>500x500 differing lines)
    for (let i = 0; i < mm; i++) {
      rows.push({
        kind: 'removed',
        oldLineNumber: prefixLen + i + 1,
        newLineNumber: null,
        text: midOld[i],
      });
    }
    for (let j = 0; j < nn; j++) {
      rows.push({
        kind: 'added',
        oldLineNumber: null,
        newLineNumber: prefixLen + j + 1,
        text: midNew[j],
      });
    }
  } else {
    const dp = new Int32Array((mm + 1) * (nn + 1));
    const stride = nn + 1;

    for (let i = mm - 1; i >= 0; i--) {
      const rowOffset = i * stride;
      const nextRowOffset = (i + 1) * stride;
      for (let j = nn - 1; j >= 0; j--) {
        if (midOld[i] === midNew[j]) {
          dp[rowOffset + j] = dp[nextRowOffset + j + 1] + 1;
        } else {
          const down = dp[nextRowOffset + j];
          const right = dp[rowOffset + j + 1];
          dp[rowOffset + j] = down >= right ? down : right;
        }
      }
    }

    let i = 0;
    let j = 0;
    while (i < mm && j < nn) {
      if (midOld[i] === midNew[j]) {
        rows.push({
          kind: 'unchanged',
          oldLineNumber: prefixLen + i + 1,
          newLineNumber: prefixLen + j + 1,
          text: midOld[i],
        });
        i++;
        j++;
      } else if (dp[(i + 1) * stride + j] >= dp[i * stride + (j + 1)]) {
        rows.push({
          kind: 'removed',
          oldLineNumber: prefixLen + i + 1,
          newLineNumber: null,
          text: midOld[i],
        });
        i++;
      } else {
        rows.push({
          kind: 'added',
          oldLineNumber: null,
          newLineNumber: prefixLen + j + 1,
          text: midNew[j],
        });
        j++;
      }
    }

    while (i < mm) {
      rows.push({
        kind: 'removed',
        oldLineNumber: prefixLen + i + 1,
        newLineNumber: null,
        text: midOld[i],
      });
      i++;
    }
    while (j < nn) {
      rows.push({
        kind: 'added',
        oldLineNumber: null,
        newLineNumber: prefixLen + j + 1,
        text: midNew[j],
      });
      j++;
    }
  }

  // Push common suffix
  for (let k = 0; k < suffixLen; k++) {
    const oldIdx = m - suffixLen + k;
    const newIdx = n - suffixLen + k;
    rows.push({
      kind: 'unchanged',
      oldLineNumber: oldIdx + 1,
      newLineNumber: newIdx + 1,
      text: oldLines[oldIdx],
    });
  }

  let linesAdded = 0;
  let linesRemoved = 0;
  let unchangedCount = 0;
  let currentSection = '';
  const touchedSectionsSet = new Set<string>();

  for (const row of rows) {
    const heading = extractSectionHeading(row.text);
    if (heading) {
      currentSection = heading;
    }
    if (row.kind === 'added') {
      linesAdded++;
      if (currentSection) touchedSectionsSet.add(currentSection);
    } else if (row.kind === 'removed') {
      linesRemoved++;
      if (currentSection) touchedSectionsSet.add(currentSection);
    } else {
      unchangedCount++;
    }
  }

  return {
    rows,
    linesAdded,
    linesRemoved,
    unchangedCount,
    changedSections: Array.from(touchedSectionsSet).slice(0, 4),
  };
}

/**
 * Filters diff rows to only changed lines plus a small window of unchanged context lines.
 */
export function buildCompactDiffRows(
  rows: DiffRow[],
  contextRadius = 2
): Array<DiffRow | { kind: 'ellipsis'; hiddenCount: number; key: string }> {
  if (rows.length === 0) return [];
  const keep = new Uint8Array(rows.length);

  for (let i = 0; i < rows.length; i++) {
    if (rows[i].kind !== 'unchanged') {
      const start = Math.max(0, i - contextRadius);
      const end = Math.min(rows.length - 1, i + contextRadius);
      for (let k = start; k <= end; k++) {
        keep[k] = 1;
      }
    }
  }

  const output: Array<
    DiffRow | { kind: 'ellipsis'; hiddenCount: number; key: string }
  > = [];
  let hiddenRun = 0;

  for (let i = 0; i < rows.length; i++) {
    if (keep[i]) {
      if (hiddenRun > 0) {
        output.push({
          kind: 'ellipsis',
          hiddenCount: hiddenRun,
          key: `ellipsis_${i}`,
        });
        hiddenRun = 0;
      }
      output.push(rows[i]);
    } else {
      hiddenRun++;
    }
  }

  if (hiddenRun > 0) {
    output.push({
      kind: 'ellipsis',
      hiddenCount: hiddenRun,
      key: `ellipsis_end`,
    });
  }

  return output;
}

export interface InlineWordSegment {
  text: string;
  changed: boolean;
}

export type SideBySideRowKind = 'unchanged' | 'modified' | 'added' | 'removed';

export interface SideBySideDiffRow {
  kind: SideBySideRowKind;
  oldLineNumber: number | null;
  oldText: string | null;
  newLineNumber: number | null;
  newText: string | null;
  oldSegments?: InlineWordSegment[];
  newSegments?: InlineWordSegment[];
}

export type SideBySideDiffEntry =
  | SideBySideDiffRow
  | { kind: 'ellipsis'; hiddenCount: number; key: string };

/**
 * Computes inline token-level highlights between two paired modified lines.
 * Falls back to full-line highlight when lines are very long.
 */
export function computeInlineWordDiff(
  oldText: string,
  newText: string
): { oldSegments: InlineWordSegment[]; newSegments: InlineWordSegment[] } {
  const tokenize = (s: string) => s.match(/\S+|\s+/g) || [];
  const a = tokenize(oldText);
  const b = tokenize(newText);

  if (a.length * b.length > 4000) {
    return {
      oldSegments: [{ text: oldText, changed: oldText.length > 0 }],
      newSegments: [{ text: newText, changed: newText.length > 0 }],
    };
  }

  const m = a.length;
  const n = b.length;
  const stride = n + 1;
  const dp = new Int32Array((m + 1) * stride);

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (a[i] === b[j]) {
        dp[i * stride + j] = dp[(i + 1) * stride + j + 1] + 1;
      } else {
        const down = dp[(i + 1) * stride + j];
        const right = dp[i * stride + j + 1];
        dp[i * stride + j] = down >= right ? down : right;
      }
    }
  }

  const pushSegment = (arr: InlineWordSegment[], text: string, changed: boolean) => {
    if (!text) return;
    const prev = arr[arr.length - 1];
    if (prev && prev.changed === changed) {
      prev.text += text;
    } else {
      arr.push({ text, changed });
    }
  };

  const oldSegments: InlineWordSegment[] = [];
  const newSegments: InlineWordSegment[] = [];
  let i = 0;
  let j = 0;

  while (i < m && j < n) {
    if (a[i] === b[j]) {
      pushSegment(oldSegments, a[i], false);
      pushSegment(newSegments, b[j], false);
      i++;
      j++;
    } else if (dp[(i + 1) * stride + j] >= dp[i * stride + j + 1]) {
      pushSegment(oldSegments, a[i], true);
      i++;
    } else {
      pushSegment(newSegments, b[j], true);
      j++;
    }
  }
  while (i < m) {
    pushSegment(oldSegments, a[i], true);
    i++;
  }
  while (j < n) {
    pushSegment(newSegments, b[j], true);
    j++;
  }

  return { oldSegments, newSegments };
}

/**
 * Pairs adjacent removed and added diff rows into aligned left/right rows
 * for a side-by-side comparison viewer.
 */
export function buildSideBySideDiffRows(rows: DiffRow[]): SideBySideDiffRow[] {
  const result: SideBySideDiffRow[] = [];
  let idx = 0;

  while (idx < rows.length) {
    const current = rows[idx];
    if (current.kind === 'unchanged') {
      result.push({
        kind: 'unchanged',
        oldLineNumber: current.oldLineNumber,
        oldText: current.text,
        newLineNumber: current.newLineNumber,
        newText: current.text,
      });
      idx++;
      continue;
    }

    const removedBlock: DiffRow[] = [];
    const addedBlock: DiffRow[] = [];

    while (idx < rows.length && rows[idx].kind === 'removed') {
      removedBlock.push(rows[idx]);
      idx++;
    }
    while (idx < rows.length && rows[idx].kind === 'added') {
      addedBlock.push(rows[idx]);
      idx++;
    }

    const pairCount = Math.max(removedBlock.length, addedBlock.length);
    for (let k = 0; k < pairCount; k++) {
      const rem = removedBlock[k];
      const add = addedBlock[k];

      if (rem && add) {
        const inline = computeInlineWordDiff(rem.text, add.text);
        result.push({
          kind: 'modified',
          oldLineNumber: rem.oldLineNumber,
          oldText: rem.text,
          newLineNumber: add.newLineNumber,
          newText: add.text,
          oldSegments: inline.oldSegments,
          newSegments: inline.newSegments,
        });
      } else if (rem) {
        result.push({
          kind: 'removed',
          oldLineNumber: rem.oldLineNumber,
          oldText: rem.text,
          newLineNumber: null,
          newText: null,
        });
      } else if (add) {
        result.push({
          kind: 'added',
          oldLineNumber: null,
          oldText: null,
          newLineNumber: add.newLineNumber,
          newText: add.text,
        });
      }
    }
  }

  return result;
}

/**
 * Collapses long stretches of unchanged side-by-side rows while preserving context.
 */
export function buildCompactSideBySideRows(
  rows: SideBySideDiffRow[],
  contextRadius = 2
): SideBySideDiffEntry[] {
  if (rows.length === 0) return [];
  const keep = new Uint8Array(rows.length);

  for (let i = 0; i < rows.length; i++) {
    if (rows[i].kind !== 'unchanged') {
      const start = Math.max(0, i - contextRadius);
      const end = Math.min(rows.length - 1, i + contextRadius);
      for (let k = start; k <= end; k++) {
        keep[k] = 1;
      }
    }
  }

  const output: SideBySideDiffEntry[] = [];
  let hiddenRun = 0;

  for (let i = 0; i < rows.length; i++) {
    if (keep[i]) {
      if (hiddenRun > 0) {
        output.push({
          kind: 'ellipsis',
          hiddenCount: hiddenRun,
          key: `sbs_ellipsis_${i}`,
        });
        hiddenRun = 0;
      }
      output.push(rows[i]);
    } else {
      hiddenRun++;
    }
  }

  if (hiddenRun > 0) {
    output.push({
      kind: 'ellipsis',
      hiddenCount: hiddenRun,
      key: 'sbs_ellipsis_end',
    });
  }

  return output;
}

