import { expect, test } from 'vitest';
import { replaceText } from './replace-text.mjs';

const astro = (frontmatter, markup) => `---\n${frontmatter}\n---\n${markup}\n`;

test('replaces text inside a frontmatter string', () => {
  const file = { path: 'a.astro', content: astro("const title = 'Old heading';", '<h1>{title}</h1>') };
  const result = replaceText([file], 'Old heading', 'New heading');
  expect(result.content).toEqual(astro("const title = 'New heading';", '<h1>{title}</h1>'));
});

test('escapes the enclosing quote of a single quoted string', () => {
  const file = { path: 'a.astro', content: astro("const t = 'Old text';", '') };
  const result = replaceText([file], 'Old text', "It's new");
  expect(result.content).toEqual(astro("const t = 'It\\'s new';", ''));
});

test('does not escape apostrophes in markup text', () => {
  const file = { path: 'a.astro', content: astro('', "<p>It's here</p>\n<p>Old line</p>") };
  const result = replaceText([file], 'Old line', "Don't stop");
  expect(result.content).toEqual(astro('', "<p>It's here</p>\n<p>Don't stop</p>"));
});

test('matches text that wraps across lines in the source', () => {
  const file = { path: 'a.astro', content: astro('', '<p>\n  First half\n  second half\n</p>') };
  const result = replaceText([file], 'First half second half', 'Whole line');
  expect(result.content).toEqual(astro('', '<p>\n  Whole line\n</p>'));
});

test('prefers the match that is a whole string over a substring of a longer one', () => {
  const file = {
    path: 'a.astro',
    content: astro("const a = 'Read today’s price daily';\nconst b = 'today’s price';", ''),
  };
  const result = replaceText([file], 'today’s price', 'latest price');
  expect(result.content).toEqual(astro("const a = 'Read today’s price daily';\nconst b = 'latest price';", ''));
});

test('rejects text that appears in more than one place', () => {
  const files = [
    { path: 'a.astro', content: astro('', '<p>Same</p>') },
    { path: 'b.astro', content: astro('', '<p>Same</p>') },
  ];
  expect(() => replaceText(files, 'Same', 'Other')).toThrow(/Found 2 places/);
});

test('rejects text that is not found', () => {
  const file = { path: 'a.astro', content: astro('', '<p>Here</p>') };
  expect(() => replaceText([file], 'Missing', 'Other')).toThrow(/Found 0 places/);
});

test('rejects braces in markup text', () => {
  const file = { path: 'a.astro', content: astro('', '<p>Old</p>') };
  expect(() => replaceText([file], 'Old', 'New {x}')).toThrow(/cannot contain/);
});

test('replaces markdown body text as written', () => {
  const file = { path: 'post.md', content: '---\ntitle: T\n---\n\nAn old sentence here.\n' };
  const result = replaceText([file], 'An old sentence here.', 'A new sentence, with "quotes".');
  expect(result.content).toEqual('---\ntitle: T\n---\n\nA new sentence, with "quotes".\n');
});

test('replaces only the matched file', () => {
  const files = [
    { path: 'a.astro', content: astro('', '<p>Alpha</p>') },
    { path: 'b.astro', content: astro('', '<p>Beta</p>') },
  ];
  const result = replaceText(files, 'Beta', 'Gamma');
  expect(result.path).toEqual('b.astro');
  expect(result.content).toEqual(astro('', '<p>Gamma</p>'));
});
