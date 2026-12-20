import { describe, expect, it } from 'vitest';
import {
  MAX_MARKDOWN_BYTES, firstMarkdownFile, hasSemanticHtml, htmlToText, isAiChatter, isMarkdownFile, looksLikeMarkdown,
  makeExcerpt, markdownToHtml, normalizeHtml, parseAiDraft, readMarkdownFile, readTimeLabel,
} from './blogContent';

const mdFile = (content: string, name = 'article.md', type = '') => new File([content], name, { type });

describe('parseAiDraft', () => {
  it('reads front matter and drops a duplicate leading # title', () => {
    const draft = parseAiDraft('---\ntitle: "GST basics"\nexcerpt: Short summary\ncategory: gst\n---\n# GST basics\n\nBody text.');
    expect(draft).toMatchObject({ title: 'GST basics', excerpt: 'Short summary', category: 'GST' });
    expect(draft.html).toBe('<p>Body text.</p>');
  });

  it('uses a leading # heading as the title when there is no front matter', () => {
    const draft = parseAiDraft('# **Tax** _tips_\n\nIntro.');
    expect(draft.title).toBe('Tax tips');
    expect(draft.html).toBe('<p>Intro.</p>');
  });

  it('accepts summary / description as the excerpt and ignores unknown categories', () => {
    expect(parseAiDraft('---\nsummary: From summary\ncategory: Cooking\n---\nText').excerpt).toBe('From summary');
    expect(parseAiDraft('---\ndescription: From description\n---\nText').excerpt).toBe('From description');
    expect(parseAiDraft('---\ncategory: Cooking\n---\nText').category).toBeUndefined();
  });

  it('unwraps a ```markdown fence, BOM and Windows line endings', () => {
    const draft = parseAiDraft('\uFEFF```markdown\r\n# Title\r\n\r\n## Section\r\nText\r\n```');
    expect(draft.title).toBe('Title');
    expect(draft.html).toBe('<h2>Section</h2><p>Text</p>');
  });

  it('returns no metadata for plain Markdown', () => {
    const draft = parseAiDraft('Just a paragraph.');
    expect(draft).toEqual({ title: undefined, excerpt: undefined, category: undefined, html: '<p>Just a paragraph.</p>' });
  });
});

describe('markdownToHtml', () => {
  it('maps headings to the H2–H4 range the editor supports', () => {
    expect(markdownToHtml('# A\n\n## B\n\n### C\n\n#### D\n\n##### E\n\n###### F'))
      .toBe('<h2>A</h2><h2>B</h2><h3>C</h3><h4>D</h4><h4>E</h4><h4>F</h4>');
  });

  it('renders inline formatting, including ==highlight== and <u>underline</u>', () => {
    expect(markdownToHtml('**b** *i* ~~s~~ ==hi **there**== <u>u</u> `c` [l](https://x.in)')).toBe(
      '<p><strong>b</strong> <em>i</em> <del>s</del> <mark>hi <strong>there</strong></mark> <u>u</u> <code>c</code> <a href="https://x.in">l</a></p>',
    );
  });

  it('does not treat == inside code, comparisons or unclosed markers as highlight', () => {
    expect(markdownToHtml('`a == b` and a == b and ==open')).toBe('<p><code>a == b</code> and a == b and ==open</p>');
    expect(markdownToHtml('```\nx ==y==\n```')).not.toContain('<mark>');
  });

  it('renders nested lists, blockquotes, rules, code blocks and tables', () => {
    const html = markdownToHtml('- one\n  - nested\n1. first\n\n> quote\n\n---\n\n```js\nlet a = 1;\n```\n\n| A | B |\n|:--|--:|\n| 1 | **2** |');
    expect(html).toContain('<ul><li>one<ul><li>nested</li></ul></li></ul><ol><li>first</li></ol>');
    expect(html).toContain('<blockquote><p>quote</p></blockquote><hr>');
    expect(html).toContain('<pre><code class="language-js">let a = 1;\n</code></pre>');
    expect(html).toMatch(/<table><thead><tr><th align="left">A<\/th><th align="right">B<\/th><\/tr><\/thead><tbody><tr><td align="left">1<\/td><td align="right"><strong>2<\/strong><\/td><\/tr><\/tbody><\/table>/);
  });

  it('keeps task-list state as ☑ / ☐ instead of checkboxes', () => {
    const html = markdownToHtml('- [x] done\n- [ ] todo');
    expect(html).not.toContain('<input');
    expect(html).toContain('☑ done');
    expect(html).toContain('☐ todo');
  });
});

describe('normalizeHtml', () => {
  it('removes the Google Docs bold wrapper and demotes H1/H5', () => {
    expect(normalizeHtml('<b id="docs-internal-guid-1"><h1>T</h1><p>x</p></b><h5>s</h5>')).toBe('<h2>T</h2><p>x</p><h4>s</h4>');
  });
});

describe('Markdown files', () => {
  it('recognises Markdown files by extension or MIME type', () => {
    expect(isMarkdownFile({ name: 'a.md', type: '' })).toBe(true);
    expect(isMarkdownFile({ name: 'A.MARKDOWN', type: '' })).toBe(true);
    expect(isMarkdownFile({ name: 'notes.txt', type: 'text/plain' })).toBe(true);
    expect(isMarkdownFile({ name: 'download', type: 'text/markdown' })).toBe(true);
    expect(isMarkdownFile({ name: 'photo.png', type: 'image/png' })).toBe(false);
    expect(isMarkdownFile({ name: 'report.pdf', type: 'application/pdf' })).toBe(false);
  });

  it('picks the first Markdown file from a drop', () => {
    const md = mdFile('# x');
    expect(firstMarkdownFile([mdFile('x', 'a.png', 'image/png'), md])).toBe(md);
    expect(firstMarkdownFile([mdFile('x', 'a.png', 'image/png')])).toBeUndefined();
    expect(firstMarkdownFile(null)).toBeUndefined();
  });

  it('reads text, stripping the BOM and normalising line endings', async () => {
    await expect(readMarkdownFile(mdFile('\uFEFF# Title\r\n\r\nBody'))).resolves.toBe('# Title\n\nBody');
  });

  it('rejects other file types, empty files and files over 1 MB', async () => {
    await expect(readMarkdownFile(mdFile('x', 'report.pdf', 'application/pdf'))).rejects.toThrow('isn’t a Markdown file');
    await expect(readMarkdownFile(mdFile('  \n\n'))).rejects.toThrow('is empty');
    await expect(readMarkdownFile(mdFile('a'.repeat(MAX_MARKDOWN_BYTES + 1)))).rejects.toThrow('too large');
  });
});

describe('helpers', () => {
  it('detects Markdown and semantic HTML on paste', () => {
    expect(looksLikeMarkdown('## Heading')).toBe(true);
    expect(looksLikeMarkdown('| a | b |')).toBe(true);
    expect(looksLikeMarkdown('Just a sentence.')).toBe(false);
    expect(hasSemanticHtml('<p><strong>x</strong></p>')).toBe(true);
    expect(hasSemanticHtml('<p>x</p>')).toBe(false);
  });

  it('flags AI chat lines but not article text', () => {
    expect(isAiChatter('Sure! Here is a blog article on GST returns.')).toBe(true);
    expect(isAiChatter('Let me know if you want any changes.')).toBe(true);
    expect(isAiChatter('GST returns are due on the 20th of every month.')).toBe(false);
  });

  it('builds plain text, read time and excerpts', () => {
    expect(htmlToText('<h2>A</h2><p>b <strong>c</strong></p>')).toBe('A b c');
    expect(readTimeLabel(0)).toBe('1 min read');
    expect(readTimeLabel(1000)).toBe('5 min read');
    const long = `<p>Short.</p><p>${'word '.repeat(60)}</p>`;
    const excerpt = makeExcerpt(long);
    expect(excerpt.length).toBeLessThanOrEqual(181);
    expect(excerpt.endsWith('…')).toBe(true);
  });
});
