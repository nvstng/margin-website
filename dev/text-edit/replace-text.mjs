const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const patternFor = (text) => new RegExp(text.trim().split(/\s+/).map(escapeRegex).join('\\s+'), 'g');

const OPENERS = new Set(["'", '"', '`', '>', '}']);
const CLOSERS = new Set(["'", '"', '`', '<', '{']);

const isWhole = (content, start, end) => {
  let before = start - 1;
  while (before >= 0 && /\s/.test(content[before])) before--;
  let after = end;
  while (after < content.length && /\s/.test(content[after])) after++;
  return (before < 0 || OPENERS.has(content[before])) && (after >= content.length || CLOSERS.has(content[after]));
};

const frontmatterEnd = (content) => {
  if (!content.startsWith('---')) return 0;
  return content.indexOf('\n---', 3);
};

const enclosingQuote = (content, offset) => {
  const lineStart = content.lastIndexOf('\n', offset - 1) + 1;
  let inside = null;
  for (let i = lineStart; i < offset; i++) {
    const ch = content[i];
    if (inside && ch === '\\') i++;
    else if (inside && ch === inside) inside = null;
    else if (!inside && (ch === "'" || ch === '"' || ch === '`')) inside = ch;
  }
  return inside;
};

const contextOf = (path, content, offset) => {
  if (path.endsWith('.md') || path.endsWith('.mdx')) return { kind: 'markdown' };
  const inScript = !path.endsWith('.astro') || offset < frontmatterEnd(content);
  const quote = inScript ? enclosingQuote(content, offset) : null;
  if (quote) return { kind: 'string', quote };
  return { kind: path.endsWith('.astro') ? 'markup' : 'code' };
};

const encode = (text, context) => {
  if (context.kind === 'string') {
    return text.replace(/\\/g, '\\\\').replaceAll(context.quote, `\\${context.quote}`);
  }
  if (context.kind === 'markup' && /[{}<]/.test(text)) {
    throw new Error('Text placed in markup cannot contain {, } or <');
  }
  if (context.kind === 'code') {
    throw new Error('Matched text is not inside a string or markup');
  }
  return text;
};

export const replaceText = (files, oldText, newText) => {
  if (!oldText.trim()) throw new Error('Nothing to replace');
  const matches = files.flatMap((file) =>
    [...file.content.matchAll(patternFor(oldText))].map((match) => ({
      file,
      start: match.index,
      end: match.index + match[0].length,
    })),
  );
  const whole = matches.filter((match) => isWhole(match.file.content, match.start, match.end));
  const candidates = whole.length ? whole : matches;
  if (candidates.length !== 1) {
    throw new Error(`Found ${candidates.length} places with this text, expected exactly one`);
  }
  const [{ file, start, end }] = candidates;
  const replacement = encode(newText.trim(), contextOf(file.path, file.content, start));
  return {
    path: file.path,
    content: file.content.slice(0, start) + replacement + file.content.slice(end),
  };
};
