import {
  DiaryAppearanceSettings,
  DiaryEntry,
  PageSegment,
  PaginatedPage,
  TypographySettings,
} from '../types/diary';

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

interface PageBudget {
  linesPerPage: number;
  charsPerLine: number;
}

export function getPageBudget(
  appearance: DiaryAppearanceSettings,
  typography: TypographySettings,
): PageBudget {
  const sizeFactor =
    appearance.pageSize === 'pocket'
      ? 0.78
      : appearance.pageSize === 'folio'
        ? 1.18
        : 1.0;

  const marginFactor =
    appearance.pageMargins === 'compact'
      ? 1.15
      : appearance.pageMargins === 'generous'
        ? 0.84
        : 1.0;

  const avgFontSize = (typography.userFontSize + typography.tomFontSize) / 2;
  const avgLineSpacing = (typography.userLineSpacing + typography.tomLineSpacing) / 2;

  const baseLines = 18 * sizeFactor * marginFactor;
  const linesPerPage = Math.max(
    9,
    Math.floor((baseLines * 19) / Math.max(14, avgFontSize) / (avgLineSpacing / 1.5)),
  );
  const charsPerLine = Math.max(
    24,
    Math.floor((42 * sizeFactor * marginFactor * 19) / Math.max(14, avgFontSize)),
  );

  return { linesPerPage, charsPerLine };
}

function wrapTextIntoLines(text: string, charsPerLine: number): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    if (!para.trim()) {
      lines.push('');
      continue;
    }
    const words = para.split(/\s+/);
    let current = '';
    for (const word of words) {
      if (!current) {
        current = word;
      } else if (current.length + 1 + word.length <= charsPerLine) {
        current += ' ' + word;
      } else {
        lines.push(current);
        current = word;
      }
      while (current.length > charsPerLine) {
        lines.push(current.slice(0, charsPerLine));
        current = current.slice(charsPerLine);
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

export function paginateDiaryEntries(
  entries: DiaryEntry[],
  appearance: DiaryAppearanceSettings,
  typography: TypographySettings,
  minPages = 2,
): PaginatedPage[] {
  const budget = getPageBudget(appearance, typography);
  const sorted = [...entries].sort((a, b) => a.displayTimestamp - b.displayTimestamp);

  const pages: PaginatedPage[] = [];
  const createPage = (pageNum: number): PaginatedPage => ({
    pageNumber: pageNum,
    spreadIndex: Math.floor((pageNum - 1) / 2),
    side: pageNum % 2 === 1 ? 'left' : 'right',
    segments: [],
  });

  let currentPage = createPage(1);
  let usedLines = 0;

  for (const entry of sorted) {
    const entryHeaderLines = 2; // Date stamp + breathing room
    const contentLines = wrapTextIntoLines(entry.content, budget.charsPerLine);

    if (usedLines > 0 && usedLines + entryHeaderLines + 2 > budget.linesPerPage) {
      pages.push(currentPage);
      currentPage = createPage(pages.length + 1);
      usedLines = 0;
    }

    let lineIdx = 0;
    let isFirst = true;

    while (lineIdx < contentLines.length) {
      const overhead = isFirst ? entryHeaderLines : 0;
      const availableLines = Math.max(2, budget.linesPerPage - usedLines - overhead);
      const slice = contentLines.slice(lineIdx, lineIdx + availableLines);
      lineIdx += slice.length;
      const isLast = lineIdx >= contentLines.length;

      const segment: PageSegment = {
        entryId: entry.id,
        author: entry.author,
        text: slice.join('\n'),
        displayTimestamp: entry.displayTimestamp,
        inkColor:
          entry.inkColor ||
          (entry.author === 'tom' ? typography.tomInkColor : typography.userInkColor),
        fontFamily:
          entry.fontFamily ||
          (entry.author === 'tom' ? typography.tomFont : typography.userFont),
        isFirstSegmentOfEntry: isFirst,
        isLastSegmentOfEntry: isLast,
      };

      currentPage.segments.push(segment);
      usedLines += overhead + slice.length + (isLast ? 1 : 0);
      isFirst = false;

      if (!isLast) {
        pages.push(currentPage);
        currentPage = createPage(pages.length + 1);
        usedLines = 0;
      }
    }
  }

  pages.push(currentPage);

  // Ensure an even number of pages (at least minPages) for realistic open two-page spreads
  const targetCount = Math.max(minPages, pages.length % 2 === 0 ? pages.length : pages.length + 1);
  while (pages.length < targetCount) {
    pages.push(createPage(pages.length + 1));
  }

  return pages;
}
