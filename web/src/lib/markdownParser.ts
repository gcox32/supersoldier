export type TableAlignment = 'left' | 'center' | 'right';

export interface ListItemNode {
  ordered: boolean;
  marker?: string;
  indent: number;
  text: string;
}

export type MarkdownBlock =
  | { type: 'heading'; level: 1 | 2 | 3 | 4 | 5 | 6; text: string }
  | { type: 'paragraph'; lines: string[] }
  | { type: 'code'; lang?: string; content: string }
  | { type: 'hr' }
  | { type: 'blockquote'; lines: string[] }
  | { type: 'list'; items: ListItemNode[] }
  | {
      type: 'table';
      headers: string[];
      alignments: TableAlignment[];
      rows: string[][];
    };

export type InlineToken =
  | { type: 'text'; value: string }
  | { type: 'code'; value: string }
  | { type: 'boldItalic'; children: InlineToken[] }
  | { type: 'bold'; children: InlineToken[] }
  | { type: 'italic'; children: InlineToken[] }
  | { type: 'strike'; children: InlineToken[] }
  | { type: 'link'; label: string; href: string };

const HEADING_RE = /^\s*(#{1,6})\s+(.+?)(?:\s+#+)?\s*$/;
const FENCE_RE = /^\s*```([a-zA-Z0-9_-]*)\s*$/;
const HR_RE = /^\s*(?:---+|\*\*\*+|___+)\s*$/;
const BLOCKQUOTE_RE = /^\s*>\s?(.*)$/;
const UNORDERED_ITEM_RE = /^(\s*)[-*+•]\s+(.*)$/;
const ORDERED_ITEM_RE = /^(\s*)(\d+)[.)]\s+(.*)$/;
const TABLE_SEP_RE = /^\s*\|?\s*:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)+\|?\s*$|^\s*\|\s*:?-{2,}:?\s*\|\s*$/;

function splitTableRow(line: string): string[] {
  const trimmed = line.trim();
  const stripped = trimmed.replace(/^\|/, '').replace(/\|$/, '');
  const cells: string[] = [];
  let current = '';
  for (let i = 0; i < stripped.length; i += 1) {
    if (stripped[i] === '\\' && stripped[i + 1] === '|') {
      current += '|';
      i += 1;
    } else if (stripped[i] === '|') {
      cells.push(current.trim());
      current = '';
    } else {
      current += stripped[i];
    }
  }
  cells.push(current.trim());
  return cells;
}

function parseTableAlignments(line: string): TableAlignment[] {
  return splitTableRow(line).map((cell) => {
    const c = cell.trim();
    const startsColon = c.startsWith(':');
    const endsColon = c.endsWith(':');
    if (startsColon && endsColon) return 'center';
    if (endsColon) return 'right';
    return 'left';
  });
}

function isTableStart(lines: string[], idx: number): boolean {
  if (idx + 1 >= lines.length) return false;
  if (!lines[idx].includes('|')) return false;
  return TABLE_SEP_RE.test(lines[idx + 1]);
}

function matchListItem(line: string): ListItemNode | null {
  const unordered = line.match(UNORDERED_ITEM_RE);
  if (unordered) {
    return {
      ordered: false,
      indent: Math.min(3, Math.floor(unordered[1].length / 2)),
      text: unordered[2],
    };
  }
  const ordered = line.match(ORDERED_ITEM_RE);
  if (ordered) {
    return {
      ordered: true,
      marker: ordered[2],
      indent: Math.min(3, Math.floor(ordered[1].length / 2)),
      text: ordered[3],
    };
  }
  return null;
}

function isBlockBoundary(lines: string[], idx: number): boolean {
  const line = lines[idx];
  if (!line.trim()) return true;
  if (FENCE_RE.test(line)) return true;
  if (HEADING_RE.test(line)) return true;
  if (HR_RE.test(line)) return true;
  if (BLOCKQUOTE_RE.test(line)) return true;
  if (isTableStart(lines, idx)) return true;
  if (matchListItem(line)) return true;
  return false;
}

export function parseMarkdownBlocks(text: string): MarkdownBlock[] {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const blocks: MarkdownBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i += 1;
      continue;
    }

    // 1. Fenced code block
    const fenceMatch = line.match(FENCE_RE);
    if (fenceMatch) {
      const lang = fenceMatch[1] || undefined;
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !FENCE_RE.test(lines[i])) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1; // skip closing fence
      blocks.push({ type: 'code', lang, content: codeLines.join('\n') });
      continue;
    }

    // 2. ATX Heading (# .. ######)
    const headingMatch = line.match(HEADING_RE);
    if (headingMatch) {
      const level = headingMatch[1].length as 1 | 2 | 3 | 4 | 5 | 6;
      blocks.push({ type: 'heading', level, text: headingMatch[2].trim() });
      i += 1;
      continue;
    }

    // 3. Horizontal rule (check before unordered list so *** isn't a bullet)
    if (HR_RE.test(line)) {
      blocks.push({ type: 'hr' });
      i += 1;
      continue;
    }

    // 4. GFM Table
    if (isTableStart(lines, i)) {
      const headers = splitTableRow(lines[i]);
      const alignments = parseTableAlignments(lines[i + 1]);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
        if (TABLE_SEP_RE.test(lines[i])) {
          i += 1;
          continue;
        }
        rows.push(splitTableRow(lines[i]));
        i += 1;
      }
      blocks.push({ type: 'table', headers, alignments, rows });
      continue;
    }

    // 5. Blockquote
    const quoteMatch = line.match(BLOCKQUOTE_RE);
    if (quoteMatch) {
      const quoteLines: string[] = [];
      while (i < lines.length) {
        const m = lines[i].match(BLOCKQUOTE_RE);
        if (!m) break;
        quoteLines.push(m[1]);
        i += 1;
      }
      blocks.push({ type: 'blockquote', lines: quoteLines });
      continue;
    }

    // 6. List (ordered or unordered, including nested items)
    const firstItem = matchListItem(line);
    if (firstItem) {
      const items: ListItemNode[] = [firstItem];
      i += 1;
      while (i < lines.length) {
        const nextLine = lines[i];
        if (!nextLine.trim()) {
          // Peek ahead: if next non-empty line is another list item, keep going
          if (i + 1 < lines.length && matchListItem(lines[i + 1])) {
            i += 1;
            continue;
          }
          break;
        }
        const nextItem = matchListItem(nextLine);
        if (nextItem) {
          items.push(nextItem);
          i += 1;
          continue;
        }
        break;
      }
      blocks.push({ type: 'list', items });
      continue;
    }

    // 7. Paragraph
    const paraLines: string[] = [line];
    i += 1;
    while (i < lines.length && !isBlockBoundary(lines, i)) {
      paraLines.push(lines[i]);
      i += 1;
    }
    blocks.push({ type: 'paragraph', lines: paraLines });
  }

  return blocks;
}

const INLINE_TOKEN_RE =
  /\\([\\`*_{}[\]()#+\-.!~|])|`([^`\n]+)`|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|\*\*\*([^*\n]+?)\*\*\*|(?<!\w)___([^_\n]+?)___(?!\w)|\*\*((?:[^*\n]|\*(?!\*))+?)\*\*|(?<!\w)__((?:[^_\n]|_(?!_))+?)__(?!\w)|~~([^~\n]+?)~~|(?<!\*)\*([^*\n]+?)\*(?!\*)|(?<!\w)_([^_\n]+?)_(?!\w)/g;

export function parseInlineMarkdown(text: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  const regex = new RegExp(INLINE_TOKEN_RE.source, INLINE_TOKEN_RE.flags);
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: 'text', value: text.slice(lastIndex, match.index) });
    }

    const [
      ,
      escapedChar,
      inlineCode,
      linkLabel,
      linkHref,
      boldItalicStar,
      boldItalicUnder,
      boldStar,
      boldUnder,
      strikeText,
      italicStar,
      italicUnder,
    ] = match;

    if (escapedChar !== undefined) {
      tokens.push({ type: 'text', value: escapedChar });
    } else if (inlineCode !== undefined) {
      tokens.push({ type: 'code', value: inlineCode });
    } else if (linkLabel !== undefined && linkHref !== undefined) {
      tokens.push({ type: 'link', label: linkLabel, href: linkHref });
    } else if (boldItalicStar !== undefined || boldItalicUnder !== undefined) {
      tokens.push({
        type: 'boldItalic',
        children: parseInlineMarkdown(boldItalicStar ?? boldItalicUnder),
      });
    } else if (boldStar !== undefined || boldUnder !== undefined) {
      tokens.push({
        type: 'bold',
        children: parseInlineMarkdown(boldStar ?? boldUnder),
      });
    } else if (strikeText !== undefined) {
      tokens.push({
        type: 'strike',
        children: parseInlineMarkdown(strikeText),
      });
    } else if (italicStar !== undefined || italicUnder !== undefined) {
      tokens.push({
        type: 'italic',
        children: parseInlineMarkdown(italicStar ?? italicUnder),
      });
    }

    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push({ type: 'text', value: text.slice(lastIndex) });
  }

  return tokens;
}
