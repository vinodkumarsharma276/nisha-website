import { useRef, useState, type DragEvent } from 'react';
import { X, Sparkles, Copy, Check, FileUp } from 'lucide-react';
import {
  AI_PROMPT_TEMPLATE, firstMarkdownFile, parseAiDraft, readMarkdownFile, type ImportedDraft,
} from '../../lib/blogContent';

interface Props {
  hasContent: boolean;
  /** Pre-fills the text box, e.g. with a Markdown file chosen from the editor's top bar. */
  initialText?: string;
  initialFileName?: string;
  onImport: (draft: ImportedDraft, mode: 'replace' | 'insert') => void;
  onClose: () => void;
}

const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer.types).includes('Files');

/** Paste a whole answer from Gemini / Claude / Copilot (or upload its .md file) and turn it into a formatted article. */
const AiImportDialog = ({ hasContent, initialText = '', initialFileName, onImport, onClose }: Props) => {
  const [text, setText] = useState(initialText);
  const [mode, setMode] = useState<'replace' | 'insert'>(hasContent ? 'insert' : 'replace');
  const [copied, setCopied] = useState(false);
  const [fileName, setFileName] = useState(initialFileName ?? '');
  const [fileError, setFileError] = useState('');
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const preview = text.trim() ? parseAiDraft(text) : null;

  const loadFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      setText(await readMarkdownFile(file));
      setFileName(file.name);
      setFileError('');
    } catch (err) {
      setFileError((err as Error).message);
    }
  };

  const onDrop = (e: DragEvent) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    setDragging(false);
    const files = e.dataTransfer.files;
    const md = firstMarkdownFile(files);
    if (md) loadFile(md);
    else if (files.length) setFileError(`“${files[0].name}” isn’t a Markdown file. Choose a .md file (or .txt).`);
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

  return (
    <div className="fixed inset-0 z-[70] bg-black/40 flex items-center justify-center p-4" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ai-import-title"
        className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col"
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <h2 id="ai-import-title" className="text-lg font-semibold text-[#0f172a] inline-flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#0e7490]" /> Import article from AI
          </h2>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1.5 rounded-md hover:bg-gray-100"><X className="w-5 h-5 text-gray-500" /></button>
        </div>

        <div className="px-6 py-4 overflow-y-auto space-y-4">
          <ol className="text-sm text-gray-600 space-y-1 list-decimal pl-5">
            <li>
              In Gemini, Claude or Copilot, use our prompt{' '}
              <button type="button" onClick={copyPrompt} className="inline-flex items-center gap-1 text-[#0e7490] font-medium hover:underline">
                {copied ? <><Check className="w-3.5 h-3.5" /> Copied</> : <><Copy className="w-3.5 h-3.5" /> Copy prompt</>}
              </button>{' '}
              (optional — any answer works).
            </li>
            <li>Click the AI tool’s <strong>Copy</strong> button on its answer, or download its answer as a <strong>.md file</strong>.</li>
            <li>Paste below, or upload / drop the .md file. Title, summary and category are filled in automatically when present.</li>
          </ol>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-md border border-gray-300 text-gray-700 hover:bg-gray-50"
            >
              <FileUp className="w-4 h-4" /> Upload .md file
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".md,.markdown,.txt,text/markdown,text/plain"
              className="hidden"
              aria-label="Markdown file"
              onChange={(e) => { loadFile(e.target.files?.[0]); e.target.value = ''; }}
            />
            {fileName && !fileError && <span className="text-xs text-gray-500">Loaded <strong>{fileName}</strong></span>}
          </div>

          {fileError && <p role="alert" className="text-sm text-red-600">{fileError}</p>}

          <div
            className="relative"
            onDragOver={(e) => { if (hasFiles(e)) { e.preventDefault(); setDragging(true); } }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
          >
            <textarea
              autoFocus
              value={text}
              onChange={(e) => setText(e.target.value)}
              aria-label="AI answer or Markdown"
              placeholder={'Paste the AI answer here (Markdown is fine) — or drop a .md file…\n\n# My article title\n\nIntro paragraph…\n\n## First section\n- point one\n- point two'}
              className="w-full h-72 px-4 py-3 font-mono text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0e7490] resize-y"
            />
            {dragging && (
              <div className="pointer-events-none absolute inset-0 rounded-lg border-2 border-dashed border-[#0e7490] bg-[#0e7490]/5 flex items-center justify-center text-sm font-medium text-[#0e7490]">
                Drop the .md file to load it
              </div>
            )}
          </div>

          {preview && (
            <div className="text-sm rounded-lg bg-gray-50 border border-gray-200 p-3 space-y-1">
              <p><span className="text-gray-500">Title:</span> {preview.title || <em className="text-gray-400">not found — keep current</em>}</p>
              <p><span className="text-gray-500">Summary:</span> {preview.excerpt || <em className="text-gray-400">will be generated from the first paragraph</em>}</p>
              <p><span className="text-gray-500">Category:</span> {preview.category || <em className="text-gray-400">keep current</em>}</p>
            </div>
          )}

          {hasContent && (
            <div className="flex flex-wrap gap-4 text-sm">
              <label className="inline-flex items-center gap-2">
                <input type="radio" checked={mode === 'insert'} onChange={() => setMode('insert')} /> Insert at cursor
              </label>
              <label className="inline-flex items-center gap-2">
                <input type="radio" checked={mode === 'replace'} onChange={() => setMode('replace')} /> Replace whole article
              </label>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 px-6 py-4 border-t border-gray-200">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm rounded-lg text-gray-600 hover:bg-gray-100">Cancel</button>
          <button
            type="button"
            disabled={!preview}
            onClick={() => preview && onImport(preview, mode)}
            className="px-5 py-2 text-sm rounded-lg bg-[#0e7490] text-white font-medium hover:opacity-90 disabled:opacity-40"
          >
            Import article
          </button>
        </div>
      </div>
    </div>
  );
};

export default AiImportDialog;
