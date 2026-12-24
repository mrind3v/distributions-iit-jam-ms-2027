import React, { useMemo } from 'react';
import katex from 'katex';

type Token =
  | { type: 'displayMath'; value: string }
  | { type: 'inlineMath'; value: string }
  | { type: 'bold'; value: string }
  | { type: 'code'; value: string }
  | { type: 'italic'; value: string }
  | { type: 'text'; value: string };

const TOKEN_RE =
  /(\$\$[\s\S]+?\$\$|(?<!\\)\$(?:\\.|[^$\\])+?(?<!\\)\$|\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*)/g;

function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  TOKEN_RE.lastIndex = 0;

  while ((match = TOKEN_RE.exec(input)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: 'text', value: input.slice(lastIndex, match.index) });
    }
    const raw = match[0];
    if (raw.startsWith('$$') && raw.endsWith('$$')) {
      tokens.push({ type: 'displayMath', value: raw.slice(2, -2).trim() });
    } else if (raw.startsWith('$') && raw.endsWith('$')) {
      tokens.push({ type: 'inlineMath', value: raw.slice(1, -1) });
    } else if (raw.startsWith('**') && raw.endsWith('**')) {
      tokens.push({ type: 'bold', value: raw.slice(2, -2) });
    } else if (raw.startsWith('`') && raw.endsWith('`')) {
      tokens.push({ type: 'code', value: raw.slice(1, -1) });
    } else if (raw.startsWith('*') && raw.endsWith('*')) {
      tokens.push({ type: 'italic', value: raw.slice(1, -1) });
    } else {
      tokens.push({ type: 'text', value: raw });
    }
    lastIndex = match.index + raw.length;
  }

  if (lastIndex < input.length) {
    tokens.push({ type: 'text', value: input.slice(lastIndex) });
  }
  return tokens;
}

function renderKatex(expr: string, displayMode: boolean): string {
  try {
    return katex.renderToString(expr, {
      displayMode,
      throwOnError: false,
      strict: 'ignore',
      trust: false,
    });
  } catch {
    return expr;
  }
}

interface MathTextProps {
  text: string;
  className?: string;
}

/**
 * Renders prose mixed with KaTeX math (`$...$` and `$$...$$`) and light inline markdown.
 * Only KaTeX-generated HTML is injected; plain prose is always rendered as React text nodes.
 */
export const MathText: React.FC<MathTextProps> = ({ text, className }) => {
  const paragraphs = useMemo(() => {
    const blocks = text.split(/\n{2,}/);
    return blocks.map((block) => tokenize(block));
  }, [text]);

  return (
    <span className={className ? `math-text ${className}` : 'math-text'}>
      {paragraphs.map((tokens, pIdx) => (
        <span
          key={pIdx}
          className={paragraphs.length > 1 ? 'math-paragraph' : 'math-inline-block'}
        >
          {tokens.map((tok, tIdx) => {
            if (tok.type === 'displayMath') {
              return (
                <span
                  key={tIdx}
                  className="math-display"
                  dangerouslySetInnerHTML={{ __html: renderKatex(tok.value, true) }}
                />
              );
            }
            if (tok.type === 'inlineMath') {
              return (
                <span
                  key={tIdx}
                  className="math-inline"
                  dangerouslySetInnerHTML={{ __html: renderKatex(tok.value, false) }}
                />
              );
            }
            if (tok.type === 'bold') {
              return (
                <strong key={tIdx}>
                  <MathText text={tok.value} />
                </strong>
              );
            }
            if (tok.type === 'code') {
              return (
                <code key={tIdx} className="inline-code">
                  {tok.value}
                </code>
              );
            }
            if (tok.type === 'italic') {
              return (
                <em key={tIdx}>
                  <MathText text={tok.value} />
                </em>
              );
            }
            // Handle single line breaks cleanly
            const lines = tok.value.split('\n');
            return (
              <React.Fragment key={tIdx}>
                {lines.map((ln, lIdx) => (
                  <React.Fragment key={lIdx}>
                    {ln}
                    {lIdx < lines.length - 1 ? <br /> : null}
                  </React.Fragment>
                ))}
              </React.Fragment>
            );
          })}
        </span>
      ))}
    </span>
  );
};
