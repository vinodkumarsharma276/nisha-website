import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import {
  ArrowLeft, Sparkles, PanelRightOpen, PanelRightClose, Eye, PenLine, Wand2, Copy, Check, X, FileUp,
} from 'lucide-react';
import EditorToolbar from './EditorToolbar';
import AiImportDialog from './AiImportDialog';
import { createEditorExtensions } from './editorExtensions';
import { BLOG_CATEGORIES, categoryColors } from '../../data/blogs';
import {
  AI_PROMPT_TEMPLATE, countWords, firstMarkdownFile, htmlToText, isAiChatter, makeExcerpt, normalizeHtml,
  parseAiDraft, readMarkdownFile, readTimeLabel, type ImportedDraft,
} from '../../lib/blogContent';

export interface BlogFormData {
  title: string;
  excerpt: string;
  content: string;
  date: string;
  readTime: string;
  category: string;
  views: string;
}

interface StoredDraft {
  data: BlogFormData;
  savedAt: number;
}

interface Props {
  initial: BlogFormData;
  editingId: number | null;
  /** Persist the article; resolve to an error message, or null on success. */
  onSave: (data: BlogFormData) => Promise<string | null>;
  onClose: () => void;
}

const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes('Files');

const sameContent = (a: BlogFormData, b: BlogFormData) =>
  a.title === b.title && a.excerpt === b.excerpt && a.content === b.content &&
  a.category === b.category && a.date === b.date && a.views === b.views;

const timeAgo = (ts: number) => {
  const s = Math.round((Date.now() - ts) / 1000);
  if (s < 10) return 'just now';
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  return new Date(ts).toLocaleString();
};

const BlogEditor = ({ initial, editingId, onSave, onClose }: Props) => {
  const draftKey = `nisha-blog-draft:${editingId ?? 'new'}`;
  const initialRef = useRef(initial);
  const [data, setData] = useState<BlogFormData>(initial);
  const [mode, setMode] = useState<'write' | 'preview'>('write');
  const [showDetails, setShowDetails] = useState(() => window.innerWidth >= 1280);
  const [showImport, setShowImport] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [draftSavedAt, setDraftSavedAt] = useState<number | null>(null);
  const [, setTick] = useState(0);
  const [copied, setCopied] = useState(false);
  const [keptChatter, setKeptChatter] = useState<string[]>([]);
  const [importSeed, setImportSeed] = useState<{ text: string; fileName: string } | null>(null);
  const [notice, setNotice] = useState('');
  const [dragging, setDragging] = useState(false);
  const dragDepth = useRef(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const savedRef = useRef(false);

  const [pendingDraft, setPendingDraft] = useState<StoredDraft | null>(() => {
    try {
      const raw = localStorage.getItem(draftKey);
      if (!raw) return null;
      const stored = JSON.parse(raw) as StoredDraft;
      return stored?.data && !sameContent(stored.data, initial) ? stored : null;
    } catch {
      return null;
    }
  });

  const editor = useEditor({
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    extensions: createEditorExtensions(),
    content: initial.content || '',
    editorProps: {
      transformPastedHTML: normalizeHtml,
      attributes: {
        class: 'prose blog-editor max-w-none focus:outline-none text-gray-700 leading-relaxed text-[17px]',
        spellcheck: 'true',
      },
    },
    onUpdate: ({ editor }) => {
      setData((prev) => ({ ...prev, content: editor.isEmpty ? '' : editor.getHTML() }));
    },
  });

  const words = useMemo(() => countWords(htmlToText(data.content)), [data.content]);
  const readTime = readTimeLabel(words);
  const isDirty = !sameContent(data, initialRef.current);

  // AI chat lines ("Sure! Here is…", "Let me know if…") near the start or end of the article.
  const chatter: { pos: number; size: number; text: string }[] = [];
  if (editor && !editor.isDestroyed) {
    const doc = editor.state.doc;
    doc.forEach((node, offset, index) => {
      if ((index < 3 || index >= doc.childCount - 3) && node.type.name === 'paragraph'
        && isAiChatter(node.textContent) && !keptChatter.includes(node.textContent)) {
        chatter.push({ pos: offset, size: node.nodeSize, text: node.textContent });
      }
    });
  }

  const removeChatter = () => {
    if (!editor) return;
    const { tr } = editor.state;
    [...chatter].sort((a, b) => b.pos - a.pos).forEach((c) => tr.delete(c.pos, c.pos + c.size));
    const first = tr.doc.firstChild;
    if (first?.type.name === 'horizontalRule') tr.delete(0, first.nodeSize);
    editor.view.dispatch(tr);
  };

  const set = <K extends keyof BlogFormData>(key: K, value: BlogFormData[K]) =>
    setData((prev) => ({ ...prev, [key]: value }));

  const writeDraft = useCallback(() => {
    if (savedRef.current) return;
    try {
      const savedAt = Date.now();
      localStorage.setItem(draftKey, JSON.stringify({ data, savedAt } satisfies StoredDraft));
      setDraftSavedAt(savedAt);
    } catch {
      // Storage full / disabled: autosave is best-effort.
    }
  }, [data, draftKey]);

  // Autosave a local draft shortly after each change.
  useEffect(() => {
    if (!isDirty) return;
    const t = setTimeout(writeDraft, 700);
    return () => clearTimeout(t);
  }, [isDirty, writeDraft]);

  // Keep "saved 20s ago" fresh.
  useEffect(() => {
    const i = setInterval(() => setTick((n) => n + 1), 15000);
    return () => clearInterval(i);
  }, []);

  // Full-screen writing mode: stop the page behind from scrolling.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        writeDraft();
      }
    };
    const onUnload = (e: BeforeUnloadEvent) => {
      if (isDirty && !savedRef.current) e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('beforeunload', onUnload);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('beforeunload', onUnload);
    };
  }, [writeDraft, isDirty]);

  // Auto-grow the title box.
  useEffect(() => {
    const el = titleRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [data.title, mode]);

  const syncFromEditor = () => {
    if (editor) setData((prev) => ({ ...prev, content: editor.isEmpty ? '' : editor.getHTML() }));
  };

  const handleImport = (draft: ImportedDraft, how: 'replace' | 'insert', at?: number, source?: string) => {
    if (!editor) return;
    if (how === 'replace') editor.commands.setContent(draft.html);
    else if (at != null) editor.commands.insertContentAt(Math.min(at, editor.state.doc.content.size), draft.html);
    else editor.commands.insertContent(draft.html);
    syncFromEditor();
    setData((prev) => ({
      ...prev,
      title: draft.title && (how === 'replace' || !prev.title.trim()) ? draft.title : prev.title,
      excerpt: draft.excerpt && (how === 'replace' || !prev.excerpt.trim()) ? draft.excerpt : prev.excerpt,
      category: draft.category ?? prev.category,
    }));
    setShowImport(false);
    setImportSeed(null);
    setMode('preview');
    setNotice(`${source ? `Imported “${source}”` : 'Article imported'} — this is how it will look. Click Write to keep formatting.`);
    setError('');
  };

  /** Empty editor: load straight away. Otherwise insert at the drop point, or let Nisha choose replace / insert. */
  const importMarkdownFile = async (file: File, dropPos?: number) => {
    if (!editor) return;
    let text: string;
    try {
      text = await readMarkdownFile(file);
    } catch (err) {
      setError((err as Error).message);
      return;
    }
    if (editor.isEmpty) handleImport(parseAiDraft(text), 'replace', undefined, file.name);
    else if (dropPos != null) handleImport(parseAiDraft(text), 'insert', dropPos, file.name);
    else {
      setImportSeed({ text, fileName: file.name });
      setShowImport(true);
    }
  };

  const resetDrag = () => {
    dragDepth.current = 0;
    setDragging(false);
  };

  const onFileDrop = (e: DragEvent) => {
    if (!hasFiles(e)) return;
    // Handle file drops here (capture phase) so ProseMirror / the browser never open the file.
    e.preventDefault();
    e.stopPropagation();
    resetDrag();
    const file = firstMarkdownFile(e.dataTransfer.files);
    if (!file) {
      const name = e.dataTransfer.files[0]?.name;
      if (name) setError(`“${name}” isn’t a Markdown file. Only .md files can be dropped here.`);
      return;
    }
    const pos = mode === 'write' && editor && !editor.isEmpty
      ? editor.view.posAtCoords({ left: e.clientX, top: e.clientY })?.pos
      : undefined;
    importMarkdownFile(file, pos);
  };

  const restoreDraft = () => {
    if (!pendingDraft || !editor) return;
    setData(pendingDraft.data);
    editor.commands.setContent(pendingDraft.data.content || '');
    setPendingDraft(null);
  };

  const discardDraft = () => {
    localStorage.removeItem(draftKey);
    setPendingDraft(null);
  };

  const copyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(AI_PROMPT_TEMPLATE);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Copy this prompt:', AI_PROMPT_TEMPLATE);
    }
  };

  const publish = async () => {
    setError('');
    if (!data.title.trim()) {
      setError('Please add a title before publishing.');
      setMode('write');
      setTimeout(() => titleRef.current?.focus(), 0);
      return;
    }
    if (!words) {
      setError('The article is empty — write or paste some content first.');
      return;
    }
    setSaving(true);
    const payload: BlogFormData = {
      ...data,
      title: data.title.trim(),
      excerpt: data.excerpt.trim() || makeExcerpt(data.content),
      readTime,
    };
    const err = await onSave(payload);
    setSaving(false);
    if (err) {
      setError(err);
      return;
    }
    savedRef.current = true;
    localStorage.removeItem(draftKey);
  };

  const close = () => {
    if (isDirty) writeDraft();
    onClose();
  };

  const isIsoDate = !data.date || /^\d{4}-\d{2}-\d{2}$/.test(data.date);
  const categories: string[] = BLOG_CATEGORIES.includes(data.category as (typeof BLOG_CATEGORIES)[number])
    ? [...BLOG_CATEGORIES]
    : [...BLOG_CATEGORIES, data.category];
  const excerptPreview = data.excerpt.trim() || makeExcerpt(data.content);

  const draftStatus = draftSavedAt
    ? `Draft saved ${timeAgo(draftSavedAt)}`
    : isDirty ? 'Unsaved changes' : editingId != null ? 'No changes yet' : 'Drafts save automatically';

  return (
    <div
      className="fixed inset-0 z-[60] flex flex-col bg-white text-[#0f172a]"
      onDragEnterCapture={(e) => { if (hasFiles(e)) { dragDepth.current += 1; setDragging(true); } }}
      onDragLeaveCapture={(e) => { if (hasFiles(e) && --dragDepth.current <= 0) resetDrag(); }}
      onDragOverCapture={(e) => { if (hasFiles(e)) e.preventDefault(); }}
      onDropCapture={onFileDrop}
    >
      {dragging && (
        <div className="pointer-events-none absolute inset-0 z-[65] m-3 rounded-2xl border-2 border-dashed border-[#0e7490] bg-[#0e7490]/5 flex items-end justify-center pb-10">
          <p className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#0e7490] text-white text-sm font-medium shadow-lg">
            <FileUp className="w-4 h-4" /> Drop a .md file to import it
          </p>
        </div>
      )}
      {/* Top bar */}
      <header className="h-14 shrink-0 flex items-center gap-2 px-3 sm:px-4 border-b border-gray-200 bg-white">
        <button
          type="button"
          onClick={close}
          className="inline-flex items-center gap-1.5 px-2 py-1.5 rounded-md text-sm text-gray-600 hover:bg-gray-100"
        >
          <ArrowLeft className="w-4 h-4" /> <span className="hidden sm:inline">Articles</span>
        </button>
        <div className="min-w-0 hidden sm:block">
          <p className="text-sm font-semibold truncate">{editingId != null ? 'Editing article' : 'New article'}</p>
          <p className="text-xs text-gray-500 truncate">{draftStatus}</p>
        </div>

        <div className="flex-1" />

        <span className="hidden md:inline text-xs text-gray-500 mr-2">{words.toLocaleString()} words · {readTime}</span>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          title="Upload a Markdown (.md) file"
          className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium text-gray-700 border border-gray-300 hover:bg-gray-50"
        >
          <FileUp className="w-4 h-4" /> <span className="hidden sm:inline">Upload .md</span>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".md,.markdown,.txt,text/markdown,text/plain"
          className="hidden"
          aria-label="Upload Markdown file"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) importMarkdownFile(file);
          }}
        />

        <button
          type="button"
          onClick={() => setShowImport(true)}
          className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium text-[#0e7490] border border-[#0e7490]/30 hover:bg-[#0e7490]/5"
        >
          <Sparkles className="w-4 h-4" /> <span className="hidden sm:inline">Paste from AI</span>
        </button>

        <div className="inline-flex rounded-md border border-gray-200 p-0.5 bg-gray-50" role="tablist" aria-label="Editor mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'write'}
            aria-label="Write"
            onClick={() => { setMode('write'); setNotice(''); }}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-sm ${mode === 'write' ? 'bg-white shadow-sm font-medium' : 'text-gray-500'}`}
          >
            <PenLine className="w-4 h-4" /> <span className="hidden md:inline">Write</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'preview'}
            aria-label="Preview"
            onClick={() => setMode('preview')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-sm ${mode === 'preview' ? 'bg-white shadow-sm font-medium' : 'text-gray-500'}`}
          >
            <Eye className="w-4 h-4" /> <span className="hidden md:inline">Preview</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowDetails((v) => !v)}
          title={showDetails ? 'Hide article details' : 'Show article details'}
          aria-label={showDetails ? 'Hide article details' : 'Show article details'}
          className={`p-2 rounded-md hover:bg-gray-100 ${showDetails ? 'text-[#0e7490]' : 'text-gray-600'}`}
        >
          {showDetails ? <PanelRightClose className="w-5 h-5" /> : <PanelRightOpen className="w-5 h-5" />}
        </button>

        <button
          type="button"
          onClick={publish}
          disabled={saving}
          className="px-4 py-1.5 rounded-md bg-[#0e7490] text-white text-sm font-semibold hover:opacity-90 disabled:opacity-60"
        >
          {saving ? 'Saving…' : editingId != null ? 'Update' : 'Publish'}
        </button>
      </header>

      {pendingDraft && (
        <div className="shrink-0 flex flex-wrap items-center gap-3 px-4 py-2 bg-amber-50 border-b border-amber-200 text-sm text-amber-800">
          <span>You have an unpublished draft from {timeAgo(pendingDraft.savedAt)}{pendingDraft.data.title ? ` — “${pendingDraft.data.title}”` : ''}.</span>
          <button type="button" onClick={restoreDraft} className="font-semibold underline">Restore it</button>
          <button type="button" onClick={discardDraft} className="text-amber-700 hover:underline">Discard</button>
        </div>
      )}

      {chatter.length > 0 && mode === 'write' && (
        <div className="shrink-0 flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 bg-amber-50 border-b border-amber-200 text-sm text-amber-800">
          <Sparkles className="w-4 h-4 shrink-0" />
          <span className="min-w-0 flex-1">
            AI chat text found in the article: <em>“{chatter[0].text.length > 70 ? `${chatter[0].text.slice(0, 70)}…` : chatter[0].text}”</em>
            {chatter.length > 1 && ` and ${chatter.length - 1} more`}. Readers would see it.
          </span>
          <button type="button" onClick={removeChatter} className="font-semibold underline">Remove {chatter.length > 1 ? 'them' : 'it'}</button>
          <button type="button" onClick={() => setKeptChatter((k) => [...k, ...chatter.map((c) => c.text)])} className="text-amber-700 hover:underline">Keep</button>
        </div>
      )}

      {notice && mode === 'preview' && (
        <div role="status" className="shrink-0 flex flex-wrap items-center gap-3 px-4 py-2 bg-[#0e7490]/5 border-b border-[#0e7490]/20 text-sm text-[#0e7490]">
          <span className="flex-1 min-w-0">{notice}</span>
          <button type="button" onClick={() => { setMode('write'); setNotice(''); }} className="font-semibold underline">Start formatting</button>
          <button type="button" onClick={() => setNotice('')} aria-label="Dismiss notice"><X className="w-4 h-4" /></button>
        </div>
      )}

      {error && (
        <div className="shrink-0 flex items-center gap-3 px-4 py-2 bg-red-50 border-b border-red-200 text-sm text-red-700">
          <span className="flex-1">{error}</span>
          <button type="button" onClick={() => setError('')} aria-label="Dismiss"><X className="w-4 h-4" /></button>
        </div>
      )}

      <div className="flex-1 min-h-0 flex relative">
        {/* Writing / preview area */}
        <main className="flex-1 min-w-0 flex flex-col">
          {mode === 'write' ? (
            <>
              {editor && <EditorToolbar editor={editor} />}
              <div
                className="flex-1 overflow-y-auto cursor-text"
                onMouseDown={(e) => {
                  if (e.target === e.currentTarget && editor) {
                    e.preventDefault();
                    editor.commands.focus('end');
                  }
                }}
              >
                <div className="max-w-3xl mx-auto px-5 sm:px-8 pt-10 pb-[40vh]">
                  <textarea
                    ref={titleRef}
                    rows={1}
                    value={data.title}
                    onChange={(e) => set('title', e.target.value.replace(/\n/g, ' '))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        editor?.commands.focus('start');
                      }
                    }}
                    placeholder="Article title"
                    aria-label="Article title"
                    className="w-full resize-none overflow-hidden bg-transparent text-3xl sm:text-4xl font-bold leading-tight placeholder:text-gray-300 focus:outline-none mb-6"
                  />
                  <EditorContent editor={editor} />
                </div>
              </div>
            </>
          ) : (
            <div className="flex-1 overflow-y-auto bg-[#f1f5f9] px-4 py-8 sm:py-12">
              <div className="max-w-3xl mx-auto space-y-6">
                <div>
                  <p className="text-xs font-semibold tracking-[2px] text-gray-500 mb-2">CARD ON THE BLOG PAGE</p>
                  <div className="bg-white rounded-xl border border-gray-200 p-6 max-w-md">
                    <div className="flex items-center gap-2 mb-3">
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${categoryColors[data.category] || 'bg-gray-100 text-gray-700'}`}>{data.category}</span>
                      <span className="text-xs text-gray-400">{data.date} · {readTime}</span>
                    </div>
                    <p className="text-lg font-bold mb-2">{data.title || 'Article title'}</p>
                    <p className="text-sm text-gray-600 line-clamp-3">{excerptPreview || 'Summary will appear here.'}</p>
                  </div>
                </div>
                <div>
                  <p className="text-xs font-semibold tracking-[2px] text-gray-500 mb-2">FULL ARTICLE</p>
                  <div className="bg-white rounded-2xl border border-gray-200 shadow-sm">
                    <div className="border-b border-gray-200 p-6 flex items-center gap-4">
                      <span className={`px-3 py-1 rounded-full text-xs font-semibold ${categoryColors[data.category] || 'bg-gray-100 text-gray-700'}`}>{data.category}</span>
                      <span className="text-sm text-gray-400">{data.date}</span>
                      <span className="text-sm text-gray-400">{readTime}</span>
                    </div>
                    <div className="p-6 lg:p-8">
                      <h3 className="text-2xl lg:text-3xl font-bold text-[#0f172a] mb-6">{data.title || 'Article title'}</h3>
                      <div
                        className="text-gray-600 leading-relaxed text-base prose prose-sm max-w-none"
                        dangerouslySetInnerHTML={{ __html: data.content || '<p>Nothing written yet.</p>' }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>

        {/* Article details */}
        {showDetails && (
          <aside className="absolute inset-y-0 right-0 z-10 w-[min(20rem,100%)] shadow-xl xl:shadow-none xl:static xl:z-auto shrink-0 border-l border-gray-200 bg-gray-50 overflow-y-auto">
            <div className="p-5 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-gray-900">Article details</h2>
                <button type="button" onClick={() => setShowDetails(false)} className="xl:hidden p-1 rounded hover:bg-gray-200" aria-label="Close details"><X className="w-4 h-4" /></button>
              </div>

              <label className="block">
                <span className="block text-xs font-medium text-gray-600 mb-1">Category</span>
                <select
                  value={data.category}
                  onChange={(e) => set('category', e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0e7490]"
                >
                  {categories.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </label>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-medium text-gray-600">Summary (shown on the blog card)</span>
                  <span className={`text-xs ${data.excerpt.length > 200 ? 'text-amber-600' : 'text-gray-400'}`}>{data.excerpt.length}/180</span>
                </div>
                <textarea
                  value={data.excerpt}
                  onChange={(e) => set('excerpt', e.target.value)}
                  rows={4}
                  placeholder="Leave empty to use the first paragraph automatically."
                  className="w-full px-3 py-2 text-sm bg-white border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0e7490] resize-y"
                />
                <button
                  type="button"
                  onClick={() => set('excerpt', makeExcerpt(data.content))}
                  disabled={!words}
                  className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-[#0e7490] hover:underline disabled:opacity-40"
                >
                  <Wand2 className="w-3.5 h-3.5" /> Generate from article
                </button>
              </div>

              <label className="block">
                <span className="block text-xs font-medium text-gray-600 mb-1">Publish date</span>
                <input
                  type={isIsoDate ? 'date' : 'text'}
                  value={data.date}
                  onChange={(e) => set('date', e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0e7490]"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="block text-xs font-medium text-gray-600 mb-1">Read time</span>
                  <p className="px-3 py-2 text-sm text-gray-700 bg-gray-100 rounded-md" title="Calculated automatically from word count">{readTime}</p>
                </div>
                <label className="block">
                  <span className="block text-xs font-medium text-gray-600 mb-1">Views label</span>
                  <input
                    value={data.views}
                    onChange={(e) => set('views', e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#0e7490]"
                  />
                </label>
              </div>

              <div className="rounded-lg border border-[#0e7490]/20 bg-white p-4 text-sm text-gray-600 space-y-2">
                <p className="font-semibold text-gray-900 inline-flex items-center gap-1.5"><Sparkles className="w-4 h-4 text-[#0e7490]" /> Writing with AI</p>
                <ul className="list-disc pl-4 space-y-1 text-[13px]">
                  <li>Paste straight into the editor — headings, lists, bold and tables are kept.</li>
                  <li><strong>Paste from AI</strong> also fills in the title, summary and category.</li>
                  <li>Got a <strong>.md file</strong> from the AI? Click <strong>Upload .md</strong> or drop it on the editor.</li>
                  <li>Shortcuts: <code>##</code> heading, <code>-</code> list, <code>&gt;</code> quote, <code>**bold**</code>.</li>
                  <li>Drafts autosave on this device. <kbd>Ctrl</kbd>+<kbd>S</kbd> saves now.</li>
                </ul>
                <button type="button" onClick={copyPrompt} className="inline-flex items-center gap-1 text-[13px] font-medium text-[#0e7490] hover:underline">
                  {copied ? <><Check className="w-3.5 h-3.5" /> Prompt copied</> : <><Copy className="w-3.5 h-3.5" /> Copy prompt for Gemini / Claude / Copilot</>}
                </button>
              </div>
            </div>
          </aside>
        )}
      </div>

      {showImport && (
        <AiImportDialog
          hasContent={!!editor && !editor.isEmpty}
          initialText={importSeed?.text}
          initialFileName={importSeed?.fileName}
          onImport={(draft, how) => handleImport(draft, how, undefined, importSeed?.fileName)}
          onClose={() => { setShowImport(false); setImportSeed(null); }}
        />
      )}
    </div>
  );
};

export default BlogEditor;
