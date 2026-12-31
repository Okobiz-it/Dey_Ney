'use client';

import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Highlighter,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  RemoveFormatting,
  Strikethrough,
  Subscript,
  Superscript,
  Underline,
  Undo2,
  Unlink,
} from 'lucide-react';

const TEXT_COLORS = [
  '#0f172a', '#374151', '#dc2626', '#ea580c',
  '#ca8a04', '#16a34a', '#0d9488', '#2563eb',
  '#7c3aed', '#db2777',
];

const HIGHLIGHT_COLORS = [
  'transparent', '#fef08a', '#bbf7d0', '#bfdbfe',
  '#fecaca', '#e9d5ff', '#fed7aa', '#e5e7eb',
];

export interface FormatState {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strikeThrough: boolean;
  subscript: boolean;
  superscript: boolean;
  insertUnorderedList: boolean;
  insertOrderedList: boolean;
  justifyLeft: boolean;
  justifyCenter: boolean;
  justifyRight: boolean;
  justifyFull: boolean;
  block: string;
}

export function RichTextToolbar({
  fmt,
  canUndo,
  canRedo,
  textColor,
  setTextColor,
  highlightColor,
  setHighlightColor,
  openMenu,
  setOpenMenu,
  linkUrl,
  setLinkUrl,
  linkError,
  setLinkError,
  onSaveSelection,
  onUndo,
  onRedo,
  onExec,
  onToggleBlock,
  onApplyLink,
}: {
  fmt: FormatState;
  canUndo: boolean;
  canRedo: boolean;
  textColor: string;
  setTextColor: (c: string) => void;
  highlightColor: string;
  setHighlightColor: (c: string) => void;
  openMenu: 'color' | 'highlight' | 'link' | null;
  setOpenMenu: React.Dispatch<React.SetStateAction<'color' | 'highlight' | 'link' | null>>;
  linkUrl: string;
  setLinkUrl: (v: string) => void;
  linkError: string;
  setLinkError: (v: string) => void;
  onSaveSelection: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onExec: (cmd: string, arg?: string) => void;
  onToggleBlock: (tag: string) => void;
  onApplyLink: () => void;
}) {
  const btnCls = (active?: boolean) =>
    `inline-flex h-7 w-7 items-center justify-center rounded border text-xs transition-colors ${
      active
        ? 'border-[#0C3B32] bg-[#0C3B32] text-white'
        : 'border-transparent text-ink-primary hover:border-border hover:bg-surface-warm'
    }`;

  return (
    <div
      className="flex flex-wrap items-center gap-1 border-b border-border bg-background/90 px-2 py-1.5"
      onMouseDown={(e) => {
        if ((e.target as HTMLElement).tagName !== 'INPUT' && (e.target as HTMLElement).tagName !== 'SELECT') {
          onSaveSelection();
          e.preventDefault();
        }
      }}
    >
      <button type="button" onClick={onUndo} disabled={!canUndo} title="Undo (Ctrl+Z)" className={`${btnCls(false)} disabled:opacity-35`}>
        <Undo2 className="h-3.5 w-3.5" />
      </button>
      <button type="button" onClick={onRedo} disabled={!canRedo} title="Redo (Ctrl+Y)" className={`${btnCls(false)} disabled:opacity-35`}>
        <Redo2 className="h-3.5 w-3.5" />
      </button>

      <span className="mx-0.5 h-5 w-px bg-border" />

      <select
        aria-label="Text style"
        value={fmt.block}
        onFocus={onSaveSelection}
        onChange={(e) => onToggleBlock(e.target.value)}
        className="h-7 rounded border border-border bg-surface px-1.5 text-[11px] font-semibold text-ink-primary focus:border-brand-primary focus:outline-none"
      >
        <option value="p">Normal</option>
        <option value="h2">Heading 1</option>
        <option value="h3">Heading 2</option>
        <option value="h4">Heading 3</option>
        <option value="blockquote">Quote</option>
      </select>

      <select
        aria-label="Font size"
        defaultValue="3"
        onFocus={onSaveSelection}
        onChange={(e) => onExec('fontSize', e.target.value)}
        className="h-7 rounded border border-border bg-surface px-1.5 text-[11px] font-semibold text-ink-primary focus:border-brand-primary focus:outline-none"
      >
        <option value="2">Small</option>
        <option value="3">Normal</option>
        <option value="4">Medium</option>
        <option value="5">Large</option>
        <option value="6">XL</option>
      </select>

      <span className="mx-0.5 h-5 w-px bg-border" />

      <button type="button" onClick={() => onExec('bold')} title="Bold (Ctrl+B)" className={btnCls(fmt.bold)}><Bold className="h-3.5 w-3.5" /></button>
      <button type="button" onClick={() => onExec('italic')} title="Italic (Ctrl+I)" className={btnCls(fmt.italic)}><Italic className="h-3.5 w-3.5" /></button>
      <button type="button" onClick={() => onExec('underline')} title="Underline (Ctrl+U)" className={btnCls(fmt.underline)}><Underline className="h-3.5 w-3.5" /></button>
      <button type="button" onClick={() => onExec('strikeThrough')} title="Strikethrough" className={btnCls(fmt.strikeThrough)}><Strikethrough className="h-3.5 w-3.5" /></button>
      <button type="button" onClick={() => onExec('subscript')} title="Subscript" className={btnCls(fmt.subscript)}><Subscript className="h-3.5 w-3.5" /></button>
      <button type="button" onClick={() => onExec('superscript')} title="Superscript" className={btnCls(fmt.superscript)}><Superscript className="h-3.5 w-3.5" /></button>

      <span className="mx-0.5 h-5 w-px bg-border" />

      <div className="relative">
        <button
          type="button"
          title="Text Color"
          onClick={() => setOpenMenu((m) => (m === 'color' ? null : 'color'))}
          className="inline-flex h-7 w-7 flex-col items-center justify-center rounded border border-transparent text-[11px] font-extrabold text-ink-primary hover:border-border hover:bg-surface-warm"
        >
          <span className="leading-none">A</span>
          <span className="mt-0.5 h-1 w-4 rounded-sm" style={{ backgroundColor: textColor }} />
        </button>
        {openMenu === 'color' && (
          <div className="absolute left-0 top-8 z-30 w-44 rounded-lg border border-border bg-surface p-2 shadow-xl">
            <div className="grid grid-cols-5 gap-1.5">
              {TEXT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`Text color ${c}`}
                  onClick={() => { setTextColor(c); setOpenMenu(null); onExec('foreColor', c); }}
                  className="h-6 w-6 rounded border border-black/15 transition-transform hover:scale-110"
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
            <input
              type="color"
              value={textColor}
              onChange={(e) => { setTextColor(e.target.value); onExec('foreColor', e.target.value); }}
              className="mt-2 h-7 w-full cursor-pointer rounded border border-border"
            />
          </div>
        )}
      </div>

      <div className="relative">
        <button
          type="button"
          title="Highlight Color"
          onClick={() => setOpenMenu((m) => (m === 'highlight' ? null : 'highlight'))}
          className="inline-flex h-7 w-7 flex-col items-center justify-center rounded border border-transparent text-ink-primary hover:border-border hover:bg-surface-warm"
        >
          <Highlighter className="h-3 w-3" />
          <span className="mt-0.5 h-1 w-4 rounded-sm border border-black/10" style={{ backgroundColor: highlightColor }} />
        </button>
        {openMenu === 'highlight' && (
          <div className="absolute left-0 top-8 z-30 w-40 rounded-lg border border-border bg-surface p-2 shadow-xl">
            <div className="grid grid-cols-4 gap-1.5">
              {HIGHLIGHT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`Highlight ${c}`}
                  onClick={() => { setHighlightColor(c); setOpenMenu(null); onExec('hiliteColor', c); }}
                  className="h-6 w-6 rounded border border-black/15 transition-transform hover:scale-110"
                  style={{ backgroundColor: c === 'transparent' ? '#ffffff' : c }}
                  title={c === 'transparent' ? 'No Highlight' : c}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      <span className="mx-0.5 h-5 w-px bg-border" />

      <button type="button" onClick={() => onExec('insertUnorderedList')} title="Bullet List" className={btnCls(fmt.insertUnorderedList)}><List className="h-3.5 w-3.5" /></button>
      <button type="button" onClick={() => onExec('insertOrderedList')} title="Numbered List" className={btnCls(fmt.insertOrderedList)}><ListOrdered className="h-3.5 w-3.5" /></button>
      <button type="button" onClick={() => onToggleBlock('blockquote')} title="Blockquote" className={btnCls(fmt.block === 'blockquote')}><Quote className="h-3.5 w-3.5" /></button>

      <span className="mx-0.5 h-5 w-px bg-border" />

      <button type="button" onClick={() => onExec('justifyLeft')} title="Align Left" className={btnCls(fmt.justifyLeft)}><AlignLeft className="h-3.5 w-3.5" /></button>
      <button type="button" onClick={() => onExec('justifyCenter')} title="Align Center" className={btnCls(fmt.justifyCenter)}><AlignCenter className="h-3.5 w-3.5" /></button>
      <button type="button" onClick={() => onExec('justifyRight')} title="Align Right" className={btnCls(fmt.justifyRight)}><AlignRight className="h-3.5 w-3.5" /></button>
      <button type="button" onClick={() => onExec('justifyFull')} title="Justify" className={btnCls(fmt.justifyFull)}><AlignJustify className="h-3.5 w-3.5" /></button>

      <span className="mx-0.5 h-5 w-px bg-border" />

      <div className="relative">
        <button
          type="button"
          title="Insert Link"
          onClick={() => { onSaveSelection(); setLinkError(''); setOpenMenu((m) => (m === 'link' ? null : 'link')); }}
          className={btnCls(openMenu === 'link')}
        >
          <Link2 className="h-3.5 w-3.5" />
        </button>
        {openMenu === 'link' && (
          <div className="absolute right-0 top-8 z-30 w-64 space-y-2 rounded-lg border border-border bg-surface p-2.5 shadow-xl">
            <input
              type="url"
              placeholder="https://example.com"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); onApplyLink(); } }}
              className="w-full rounded border border-border bg-background px-2.5 py-1.5 text-xs focus:border-brand-primary focus:outline-none"
            />
            {linkError && <p className="text-[10px] font-semibold text-rose-600">{linkError}</p>}
            <div className="flex justify-end gap-1.5">
              <button type="button" onClick={() => setOpenMenu(null)} className="rounded border border-border px-2 py-1 text-[11px] font-semibold text-ink-secondary">Cancel</button>
              <button type="button" onClick={onApplyLink} className="rounded bg-[#0C3B32] px-2.5 py-1 text-[11px] font-bold text-white">Apply</button>
            </div>
          </div>
        )}
      </div>
      <button type="button" onClick={() => onExec('unlink')} title="Remove Link" className={btnCls(false)}><Unlink className="h-3.5 w-3.5" /></button>
      <button type="button" onClick={() => onExec('insertHorizontalRule')} title="Insert Divider Line" className={btnCls(false)}><Minus className="h-3.5 w-3.5" /></button>
      <button type="button" onClick={() => onExec('removeFormat')} title="Clear Formatting" className={btnCls(false)}><RemoveFormatting className="h-3.5 w-3.5" /></button>
    </div>
  );
}
