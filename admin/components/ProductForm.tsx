'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { getDivisionForDistrict, portalFetch } from '@/lib/api';
import {
  CategoryOption,
  ProductFormDraftModals,
  ProductFormProps,
  UploadedImage,
} from './product-form/ProductFormDraftModals';
import { ProductFormMainSections } from './product-form/ProductFormMainSections';
import { ProductFormSidebarCards } from './product-form/ProductFormSidebarCards';
import {
  isStockVariantRowComplete,
  StockOptionType,
  StockVariantDraft,
} from './product-form/ProductFormStockSection';
import {
  buildProductPayload,
  ProductDraftData,
  readDraftFromStorage,
  removeDraftFromStorage,
  saveDraftToStorage,
  saveProductByMode,
  uploadProductImages,
} from './product-form/productFormHelpers';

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
  const [brandId, setBrandId] = useState('');
  const [modelId, setModelId] = useState('');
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
  const [availability, setAvailability] = useState(
    initialProduct?.availability === 'out_of_stock' ? 'out_of_stock' : 'in_stock'
  );
  const [inventoryQuantity, setInventoryQuantity] = useState(
    initialProduct?.inventoryQuantity !== null && initialProduct?.inventoryQuantity !== undefined
      ? String(initialProduct.inventoryQuantity)
      : ''
  );
  const [stockOptionType, setStockOptionType] = useState<StockOptionType>(
    (initialProduct?.stockOptionType as StockOptionType) || 'simple'
  );
  const [stockVariants, setStockVariants] = useState<StockVariantDraft[]>(() => {
    const raw = initialProduct?.stockVariants;
    if (Array.isArray(raw) && raw.length > 0) {
      return raw.map((v: any) => ({
        _id: v._id ? String(v._id) : undefined,
        label: String(v.label || ''),
        color: String(v.color || ''),
        quantity: v.quantity !== undefined && v.quantity !== null ? String(v.quantity) : '',
      }));
    }
    return [{ label: '', color: '', quantity: '' }];
  });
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
      return Object.entries(raw).map(([key, value]) => ({ key, value: String(value) }));
    }
    return [];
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

  const currentDraftData: ProductDraftData = useMemo(
    () => ({
      title, titleBn, shortDescription, description, categoryId, subcategoryId, childCategoryId, brandId, modelId,
      price, priceOnRequest, discountType, discountValue, availability, inventoryQuantity,
      stockOptionType, stockVariants,
      locationDivision, locationDistrict, streetAddress, condition, listingType,
      deliveryAvailable, hasWarranty, warrantyDays, isFeatured, keywordsText,
      seoTitle, seoDescription, specs, images,
    }),
    [
      title, titleBn, shortDescription, description, categoryId, subcategoryId, childCategoryId, brandId, modelId,
      price, priceOnRequest, discountType, discountValue, availability, inventoryQuantity,
      stockOptionType, stockVariants,
      locationDivision, locationDistrict, streetAddress, condition, listingType,
      deliveryAvailable, hasWarranty, warrantyDays, isFeatured, keywordsText,
      seoTitle, seoDescription, specs, images,
    ]
  );

  const currentDraftJson = useMemo(() => JSON.stringify(currentDraftData), [currentDraftData]);
  const isDirty =
    readyForDirty &&
    baselineJsonRef.current !== null &&
    currentDraftJson !== baselineJsonRef.current;

  const hasValidStock =
    stockOptionType === 'simple'
      ? inventoryQuantity !== '' && Number(inventoryQuantity) >= 0
      : stockVariants.length > 0 &&
        stockVariants.every((v) => isStockVariantRowComplete(v, stockOptionType));
  const hasValidSpecs = specs.every(
    (s) => s.key.trim().length > 0 && s.value.trim().length > 0
  );
  const isCreateMode = mode === 'admin_create';
  const hasRequiredFields =
    title.trim().length >= 3 &&
    description.trim().length >= 20 &&
    Boolean(categoryId) &&
    Boolean(locationDivision) &&
    Boolean(locationDistrict) &&
    hasValidStock &&
    hasValidSpecs &&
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
    const parsed = readDraftFromStorage(draftStorageKey);
    if (parsed) setRestorableDraft(parsed);
  }, [draftStorageKey]);

  useEffect(() => {
    if (!isDirty) return;
    const timer = setTimeout(() => {
      saveDraftToStorage(draftStorageKey, currentDraftData);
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
    removeDraftFromStorage(draftStorageKey);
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
    if (typeof d.brandId === 'string') setBrandId(d.brandId);
    if (typeof d.modelId === 'string') setModelId(d.modelId);
    if (typeof d.price === 'string') setPrice(d.price);
    if (typeof d.priceOnRequest === 'boolean') setPriceOnRequest(d.priceOnRequest);
    if (d.discountType === 'fixed' || d.discountType === 'percent') setDiscountType(d.discountType);
    if (typeof d.discountValue === 'string') setDiscountValue(d.discountValue);
    if (typeof d.availability === 'string') setAvailability(d.availability === 'out_of_stock' ? 'out_of_stock' : 'in_stock');
    if (typeof d.inventoryQuantity === 'string') setInventoryQuantity(d.inventoryQuantity);
    if (typeof d.stockOptionType === 'string') setStockOptionType(d.stockOptionType as StockOptionType);
    if (Array.isArray(d.stockVariants)) setStockVariants(d.stockVariants);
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
  const brandCats = allCats.filter((c) => String(c.parentId) === String(childCategoryId));
  const modelCats = allCats.filter((c) => String(c.parentId) === String(brandId));

  useEffect(() => {
    const rawSubId = initialProduct?.subcategoryId?._id || initialProduct?.subcategoryId;
    if (!rawSubId || allCats.length === 0) return;
    const byId = new Map(allCats.map((c) => [String(c._id), c]));
    const chain: CategoryOption[] = [];
    let cur = byId.get(String(rawSubId));
    const seen = new Set<string>();
    while (cur && !seen.has(String(cur._id)) && chain.length < 6) {
      seen.add(String(cur._id));
      chain.unshift(cur);
      cur = cur.parentId ? byId.get(String(cur.parentId)) : undefined;
    }
    if (chain.length >= 2) {
      setSubcategoryId(String(chain[1]._id));
      setChildCategoryId(chain[2] ? String(chain[2]._id) : '');
      setBrandId(chain[3] ? String(chain[3]._id) : '');
      setModelId(chain[4] ? String(chain[4]._id) : '');
    }
  }, [initialProduct, allCats]);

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
      const uploaded = await uploadProductImages(fileList, images.length);
      setImages((prev) => {
        const hasMain = prev.some((i) => i.isMain);
        const added = uploaded.map((u, idx) => {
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
        return [...prev, ...added].slice(0, 5);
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
    const payload = buildProductPayload(currentDraftData, isAdmin, submitAction);

    try {
      const result = await saveProductByMode(mode, payload, initialProduct?._id);
      unsavedImageKeysRef.current.clear();
      clearLocalDraft();
      userTouchedRef.current = false;
      baselineJsonRef.current = currentDraftJson;
      if (result.defaultRedirect) {
        router.push(redirectAfter && redirectAfter !== '__back__' ? redirectAfter : result.defaultRedirect);
      } else if (redirectAfter === '__back__') {
        router.back();
      } else if (redirectAfter) {
        router.push(redirectAfter);
      } else {
        setSuccessMsg(result.message);
      }
      setShowExitPopup(false);
    } catch (err) {
      setErrorMsg((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const navigatePendingTarget = () => {
    const target = pendingNavTarget;
    setPendingNavTarget(null);
    if (target === '__back__') router.back();
    else if (target) router.push(target);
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
      <ProductFormDraftModals
        showExitPopup={showExitPopup}
        restorableDraft={restorableDraft}
        initialProduct={initialProduct}
        errorMsg={errorMsg}
        successMsg={successMsg}
        saving={saving}
        uploading={uploading}
        onCloseExit={() => {
          setShowExitPopup(false);
          setPendingNavTarget(null);
        }}
        onDiscardExit={() => {
          clearLocalDraft();
          userTouchedRef.current = false;
          baselineJsonRef.current = currentDraftJson;
          setShowExitPopup(false);
          navigatePendingTarget();
        }}
        onSaveDraftAndExit={() => {
          saveDraftToStorage(draftStorageKey, currentDraftData);
          userTouchedRef.current = false;
          baselineJsonRef.current = currentDraftJson;
          setShowExitPopup(false);
          navigatePendingTarget();
        }}
        onClearLocalDraft={clearLocalDraft}
        onApplyRestoredDraft={applyRestoredDraft}
      />

      <div className="grid gap-6 xl:grid-cols-12">
        <ProductFormMainSections
          initialProduct={initialProduct}
          title={title}
          setTitle={setTitle}
          titleBn={titleBn}
          setTitleBn={setTitleBn}
          shortDescription={shortDescription}
          setShortDescription={setShortDescription}
          description={description}
          setDescription={setDescription}
          allCats={allCats}
          parentCats={parentCats}
          subCats={subCats}
          childCats={childCats}
          brandCats={brandCats}
          modelCats={modelCats}
          categoryId={categoryId}
          setCategoryId={setCategoryId}
          subcategoryId={subcategoryId}
          setSubcategoryId={setSubcategoryId}
          childCategoryId={childCategoryId}
          setChildCategoryId={setChildCategoryId}
          brandId={brandId}
          setBrandId={setBrandId}
          modelId={modelId}
          setModelId={setModelId}
          locationDivision={locationDivision}
          setLocationDivision={setLocationDivision}
          locationDistrict={locationDistrict}
          setLocationDistrict={setLocationDistrict}
          streetAddress={streetAddress}
          setStreetAddress={setStreetAddress}
          condition={condition}
          setCondition={setCondition}
          listingType={listingType}
          setListingType={setListingType}
          setPrice={setPrice}
          setDiscountValue={setDiscountValue}
          specs={specs}
          setSpecs={setSpecs}
          keywordsText={keywordsText}
          setKeywordsText={setKeywordsText}
          seoTitle={seoTitle}
          setSeoTitle={setSeoTitle}
          seoDescription={seoDescription}
          setSeoDescription={setSeoDescription}
        />

        <ProductFormSidebarCards
          mode={mode}
          isAdmin={isAdmin}
          initialProduct={initialProduct}
          listingType={listingType}
          price={price}
          setPrice={setPrice}
          priceOnRequest={priceOnRequest}
          setPriceOnRequest={setPriceOnRequest}
          discountType={discountType}
          setDiscountType={setDiscountType}
          discountValue={discountValue}
          setDiscountValue={setDiscountValue}
          availability={availability}
          setAvailability={setAvailability}
          inventoryQuantity={inventoryQuantity}
          setInventoryQuantity={setInventoryQuantity}
          stockOptionType={stockOptionType}
          setStockOptionType={setStockOptionType}
          stockVariants={stockVariants}
          setStockVariants={setStockVariants}
          images={images}
          setImages={setImages}
          uploading={uploading}
          draggedImgIdx={draggedImgIdx}
          setDraggedImgIdx={setDraggedImgIdx}
          dragOverImgIdx={dragOverImgIdx}
          setDragOverImgIdx={setDragOverImgIdx}
          userTouchedRef={userTouchedRef}
          unsavedImageKeysRef={unsavedImageKeysRef}
          uploadImageFiles={uploadImageFiles}
          handleImageUpload={handleImageUpload}
          deliveryAvailable={deliveryAvailable}
          setDeliveryAvailable={setDeliveryAvailable}
          hasWarranty={hasWarranty}
          setHasWarranty={setHasWarranty}
          warrantyDays={warrantyDays}
          setWarrantyDays={setWarrantyDays}
          isFeatured={isFeatured}
          setIsFeatured={setIsFeatured}
          saving={saving}
          canPrimarySave={canPrimarySave}
          canSaveDraft={canSaveDraft}
          onSaveDraft={() => void submitForm('draft')}
          onBack={() => {
            if (isDirty) {
              setPendingNavTarget('__back__');
              setShowExitPopup(true);
            } else {
              router.back();
            }
          }}
        />
      </div>
    </form>
  );
}
