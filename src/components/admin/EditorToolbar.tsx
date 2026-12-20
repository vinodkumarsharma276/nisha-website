import { useState, type ReactNode } from 'react';
import type { Editor } from '@tiptap/react';
import {
  Undo2, Redo2, Bold, Italic, Underline, Strikethrough, Highlighter, Code, List, ListOrdered,
  Quote, SquareCode, Minus, Link as LinkIcon, Unlink, ImagePlus, Table as TableIcon,
  RemoveFormatting, Pilcrow, Heading2, Heading3, Heading4,
} from 'lucide-react';

type Popover = null | 'link' | 'image';

const Btn = ({ onClick, active, disabled, title, children }: {
  onClick: () => void; active?: boolean; disabled?: boolean; title: string; children: ReactNode;
}) => (
  <button
    type="button"
    onMouseDown={(e) => e.preventDefault()}
    onClick={onClick}
    disabled={disabled}
    title={title}
    aria-label={title}
    aria-pressed={active}
    className={`h-8 min-w-8 px-1.5 inline-flex items-center justify-center rounded-md text-sm transition-colors disabled:opacity-30 ${
      active ? 'bg-[#0e7490]/10 text-[#0e7490]' : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
    }`}
  >
    {children}
  </button>
);

const Sep = () => <span className="w-px h-5 bg-gray-200 mx-1" aria-hidden />;

const TextBtn = ({ onClick, children, danger }: { onClick: () => void; children: ReactNode; danger?: boolean }) => (
  <button
    type="button"
    onMouseDown={(e) => e.preventDefault()}
    onClick={onClick}
    className={`px-2 py-1 rounded-md text-xs font-medium transition-colors ${
      danger ? 'text-red-600 hover:bg-red-50' : 'text-gray-700 hover:bg-gray-100'
    }`}
  >
    {children}
  </button>
);

const EditorToolbar = ({ editor }: { editor: Editor }) => {
  const [popover, setPopover] = useState<Popover>(null);
  const [url, setUrl] = useState('');

  const chain = () => editor.chain().focus();
  const inTable = editor.isActive('table');

  const openPopover = (kind: Popover) => {
    setUrl(kind === 'link' ? (editor.getAttributes('link').href as string) || '' : '');
    setPopover(popover === kind ? null : kind);
  };

  const applyPopover = () => {
    const value = url.trim();
    if (popover === 'link') {
      if (!value) chain().extendMarkRange('link').unsetLink().run();
      else chain().extendMarkRange('link').setLink({ href: /^(https?:|mailto:|\/|#)/i.test(value) ? value : `https://${value}` }).run();
    } else if (popover === 'image' && value) {
      chain().setImage({ src: value }).run();
    }
    setPopover(null);
  };

  const blockValue = editor.isActive('heading', { level: 2 }) ? 'h2'
    : editor.isActive('heading', { level: 3 }) ? 'h3'
    : editor.isActive('heading', { level: 4 }) ? 'h4' : 'p';

  return (
    <div className="border-b border-gray-200 bg-white">
      <div className="flex flex-wrap items-center gap-0.5 px-3 py-1.5">
        <Btn title="Undo (Ctrl+Z)" onClick={() => chain().undo().run()} disabled={!editor.can().undo()}><Undo2 className="w-4 h-4" /></Btn>
        <Btn title="Redo (Ctrl+Y)" onClick={() => chain().redo().run()} disabled={!editor.can().redo()}><Redo2 className="w-4 h-4" /></Btn>
        <Sep />
        <Btn title="Normal text" active={blockValue === 'p'} onClick={() => chain().setParagraph().run()}><Pilcrow className="w-4 h-4" /></Btn>
        <Btn title="Section heading (## )" active={blockValue === 'h2'} onClick={() => chain().toggleHeading({ level: 2 }).run()}><Heading2 className="w-4 h-4" /></Btn>
        <Btn title="Sub-heading (### )" active={blockValue === 'h3'} onClick={() => chain().toggleHeading({ level: 3 }).run()}><Heading3 className="w-4 h-4" /></Btn>
        <Btn title="Small heading (#### )" active={blockValue === 'h4'} onClick={() => chain().toggleHeading({ level: 4 }).run()}><Heading4 className="w-4 h-4" /></Btn>
        <Sep />
        <Btn title="Bold (Ctrl+B)" active={editor.isActive('bold')} onClick={() => chain().toggleBold().run()}><Bold className="w-4 h-4" /></Btn>
        <Btn title="Italic (Ctrl+I)" active={editor.isActive('italic')} onClick={() => chain().toggleItalic().run()}><Italic className="w-4 h-4" /></Btn>
        <Btn title="Underline (Ctrl+U)" active={editor.isActive('underline')} onClick={() => chain().toggleUnderline().run()}><Underline className="w-4 h-4" /></Btn>
        <Btn title="Strikethrough" active={editor.isActive('strike')} onClick={() => chain().toggleStrike().run()}><Strikethrough className="w-4 h-4" /></Btn>
        <Btn title="Highlight" active={editor.isActive('highlight')} onClick={() => chain().toggleHighlight().run()}><Highlighter className="w-4 h-4" /></Btn>
        <Btn title="Inline code" active={editor.isActive('code')} onClick={() => chain().toggleCode().run()}><Code className="w-4 h-4" /></Btn>
        <Sep />
        <Btn title="Bullet list (- )" active={editor.isActive('bulletList')} onClick={() => chain().toggleBulletList().run()}><List className="w-4 h-4" /></Btn>
        <Btn title="Numbered list (1. )" active={editor.isActive('orderedList')} onClick={() => chain().toggleOrderedList().run()}><ListOrdered className="w-4 h-4" /></Btn>
        <Btn title="Quote / callout (> )" active={editor.isActive('blockquote')} onClick={() => chain().toggleBlockquote().run()}><Quote className="w-4 h-4" /></Btn>
        <Btn title="Code block (```)" active={editor.isActive('codeBlock')} onClick={() => chain().toggleCodeBlock().run()}><SquareCode className="w-4 h-4" /></Btn>
        <Btn title="Divider (---)" onClick={() => chain().setHorizontalRule().run()}><Minus className="w-4 h-4" /></Btn>
        <Sep />
        <Btn title="Link" active={editor.isActive('link') || popover === 'link'} onClick={() => openPopover('link')}><LinkIcon className="w-4 h-4" /></Btn>
        {editor.isActive('link') && (
          <Btn title="Remove link" onClick={() => chain().extendMarkRange('link').unsetLink().run()}><Unlink className="w-4 h-4" /></Btn>
        )}
        <Btn title="Image from URL" active={popover === 'image'} onClick={() => openPopover('image')}><ImagePlus className="w-4 h-4" /></Btn>
        <Btn title="Insert table" active={inTable} onClick={() => chain().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()} disabled={inTable}><TableIcon className="w-4 h-4" /></Btn>
        <Sep />
        <Btn title="Clear formatting" onClick={() => chain().unsetAllMarks().clearNodes().run()}><RemoveFormatting className="w-4 h-4" /></Btn>
      </div>

      {popover && (
        <form
          onSubmit={(e) => { e.preventDefault(); applyPopover(); }}
          className="flex items-center gap-2 px-3 pb-2"
        >
          <input
            autoFocus
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Escape') { setPopover(null); editor.commands.focus(); } }}
            placeholder={popover === 'link' ? 'Paste a link, e.g. https://incometax.gov.in' : 'Paste an image URL (https://…)'}
            className="flex-1 max-w-md px-3 py-1.5 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0e7490]"
          />
          <button type="submit" className="px-3 py-1.5 text-sm rounded-md bg-[#0e7490] text-white hover:opacity-90">
            {popover === 'link' ? (url.trim() ? 'Apply link' : 'Remove link') : 'Insert image'}
          </button>
          <button type="button" onClick={() => setPopover(null)} className="px-2 py-1.5 text-sm text-gray-500 hover:text-gray-800">Cancel</button>
        </form>
      )}

      {inTable && (
        <div className="flex flex-wrap items-center gap-1 px-3 pb-1.5 text-gray-500">
          <span className="text-xs font-semibold uppercase tracking-wide mr-1">Table</span>
          <TextBtn onClick={() => chain().addRowAfter().run()}>+ Row</TextBtn>
          <TextBtn onClick={() => chain().addColumnAfter().run()}>+ Column</TextBtn>
          <TextBtn onClick={() => chain().deleteRow().run()}>− Row</TextBtn>
          <TextBtn onClick={() => chain().deleteColumn().run()}>− Column</TextBtn>
          <TextBtn onClick={() => chain().toggleHeaderRow().run()}>Header row</TextBtn>
          <TextBtn danger onClick={() => chain().deleteTable().run()}>Delete table</TextBtn>
        </div>
      )}
    </div>
  );
};

export default EditorToolbar;
