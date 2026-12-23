'use client';

import { Globe, Truck } from 'lucide-react';
import { ScrollableSelect } from '../ScrollableSelect';
import { UploadedImage } from './ProductFormDraftModals';
import { ProductFormImagesCard } from './ProductFormImagesCard';
import {
  ProductFormStockSection,
  StockOptionType,
  StockVariantDraft,
} from './ProductFormStockSection';

export function ProductFormSidebarCards(props: {
  mode: 'admin_create' | 'admin_edit';
  isAdmin: boolean;
  initialProduct?: any;
  listingType: 'sell' | 'donate';
  price: string;
  setPrice: (v: string) => void;
  priceOnRequest: boolean;
  setPriceOnRequest: (v: boolean) => void;
  discountType: 'percent' | 'fixed';
  setDiscountType: (v: 'percent' | 'fixed') => void;
  discountValue: string;
  setDiscountValue: (v: string) => void;
  availability: string;
  setAvailability: (v: string) => void;
  inventoryQuantity: string;
  setInventoryQuantity: (v: string) => void;
  stockOptionType: StockOptionType;
  setStockOptionType: (v: StockOptionType) => void;
  stockVariants: StockVariantDraft[];
  setStockVariants: React.Dispatch<React.SetStateAction<StockVariantDraft[]>>;
  images: UploadedImage[];
  setImages: React.Dispatch<React.SetStateAction<UploadedImage[]>>;
  uploading: boolean;
  draggedImgIdx: number | null;
  setDraggedImgIdx: (v: number | null) => void;
  dragOverImgIdx: number | null;
  setDragOverImgIdx: (v: number | null) => void;
  userTouchedRef: React.MutableRefObject<boolean>;
  unsavedImageKeysRef: React.MutableRefObject<Set<string>>;
  uploadImageFiles: (fileList: FileList | null) => Promise<void>;
  handleImageUpload: (e: React.ChangeEvent<HTMLInputElement>) => Promise<void>;
  deliveryAvailable: boolean;
  setDeliveryAvailable: (v: boolean) => void;
  hasWarranty: boolean;
  setHasWarranty: (v: boolean) => void;
  warrantyDays: string;
  setWarrantyDays: (v: string) => void;
  isFeatured: boolean;
  setIsFeatured: (v: boolean) => void;
  saving: boolean;
  canPrimarySave: boolean;
  canSaveDraft: boolean;
  onSaveDraft: () => void;
  onBack: () => void;
}) {
  const {
    mode,
    isAdmin,
    initialProduct,
    listingType,
    price,
    setPrice,
    priceOnRequest,
    setPriceOnRequest,
    discountType,
    setDiscountType,
    discountValue,
    setDiscountValue,
    availability,
    setAvailability,
    inventoryQuantity,
    setInventoryQuantity,
    stockOptionType,
    setStockOptionType,
    stockVariants,
    setStockVariants,
    images,
    setImages,
    uploading,
    draggedImgIdx,
    setDraggedImgIdx,
    dragOverImgIdx,
    setDragOverImgIdx,
    userTouchedRef,
    unsavedImageKeysRef,
    uploadImageFiles,
    handleImageUpload,
    deliveryAvailable,
    setDeliveryAvailable,
    hasWarranty,
    setHasWarranty,
    warrantyDays,
    setWarrantyDays,
    isFeatured,
    setIsFeatured,
    saving,
    canPrimarySave,
    canSaveDraft,
    onSaveDraft,
    onBack,
  } = props;

  return (
    <div className="space-y-6 xl:col-span-4">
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

          {mode === 'admin_edit' && (
            <div>
              <label htmlFor="prod-avail" className="block text-xs font-semibold text-ink-primary">
                Availability
              </label>
              <ScrollableSelect
                id="prod-avail"
                value={availability === 'out_of_stock' ? 'out_of_stock' : 'in_stock'}
                onValueChange={setAvailability}
                className="mt-1.5"
                buttonClassName="min-h-[42px] bg-background"
                options={[
                  { value: 'in_stock', label: 'In Stock' },
                  { value: 'out_of_stock', label: 'Out of Stock' },
                ]}
              />
            </div>
          )}

          <ProductFormStockSection
            stockOptionType={stockOptionType}
            setStockOptionType={setStockOptionType}
            stockVariants={stockVariants}
            setStockVariants={setStockVariants}
            inventoryQuantity={inventoryQuantity}
            setInventoryQuantity={setInventoryQuantity}
          />
        </div>
      </section>

      <ProductFormImagesCard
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
      />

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
            <span className="text-xs font-medium text-ink-primary">Courier / Delivery Eligible</span>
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
              <span className="text-xs font-medium text-ink-primary">Feature on Homepage</span>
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
              onClick={onSaveDraft}
              className="min-h-[40px] w-full rounded-lg border border-border bg-surface-warm px-4 text-sm font-medium text-ink-primary hover:border-brand-primary disabled:cursor-not-allowed disabled:opacity-50"
            >
              Save Draft
            </button>
          )}

          <button
            type="button"
            onClick={onBack}
            className="min-h-[40px] w-full rounded-lg border border-border bg-background px-4 text-sm font-medium text-ink-secondary hover:bg-surface-warm"
          >
            Back
          </button>
        </div>
      </section>
    </div>
  );
}
