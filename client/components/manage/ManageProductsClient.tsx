'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  EyeOff as UnlistIcon,
  KeyRound,
  Loader2,
  LogOut,
  Pencil,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { apiFetch, formatBdtPrice, resolveAssetUrl } from '@/lib/api';
import { useLanguage } from '@/lib/i18n';
import { MOTION_EASE } from '@/components/MotionPrimitives';
import { ManagedProduct, ManageProductEditForm } from './ManageProductEditForm';

function statusMeta(status: ManagedProduct['status'], lang: 'bn' | 'en') {
  switch (status) {
    case 'approved':
      return {
        label: lang === 'bn' ? 'প্রকাশিত (লাইভ)' : 'Published (Live)',
        cls: 'border-emerald-300 bg-emerald-50 text-emerald-800',
      };
    case 'pending_review':
      return {
        label: lang === 'bn' ? 'অ্যাডমিন অনুমোদনের অপেক্ষায়' : 'Pending Admin Approval',
        cls: 'border-amber-300 bg-amber-50 text-amber-900',
      };
    case 'rejected':
      return {
        label: lang === 'bn' ? 'প্রত্যাখ্যাত' : 'Rejected',
        cls: 'border-rose-300 bg-rose-50 text-rose-800',
      };
    case 'archived':
    case 'suspended':
      return {
        label: lang === 'bn' ? 'আনলিস্ট করা হয়েছে' : 'Unlisted',
        cls: 'border-border bg-surface-warm text-ink-secondary',
      };
    default:
      return {
        label: lang === 'bn' ? 'খসড়া' : 'Draft',
        cls: 'border-border bg-surface-warm text-ink-secondary',
      };
  }
}

function ManageProductsContent() {
  const { lang } = useLanguage();
  const searchParams = useSearchParams();
  const [productCode, setProductCode] = useState(
    (searchParams.get('productId') || '').toUpperCase()
  );
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState<'unlist' | 'delete' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [product, setProduct] = useState<ManagedProduct | null>(null);
  const [editing, setEditing] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'unlist' | 'delete' | null>(null);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    const trimmedCode = productCode.trim().toUpperCase();
    if (!trimmedCode || !password) {
      setErrorMsg(
        lang === 'bn'
          ? 'প্রোডাক্ট আইডি এবং পাসওয়ার্ড দিন।'
          : 'Please enter both Product ID and password.'
      );
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch<ManagedProduct>('/products/manage/access', {
        method: 'POST',
        body: JSON.stringify({ productCode: trimmedCode, password }),
      });
      setProduct(res.data);
      setProductCode(trimmedCode);
      setEditing(false);
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleUnlist = async () => {
    if (!product) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setActionLoading('unlist');
    try {
      const res = await apiFetch<ManagedProduct>(
        `/products/manage/${encodeURIComponent(product.productCode)}/unlist`,
        {
          method: 'POST',
          body: JSON.stringify({ password }),
        }
      );
      setProduct(res.data);
      setEditing(false);
      setConfirmAction(null);
      setSuccessMsg(
        lang === 'bn'
          ? 'আপনার পণ্যটি সফলভাবে আনলিস্ট করা হয়েছে।'
          : 'Your listing has been unlisted immediately.'
      );
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = async () => {
    if (!product) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setActionLoading('delete');
    try {
      await apiFetch(`/products/manage/${encodeURIComponent(product.productCode)}`, {
        method: 'DELETE',
        body: JSON.stringify({ password }),
      });
      setProduct(null);
      setEditing(false);
      setConfirmAction(null);
      setPassword('');
      setProductCode('');
      setSuccessMsg(
        lang === 'bn'
          ? 'আপনার পণ্য এবং এর ছবি স্থায়ীভাবে মুছে ফেলা হয়েছে।'
          : 'Your listing and its photos have been permanently deleted.'
      );
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: MOTION_EASE }}
      className="space-y-5"
    >
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-border bg-surface p-4 shadow-sm sm:p-5">
        <div>
          <h1 className="flex items-center gap-2 text-lg font-bold text-ink-primary sm:text-2xl">
            <KeyRound className="h-5 w-5 text-brand-primary sm:h-6 sm:w-6" aria-hidden="true" />
            {lang === 'bn' ? 'পণ্য পরিচালনা' : 'Manage Product'}
          </h1>
          <p className="mt-1 text-xs text-ink-secondary sm:text-sm">
            {lang === 'bn'
              ? 'প্রোডাক্ট আইডি এবং পাসওয়ার্ড দিয়ে আপনার পণ্যের অবস্থা দেখুন, সম্পাদনা, আনলিস্ট বা মুছে ফেলুন।'
              : 'Enter your system-generated Product ID and password to check status, edit, unlist, or delete your listing.'}
          </p>
        </div>
        <Link
          href="/sell"
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded bg-brand-primary px-4 text-xs font-bold text-white hover:bg-brand-secondary"
        >
          <Tag className="h-3.5 w-3.5" aria-hidden="true" />
          {lang === 'bn' ? 'নতুন পণ্য বিক্রি করুন' : 'Sell New Product'}
        </Link>
      </div>

      {/* Dismissible Messages */}
      {successMsg && (
        <div
          role="status"
          className="flex items-start justify-between gap-2 rounded border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-semibold text-emerald-900"
        >
          <div className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{successMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessMsg(null)}
            aria-label="Close message"
            className="rounded p-0.5 hover:bg-emerald-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start justify-between gap-2 rounded border border-rose-200 bg-rose-50 p-3.5 text-xs font-semibold text-rose-800"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            aria-label="Close error"
            className="rounded p-0.5 hover:bg-rose-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Unlock Form */}
      {!product ? (
        <div className="grid gap-5 rounded border border-border bg-surface p-5 shadow-sm sm:p-8 lg:grid-cols-12 lg:items-center">
          <div className="space-y-3 lg:col-span-6">
            <h2 className="text-base font-bold text-ink-primary sm:text-xl">
              {lang === 'bn'
                ? 'আপনার জমা দেওয়া পণ্য সহজেই পরিচালনা করুন'
                : 'Control your submitted listing anytime'}
            </h2>
            <p className="text-xs leading-relaxed text-ink-secondary sm:text-sm">
              {lang === 'bn'
                ? 'পণ্য পোস্ট করার সময় পাওয়া প্রোডাক্ট আইডি (যেমন: DN-XXXXXX) এবং আপনার দেওয়া পাসওয়ার্ড ব্যবহার করে পণ্যের বর্তমান অবস্থা দেখুন, তথ্য সম্পাদনা করুন, আনলিস্ট করুন বা স্থায়ীভাবে মুছে ফেলুন।'
                : 'Use the Product ID generated when you submitted your item (e.g. DN-XXXXXX) together with the password you created to view live status, edit details, unlist immediately, or permanently delete your listing.'}
            </p>
            <ul className="space-y-1.5 pt-1 text-xs text-ink-secondary">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-brand-primary" aria-hidden="true" />
                {lang === 'bn' ? 'আনলিস্ট ও মুছে ফেলতে অ্যাডমিন অনুমোদনের প্রয়োজন নেই' : 'Instant unlist & delete — no admin approval required'}
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-brand-primary" aria-hidden="true" />
                {lang === 'bn' ? 'সম্পাদনা করলে পুনরায় অ্যাডমিন অনুমোদনের জন্য পাঠানো হবে' : 'Edits are automatically re-sent to admin for approval'}
              </li>
            </ul>
          </div>

          <form
            onSubmit={handleUnlock}
            autoComplete="off"
            className="space-y-4 rounded border border-border bg-surface-warm/60 p-5 sm:p-6 lg:col-span-6"
          >
            <div>
              <label htmlFor="manage-product-id" className="block text-xs font-semibold text-ink-primary">
                {lang === 'bn' ? 'প্রোডাক্ট আইডি *' : 'Product ID *'}
              </label>
              <input
                id="manage-product-id"
                name="dn_product_code"
                type="text"
                required
                autoComplete="off"
                spellCheck={false}
                placeholder="DN-XXXXXX"
                value={productCode}
                onChange={(e) => setProductCode(e.target.value.toUpperCase())}
                className="mt-1 min-h-[42px] w-full rounded border border-border bg-input px-3 font-mono text-sm font-bold tracking-wider text-ink-primary placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:text-[#545659] focus:border-brand-primary focus:bg-[#fafafa] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="manage-password" className="block text-xs font-semibold text-ink-primary">
                {lang === 'bn' ? 'পণ্য পাসওয়ার্ড *' : 'Product Password *'}
              </label>
              <div className="relative mt-1">
                <input
                  id="manage-password"
                  name="dn_manage_password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  placeholder={lang === 'bn' ? 'আপনার পাসওয়ার্ড লিখুন' : 'Enter your product password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="min-h-[42px] w-full rounded border border-border bg-input pl-3 pr-10 text-sm text-ink-primary placeholder:text-[#545659] focus:border-brand-primary focus:bg-[#fafafa] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-ink-secondary hover:text-ink-primary"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded bg-brand-primary px-5 text-sm font-bold text-white hover:bg-brand-secondary disabled:opacity-50"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
              {lang === 'bn' ? 'পণ্য দেখুন' : 'Manage Product'}
            </button>
          </form>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Product Summary Card */}
          <div className="rounded border border-border bg-surface p-4 shadow-sm sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex min-w-0 items-start gap-3.5">
                <img
                  src={resolveAssetUrl(product.images?.[0]?.url)}
                  alt={product.title}
                  className="h-20 w-24 shrink-0 rounded border border-border bg-input object-cover sm:h-24 sm:w-28"
                />
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded border border-border bg-surface-warm px-2 py-0.5 font-mono text-[11px] font-bold text-ink-primary">
                      {product.productCode}
                    </span>
                    <span
                      className={`rounded border px-2 py-0.5 text-[11px] font-bold ${
                        statusMeta(product.status, lang).cls
                      }`}
                    >
                      {statusMeta(product.status, lang).label}
                    </span>
                  </div>
                  <h2 className="truncate text-base font-bold text-ink-primary sm:text-lg">
                    {lang === 'bn' && product.titleBn ? product.titleBn : product.title}
                  </h2>
                  <p className="text-sm font-bold text-ink-primary">
                    {product.listingType === 'donate'
                      ? lang === 'bn'
                        ? 'বিনামূল্যে দিন'
                        : 'Give for Free'
                      : product.priceType === 'on_request'
                      ? lang === 'bn'
                        ? 'আলোচনা সাপেক্ষে'
                        : 'Price on Request'
                      : formatBdtPrice(product.price, 'fixed', lang)}
                  </p>
                  {product.rejectionReason && product.status === 'rejected' && (
                    <p className="rounded border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs text-rose-800">
                      {lang === 'bn' ? 'কারণ: ' : 'Reason: '}
                      {product.rejectionReason}
                    </p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setProduct(null);
                  setEditing(false);
                  setPassword('');
                  setConfirmAction(null);
                }}
                className="inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 rounded border border-border bg-input px-3 text-xs font-semibold text-ink-primary hover:border-brand-primary"
              >
                <LogOut className="h-3.5 w-3.5" />
                {lang === 'bn' ? 'অন্য পণ্য দেখুন' : 'Switch Listing'}
              </button>
            </div>

            {/* Action Buttons */}
            <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-border pt-4">
              <button
                type="button"
                onClick={() => {
                  setEditing((v) => !v);
                  setConfirmAction(null);
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded bg-brand-primary px-4 text-xs font-bold text-white hover:bg-brand-secondary"
              >
                <Pencil className="h-3.5 w-3.5" />
                {editing
                  ? lang === 'bn'
                    ? 'সম্পাদনা বন্ধ করুন'
                    : 'Close Edit'
                  : lang === 'bn'
                  ? 'সম্পাদনা করুন'
                  : 'Edit Listing'}
              </button>

              {product.status !== 'archived' && (
                <button
                  type="button"
                  onClick={() => setConfirmAction('unlist')}
                  disabled={Boolean(actionLoading)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded border border-border bg-surface-warm px-4 text-xs font-bold text-ink-primary hover:border-brand-primary disabled:opacity-50"
                >
                  <UnlistIcon className="h-3.5 w-3.5" />
                  {lang === 'bn' ? 'আনলিস্ট করুন' : 'Unlist'}
                </button>
              )}

              <button
                type="button"
                onClick={() => setConfirmAction('delete')}
                disabled={Boolean(actionLoading)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded border border-rose-300 bg-rose-50 px-4 text-xs font-bold text-rose-800 hover:bg-rose-600 hover:text-white disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {lang === 'bn' ? 'মুছে ফেলুন' : 'Delete Permanently'}
              </button>
            </div>

            {product.status === 'approved' && (
              <p className="mt-3 text-[11px] text-ink-secondary">
                {lang === 'bn'
                  ? 'দ্রষ্টব্য: আনলিস্ট বা মুছে ফেলতে অ্যাডমিন অনুমোদনের প্রয়োজন নেই। তবে সম্পাদনা করলে পুনরায় অ্যাডমিন অনুমোদনের জন্য পাঠানো হবে।'
                  : 'Note: Unlisting or deleting takes effect immediately without admin approval. Editing sends the listing back for admin approval.'}
              </p>
            )}
          </div>

          {/* Inline Edit Form */}
          {editing && (
            <ManageProductEditForm
              product={product}
              password={password}
              onSaved={(updated, msg) => {
                setProduct(updated);
                setEditing(false);
                setSuccessMsg(msg);
              }}
              onCancel={() => setEditing(false)}
              onError={(msg) => setErrorMsg(msg)}
            />
          )}

          {/* Minimalist Confirm Modal */}
          {confirmAction && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
              role="dialog"
              aria-modal="true"
            >
              <div className="w-full max-w-sm space-y-4 rounded border border-border bg-surface p-5 shadow-2xl">
                <h3 className="text-base font-bold text-ink-primary">
                  {confirmAction === 'unlist'
                    ? lang === 'bn'
                      ? 'পণ্যটি আনলিস্ট করবেন?'
                      : 'Unlist this product?'
                    : lang === 'bn'
                    ? 'পণ্যটি স্থায়ীভাবে মুছে ফেলবেন?'
                    : 'Delete this product permanently?'}
                </h3>
                <p className="text-xs leading-relaxed text-ink-secondary">
                  {confirmAction === 'unlist'
                    ? lang === 'bn'
                      ? 'এটি সাথে সাথেই ওয়েবসাইট থেকে লুকিয়ে যাবে। অ্যাডমিন অনুমোদনের প্রয়োজন নেই।'
                      : 'It will be removed from the marketplace immediately without needing admin approval.'
                    : lang === 'bn'
                    ? 'পণ্যটি এবং এর সব ছবি স্থায়ীভাবে মুছে ফেলা হবে। এটি আর ফিরিয়ে আনা যাবে না।'
                    : 'This will permanently delete the listing and all its photos from storage. This cannot be undone.'}
                </p>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    disabled={Boolean(actionLoading)}
                    onClick={() => setConfirmAction(null)}
                    className="inline-flex min-h-[36px] items-center rounded border border-border bg-surface-warm px-4 text-xs font-bold text-ink-primary"
                  >
                    {lang === 'bn' ? 'না' : 'Cancel'}
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(actionLoading)}
                    onClick={() => void (confirmAction === 'unlist' ? handleUnlist() : handleDelete())}
                    className={`inline-flex min-h-[36px] items-center gap-1.5 rounded px-4 text-xs font-bold text-white disabled:opacity-50 ${
                      confirmAction === 'delete'
                        ? 'bg-rose-600 hover:bg-rose-700'
                        : 'bg-brand-primary hover:bg-brand-secondary'
                    }`}
                  >
                    {actionLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {confirmAction === 'unlist'
                      ? lang === 'bn'
                        ? 'হ্যাঁ, আনলিস্ট করুন'
                        : 'Yes, Unlist'
                      : lang === 'bn'
                      ? 'হ্যাঁ, মুছে ফেলুন'
                      : 'Yes, Delete'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </motion.div>
  );
}

export function ManageProductsClient() {
  return (
    <Suspense
      fallback={
        <div className="rounded border border-border bg-surface p-10 text-center text-sm text-ink-secondary">
          Loading...
        </div>
      }
    >
      <ManageProductsContent />
    </Suspense>
  );
}
