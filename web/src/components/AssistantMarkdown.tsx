import React from 'react';
import {
  parseInlineMarkdown,
  parseMarkdownBlocks,
  type InlineToken,
  type MarkdownBlock,
  type TableAlignment,
} from '../lib/markdownParser';

function renderInlineTokens(tokens: InlineToken[], keyPrefix: string): React.ReactNode {
  return tokens.map((token, idx) => {
    const key = `${keyPrefix}-${idx}`;
    switch (token.type) {
      case 'text':
        return <React.Fragment key={key}>{token.value}</React.Fragment>;
      case 'code':
        return (
          <code
            key={key}
            className="rounded bg-[#0E110E] px-1 py-0.5 font-mono text-[11px] text-[#67E8F9]"
          >
            {token.value}
          </code>
        );
      case 'boldItalic':
        return (
          <strong key={key} className="font-semibold italic text-[#EDE4CE]">
            {renderInlineTokens(token.children, key)}
          </strong>
        );
      case 'bold':
        return (
          <strong key={key} className="font-semibold text-[#EDE4CE]">
            {renderInlineTokens(token.children, key)}
          </strong>
        );
      case 'italic':
        return (
          <em key={key} className="italic text-[#E5DEC9]">
            {renderInlineTokens(token.children, key)}
          </em>
        );
      case 'strike':
        return (
          <del key={key} className="text-[#8E8878] line-through">
            {renderInlineTokens(token.children, key)}
          </del>
        );
      case 'link':
        return (
          <a
            key={key}
            href={token.href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#67E8F9] underline decoration-[#38BDF8]/50 underline-offset-2 transition hover:text-[#BAE6FD]"
          >
            {token.label}
          </a>
        );
    }
  });
}

function renderInline(text: string, keyPrefix: string): React.ReactNode {
  return renderInlineTokens(parseInlineMarkdown(text), keyPrefix);
}

function alignClass(alignment: TableAlignment | undefined): string {
  if (alignment === 'right') return 'text-right';
  if (alignment === 'center') return 'text-center';
  return 'text-left';
}

const INDENT_CLASSES = ['pl-1', 'pl-4', 'pl-7', 'pl-10'] as const;

function renderBlock(block: MarkdownBlock, idx: number): React.ReactNode {
  const key = `b-${idx}`;
  switch (block.type) {
    case 'heading': {
      const topPad = idx > 0 ? 'pt-1.5' : '';
      if (block.level <= 2) {
        return (
          <h3
            key={key}
            className={`${topPad} font-[Oswald] text-[13px] font-semibold uppercase tracking-wider text-[#EDE4CE]`}
          >
            {renderInline(block.text, key)}
          </h3>
        );
      }
      if (block.level === 3) {
        return (
          <h4
            key={key}
            className={`${topPad} text-[13px] font-semibold tracking-tight text-[#EDE4CE]`}
          >
            {renderInline(block.text, key)}
          </h4>
        );
      }
      return (
        <h5
          key={key}
          className={`${topPad} font-mono text-[11px] font-semibold uppercase tracking-wider text-[#C5A059]`}
        >
          {renderInline(block.text, key)}
        </h5>
      );
    }

    case 'hr':
      return <hr key={key} className="my-2 border-[#2E382E]" />;

    case 'code':
      return (
        <div
          key={key}
          className="overflow-x-auto rounded-lg border border-[#2E382E] bg-[#0E110E] px-2.5 py-2"
        >
          {block.lang && (
            <div className="mb-1 font-mono text-[9px] uppercase tracking-wider text-[#7A7566]">
              {block.lang}
            </div>
          )}
          <pre className="font-mono text-[11px] leading-relaxed text-[#67E8F9] whitespace-pre">
            <code>{block.content}</code>
          </pre>
        </div>
      );

    case 'blockquote':
      return (
        <blockquote
          key={key}
          className="space-y-1 border-l-2 border-[#38BDF8]/50 pl-2.5 text-[#B3AA95]"
        >
          {block.lines.map((qLine, qIdx) => (
            <p key={`${key}-q-${qIdx}`}>
              {qLine.trim() ? renderInline(qLine, `${key}-q-${qIdx}`) : '\u00A0'}
            </p>
          ))}
        </blockquote>
      );

    case 'list':
      return (
        <div key={key} className="space-y-1">
          {block.items.map((item, itemIdx) => {
            const pad = INDENT_CLASSES[item.indent] ?? INDENT_CLASSES[3];
            return (
              <div key={`${key}-li-${itemIdx}`} className={`flex items-start gap-2 ${pad}`}>
                {item.ordered ? (
                  <span className="mt-0.5 min-w-4 shrink-0 font-mono text-[11px] text-[#67E8F9] tabular-nums">
                    {item.marker}.
                  </span>
                ) : (
                  <span
                    className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                      item.indent > 0 ? 'border border-[#38BDF8]/70 bg-transparent' : 'bg-[#38BDF8]'
                    }`}
                  />
                )}
                <span className="min-w-0 flex-1">
                  {renderInline(item.text, `${key}-li-${itemIdx}`)}
                </span>
              </div>
            );
          })}
        </div>
      );

    case 'table':
      return (
        <div
          key={key}
          className="overflow-x-auto rounded-lg border border-[#2E382E] bg-[#0E110E]/70"
        >
          <table className="w-full border-collapse text-[11px]">
            <thead>
              <tr className="border-b border-[#2E382E] bg-[#121612]">
                {block.headers.map((header, hIdx) => (
                  <th
                    key={`${key}-th-${hIdx}`}
                    className={`px-2 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#C5A059] ${alignClass(
                      block.alignments[hIdx]
                    )}`}
                  >
                    {renderInline(header, `${key}-th-${hIdx}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#2E382E]/60">
              {block.rows.map((row, rIdx) => (
                <tr key={`${key}-tr-${rIdx}`}>
                  {block.headers.map((_, cIdx) => (
                    <td
                      key={`${key}-td-${rIdx}-${cIdx}`}
                      className={`px-2 py-1.5 text-[#D8D0BE] tabular-nums ${alignClass(
                        block.alignments[cIdx]
                      )}`}
                    >
                      {renderInline(row[cIdx] ?? '', `${key}-td-${rIdx}-${cIdx}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );

    case 'paragraph':
      return (
        <div key={key} className="space-y-1">
          {block.lines.map((pLine, pIdx) => (
            <p key={`${key}-p-${pIdx}`}>{renderInline(pLine, `${key}-p-${pIdx}`)}</p>
          ))}
        </div>
      );
  }
}

export function AssistantMarkdown({ text }: { text: string }) {
  const blocks = parseMarkdownBlocks(text);
  return (
    <div className="space-y-2 text-[13px] leading-relaxed text-[#D8D0BE]">
      {blocks.map((block, idx) => renderBlock(block, idx))}
    </div>
  );
}
