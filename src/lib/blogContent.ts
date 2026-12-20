import { Marked, type TokenizerAndRendererExtension } from 'marked';
import { BLOG_CATEGORIES } from '../data/blogs';

/** `==text==` → <mark>text</mark> (rendered by the editor's Highlight mark). */
const highlightSyntax: TokenizerAndRendererExtension = {
  name: 'highlight',
  level: 'inline',
  start: (src) => src.indexOf('=='),
  tokenizer(src) {
    const m = /^==(?=[^\s=])([\s\S]*?[^\s=])==(?!=)/.exec(src);
    if (!m) return undefined;
    return { type: 'highlight', raw: m[0], text: m[1], tokens: this.lexer.inlineTokens(m[1]) };
  },
  renderer(token) {
    return `<mark>${this.parser.parseInline(token.tokens ?? [])}</mark>`;
  },
};

const markdown = new Marked({ gfm: true, breaks: false, async: false, extensions: [highlightSyntax] });

/** Prompt Nisha can paste into Gemini / Claude / Copilot so the answer imports cleanly. */
export const AI_PROMPT_TEMPLATE = `Write a blog article for my website (I am a tax, GST & compliance professional in India) about:
[YOUR TOPIC HERE]

Reply ONLY with Markdown in exactly this format:
---
title: <clear, specific article title>
excerpt: <1–2 sentence summary, max 180 characters>
category: <one of: ${BLOG_CATEGORIES.join(', ')}>
---
<article body: use ## for section headings and ### for sub-headings, short paragraphs, bullet lists, **bold** for key terms, and Markdown tables where they help. Do not repeat the title in the body.>`;

const MD_SIGNALS = [
  /^#{1,6}\s+\S/m, // headings
  /^\s*[-*+]\s+\S/m, // bullet list
  /^\s*\d+[.)]\s+\S/m, // numbered list
  /^\s*>\s+\S/m, // blockquote
  /^\s*\|.+\|\s*$/m, // table row
  /^```/m, // code fence
  /\*\*[^*\n]+\*\*/, // bold
  /\[[^\]\n]+\]\([^)\s]+\)/, // link
];

/** Heuristic: does this plain text look like Markdown (as copied from AI chat tools)? */
export function looksLikeMarkdown(text: string): boolean {
  if (!text || text.length < 3) return false;
  return MD_SIGNALS.some((re) => re.test(text));
}

/** True when clipboard HTML already carries real structure (headings, lists, tables, bold…). */
export function hasSemanticHtml(html: string): boolean {
  return /<(h[1-6]|ul|ol|li|table|blockquote|strong|b|em|i|pre)[\s>]/i.test(html);
}

/**
 * Normalise HTML coming from AI tools / Google Docs before TipTap parses it:
 * the editor only supports H2–H4, and Google Docs wraps everything in a <b> that
 * would otherwise make the whole paste bold.
 */
export function normalizeHtml(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('b[id^="docs-internal-guid"]').forEach((el) => el.replaceWith(...Array.from(el.childNodes)));
  doc.querySelectorAll('h1').forEach((el) => retag(el, 'h2'));
  doc.querySelectorAll('h5, h6').forEach((el) => retag(el, 'h4'));
  // Task-list checkboxes can't be edited in the article; keep their state as a symbol.
  doc.querySelectorAll('input[type="checkbox"]').forEach((el) => {
    el.replaceWith(doc.createTextNode(el.hasAttribute('checked') ? '☑' : '☐'));
  });
  return doc.body.innerHTML;
}

function retag(el: Element, tag: string) {
  const next = el.ownerDocument.createElement(tag);
  next.innerHTML = el.innerHTML;
  el.replaceWith(next);
}

export function markdownToHtml(md: string): string {
  const html = markdown.parse(md) as string;
  // Drop newlines marked puts between block tags so they don't become stray text nodes.
  return normalizeHtml(html.replace(/(<\/(?:p|h[1-6]|li|ul|ol|blockquote|pre|table|thead|tbody|tr|th|td)>|<(?:ul|ol|li|blockquote|table|thead|tbody|tr)(?:\s[^>]*)?>|<hr\s*\/?>)\n+/g, '$1'));
}

export interface ImportedDraft {
  title?: string;
  excerpt?: string;
  category?: string;
  html: string;
}

/**
 * Parse a full AI answer: optional ```markdown fence, optional front matter
 * (title / excerpt / category) and an optional leading "# Title" line.
 */
export function parseAiDraft(raw: string): ImportedDraft {
  let text = raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim();

  const fenced = text.match(/^```(?:markdown|md)?\s*\n([\s\S]*?)\n```\s*$/i);
  if (fenced) text = fenced[1].trim();

  const meta: Record<string, string> = {};
  const fm = text.match(/^---\s*\n([\s\S]*?)\n---\s*(?:\n|$)/);
  if (fm) {
    for (const line of fm[1].split('\n')) {
      const m = line.match(/^\s*([A-Za-z_ ]+?)\s*:\s*(.+?)\s*$/);
      if (m) meta[m[1].toLowerCase()] = m[2].replace(/^["']|["']$/g, '');
    }
    text = text.slice(fm[0].length).trim();
  }

  let title = meta.title;
  const h1 = text.match(/^#\s+(.+?)\s*#*\s*(?:\n|$)/);
  if (h1) {
    title = title || stripInlineMarkdown(h1[1]);
    text = text.slice(h1[0].length).trim();
  }

  const category = meta.category
    ? BLOG_CATEGORIES.find((c) => c.toLowerCase() === meta.category.toLowerCase())
    : undefined;

  return {
    title: title || undefined,
    excerpt: meta.excerpt || meta.summary || meta.description || undefined,
    category,
    html: markdownToHtml(text),
  };
}

function stripInlineMarkdown(s: string): string {
  return s.replace(/[*_`]/g, '').trim();
}

export const MAX_MARKDOWN_BYTES = 1024 * 1024;
const MARKDOWN_EXT = /\.(md|markdown|mdown|mkd|txt)$/i;
const MARKDOWN_MIME = /^text\/(markdown|x-markdown|plain)$/i;

/** True for .md / .markdown / .txt files (Windows often reports an empty MIME type for .md). */
export function isMarkdownFile(file: Pick<File, 'name' | 'type'>): boolean {
  return MARKDOWN_EXT.test(file.name) || MARKDOWN_MIME.test(file.type);
}

/** Reads a Markdown file as text; throws an Error with a user-facing message when it can't be used. */
export async function readMarkdownFile(file: File): Promise<string> {
  if (!isMarkdownFile(file)) {
    throw new Error(`“${file.name}” isn’t a Markdown file. Choose a .md file (or .txt).`);
  }
  if (file.size > MAX_MARKDOWN_BYTES) {
    throw new Error(`“${file.name}” is too large (${(file.size / 1024 / 1024).toFixed(1)} MB). Markdown files must be under 1 MB.`);
  }
  const text = (await file.text()).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  if (!text.trim()) throw new Error(`“${file.name}” is empty.`);
  return text;
}

/** First Markdown file in a drag-and-drop / file-input list, if any. */
export function firstMarkdownFile(files: FileList | File[] | null | undefined): File | undefined {
  return Array.from(files ?? []).find(isMarkdownFile);
}

export function htmlToText(html: string): string {
  if (!html) return '';
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('p, h1, h2, h3, h4, li, td, th, blockquote, pre').forEach((el) => el.append(' '));
  return (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
}

export function countWords(text: string): number {
  return text ? text.split(/\s+/).filter(Boolean).length : 0;
}

const CHATTER_PATTERNS = [
  /^(sure|certainly|absolutely|of course|great question|happy to help)\b/i,
  /^(here(?:'s|’s| is| are)|below is|below you(?:'ll|’ll)? find) (a|an|the|your|my) [^.]{0,60}\b(article|blog|post|draft|version|piece)\b/i,
  /\b(you can|feel free to) (adjust|tweak|modify|customi[sz]e|change|edit)\b/i,
  /^(let me know|would you like|do you want|i can also|i(?:'d|’d) be happy|if you(?:'d|’d)? like|want me to|hope this helps)\b/i,
  /^i(?:'ve|’ve| have) (written|drafted|created|prepared|put together)\b/i,
  /\bwebsite[-\u2011 ]ready\b/i,
  /\binto (a|an) [^.]{0,30}\b(blog|article|post)\b[^.]{0,10}(—|--|-|but)/i,
];

/** Detects conversational lines AI chat tools add around an article ("Sure! Here is…", "Let me know if…"). */
export function isAiChatter(text: string): boolean {
  const t = text.trim();
  return t.length > 0 && t.length < 400 && CHATTER_PATTERNS.some((re) => re.test(t));
}

export function readTimeLabel(words: number): string {
  return `${Math.max(1, Math.round(words / 200))} min read`;
}

/** First meaningful paragraph, trimmed to ~180 chars on a word boundary. */
export function makeExcerpt(html: string, max = 180): string {
  const doc = new DOMParser().parseFromString(html || '', 'text/html');
  const para = Array.from(doc.querySelectorAll('p'))
    .map((p) => (p.textContent || '').replace(/\s+/g, ' ').trim())
    .find((t) => t.length > 40);
  const text = para || htmlToText(html);
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), max - 20)).replace(/[,.;:\s]+$/, '')}…`;
}
