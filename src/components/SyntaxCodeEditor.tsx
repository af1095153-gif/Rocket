import React, { useMemo, useRef } from 'react';

interface SyntaxCodeEditorProps {
  filename: string;
  value: string;
  onChange: (nextValue: string) => void;
}

interface TokenSpan {
  text: string;
  className: string;
}

function tokenizeLine(line: string, ext: string): TokenSpan[] {
  if (!line) return [{ text: ' ', className: '' }];

  if (ext === 'html') {
    const parts: TokenSpan[] = [];
    const regex = /(<\/?[a-zA-Z0-9-]+|\s[a-zA-Z0-9:-]+(?==)|"[^"]*"|'[^']*'|\/?>|<!--[\s\S]*?-->)/g;
    let lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(line)) !== null) {
      if (match.index > lastIndex) {
        parts.push({ text: line.slice(lastIndex, match.index), className: 'text-zinc-200' });
      }
      const token = match[0];
      let cls = 'text-zinc-200';
      if (token.startsWith('<!--')) cls = 'text-zinc-500';
      else if (token.startsWith('<') || token === '>' || token === '/>') cls = 'text-emerald-400';
      else if (token.startsWith('"') || token.startsWith("'")) cls = 'text-amber-300';
      else cls = 'text-sky-300';
      parts.push({ text: token, className: cls });
      lastIndex = regex.lastIndex;
    }
    if (lastIndex < line.length) {
      parts.push({ text: line.slice(lastIndex), className: 'text-zinc-200' });
    }
    return parts;
  }

  if (ext === 'css') {
    const parts: TokenSpan[] = [];
    const regex = /(\/\*[\s\S]*?\*\/|@[a-z-]+|--[a-zA-Z0-9-]+|#[0-9a-fA-F]{3,8}|[a-z-]+(?=\s*:)|"[^"]*"|'[^']*')/g;
    let lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(line)) !== null) {
      if (match.index > lastIndex) {
        parts.push({ text: line.slice(lastIndex, match.index), className: 'text-zinc-200' });
      }
      const token = match[0];
      let cls = 'text-zinc-200';
      if (token.startsWith('/*')) cls = 'text-zinc-500';
      else if (token.startsWith('@') || token.startsWith('--')) cls = 'text-violet-300';
      else if (token.startsWith('#')) cls = 'text-emerald-300';
      else if (token.startsWith('"') || token.startsWith("'")) cls = 'text-amber-300';
      else cls = 'text-sky-300';
      parts.push({ text: token, className: cls });
      lastIndex = regex.lastIndex;
    }
    if (lastIndex < line.length) {
      parts.push({ text: line.slice(lastIndex), className: 'text-zinc-200' });
    }
    return parts;
  }

  // JS / fallback
  const parts: TokenSpan[] = [];
  const regex =
    /(\/\/.*$|`[^`]*`|"[^"]*"|'[^']*'|\b(?:const|let|var|function|return|if|else|for|while|async|await|import|export|from|new|true|false|null|undefined|document|window)\b|\b\d+(?:\.\d+)?\b)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ text: line.slice(lastIndex, match.index), className: 'text-zinc-200' });
    }
    const token = match[0];
    let cls = 'text-zinc-200';
    if (token.startsWith('//')) cls = 'text-zinc-500';
    else if (token.startsWith('`') || token.startsWith('"') || token.startsWith("'"))
      cls = 'text-amber-300';
    else if (/^\d/.test(token)) cls = 'text-emerald-300';
    else cls = 'text-violet-300';
    parts.push({ text: token, className: cls });
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < line.length) {
    parts.push({ text: line.slice(lastIndex), className: 'text-zinc-200' });
  }
  return parts;
}

export function SyntaxCodeEditor({ filename, value, onChange }: SyntaxCodeEditorProps) {
  const lineNumbersRef = useRef<HTMLDivElement>(null);
  const highlightRef = useRef<HTMLPreElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const lines = useMemo(() => value.split('\n'), [value]);
  const ext = filename.split('.').pop()?.toLowerCase() || 'txt';

  const highlightedLines = useMemo(
    () => lines.map((line) => tokenizeLine(line, ext)),
    [lines, ext]
  );

  const handleScroll = () => {
    const ta = textareaRef.current;
    if (!ta) return;
    if (lineNumbersRef.current) {
      lineNumbersRef.current.scrollTop = ta.scrollTop;
    }
    if (highlightRef.current) {
      highlightRef.current.scrollTop = ta.scrollTop;
      highlightRef.current.scrollLeft = ta.scrollLeft;
    }
  };

  return (
    <div className="relative flex flex-1 min-h-0 overflow-hidden bg-[#09090b]">
      <div
        ref={lineNumbersRef}
        aria-hidden="true"
        className="w-12 shrink-0 select-none overflow-hidden border-r border-zinc-800/80 bg-[#09090b] py-3 pr-2.5 text-right font-mono text-xs leading-6 tabular-nums text-zinc-600"
      >
        {lines.map((_, idx) => (
          <div key={idx + 1}>{idx + 1}</div>
        ))}
      </div>

      <div className="relative flex-1 min-w-0 overflow-hidden">
        <pre
          ref={highlightRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 m-0 overflow-hidden whitespace-pre px-4 py-3 font-mono text-xs leading-6"
        >
          {highlightedLines.map((tokens, i) => (
            <div key={i}>
              {tokens.map((tok, j) => (
                <span key={j} className={tok.className}>
                  {tok.text}
                </span>
              ))}
            </div>
          ))}
        </pre>

        <textarea
          ref={textareaRef}
          aria-label={`Code editor for ${filename}`}
          spellCheck={false}
          wrap="off"
          value={value}
          onScroll={handleScroll}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Tab') {
              e.preventDefault();
              const el = e.currentTarget;
              const start = el.selectionStart;
              const end = el.selectionEnd;
              const nextValue = value.slice(0, start) + '  ' + value.slice(end);
              onChange(nextValue);
              requestAnimationFrame(() => {
                el.selectionStart = el.selectionEnd = start + 2;
              });
            }
          }}
          className="relative z-10 h-full w-full resize-none overflow-auto whitespace-pre bg-transparent px-4 py-3 font-mono text-xs leading-6 text-transparent caret-emerald-400 outline-none selection:bg-emerald-500/25"
        />
      </div>
    </div>
  );
}
