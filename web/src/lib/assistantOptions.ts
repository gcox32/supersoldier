export interface AssistantOption {
  /** Compact marker label, e.g. "1", "2", "3" or "a", "b", "c" */
  key: string;
  /** Cleaned display label */
  label: string;
  /** Text submitted when the user clicks the option */
  submitText: string;
}

export interface ParsedAssistantOptions {
  /** Message body to render inside the assistant bubble */
  bodyText: string;
  /** Clickable options extracted from the message (empty if none detected) */
  options: AssistantOption[];
}

const CHOICE_PROMPT_REGEX =
  /\b(would you like|do you want|should i|did you mean|how would you like|which (one|option|would you|do you|should)|please (choose|select|confirm|let me know)|let me know (which|if|whether|how)|choose (an option|one|from)|pick (one|an option)|select (one|an option)|what would you like|want me to|prefer to|options?:)\b/i;

const TRAILING_PICK_REGEX =
  /\b(which (one|option|would you|do you|should)|pick (one|an option)|choose (one|an option)|select (one|an option)|reply with|respond with|enter (1|a|the number))\b/i;

const DISMISS_OPTION_REGEX =
  /^(cancel|skip( it)?|never\s*mind|do nothing|none( of the above)?|keep existing|abort)\b/i;

function stripMarkdown(raw: string): string {
  return raw
    .replace(/\[([^\]]+)\]\(https?:\/\/[^\s)]+\)/g, '$1')
    .replace(/\*\*\*([^*]+)\*\*\*/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/(?<!\w)___([^_]+)___(?!\w)/g, '$1')
    .replace(/(?<!\w)__([^_]+)__(?!\w)/g, '$1')
    .replace(/~~([^~]+)~~/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,;:!?]|$)/g, '$1$2')
    .replace(/(?<!\w)_([^_\n]+)_(?!\w)/g, '$1')
    .replace(/\\([\\`*_{}[\]()#+\-.!~|])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanOptionText(raw: string, isLast: boolean): string {
  let text = stripMarkdown(raw);
  if (!isLast) {
    // Strip trailing list separators like ", or", "; or", ",", ";", or standalone "or"
    text = text.replace(/\s*(?:[,;]\s*or|[,;]|\bor)\s*$/i, '').trim();
  } else {
    // Trim trailing question/sentence punctuation from inline final option
    text = text.replace(/\s*[?!]+\s*$/, '').trim();
    // Trim a single trailing period only if it's not an abbreviation/ellipsis
    if (text.endsWith('.') && !text.endsWith('...')) {
      text = text.slice(0, -1).trim();
    }
  }
  return text;
}

function isSequentialKeys(keys: string[]): boolean {
  if (keys.length < 2 || keys.length > 6) return false;
  const first = keys[0];
  if (/^\d+$/.test(first)) {
    if (Number(first) !== 1) return false;
    return keys.every((k, idx) => Number(k) === idx + 1);
  }
  const lowerFirst = first.toLowerCase();
  if (lowerFirst !== 'a') return false;
  const baseCode = 'a'.charCodeAt(0);
  return keys.every((k, idx) => k.toLowerCase().charCodeAt(0) === baseCode + idx);
}

function hasChoiceIntent(
  prefixText: string,
  suffixText: string,
  options: AssistantOption[]
): boolean {
  if (prefixText.includes('?') || CHOICE_PROMPT_REGEX.test(prefixText)) {
    return true;
  }
  if (TRAILING_PICK_REGEX.test(suffixText)) {
    return true;
  }
  if (options.some((opt) => DISMISS_OPTION_REGEX.test(opt.label))) {
    return true;
  }
  return false;
}

interface LineMatch {
  lineIndex: number;
  kind: 'num' | 'alpha';
  key: string;
  content: string;
}

function matchListLine(line: string): Omit<LineMatch, 'lineIndex'> | null {
  const numMatch = line.match(/^\s*(?:\*\*)?(?:\((\d+)\)|(\d+)[.)])(?:\*\*)?\s+(.+?)\s*$/);
  if (numMatch) {
    return {
      kind: 'num',
      key: numMatch[1] ?? numMatch[2],
      content: numMatch[3],
    };
  }
  const alphaMatch = line.match(
    /^\s*(?:\*\*)?(?:\(([a-fA-F])\)|([a-fA-F])[.)])(?:\*\*)?\s+(.+?)\s*$/
  );
  if (alphaMatch) {
    return {
      kind: 'alpha',
      key: alphaMatch[1] ?? alphaMatch[2],
      content: alphaMatch[3],
    };
  }
  return null;
}

function extractMultilineOptions(text: string): ParsedAssistantOptions | null {
  const lines = text.split('\n');
  const blocks: Array<{ startLine: number; endLine: number; items: LineMatch[] }> = [];

  let current: { startLine: number; endLine: number; items: LineMatch[]; kind: 'num' | 'alpha' } | null =
    null;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const matched = matchListLine(line);
    if (matched) {
      if (current && current.kind === matched.kind) {
        current.items.push({ lineIndex: i, ...matched });
        current.endLine = i;
      } else {
        if (current) {
          blocks.push({
            startLine: current.startLine,
            endLine: current.endLine,
            items: current.items,
          });
        }
        current = {
          startLine: i,
          endLine: i,
          kind: matched.kind,
          items: [{ lineIndex: i, ...matched }],
        };
      }
    } else if (line.trim() === '') {
      // Allow a single blank line between list items; we'll close the block if non-list prose appears.
      continue;
    } else if (current) {
      blocks.push({
        startLine: current.startLine,
        endLine: current.endLine,
        items: current.items,
      });
      current = null;
    }
  }
  if (current) {
    blocks.push({
      startLine: current.startLine,
      endLine: current.endLine,
      items: current.items,
    });
  }

  // Evaluate from the last block backwards to pick the final choice block
  for (let b = blocks.length - 1; b >= 0; b -= 1) {
    const block = blocks[b];
    const keys = block.items.map((item) => item.key);
    if (!isSequentialKeys(keys)) continue;

    const options: AssistantOption[] = block.items.map((item, idx) => {
      const cleaned = cleanOptionText(item.content, idx === block.items.length - 1);
      return {
        key: item.key,
        label: cleaned,
        submitText: cleaned,
      };
    });

    if (options.some((o) => !o.label || o.label.length > 180)) continue;

    const prefixText = lines.slice(0, block.startLine).join('\n').trim();
    const suffixText = lines.slice(block.endLine + 1).join('\n').trim();

    if (!hasChoiceIntent(prefixText, suffixText, options)) continue;

    // Elide the trailing list from the bubble when it sits cleanly at the end with intro text above it
    const bodyText = !suffixText && prefixText ? prefixText : text;
    return { bodyText, options };
  }

  return null;
}

interface InlineMarker {
  key: string;
  markerStart: number;
  contentStart: number;
}

const INLINE_PATTERNS: RegExp[] = [
  /(?:^|[\s:;,(])\((\d+)\)\s+/g,
  /(?:^|[\s:;,])(\d+)[.)]\s+/g,
  /(?:^|[\s:;,(])\(([a-fA-F])\)\s+/g,
  /(?:^|[\s:;,])([a-fA-F])\)\s+/g,
];

function findSequentialRun(markers: InlineMarker[]): InlineMarker[] | null {
  // Scan from the end to find the last valid sequential run starting at 1 or a/A
  for (let start = markers.length - 2; start >= 0; start -= 1) {
    const firstKey = markers[start].key;
    const isNumStart = firstKey === '1';
    const isAlphaStart = firstKey.toLowerCase() === 'a';
    if (!isNumStart && !isAlphaStart) continue;

    const run: InlineMarker[] = [markers[start]];
    for (let next = start + 1; next < markers.length && run.length < 6; next += 1) {
      const candidate = markers[next];
      const expectedIndex = run.length;
      const matches = isNumStart
        ? /^\d+$/.test(candidate.key) && Number(candidate.key) === expectedIndex + 1
        : candidate.key.toLowerCase().charCodeAt(0) === 'a'.charCodeAt(0) + expectedIndex;
      if (matches) {
        run.push(candidate);
      } else {
        break;
      }
    }

    if (run.length >= 2) {
      return run;
    }
  }
  return null;
}

function extractInlineOptionsFromLine(line: string): AssistantOption[] | null {
  for (const basePattern of INLINE_PATTERNS) {
    const pattern = new RegExp(basePattern.source, basePattern.flags);
    const markers: InlineMarker[] = [];
    let match: RegExpExecArray | null;

    while ((match = pattern.exec(line)) !== null) {
      const fullMatch = match[0];
      const leadingBoundary =
        /^[\s:;,(]/.test(fullMatch) && !fullMatch.startsWith(`(${match[1]})`) ? 1 : 0;
      markers.push({
        key: match[1],
        markerStart: match.index + leadingBoundary,
        contentStart: match.index + fullMatch.length,
      });
    }

    const run = findSequentialRun(markers);
    if (!run) continue;

    const prefixText = line.slice(0, run[0].markerStart).trim();

    const options: AssistantOption[] = [];
    let suffixText = '';

    for (let i = 0; i < run.length; i += 1) {
      const isLast = i === run.length - 1;
      const start = run[i].contentStart;
      let end = isLast ? line.length : run[i + 1].markerStart;

      if (isLast) {
        const tail = line.slice(start);
        const qIndex = tail.indexOf('?');
        if (qIndex !== -1) {
          end = start + qIndex + 1;
          suffixText = line.slice(end).trim();
        }
      }

      const rawSlice = line.slice(start, end);
      const cleaned = cleanOptionText(rawSlice, isLast);
      options.push({
        key: run[i].key,
        label: cleaned,
        submitText: cleaned,
      });
    }

    if (options.some((o) => !o.label || o.label.length > 160)) continue;

    const inlineWindow = line.slice(run[0].markerStart);
    const hasInlineQuestion = inlineWindow.includes('?');
    if (!hasInlineQuestion && !hasChoiceIntent(prefixText, suffixText, options)) {
      continue;
    }

    return options;
  }

  return null;
}

function extractInlineOptions(text: string): ParsedAssistantOptions | null {
  const lines = text.split('\n');
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    const line = lines[i].trim();
    if (!line) continue;
    const options = extractInlineOptionsFromLine(line);
    if (options) {
      return { bodyText: text, options };
    }
  }
  return null;
}

/**
 * Extracts clickable quick-reply options when the assistant asks the user to choose
 * between numbered or lettered alternatives (either as a list or inline in a question).
 */
export function extractAssistantOptions(text: string): ParsedAssistantOptions {
  const trimmed = text.trim();
  if (!trimmed) {
    return { bodyText: text, options: [] };
  }

  const multiline = extractMultilineOptions(trimmed);
  if (multiline) return multiline;

  const inline = extractInlineOptions(trimmed);
  if (inline) return inline;

  return { bodyText: text, options: [] };
}
