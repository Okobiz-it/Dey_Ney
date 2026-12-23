import { portalFetch } from '@/lib/api';
import { UploadedImage } from './ProductFormDraftModals';
import { StockOptionType, StockVariantDraft } from './ProductFormStockSection';

export interface ProductDraftData {
  title: string;
  titleBn: string;
  shortDescription: string;
  description: string;
  categoryId: string;
  subcategoryId: string;
  childCategoryId: string;
  brandId: string;
  modelId: string;
  price: string;
  priceOnRequest: boolean;
  discountType: 'percent' | 'fixed';
  discountValue: string;
  availability: string;
  inventoryQuantity: string;
  stockOptionType: StockOptionType;
  stockVariants: StockVariantDraft[];
  locationDivision: string;
  locationDistrict: string;
  streetAddress: string;
  condition: 'new' | 'like_new' | 'good' | 'fair' | 'used';
  listingType: 'sell' | 'donate';
  deliveryAvailable: boolean;
  hasWarranty: boolean;
  warrantyDays: string;
  isFeatured: boolean;
  keywordsText: string;
  seoTitle: string;
  seoDescription: string;
  specs: { key: string; value: string }[];
  images: UploadedImage[];
}

export function saveDraftToStorage(key: string, data: ProductDraftData): void {
  try {
    window.localStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), data }));
  } catch {
    // Ignore storage quota errors
  }
}

export function readDraftFromStorage(key: string): { savedAt: number; data: any } | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.data ? parsed : null;
  } catch {
    return null;
  }
}

export function removeDraftFromStorage(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage errors
  }
}

export function buildProductPayload(
  data: ProductDraftData,
  isAdmin: boolean,
  submitAction: 'draft' | 'review' | 'publish'
) {
  const specRecord: Record<string, string> = {};
  for (const row of data.specs) {
    if (row.key.trim() && row.value.trim()) {
      specRecord[row.key.trim()] = row.value.trim();
    }
  }

  const effectiveListingType: 'sell' | 'donate' =
    data.listingType === 'donate' ||
    (!data.priceOnRequest && data.price !== '' && Number(data.price) === 0)
      ? 'donate'
      : 'sell';

  return {
    title: data.title,
    titleBn: data.titleBn || undefined,
    shortDescription: data.shortDescription.trim(),
    description: data.description,
    categoryId: data.categoryId,
    subcategoryId:
      data.modelId && data.modelId !== '__others__'
        ? data.modelId
        : data.brandId && data.brandId !== '__others__'
        ? data.brandId
        : data.childCategoryId && data.childCategoryId !== '__others__'
        ? data.childCategoryId
        : data.subcategoryId && data.subcategoryId !== '__others__'
        ? data.subcategoryId
        : null,
    condition: data.condition,
    listingType: effectiveListingType,
    priceType:
      effectiveListingType === 'donate' ? 'fixed' : data.priceOnRequest ? 'on_request' : 'fixed',
    price:
      effectiveListingType === 'donate' ? 0 : data.priceOnRequest ? null : Number(data.price),
    discountType: effectiveListingType === 'donate' ? 'percent' : data.discountType,
    discountValue:
      effectiveListingType === 'donate' || data.priceOnRequest || !data.discountValue
        ? 0
        : Math.max(0, Number(data.discountValue)),
    discountPercent:
      effectiveListingType === 'donate' || data.priceOnRequest || !data.discountValue
        ? 0
        : data.discountType === 'percent'
        ? Math.min(99, Math.max(0, Number(data.discountValue)))
        : Number(data.price) > 0
        ? Math.min(99, Math.round((Math.max(0, Number(data.discountValue)) / Number(data.price)) * 100))
        : 0,
    availability: data.availability === 'out_of_stock' ? 'out_of_stock' : 'in_stock',
    stockOptionType: data.stockOptionType || 'simple',
    stockVariants:
      data.stockOptionType && data.stockOptionType !== 'simple'
        ? data.stockVariants
            .filter((v) => v.label.trim().length > 0 && v.quantity !== '')
            .map((v) => ({
              ...(v._id ? { _id: v._id } : {}),
              label: v.label.trim(),
              ...(v.color.trim() ? { color: v.color.trim() } : {}),
              quantity: Math.max(0, Math.round(Number(v.quantity) || 0)),
            }))
        : [],
    inventoryQuantity:
      data.stockOptionType && data.stockOptionType !== 'simple'
        ? data.stockVariants.reduce((sum, v) => sum + Math.max(0, Math.round(Number(v.quantity) || 0)), 0)
        : data.inventoryQuantity !== ''
        ? Math.max(0, Math.round(Number(data.inventoryQuantity) || 0))
        : 0,
    locationDivision: data.locationDivision,
    locationDistrict: data.locationDistrict,
    streetAddress: data.streetAddress || undefined,
    deliveryAvailable: data.deliveryAvailable,
    hasWarranty: data.hasWarranty,
    warrantyDays:
      data.hasWarranty && data.warrantyDays
        ? Math.max(1, Math.round(Number(data.warrantyDays)))
        : null,
    searchKeywords: data.keywordsText
      .split(',')
      .map((k: string) => k.trim())
      .filter(Boolean),
    seoTitle: data.seoTitle || undefined,
    seoDescription: data.seoDescription || undefined,
    specifications: specRecord,
    images: data.images,
    ...(isAdmin
      ? { publishNow: submitAction === 'publish', isFeatured: data.isFeatured }
      : { submitForReview: submitAction === 'review' }),
  };
}

export async function uploadProductImages(
  fileList: FileList,
  currentCount: number
): Promise<{ key: string; url: string; variants?: any }[]> {
  const formData = new FormData();
  const remaining = Math.max(1, 5 - currentCount);
  Array.from(fileList)
    .slice(0, remaining)
    .forEach((f) => formData.append('images', f));
  const res = await portalFetch<{ key: string; url: string; variants?: any }[]>(
    '/uploads/images',
    { method: 'POST', body: formData }
  );
  return res.data;
}

export async function saveProductByMode(
  mode: 'admin_create' | 'admin_edit',
  payload: Record<string, unknown>,
  productId?: string
): Promise<{ message: string; defaultRedirect?: string }> {
  if (mode === 'admin_create') {
    await portalFetch('/products/admin', { method: 'POST', body: JSON.stringify(payload) });
    return { message: 'Product published.', defaultRedirect: '/admin/products' };
  }
  await portalFetch(`/products/admin/${productId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return { message: 'Product updated successfully.' };
}
