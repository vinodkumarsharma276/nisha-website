import { describe, expect, it } from 'vitest';
import { Editor } from '@tiptap/react';
import sample from '../../../docs/samples/blog-rich-text-sample.md?raw';
import { parseAiDraft } from '../../lib/blogContent';
import { createEditorExtensions } from './editorExtensions';

/** Loads HTML into an editor with the real article schema and returns what would be saved. */
const roundTrip = (html: string) => {
  const editor = new Editor({ extensions: createEditorExtensions(), content: html });
  const saved = editor.getHTML();
  editor.destroy();
  return saved;
};

describe('sample Markdown in the editor', () => {
  const draft = parseAiDraft(sample);
  const html = roundTrip(draft.html);
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const count = (selector: string) => doc.querySelectorAll(selector).length;

  it('fills title, summary and category from front matter', () => {
    expect(draft.title).toBe('GST Returns in 2026 — A Practical Guide for Small Businesses');
    expect(draft.excerpt).toMatch(/^Which GST returns you must file/);
    expect(draft.category).toBe('GST');
    expect(count('h1')).toBe(0);
  });

  it.each([
    ['h2', 'section headings'], ['h3', 'sub-headings'], ['h4', 'small headings (incl. demoted H5)'],
    ['strong', 'bold'], ['em', 'italic'], ['s', 'strikethrough'], ['u', 'underline'], ['mark', 'highlight'],
    ['p code', 'inline code'], ['pre code', 'code block'], ['ol', 'numbered list'], ['ul ul', 'nested bullet list'],
    ['blockquote ul', 'list inside a quote'], ['hr', 'divider'], ['table th', 'table header'],
    ['table td strong', 'formatting inside a table'], ['a[href="https://www.gst.gov.in"]', 'link'],
    ['img[src^="https://"]', 'image'], ['br', 'line break'],
  ])('keeps %s (%s)', (selector) => {
    expect(count(selector)).toBeGreaterThan(0);
  });

  it('keeps bold-italic, task states and non-Latin text', () => {
    expect(count('strong em, em strong')).toBeGreaterThan(0);
    expect(html).toContain('☑ Reconcile sales register');
    expect(html).toContain('☐ File GSTR-1');
    expect(html).toContain('हिंदी में सारांश');
    expect(html).toContain('₹50');
  });
});

describe('editor schema', () => {
  it('drops unsafe or unsupported HTML from imported Markdown', () => {
    const html = roundTrip(parseAiDraft('Hello <script>alert(1)</script><iframe src="https://evil.example"></iframe> **world**').html);
    expect(html).not.toMatch(/<script|<iframe|alert\(1\)/);
    expect(html).toContain('<strong>world</strong>');
  });
});
