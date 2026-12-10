'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  FileText,
  Globe,
  GripVertical,
  ImagePlus,
  Layers,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  Search,
  Tag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { BD_DIVISION_NAMES, BD_DIVISIONS, getDivisionForDistrict, portalFetch, resolveAssetUrl } from '@/lib/api';
import { ScrollableSelect } from './ScrollableSelect';

interface CategoryOption {
  _id: string;
  name: string;
  parentId?: string | null;
  attributeSchema?: string[];
}

interface UploadedImage {
  url: string;
  key?: string;
  alt?: string;
  isMain: boolean;
  variants?: { thumb?: string; medium?: string };
}

interface ProductFormProps {
  mode: 'vendor_create' | 'vendor_edit' | 'admin_create' | 'admin_edit';
  initialProduct?: any;
}

export function ProductForm({ mode, initialProduct }: ProductFormProps) {
  const router = useRouter();
  const isAdmin = mode.startsWith('admin');

  const categoriesQuery = useQuery({
    queryKey: ['portal-categories'],
    queryFn: () =>
      portalFetch<{ categories: CategoryOption[] }>('/categories?includeInactive=false').then(
        (r) => r.data.categories
      ),
  });

  const [title, setTitle] = useState(initialProduct?.title || '');
  const [titleBn, setTitleBn] = useState(initialProduct?.titleBn || '');
  const [shortDescription, setShortDescription] = useState(initialProduct?.shortDescription || '');
  const [description, setDescription] = useState(initialProduct?.description || '');
  const [categoryId, setCategoryId] = useState(
    initialProduct?.categoryId?._id || initialProduct?.categoryId || ''
  );
  const [subcategoryId, setSubcategoryId] = useState(
    initialProduct?.subcategoryId?._id || initialProduct?.subcategoryId || ''
  );
  const [childCategoryId, setChildCategoryId] = useState('');
  const [price, setPrice] = useState(
    initialProduct?.price !== null && initialProduct?.price !== undefined
      ? String(initialProduct.price)
      : ''
  );
  const [priceOnRequest, setPriceOnRequest] = useState(
    initialProduct?.priceType === 'on_request'
  );
  const [discountType, setDiscountType] = useState<'percent' | 'fixed'>(
    initialProduct?.discountType === 'fixed' ? 'fixed' : 'percent'
  );
  const [discountValue, setDiscountValue] = useState(
    initialProduct?.discountValue
      ? String(initialProduct.discountValue)
      : initialProduct?.discountPercent
      ? String(initialProduct.discountPercent)
      : ''
  );
  const [availability, setAvailability] = useState(initialProduct?.availability || 'in_stock');
  const [inventoryQuantity, setInventoryQuantity] = useState(
    initialProduct?.inventoryQuantity !== null && initialProduct?.inventoryQuantity !== undefined
      ? String(initialProduct.inventoryQuantity)
      : ''
  );
  const [locationDivision, setLocationDivision] = useState(
    initialProduct?.locationDivision || getDivisionForDistrict(initialProduct?.locationDistrict)
  );
  const [locationDistrict, setLocationDistrict] = useState(initialProduct?.locationDistrict || 'Dhaka');
  const [streetAddress, setStreetAddress] = useState(initialProduct?.streetAddress || '');
  const [condition, setCondition] = useState<'new' | 'like_new' | 'good' | 'fair' | 'used'>(
    initialProduct?.condition || 'new'
  );
  const [listingType, setListingType] = useState<'sell' | 'donate'>(
    initialProduct?.listingType === 'donate' ? 'donate' : 'sell'
  );
  const [deliveryAvailable, setDeliveryAvailable] = useState(
    initialProduct?.deliveryAvailable ?? true
  );
  const [hasWarranty, setHasWarranty] = useState(Boolean(initialProduct?.hasWarranty));
  const [warrantyDays, setWarrantyDays] = useState(
    initialProduct?.warrantyDays ? String(initialProduct.warrantyDays) : ''
  );
  const [isFeatured, setIsFeatured] = useState(initialProduct?.isFeatured ?? false);
  const [keywordsText, setKeywordsText] = useState(
    Array.isArray(initialProduct?.searchKeywords) ? initialProduct.searchKeywords.join(', ') : ''
  );
  const [seoTitle, setSeoTitle] = useState(initialProduct?.seoTitle || '');
  const [seoDescription, setSeoDescription] = useState(initialProduct?.seoDescription || '');
  const [specs, setSpecs] = useState<{ key: string; value: string }[]>(() => {
    const raw = initialProduct?.specifications;
    if (raw && typeof raw === 'object') {
      const entries = Object.entries(raw).map(([key, value]) => ({ key, value: String(value) }));
      return entries.length > 0 ? entries : [{ key: '', value: '' }];
    }
    return [{ key: '', value: '' }];
  });
  const [images, setImages] = useState<UploadedImage[]>(initialProduct?.images || []);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const draftStorageKey = `dn_admin_product_draft_${mode}_${initialProduct?._id || 'new'}`;
  const baselineJsonRef = useRef<string | null>(null);
  const userTouchedRef = useRef(false);
  const [readyForDirty, setReadyForDirty] = useState(false);
  const [restorableDraft, setRestorableDraft] = useState<{ savedAt: number; data: any } | null>(null);
  const [showExitPopup, setShowExitPopup] = useState(false);
  const [pendingNavTarget, setPendingNavTarget] = useState<string | null>(null);
  const [draggedImgIdx, setDraggedImgIdx] = useState<number | null>(null);
  const [dragOverImgIdx, setDragOverImgIdx] = useState<number | null>(null);
  const unsavedImageKeysRef = useRef<Set<string>>(new Set());

  const currentDraftData = useMemo(
    () => ({
      title,
      titleBn,
      shortDescription,
      description,
      categoryId,
      subcategoryId,
      childCategoryId,
      price,
      priceOnRequest,
      discountType,
      discountValue,
      availability,
      inventoryQuantity,
      locationDivision,
      locationDistrict,
      streetAddress,
      condition,
      listingType,
      deliveryAvailable,
      hasWarranty,
      warrantyDays,
      isFeatured,
      keywordsText,
      seoTitle,
      seoDescription,
      specs,
      images,
    }),
    [
      title,
      titleBn,
      shortDescription,
      description,
      categoryId,
      subcategoryId,
      childCategoryId,
      price,
      priceOnRequest,
      discountType,
      discountValue,
      availability,
      inventoryQuantity,
      locationDivision,
      locationDistrict,
      streetAddress,
      condition,
      listingType,
      deliveryAvailable,
      hasWarranty,
      warrantyDays,
      isFeatured,
      keywordsText,
      seoTitle,
      seoDescription,
      specs,
      images,
    ]
  );

  const currentDraftJson = useMemo(() => JSON.stringify(currentDraftData), [currentDraftData]);
  const isDirty =
    readyForDirty &&
    baselineJsonRef.current !== null &&
    currentDraftJson !== baselineJsonRef.current;

  const isCreateMode = mode === 'admin_create' || mode === 'vendor_create';
  const hasRequiredFields =
    title.trim().length >= 3 &&
    description.trim().length >= 20 &&
    Boolean(categoryId) &&
    Boolean(locationDivision) &&
    Boolean(locationDistrict) &&
    (listingType === 'donate' || priceOnRequest || (price !== '' && Number(price) >= 0)) &&
    (!hasWarranty || (warrantyDays !== '' && Number(warrantyDays) >= 1));
  const isCreateReady = hasRequiredFields && images.length > 0;
  const canPrimarySave =
    !saving && !uploading && (isCreateMode ? isCreateReady : isDirty && hasRequiredFields);
  const canSaveDraft =
    !saving && !uploading && hasRequiredFields && (isCreateMode ? true : isDirty);

  useEffect(() => {
    if (!userTouchedRef.current) {
      baselineJsonRef.current = currentDraftJson;
    }
    if (!readyForDirty) {
      setReadyForDirty(true);
    }
  }, [currentDraftJson, readyForDirty]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(draftStorageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed?.data) {
        setRestorableDraft(parsed);
      }
    } catch {
      // Ignore invalid localStorage draft
    }
  }, [draftStorageKey]);

  useEffect(() => {
    if (!isDirty) return;
    const timer = setTimeout(() => {
      try {
        window.localStorage.setItem(
          draftStorageKey,
          JSON.stringify({ savedAt: Date.now(), data: currentDraftData })
        );
      } catch {
        // Ignore storage quota errors
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [isDirty, draftStorageKey, currentDraftData]);

  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    const handleLinkClick = (e: MouseEvent) => {
      const target = (e.target as HTMLElement | null)?.closest('a[href]') as HTMLAnchorElement | null;
      if (!target) return;
      const href = target.getAttribute('href');
      if (!href || href.startsWith('#') || target.target === '_blank') return;
      e.preventDefault();
      e.stopPropagation();
      setPendingNavTarget(href);
      setShowExitPopup(true);
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    document.addEventListener('click', handleLinkClick, true);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      document.removeEventListener('click', handleLinkClick, true);
    };
  }, [isDirty]);

  const clearLocalDraft = () => {
    try {
      window.localStorage.removeItem(draftStorageKey);
    } catch {
      // Ignore storage errors
    }
    setRestorableDraft(null);
  };

  const applyRestoredDraft = () => {
    if (!restorableDraft?.data) return;
    const d = restorableDraft.data;
    if (typeof d.title === 'string') setTitle(d.title);
    if (typeof d.titleBn === 'string') setTitleBn(d.titleBn);
    if (typeof d.shortDescription === 'string') setShortDescription(d.shortDescription);
    if (typeof d.description === 'string') setDescription(d.description);
    if (typeof d.categoryId === 'string') setCategoryId(d.categoryId);
    if (typeof d.subcategoryId === 'string') setSubcategoryId(d.subcategoryId);
    if (typeof d.childCategoryId === 'string') setChildCategoryId(d.childCategoryId);
    if (typeof d.price === 'string') setPrice(d.price);
    if (typeof d.priceOnRequest === 'boolean') setPriceOnRequest(d.priceOnRequest);
    if (d.discountType === 'fixed' || d.discountType === 'percent') setDiscountType(d.discountType);
    if (typeof d.discountValue === 'string') setDiscountValue(d.discountValue);
    if (typeof d.availability === 'string') setAvailability(d.availability);
    if (typeof d.inventoryQuantity === 'string') setInventoryQuantity(d.inventoryQuantity);
    if (typeof d.locationDivision === 'string') setLocationDivision(d.locationDivision);
    if (typeof d.locationDistrict === 'string') setLocationDistrict(d.locationDistrict);
    if (typeof d.streetAddress === 'string') setStreetAddress(d.streetAddress);
    if (d.condition) setCondition(d.condition);
    if (d.listingType === 'sell' || d.listingType === 'donate') setListingType(d.listingType);
    if (typeof d.deliveryAvailable === 'boolean') setDeliveryAvailable(d.deliveryAvailable);
    if (typeof d.hasWarranty === 'boolean') setHasWarranty(d.hasWarranty);
    if (typeof d.warrantyDays === 'string') setWarrantyDays(d.warrantyDays);
    if (typeof d.isFeatured === 'boolean') setIsFeatured(d.isFeatured);
    if (typeof d.keywordsText === 'string') setKeywordsText(d.keywordsText);
    if (typeof d.seoTitle === 'string') setSeoTitle(d.seoTitle);
    if (typeof d.seoDescription === 'string') setSeoDescription(d.seoDescription);
    if (Array.isArray(d.specs) && d.specs.length > 0) setSpecs(d.specs);
    if (Array.isArray(d.images)) setImages(d.images);
    userTouchedRef.current = true;
    setRestorableDraft(null);
  };

  const allCats = categoriesQuery.data || [];
  const parentCats = allCats.filter((c) => !c.parentId);
  const subCats = allCats.filter((c) => String(c.parentId) === String(categoryId));
  const childCats = allCats.filter((c) => String(c.parentId) === String(subcategoryId));

  // If editing a product whose subcategoryId is a Level 3 Child Category, resolve its Level 2 Subcategory
  useEffect(() => {
    const rawSubId = initialProduct?.subcategoryId?._id || initialProduct?.subcategoryId;
    if (!rawSubId || allCats.length === 0) return;
    const match = allCats.find((c) => String(c._id) === String(rawSubId));
    if (match?.parentId && String(match.parentId) !== String(categoryId)) {
      setSubcategoryId(String(match.parentId));
      setChildCategoryId(String(match._id));
    }
  }, [initialProduct, allCats, categoryId]);

  // Auto-load saved Admin Default Location when creating a new official product
  useEffect(() => {
    if (mode !== 'admin_create') return;
    let cancelled = false;
    portalFetch<{ defaultDivision?: string; defaultDistrict?: string; defaultStreetAddress?: string }>(
      '/analytics/settings'
    )
      .then((res) => {
        if (cancelled || userTouchedRef.current) return;
        const s = res.data;
        if (!s) return;
        if (s.defaultDivision) setLocationDivision(s.defaultDivision);
        if (s.defaultDistrict) setLocationDistrict(s.defaultDistrict);
        if (s.defaultStreetAddress) setStreetAddress(s.defaultStreetAddress);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [mode]);

  const uploadImageFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploading(true);
    setErrorMsg(null);

    try {
      const formData = new FormData();
      const remaining = Math.max(1, 3 - images.length);
      Array.from(fileList)
        .slice(0, remaining)
        .forEach((f) => formData.append('images', f));
      const res = await portalFetch<{ key: string; url: string; variants?: any }[]>(
        '/uploads/images',
        { method: 'POST', body: formData }
      );
      setImages((prev) => {
        const hasMain = prev.some((i) => i.isMain);
        const added = res.data.map((u, idx) => {
          const trackKey = u.key || u.url;
          if (trackKey) unsavedImageKeysRef.current.add(trackKey);
          return {
            url: u.url,
            key: u.key,
            alt: title || 'Product image',
            isMain: !hasMain && idx === 0,
            variants: u.variants,
          };
        });
        return [...prev, ...added].slice(0, 3);
      });
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setUploading(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    await uploadImageFiles(e.target.files);
    e.target.value = '';
  };

  const submitForm = async (
    submitAction: 'draft' | 'review' | 'publish',
    redirectAfter?: string | null
  ) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setSaving(true);

    const specRecord: Record<string, string> = {};
    for (const row of specs) {
      if (row.key.trim() && row.value.trim()) {
        specRecord[row.key.trim()] = row.value.trim();
      }
    }

    const effectiveListingType: 'sell' | 'donate' =
      listingType === 'donate' || (!priceOnRequest && price !== '' && Number(price) === 0)
        ? 'donate'
        : 'sell';

    const payload = {
      title,
      titleBn: titleBn || undefined,
      shortDescription: shortDescription.trim(),
      description,
      categoryId,
      subcategoryId:
        childCategoryId && childCategoryId !== '__others__'
          ? childCategoryId
          : subcategoryId && subcategoryId !== '__others__'
          ? subcategoryId
          : null,
      condition,
      listingType: effectiveListingType,
      priceType: effectiveListingType === 'donate' ? 'fixed' : priceOnRequest ? 'on_request' : 'fixed',
      price: effectiveListingType === 'donate' ? 0 : priceOnRequest ? null : Number(price),
      discountType: effectiveListingType === 'donate' ? 'percent' : discountType,
      discountValue:
        effectiveListingType === 'donate' || priceOnRequest || !discountValue
          ? 0
          : Math.max(0, Number(discountValue)),
      discountPercent:
        effectiveListingType === 'donate' || priceOnRequest || !discountValue
          ? 0
          : discountType === 'percent'
          ? Math.min(99, Math.max(0, Number(discountValue)))
          : Number(price) > 0
          ? Math.min(99, Math.round((Math.max(0, Number(discountValue)) / Number(price)) * 100))
          : 0,
      availability,
      inventoryQuantity: inventoryQuantity !== '' ? Number(inventoryQuantity) : null,
      locationDivision,
      locationDistrict,
      streetAddress: streetAddress || undefined,
      deliveryAvailable,
      hasWarranty,
      warrantyDays: hasWarranty && warrantyDays ? Math.max(1, Math.round(Number(warrantyDays))) : null,
      searchKeywords: keywordsText
        .split(',')
        .map((k: string) => k.trim())
        .filter(Boolean),
      seoTitle: seoTitle || undefined,
      seoDescription: seoDescription || undefined,
      specifications: specRecord,
      images,
      ...(isAdmin
        ? { publishNow: submitAction === 'publish', isFeatured }
        : { submitForReview: submitAction === 'review' }),
    };

    try {
      if (mode === 'vendor_create') {
        await portalFetch('/products/vendor', { method: 'POST', body: JSON.stringify(payload) });
        unsavedImageKeysRef.current.clear();
        clearLocalDraft();
        userTouchedRef.current = false;
        baselineJsonRef.current = currentDraftJson;
        router.push(redirectAfter && redirectAfter !== '__back__' ? redirectAfter : '/vendor/products');
      } else if (mode === 'vendor_edit') {
        const res = await portalFetch(`/products/vendor/${initialProduct._id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        unsavedImageKeysRef.current.clear();
        clearLocalDraft();
        userTouchedRef.current = false;
        baselineJsonRef.current = currentDraftJson;
        if (redirectAfter === '__back__') router.back();
        else if (redirectAfter) router.push(redirectAfter);
        else setSuccessMsg(res.message);
      } else if (mode === 'admin_create') {
        await portalFetch('/products/admin', { method: 'POST', body: JSON.stringify(payload) });
        unsavedImageKeysRef.current.clear();
        clearLocalDraft();
        userTouchedRef.current = false;
        baselineJsonRef.current = currentDraftJson;
        router.push(redirectAfter && redirectAfter !== '__back__' ? redirectAfter : '/admin/products');
      } else {
        await portalFetch(`/products/admin/${initialProduct._id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        unsavedImageKeysRef.current.clear();
        clearLocalDraft();
        userTouchedRef.current = false;
        baselineJsonRef.current = currentDraftJson;
        if (redirectAfter === '__back__') router.back();
        else if (redirectAfter) router.push(redirectAfter);
        else setSuccessMsg('Product updated successfully.');
      }
      setShowExitPopup(false);
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onPointerDownCapture={() => {
        userTouchedRef.current = true;
      }}
      onKeyDownCapture={() => {
        userTouchedRef.current = true;
      }}
      onDropCapture={() => {
        userTouchedRef.current = true;
      }}
      onSubmit={(e) => {
        e.preventDefault();
        if (!canPrimarySave) return;
        void submitForm(isAdmin ? 'publish' : 'review');
      }}
      className="space-y-6"
    >
      {/* Top-Layer Unsaved Changes Modal */}
      {showExitPopup && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="unsaved-draft-popup-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowExitPopup(false);
              setPendingNavTarget(null);
            }
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-md rounded border border-border bg-surface p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded border border-amber-200 bg-amber-50 text-amber-600">
                  <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 id="unsaved-draft-popup-title" className="text-base font-bold text-ink-primary">
                    Unsaved Changes
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                    You have unsaved edits on this product. Would you like to save them as a draft before leaving or discard your changes?
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowExitPopup(false);
                  setPendingNavTarget(null);
                }}
                aria-label="Close popup"
                className="rounded p-1.5 text-ink-secondary hover:bg-surface-warm hover:text-ink-primary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
              <button
                type="button"
                onClick={() => {
                  clearLocalDraft();
                  userTouchedRef.current = false;
                  baselineJsonRef.current = currentDraftJson;
                  setShowExitPopup(false);
                  const target = pendingNavTarget;
                  setPendingNavTarget(null);
                  if (target === '__back__') router.back();
                  else if (target) router.push(target);
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded border border-rose-200 bg-rose-50 px-3.5 text-xs font-semibold text-danger hover:bg-rose-600 hover:text-white"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Discard Draft
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowExitPopup(false);
                  setPendingNavTarget(null);
                }}
                className="inline-flex min-h-[38px] items-center rounded border border-border bg-background px-3.5 text-xs font-semibold text-ink-primary hover:bg-surface-warm"
              >
                Keep Editing
              </button>
              <button
                type="button"
                disabled={saving || uploading}
                onClick={() => {
                  // Persist unsaved changes safely as a local draft without mutating live products
                  // or triggering validation errors on partially filled forms.
                  try {
                    window.localStorage.setItem(
                      draftStorageKey,
                      JSON.stringify({ savedAt: Date.now(), data: currentDraftData })
                    );
                  } catch {
                    // Ignore storage quota errors
                  }
                  userTouchedRef.current = false;
                  baselineJsonRef.current = currentDraftJson;
                  setShowExitPopup(false);
                  const target = pendingNavTarget;
                  setPendingNavTarget(null);
                  if (target === '__back__') router.back();
                  else if (target) router.push(target);
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded bg-brand-primary px-4 text-xs font-semibold text-white hover:bg-brand-secondary disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                Save Draft &amp; Exit
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top Saved Local Draft Recovery Banner */}
      {restorableDraft && !showExitPopup && (
        <div
          role="status"
          className="sticky top-3 z-40 flex flex-wrap items-center justify-between gap-3 rounded border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950 shadow-md"
        >
          <div className="flex items-center gap-2.5">
            <RotateCcw className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <div>
              <p className="font-bold">Unsaved draft available</p>
              <p className="text-[11px] text-amber-800">
                You made edits earlier without saving ({new Date(restorableDraft.savedAt).toLocaleTimeString()}).
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={clearLocalDraft}
              className="rounded border border-amber-300 bg-white px-3 py-1.5 font-semibold text-amber-900 hover:bg-amber-100"
            >
              Discard Draft
            </button>
            <button
              type="button"
              onClick={applyRestoredDraft}
              className="rounded bg-brand-primary px-3 py-1.5 font-semibold text-white hover:bg-brand-secondary"
            >
              Restore Draft
            </button>
          </div>
        </div>
      )}

      {initialProduct?.status === 'rejected' && initialProduct.rejectionReason && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900 shadow-sm">
          <strong>Moderation Rejection Reason:</strong> {initialProduct.rejectionReason}
        </div>
      )}

      {initialProduct?.hasPendingRevision && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 shadow-sm">
          A revision of this approved listing is currently awaiting administrator re-approval. Your
          previously approved version remains live on the marketplace until reviewed.
        </div>
      )}

      {errorMsg && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 shadow-sm">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 shadow-sm">
          {successMsg}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-12">
        {/* Left Main Content (8/12) */}
        <div className="space-y-6 xl:col-span-8">
          {/* Basic Details Card */}
          <section className="rounded-xl border border-border bg-surface p-6 shadow-sm">
            <div className="mb-5 flex items-center gap-2 border-b border-border pb-3">
              <FileText className="h-4 w-4 text-brand-primary" />
              <h2 className="text-sm font-bold text-ink-primary">Basic Product Information</h2>
            </div>

            <div className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label htmlFor="prod-title" className="block text-xs font-semibold text-ink-primary">
                    Product Title *
                  </label>
                  <input
                    id="prod-title"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="mt-1.5 min-h-[42px] w-full rounded-lg border border-border bg-background px-3.5 text-sm focus:border-brand-primary focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="prod-title-bn" className="block text-xs font-semibold text-ink-primary">
                    Bangla Title (Optional)
                  </label>
                  <input
                    id="prod-title-bn"
                    value={titleBn}
                    onChange={(e) => setTitleBn(e.target.value)}
                    className="mt-1.5 min-h-[42px] w-full rounded-lg border border-border bg-background px-3.5 text-sm focus:border-brand-primary focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="prod-short" className="block text-xs font-semibold text-ink-primary">
                  Short Summary (Optional)
                </label>
                <input
                  id="prod-short"
                  maxLength={400}
                  value={shortDescription}
                  onChange={(e) => setShortDescription(e.target.value)}
                  className="mt-1.5 min-h-[42px] w-full rounded-lg border border-border bg-background px-3.5 text-sm focus:border-brand-primary focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="prod-desc" className="block text-xs font-semibold text-ink-primary">
                  Detailed Description * (min 20 chars)
                </label>
                <textarea
                  id="prod-desc"
                  required
                  minLength={20}
                  rows={6}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-border bg-background p-3.5 text-sm leading-relaxed focus:border-brand-primary focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* Category & Location Card */}
          <section className="rounded-xl border border-border bg-surface p-6 shadow-sm">
            <div className="mb-5 flex items-center gap-2 border-b border-border pb-3">
              <Layers className="h-4 w-4 text-brand-primary" />
              <h2 className="text-sm font-bold text-ink-primary">Category &amp; Regional Placement</h2>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <div>
                <label htmlFor="prod-cat" className="block text-xs font-semibold text-ink-primary">
                  Category *
                </label>
                <ScrollableSelect
                  id="prod-cat"
                  required
                  value={categoryId}
                  onValueChange={(val) => {
                    setCategoryId(val);
                    setSubcategoryId('');
                    setChildCategoryId('');
                    if (!initialProduct && val) {
                      const cat = allCats.find((c) => c._id === val);
                      if (cat?.attributeSchema?.length && specs.every((s) => !s.key.trim() && !s.value.trim())) {
                        setSpecs(cat.attributeSchema.map((k) => ({ key: k, value: '' })));
                      }
                    }
                  }}
                  placeholder="Select category"
                  options={[
                    { value: '', label: 'Select category' },
                    ...parentCats.map((c) => ({ value: c._id, label: c.name })),
                  ]}
                  className="mt-1.5"
                />
              </div>

              <div>
                <label htmlFor="prod-subcat" className="block text-xs font-semibold text-ink-primary">
                  Subcategory
                </label>
                <ScrollableSelect
                  id="prod-subcat"
                  value={subcategoryId}
                  onValueChange={(val) => {
                    setSubcategoryId(val);
                    setChildCategoryId('');
                  }}
                  options={[
                    { value: '', label: 'None' },
                    ...subCats.map((c) => ({ value: c._id, label: c.name })),
                    { value: '__others__', label: 'Others' },
                  ]}
                  className="mt-1.5"
                />
              </div>

              <div>
                <label htmlFor="prod-childcat" className="block text-xs font-semibold text-ink-primary">
                  Child Category
                </label>
                <ScrollableSelect
                  id="prod-childcat"
                  disabled={!subcategoryId || subcategoryId === '__others__'}
                  value={childCategoryId}
                  onValueChange={(val) => setChildCategoryId(val)}
                  options={[
                    { value: '', label: 'None' },
                    ...childCats.map((c) => ({ value: c._id, label: c.name })),
                    { value: '__others__', label: 'Others' },
                  ]}
                  className="mt-1.5"
                />
              </div>
            </div>

            <div className="mt-4 grid gap-4 md:grid-cols-3">
              <div>
                <label htmlFor="prod-division" className="block text-xs font-semibold text-ink-primary">
                  Division *
                </label>
                <ScrollableSelect
                  id="prod-division"
                  value={locationDivision}
                  onValueChange={(nextDiv) => {
                    setLocationDivision(nextDiv);
                    const firstDist = (BD_DIVISIONS[nextDiv] || ['Dhaka'])[0];
                    setLocationDistrict(firstDist);
                  }}
                  options={BD_DIVISION_NAMES.map((div) => ({ value: div, label: div }))}
                  className="mt-1.5"
                />
              </div>

              <div>
                <label htmlFor="prod-district" className="block text-xs font-semibold text-ink-primary">
                  District *
                </label>
                <ScrollableSelect
                  id="prod-district"
                  value={locationDistrict}
                  onValueChange={(val) => setLocationDistrict(val)}
                  options={(BD_DIVISIONS[locationDivision] || BD_DIVISIONS.Dhaka).map((d) => ({
                    value: d,
                    label: d,
                  }))}
                  className="mt-1.5"
                />
              </div>

              <div>
                <label htmlFor="prod-street" className="block text-xs font-semibold text-ink-primary">
                  Street Address
                </label>
                <input
                  id="prod-street"
                  placeholder="House, Road, Area"
                  value={streetAddress}
                  onChange={(e) => setStreetAddress(e.target.value)}
                  className="mt-1.5 min-h-[42px] w-full rounded-lg border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div>
                <label htmlFor="prod-condition" className="block text-xs font-semibold text-ink-primary">
                  Product Condition
                </label>
                <ScrollableSelect
                  id="prod-condition"
                  value={condition}
                  onValueChange={(val) => setCondition(val as any)}
                  className="mt-1.5"
                  buttonClassName="min-h-[42px] bg-background"
                  options={[
                    { value: 'new', label: 'Brand New' },
                    { value: 'like_new', label: 'Used – Like New' },
                    { value: 'good', label: 'Used – Good' },
                    { value: 'fair', label: 'Used – Fair' },
                    { value: 'used', label: 'Used' },
                  ]}
                />
              </div>

              <div>
                <label htmlFor="prod-listingtype" className="block text-xs font-semibold text-ink-primary">
                  Listing Type
                </label>
                <ScrollableSelect
                  id="prod-listingtype"
                  value={listingType}
                  onValueChange={(val) => {
                    const nextVal = val as 'sell' | 'donate';
                    setListingType(nextVal);
                    if (nextVal === 'donate') {
                      setPrice('0');
                      setDiscountValue('');
                    }
                  }}
                  className="mt-1.5"
                  buttonClassName="min-h-[42px] bg-background"
                  options={[
                    { value: 'sell', label: 'Sell Product' },
                    { value: 'donate', label: 'Give for Free (Donate)' },
                  ]}
                />
              </div>
            </div>
          </section>

          {/* Specifications Card */}
          <section className="rounded-xl border border-border bg-surface p-6 shadow-sm">
            <div className="mb-4 flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <Tag className="h-4 w-4 text-brand-primary" />
                <h2 className="text-sm font-bold text-ink-primary">Specifications &amp; Attributes</h2>
              </div>
              <button
                type="button"
                onClick={() => setSpecs((prev) => [...prev, { key: '', value: '' }])}
                className="inline-flex items-center gap-1 rounded-lg border border-brand-primary/30 bg-brand-primary/5 px-3 py-1.5 text-xs font-semibold text-brand-primary hover:bg-brand-primary/10"
              >
                <Plus className="h-3.5 w-3.5" /> Add Attribute
              </button>
            </div>

            <div className="space-y-2.5">
              {specs.map((row, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2.5">
                  <input
                    type="text"
                    placeholder="Attribute (e.g. Material)"
                    value={row.key}
                    onChange={(e) =>
                      setSpecs((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, key: e.target.value } : r))
                      )
                    }
                    className="col-span-5 min-h-[40px] rounded-lg border border-border bg-background px-3 text-xs focus:border-brand-primary focus:outline-none"
                  />
                  <input
                    type="text"
                    placeholder="Value (e.g. Half-Silk Cotton)"
                    value={row.value}
                    onChange={(e) =>
                      setSpecs((prev) =>
                        prev.map((r, i) => (i === idx ? { ...r, value: e.target.value } : r))
                      )
                    }
                    className="col-span-6 min-h-[40px] rounded-lg border border-border bg-background px-3 text-xs focus:border-brand-primary focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label="Remove specification"
                    onClick={() => setSpecs((prev) => prev.filter((_, i) => i !== idx))}
                    className="col-span-1 flex items-center justify-center rounded-lg border border-border text-danger hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* SEO & Discovery Card */}
          <section className="rounded-xl border border-border bg-surface p-6 shadow-sm">
            <div className="mb-4 flex items-center gap-2 border-b border-border pb-3">
              <Search className="h-4 w-4 text-brand-primary" />
              <h2 className="text-sm font-bold text-ink-primary">Search &amp; SEO Metadata</h2>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <div>
                <label htmlFor="prod-kw" className="block text-xs font-semibold text-ink-primary">
                  Search Keywords (comma separated)
                </label>
                <input
                  id="prod-kw"
                  value={keywordsText}
                  onChange={(e) => setKeywordsText(e.target.value)}
                  placeholder="jamdani, saree, handloom"
                  className="mt-1.5 min-h-[40px] w-full rounded-lg border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="prod-seotitle" className="block text-xs font-semibold text-ink-primary">
                  SEO Title (Optional)
                </label>
                <input
                  id="prod-seotitle"
                  value={seoTitle}
                  onChange={(e) => setSeoTitle(e.target.value)}
                  className="mt-1.5 min-h-[40px] w-full rounded-lg border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="prod-seodesc" className="block text-xs font-semibold text-ink-primary">
                  SEO Description (Optional)
                </label>
                <input
                  id="prod-seodesc"
                  value={seoDescription}
                  onChange={(e) => setSeoDescription(e.target.value)}
                  className="mt-1.5 min-h-[40px] w-full rounded-lg border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
                />
              </div>
            </div>
          </section>
        </div>

        {/* Right Sidebar (4/12) */}
        <div className="space-y-6 xl:col-span-4">
          {/* Pricing & Inventory Card */}
          <section className="rounded-xl border border-border bg-surface p-6 shadow-sm">
            <div className="mb-4 flex items-center gap-2 border-b border-border pb-3">
              <Globe className="h-4 w-4 text-brand-primary" />
              <h2 className="text-sm font-bold text-ink-primary">Pricing &amp; Inventory</h2>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
              <div>
                <label htmlFor="prod-price" className="block text-xs font-semibold text-ink-primary">
                  Price (BDT ৳)
                </label>
                <input
                  id="prod-price"
                  type={priceOnRequest && listingType !== 'donate' ? 'text' : 'number'}
                  min={0}
                  disabled={listingType === 'donate' || priceOnRequest}
                  required={listingType !== 'donate' && !priceOnRequest}
                  value={
                    listingType === 'donate'
                      ? '0'
                      : priceOnRequest
                      ? 'Price on request'
                      : price
                  }
                  onChange={(e) => setPrice(e.target.value)}
                  className="mt-1.5 min-h-[42px] w-full rounded-lg border border-border bg-background px-3 text-sm disabled:cursor-not-allowed disabled:opacity-60 focus:border-brand-primary focus:outline-none"
                />
                {listingType !== 'donate' && !priceOnRequest && price !== '' && Number(price) === 0 && (
                  <p className="mt-1 text-[11px] text-ink-secondary">
                    Price 0 will be listed as Give for free (donate).
                  </p>
                )}
                {listingType !== 'donate' && (
                  <label className="mt-2 inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink-primary">
                    <input
                      type="checkbox"
                      checked={priceOnRequest}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setPriceOnRequest(checked);
                        if (checked) setDiscountValue('');
                      }}
                      className="h-4 w-4 rounded accent-brand-primary"
                    />
                    Price on request
                  </label>
                )}
              </div>

              <div>
                <label htmlFor="prod-discount" className="block text-xs font-semibold text-ink-primary">
                  Discount (Optional)
                </label>
                <div className="mt-1.5 flex items-center gap-2">
                  <input
                    id="prod-discount"
                    type="number"
                    min={0}
                    max={discountType === 'percent' ? 99 : undefined}
                    placeholder={discountType === 'percent' ? 'e.g. 15' : 'e.g. 200'}
                    disabled={listingType === 'donate' || priceOnRequest}
                    value={listingType === 'donate' || priceOnRequest ? '' : discountValue}
                    onChange={(e) => setDiscountValue(e.target.value)}
                    className="min-h-[42px] w-full flex-1 rounded-lg border border-border bg-background px-3 text-sm disabled:cursor-not-allowed disabled:opacity-50 focus:border-brand-primary focus:outline-none"
                  />
                  <ScrollableSelect
                    ariaLabel="Discount type"
                    value={discountType}
                    onValueChange={(val) => setDiscountType(val as 'percent' | 'fixed')}
                    disabled={listingType === 'donate' || priceOnRequest}
                    className="w-36 shrink-0"
                    buttonClassName="min-h-[42px] bg-background text-xs font-semibold"
                    options={[
                      { value: 'percent', label: '% Percent' },
                      { value: 'fixed', label: '৳ Fixed Taka' },
                    ]}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="prod-avail" className="block text-xs font-semibold text-ink-primary">
                  Availability
                </label>
                <ScrollableSelect
                  id="prod-avail"
                  value={availability}
                  onValueChange={setAvailability}
                  className="mt-1.5"
                  buttonClassName="min-h-[42px] bg-background"
                  options={[
                    { value: 'in_stock', label: 'In Stock' },
                    { value: 'made_to_order', label: 'Made to Order' },
                    { value: 'out_of_stock', label: 'Out of Stock' },
                    { value: 'discontinued', label: 'Discontinued' },
                  ]}
                />
              </div>

              <div>
                <label htmlFor="prod-qty" className="block text-xs font-semibold text-ink-primary">
                  Stock Qty (Optional)
                </label>
                <input
                  id="prod-qty"
                  type="number"
                  min={0}
                  value={inventoryQuantity}
                  onChange={(e) => setInventoryQuantity(e.target.value)}
                  className="mt-1.5 min-h-[42px] w-full rounded-lg border border-border bg-background px-3 text-sm focus:border-brand-primary focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* Product Media Card */}
          <section className="rounded-xl border border-border bg-surface p-6 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div>
                <h2 className="text-sm font-bold text-ink-primary">Product Images</h2>
                <p className="text-[11px] text-ink-secondary">
                  JPEG, PNG, or WebP up to 5MB (max 3 &middot; 1:1 Square)
                </p>
              </div>
              <span className="rounded bg-surface-warm px-2 py-0.5 text-[11px] font-bold text-ink-secondary">
                {images.length}/3
              </span>
            </div>

            {images.length > 0 && (
              <div className="mb-3 space-y-2">
                {images.length > 1 && (
                  <p className="text-[11px] font-medium text-ink-secondary">
                    Drag images to reorder how they appear on the product page.
                  </p>
                )}
                <div className="grid grid-cols-3 gap-2.5">
                  {images.map((img, idx) => (
                    <div
                      key={`${img.url}-${idx}`}
                      draggable
                      onDragStart={(e) => {
                        setDraggedImgIdx(idx);
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        e.dataTransfer.dropEffect = 'move';
                        if (dragOverImgIdx !== idx) setDragOverImgIdx(idx);
                      }}
                      onDragLeave={() => {
                        if (dragOverImgIdx === idx) setDragOverImgIdx(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        if (draggedImgIdx === null || draggedImgIdx === idx) {
                          setDraggedImgIdx(null);
                          setDragOverImgIdx(null);
                          return;
                        }
                        userTouchedRef.current = true;
                        setImages((prev) => {
                          const next = [...prev];
                          const [moved] = next.splice(draggedImgIdx, 1);
                          next.splice(idx, 0, moved);
                          return next;
                        });
                        setDraggedImgIdx(null);
                        setDragOverImgIdx(null);
                      }}
                      onDragEnd={() => {
                        setDraggedImgIdx(null);
                        setDragOverImgIdx(null);
                      }}
                      className={`relative cursor-grab overflow-hidden rounded-lg border bg-background p-1.5 transition-all active:cursor-grabbing ${
                        dragOverImgIdx === idx && draggedImgIdx !== idx
                          ? 'border-brand-primary ring-2 ring-brand-primary/30'
                          : draggedImgIdx === idx
                          ? 'border-brand-primary opacity-50'
                          : 'border-border'
                      }`}
                    >
                      <span
                        title="Drag to reorder"
                        className="absolute left-2.5 top-2.5 z-10 rounded bg-black/55 p-0.5 text-white backdrop-blur-sm"
                      >
                        <GripVertical className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                      <img
                        src={resolveAssetUrl(img.variants?.thumb || img.url)}
                        alt={img.alt || 'Upload preview'}
                        draggable={false}
                        className="aspect-square w-full rounded object-cover"
                      />
                      <div className="mt-1.5 flex items-center justify-between gap-1 text-[10px]">
                        <button
                          type="button"
                          onClick={() =>
                            setImages((prev) =>
                              prev.map((item, i) => ({ ...item, isMain: i === idx }))
                            )
                          }
                          className={`rounded px-1.5 py-0.5 font-semibold ${
                            img.isMain
                              ? 'bg-brand-primary text-white'
                              : 'bg-surface-warm text-ink-secondary hover:text-ink-primary'
                          }`}
                        >
                          {img.isMain ? 'Main' : 'Set Main'}
                        </button>
                        <button
                          type="button"
                          aria-label="Remove image"
                          onClick={() => {
                            const target = images[idx];
                            setImages((prev) => {
                              const next = prev.filter((_, i) => i !== idx);
                              if (next.length > 0 && !next.some((item) => item.isMain)) {
                                next[0] = { ...next[0], isMain: true };
                              }
                              return next;
                            });
                            // Only immediately delete newly uploaded unsaved images; persisted images
                            // are removed by the server PATCH handler after save succeeds so canceling
                            // or discarding never destroys live storefront photos.
                            const deleteKey = target?.key || target?.url;
                            if (deleteKey && unsavedImageKeysRef.current.has(deleteKey)) {
                              unsavedImageKeysRef.current.delete(deleteKey);
                              void portalFetch('/uploads/images', {
                                method: 'DELETE',
                                body: JSON.stringify({ key: deleteKey }),
                              }).catch(() => undefined);
                            }
                          }}
                          className="rounded p-1 text-danger hover:bg-rose-50"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {images.length < 3 && (
              <label
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (!uploading && e.dataTransfer.files?.length) {
                    void uploadImageFiles(e.dataTransfer.files);
                  }
                }}
                className={`group flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-[#CBD5E1] bg-background px-4 text-center transition-colors hover:border-brand-primary hover:bg-surface-warm/70 ${
                  images.length === 0 ? 'py-9' : 'py-5'
                }`}
              >
                {uploading ? (
                  <Loader2 className="h-8 w-8 animate-spin text-brand-primary" aria-hidden="true" />
                ) : (
                  <ImagePlus
                    className="h-8 w-8 text-brand-primary transition-transform group-hover:scale-105"
                    aria-hidden="true"
                  />
                )}
                <span className="text-xs font-bold text-ink-primary">
                  {uploading ? 'Uploading...' : 'Click to upload image'}
                </span>
                <span className="text-[11px] text-ink-secondary">
                  Drag &amp; drop or click to browse ({3 - images.length} remaining)
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  disabled={uploading || images.length >= 3}
                  onChange={handleImageUpload}
                  className="hidden"
                />
              </label>
            )}
          </section>

          {/* Publishing & Visibility Card */}
          <section className="rounded-xl border border-border bg-surface p-6 shadow-sm">
            <div className="mb-4 flex items-center gap-2 border-b border-border pb-3">
              <Truck className="h-4 w-4 text-brand-primary" />
              <h2 className="text-sm font-bold text-ink-primary">Visibility &amp; Actions</h2>
            </div>

            <div className="space-y-3 text-sm">
              <label className="flex items-center gap-2.5 rounded-lg border border-border bg-background px-3.5 py-2.5">
                <input
                  type="checkbox"
                  checked={deliveryAvailable}
                  onChange={(e) => setDeliveryAvailable(e.target.checked)}
                  className="h-4 w-4 accent-brand-primary"
                />
                <span className="text-xs font-medium text-ink-primary">
                  Courier / Delivery Eligible
                </span>
              </label>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-background px-3.5 py-2.5">
                <label className="inline-flex cursor-pointer items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={hasWarranty}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setHasWarranty(checked);
                      if (!checked) setWarrantyDays('');
                    }}
                    className="h-4 w-4 accent-brand-primary"
                  />
                  <span className="text-xs font-medium text-ink-primary">Has Warranty</span>
                </label>

                {hasWarranty && (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={1}
                      max={3650}
                      required
                      placeholder="180"
                      value={warrantyDays}
                      onChange={(e) => setWarrantyDays(e.target.value)}
                      aria-label="Warranty days"
                      className="min-h-[32px] w-20 rounded border border-border bg-surface px-2 text-xs focus:border-brand-primary focus:outline-none"
                    />
                    <span className="text-xs text-ink-secondary">days</span>
                  </div>
                )}
              </div>

              {isAdmin && (
                <label className="flex items-center gap-2.5 rounded-lg border border-border bg-background px-3.5 py-2.5">
                  <input
                    type="checkbox"
                    checked={isFeatured}
                    onChange={(e) => setIsFeatured(e.target.checked)}
                    className="h-4 w-4 accent-brand-primary"
                  />
                  <span className="text-xs font-medium text-ink-primary">
                    Feature on Homepage
                  </span>
                </label>
              )}
            </div>

            <div className="mt-5 flex flex-col gap-2.5 border-t border-border pt-4">
              <button
                type="submit"
                disabled={!canPrimarySave}
                className="min-h-[42px] w-full rounded-lg bg-brand-primary px-5 text-sm font-semibold text-white shadow-sm hover:bg-brand-secondary disabled:cursor-not-allowed disabled:opacity-50"
              >
                {uploading
                  ? 'Uploading image...'
                  : saving
                  ? 'Saving...'
                  : isAdmin
                  ? mode === 'admin_create'
                    ? 'Publish Official Product'
                    : 'Save Changes'
                  : initialProduct?.status === 'approved'
                  ? 'Submit Revision for Re-Approval'
                  : 'Submit for Admin Approval'}
              </button>

              {!isAdmin && (
                <button
                  type="button"
                  disabled={!canSaveDraft}
                  onClick={() => void submitForm('draft')}
                  className="min-h-[40px] w-full rounded-lg border border-border bg-surface-warm px-4 text-sm font-medium text-ink-primary hover:border-brand-primary disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Save Draft
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  if (isDirty) {
                    setPendingNavTarget('__back__');
                    setShowExitPopup(true);
                  } else {
                    router.back();
                  }
                }}
                className="min-h-[40px] w-full rounded-lg border border-border bg-background px-4 text-sm font-medium text-ink-secondary hover:bg-surface-warm"
              >
                Back
              </button>
            </div>
          </section>
        </div>
      </div>
    </form>
  );
}
