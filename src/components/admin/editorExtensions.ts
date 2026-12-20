import { Extension, type Extensions } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import Highlight from '@tiptap/extension-highlight';
import { TableKit } from '@tiptap/extension-table';
import { Placeholder } from '@tiptap/extensions';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { hasSemanticHtml, looksLikeMarkdown, markdownToHtml } from '../../lib/blogContent';

/** Converts Markdown pasted from AI chat "Copy" buttons (plain text only) into rich content. */
export const MarkdownPaste = Extension.create({
  name: 'markdownPaste',
  addProseMirrorPlugins() {
    const editor = this.editor;
    return [
      new Plugin({
        key: new PluginKey('markdownPaste'),
        props: {
          handlePaste: (_view, event) => {
            const text = event.clipboardData?.getData('text/plain') ?? '';
            const html = event.clipboardData?.getData('text/html') ?? '';
            if (editor.isActive('codeBlock') || hasSemanticHtml(html) || !looksLikeMarkdown(text)) return false;
            editor.commands.insertContent(markdownToHtml(text));
            return true;
          },
        },
      }),
    ];
  },
});

/** The blog article schema: anything not representable here is dropped when content is loaded. */
export function createEditorExtensions(): Extensions {
  return [
    StarterKit.configure({
      heading: { levels: [2, 3, 4] },
      link: { openOnClick: false, autolink: true, defaultProtocol: 'https' },
    }),
    Highlight,
    Image,
    TableKit.configure({ table: { resizable: false } }),
    Placeholder.configure({
      placeholder: 'Start writing… or paste straight from Gemini, Claude or Copilot — headings, lists, bold and tables are kept.',
    }),
    MarkdownPaste,
  ];
}
