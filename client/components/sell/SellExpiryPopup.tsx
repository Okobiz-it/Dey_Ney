'use client';

import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, X } from 'lucide-react';
import { useLanguage } from '@/lib/i18n';
import { MOTION_EASE } from '@/components/MotionPrimitives';

export function SellExpiryPopup({
  open,
  onClose,
  onDismissForever,
}: {
  open: boolean;
  onClose: () => void;
  onDismissForever: () => void;
}) {
  const { lang, t } = useLanguage();
  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          role="status"
          aria-live="polite"
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 20 }}
          transition={{ duration: 0.25, ease: MOTION_EASE }}
          className="fixed right-4 top-20 z-50 w-[min(360px,calc(100vw-2rem))] rounded-md border border-[#989a9e] bg-surface p-4 text-ink-primary shadow-xl"
        >
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#545659]" aria-hidden="true" />
              <div className="text-xs leading-relaxed">
                <p className="font-bold">{t.sell.expiryWarningTitle}</p>
                <p className="mt-0.5 text-ink-secondary">{t.sell.expiryWarningBody}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close notice"
              className="shrink-0 rounded p-0.5 text-ink-secondary hover:bg-surface-warm hover:text-ink-primary"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-3 flex justify-end border-t border-border pt-2">
            <button
              type="button"
              onClick={onDismissForever}
              className="text-[11px] font-bold text-ink-secondary underline underline-offset-2 transition-colors hover:text-ink-primary"
            >
              {lang === 'bn' ? 'আর দেখাবেন না' : "Don't show again"}
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
