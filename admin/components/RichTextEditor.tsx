'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { isValidSafeLinkUrl, sanitizeRichHtml, stripHtmlToText } from '@/lib/sanitizeHtml';
import { FormatState, RichTextToolbar } from './rich-text/RichTextToolbar';

const DEFAULT_FORMAT: FormatState = {
  bold: false, italic: false, underline: false, strikeThrough: false,
  subscript: false, superscript: false, insertUnorderedList: false,
  insertOrderedList: false, justifyLeft: true, justifyCenter: false,
  justifyRight: false, justifyFull: false, block: 'p',
};

export function RichTextEditor({
  id, value, onChange, placeholder = 'Start typing...', minHeightClass = 'min-h-[180px]',
}: {
  id?: string;
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  minHeightClass?: string;
}) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const historyRef = useRef<string[]>([value || '']);
  const historyIdxRef = useRef<number>(0);
  const internalChangeRef = useRef(false);

  const [fmt, setFmt] = useState<FormatState>(DEFAULT_FORMAT);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [textColor, setTextColor] = useState('#0f172a');
  const [highlightColor, setHighlightColor] = useState('#fef08a');
  const [openMenu, setOpenMenu] = useState<'color' | 'highlight' | 'link' | null>(null);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkError, setLinkError] = useState('');

  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    if (internalChangeRef.current) { internalChangeRef.current = false; return; }
    const next = value || '';
    if (el.innerHTML !== next) {
      el.innerHTML = next;
      historyRef.current = [next];
      historyIdxRef.current = 0;
      setCanUndo(false);
      setCanRedo(false);
    }
  }, [value]);

  const updateHistoryFlags = useCallback(() => {
    setCanUndo(historyIdxRef.current > 0);
    setCanRedo(historyIdxRef.current < historyRef.current.length - 1);
  }, []);

  const pushSnapshot = useCallback((html: string) => {
    const stack = historyRef.current;
    const idx = historyIdxRef.current;
    if (stack[idx] === html) return;
    const sliced = stack.slice(0, idx + 1);
    sliced.push(html);
    if (sliced.length > 80) sliced.shift();
    historyRef.current = sliced;
    historyIdxRef.current = sliced.length - 1;
    updateHistoryFlags();
  }, [updateHistoryFlags]);

  const emitChange = useCallback((recordHistory = true) => {
    const el = editorRef.current;
    if (!el) return;
    const html = el.innerHTML;
    if (recordHistory) pushSnapshot(html);
    internalChangeRef.current = true;
    onChange(html);
  }, [onChange, pushSnapshot]);

  const saveSelection = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && editorRef.current?.contains(sel.anchorNode)) {
      savedRangeRef.current = sel.getRangeAt(0).cloneRange();
    }
  };

  const restoreSelection = () => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    const range = savedRangeRef.current;
    const sel = window.getSelection();
    if (range && sel) { sel.removeAllRanges(); sel.addRange(range); }
  };

  const refreshFormatState = useCallback(() => {
    if (typeof document === 'undefined') return;
    const sel = window.getSelection();
    if (!sel || !editorRef.current?.contains(sel.anchorNode)) return;
    try {
      const blockRaw = String(document.queryCommandValue('formatBlock') || 'p').replace(/[<>]/g, '').toLowerCase();
      setFmt({
        bold: document.queryCommandState('bold'),
        italic: document.queryCommandState('italic'),
        underline: document.queryCommandState('underline'),
        strikeThrough: document.queryCommandState('strikeThrough'),
        subscript: document.queryCommandState('subscript'),
        superscript: document.queryCommandState('superscript'),
        insertUnorderedList: document.queryCommandState('insertUnorderedList'),
        insertOrderedList: document.queryCommandState('insertOrderedList'),
        justifyLeft: document.queryCommandState('justifyLeft'),
        justifyCenter: document.queryCommandState('justifyCenter'),
        justifyRight: document.queryCommandState('justifyRight'),
        justifyFull: document.queryCommandState('justifyFull'),
        block: ['h2', 'h3', 'h4', 'blockquote'].includes(blockRaw) ? blockRaw : 'p',
      });
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    document.addEventListener('selectionchange', refreshFormatState);
    return () => document.removeEventListener('selectionchange', refreshFormatState);
  }, [refreshFormatState]);

  const exec = (cmd: string, arg?: string) => {
    restoreSelection();
    try { document.execCommand(cmd, false, arg); } catch { /* ignore */ }
    emitChange(true);
    saveSelection();
    refreshFormatState();
  };

  const toggleBlock = (tag: string) => exec('formatBlock', `<${fmt.block === tag && tag !== 'p' ? 'p' : tag}>`);

  const handleUndo = () => {
    if (historyIdxRef.current <= 0) return;
    historyIdxRef.current -= 1;
    const snap = historyRef.current[historyIdxRef.current] ?? '';
    if (editorRef.current) editorRef.current.innerHTML = snap;
    internalChangeRef.current = true;
    onChange(snap);
    updateHistoryFlags();
    refreshFormatState();
  };

  const handleRedo = () => {
    if (historyIdxRef.current >= historyRef.current.length - 1) return;
    historyIdxRef.current += 1;
    const snap = historyRef.current[historyIdxRef.current] ?? '';
    if (editorRef.current) editorRef.current.innerHTML = snap;
    internalChangeRef.current = true;
    onChange(snap);
    updateHistoryFlags();
    refreshFormatState();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? handleRedo() : handleUndo(); }
    else if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); handleRedo(); }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    const html = e.clipboardData.getData('text/html');
    const text = e.clipboardData.getData('text/plain');
    if (html) document.execCommand('insertHTML', false, sanitizeRichHtml(html));
    else if (text) document.execCommand('insertText', false, text);
    emitChange(true);
  };

  const applyLink = () => {
    const raw = linkUrl.trim();
    if (!raw) { setLinkError('Enter a URL'); return; }
    const normalized = raw.startsWith('/') || /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    if (!isValidSafeLinkUrl(normalized)) { setLinkError('Enter a valid http(s) or relative URL'); return; }
    setLinkError(''); setOpenMenu(null); exec('createLink', normalized); setLinkUrl('');
  };

  const plainText = stripHtmlToText(value || '');
  const wordCount = plainText ? plainText.split(/\s+/).filter(Boolean).length : 0;

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-surface shadow-sm focus-within:border-brand-primary">
      <RichTextToolbar
        fmt={fmt} canUndo={canUndo} canRedo={canRedo}
        textColor={textColor} setTextColor={setTextColor}
        highlightColor={highlightColor} setHighlightColor={setHighlightColor}
        openMenu={openMenu} setOpenMenu={setOpenMenu}
        linkUrl={linkUrl} setLinkUrl={setLinkUrl}
        linkError={linkError} setLinkError={setLinkError}
        onSaveSelection={saveSelection} onUndo={handleUndo} onRedo={handleRedo}
        onExec={exec} onToggleBlock={toggleBlock} onApplyLink={applyLink}
      />
      <div
        id={id} ref={editorRef} contentEditable suppressContentEditableWarning
        role="textbox" aria-multiline="true" data-placeholder={placeholder}
        onInput={() => emitChange(true)} onKeyDown={handleKeyDown} onKeyUp={refreshFormatState}
        onMouseUp={() => { saveSelection(); refreshFormatState(); }}
        onPaste={handlePaste}
        onBlur={() => {
          const el = editorRef.current;
          if (!el) return;
          const clean = sanitizeRichHtml(el.innerHTML);
          if (clean !== el.innerHTML) el.innerHTML = clean;
          internalChangeRef.current = true;
          onChange(clean);
        }}
        className={`rich-content rich-editor-surface w-full overflow-y-auto bg-background/40 px-4 py-3 text-sm leading-relaxed text-ink-primary focus:bg-surface focus:outline-none ${minHeightClass}`}
      />
      <div className="flex items-center justify-between border-t border-border bg-background/60 px-3 py-1 text-[10px] font-medium text-ink-secondary">
        <span>Rich Text · Select text and click toolbar buttons to format or toggle off</span>
        <span className="tabular-nums">{wordCount} {wordCount === 1 ? 'word' : 'words'} · {plainText.length} chars</span>
      </div>
    </div>
  );
}
