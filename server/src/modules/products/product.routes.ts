import { Router } from 'express';
import { z } from 'zod';
import { Types } from 'mongoose';
import { ProductModel } from '../../database/models/Product';
import { CategoryModel } from '../../database/models/Category';
import { VendorProfileModel } from '../../database/models/VendorProfile';
import { ProductModerationLogModel } from '../../database/models/ModerationLog';
import { InventoryLogModel } from '../../database/models/InventoryLog';
import { NotificationModel } from '../../database/models/Notification';
import { UserModel } from '../../database/models/User';
import { PromotionModel } from '../../database/models/Promotion';
import { SellerContactModel } from '../../database/models/SellerContact';
import { asyncHandler, validateBody } from '../../middleware/errorMiddleware';
import {
  AuthenticatedRequest,
  isAdminRole,
  requireActiveVendor,
  requireAuth,
  requireRole,
} from '../../middleware/authMiddleware';
import { resolveAnonymousVisitor } from '../../middleware/visitorMiddleware';
import { AppError, parsePagination, sendSuccess } from '../../utils/apiResponse';
import { escapeRegex, isValidBdPhone, normalizeBdPhone, sanitizePlainText, slugify } from '../../utils/sanitize';
import { recordAuditLog } from '../../services/auditService';
import { deleteProductImages, deleteStoredImage } from '../uploads/storageAdapter';
import { rankCatalogProductsWithRecommendations } from '../recommendations/recommendation.service';
import { BD_DIVISIONS, BD_DIVISION_NAMES, getDivisionForDistrict } from '../../utils/bdLocations';

function activePublicFilter(): Record<string, unknown> {
  return {
    status: 'approved',
    $or: [{ expiresAt: null }, { expiresAt: { $exists: false } }, { expiresAt: { $gt: new Date() } }],
  };
}

const router = Router();

const productImageSchema = z.object({
  url: z.string().min(1).max(500),
  key: z.string().max(300).optional(),
  alt: z.string().max(200).optional(),
  isMain: z.boolean().default(false),
  variants: z
    .object({
      thumb: z.string().optional(),
      medium: z.string().optional(),
    })
    .optional(),
});

const productBaseSchema = z.object({
  title: z.string().min(3).max(200),
  titleBn: z.string().max(220).optional(),
  shortDescription: z.string().min(10).max(400),
  description: z.string().min(20).max(10000),
  categoryId: z.string().min(1),
  subcategoryId: z.string().nullable().optional(),
  priceType: z.enum(['fixed', 'starting', 'on_request']).default('fixed'),
  price: z.number().min(0).nullable().optional(),
  discountType: z.enum(['percent', 'fixed']).default('percent'),
  discountValue: z.number().min(0).nullable().optional(),
  discountPercent: z.number().min(0).max(99).nullable().optional(),
  specifications: z.record(z.string().max(80), z.string().max(300)).optional(),
  images: z.array(productImageSchema).max(8).default([]),
  availability: z.enum(['in_stock', 'out_of_stock', 'made_to_order', 'discontinued']).default('in_stock'),
  inventoryQuantity: z.number().int().min(0).nullable().optional(),
  lowStockThreshold: z.number().int().min(0).default(5),
  searchKeywords: z.array(z.string().max(60)).max(20).default([]),
  seoTitle: z.string().max(160).optional(),
  seoDescription: z.string().max(320).optional(),
  deliveryAvailable: z.boolean().default(true),
  hasWarranty: z.boolean().default(false),
  warrantyDays: z.number().int().min(1).max(3650).nullable().optional(),
  locationDivision: z.string().max(80).optional(),
  locationDistrict: z.string().max(80).optional(),
  streetAddress: z.string().max(300).optional(),
  condition: z.enum(['new', 'like_new', 'good', 'fair', 'used']).default('new'),
  listingType: z.enum(['sell', 'deal', 'donate']).default('sell'),
  submitForReview: z.boolean().optional(),
  publishNow: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  isPromoted: z.boolean().optional(),
});

const publicSubmitSchema = z.object({
  sellerName: z.string().min(2).max(120),
  sellerMobile: z.string().refine(isValidBdPhone, 'Please enter a valid Bangladeshi mobile number'),
  sellerEmail: z.string().email().max(140).optional().or(z.literal('')),
  sellerWhatsapp: z.string().min(6).max(40),
  sellerMessenger: z.string().max(200).optional().or(z.literal('')),
  title: z.string().min(3).max(200),
  titleBn: z.string().max(220).optional(),
  categoryId: z.string().min(1),
  subcategoryId: z.string().nullable().optional(),
  condition: z.enum(['new', 'like_new', 'good', 'fair', 'used']).default('good'),
  listingType: z.enum(['sell', 'deal', 'donate']).default('sell'),
  priceType: z.enum(['fixed', 'starting', 'on_request']).default('fixed'),
  price: z.number().min(0).nullable().optional(),
  discountType: z.enum(['percent', 'fixed']).default('percent'),
  discountValue: z.number().min(0).nullable().optional(),
  discountPercent: z.number().min(0).max(99).nullable().optional(),
  availability: z.enum(['in_stock', 'out_of_stock', 'made_to_order', 'discontinued']).default('in_stock'),
  inventoryQuantity: z.number().int().min(0).nullable().optional(),
  specifications: z.record(z.string().max(80), z.string().max(300)).optional(),
  searchKeywords: z.array(z.string().max(60)).max(20).optional(),
  shortDescription: z.string().max(400).optional(),
  description: z.string().min(10).max(10000),
  images: z.array(productImageSchema).min(1, 'At least one product photo is required').max(3, 'Maximum 3 photos allowed'),
  deliveryAvailable: z.boolean().default(true),
  hasWarranty: z.boolean().default(false),
  warrantyDays: z.number().int().min(1).max(3650).nullable().optional(),
  locationDivision: z.string().min(2).max(80).optional(),
  locationDistrict: z.string().min(2).max(80).default('Dhaka'),
  streetAddress: z.string().max(300).optional(),
});

async function generateUniqueProductSlug(title: string, excludeId?: string): Promise<string> {
  const base = slugify(title);
  let slug = base;
  let count = 1;
  while (true) {
    const existing = await ProductModel.findOne({ slug }).select('_id').lean();
    if (!existing || (excludeId && String(existing._id) === excludeId)) {
      return slug;
    }
    slug = `${base}-${count++}`;
  }
}

function sanitizeSpecs(specs?: Record<string, string>): Record<string, string> {
  if (!specs) return {};
  const result: Record<string, string> = {};
  for (const [k, v] of Object.entries(specs)) {
    const key = sanitizePlainText(k, 80);
    const val = sanitizePlainText(v, 300);
    if (key && val) result[key] = val;
  }
  return result;
}

// ==========================================
// PUBLIC MARKETPLACE DISCOVERY ENDPOINTS
// ==========================================

router.get(
  '/homepage',
  asyncHandler(async (_req, res) => {
    const baseFilter = activePublicFilter();
    const now = new Date();

    const [
      featuredProducts,
      latestProducts,
      greatDealsProducts,
      popularProducts,
      categories,
      popularVendors,
      promotions,
    ] = await Promise.all([
      ProductModel.find({ ...baseFilter, isFeatured: true })
        .populate('categoryId', 'name nameBn slug')
        .populate('vendorId', 'businessName slug district')
        .sort({ publishedAt: -1 })
        .limit(8)
        .lean(),
      ProductModel.find(baseFilter)
        .populate('categoryId', 'name nameBn slug')
        .populate('vendorId', 'businessName slug district')
        .sort({ publishedAt: -1, createdAt: -1 })
        .limit(8)
        .lean(),
      ProductModel.find({
        ...baseFilter,
        listingType: { $ne: 'donate' },
        $and: [
          ...(Array.isArray(baseFilter.$and) ? baseFilter.$and : []),
          {
            $or: [
              { discountPercent: { $gt: 0 } },
              { discountValue: { $gt: 0 } },
            ],
          },
        ],
      })
        .populate('categoryId', 'name nameBn slug')
        .populate('vendorId', 'businessName slug district')
        .sort({ discountPercent: -1, discountValue: -1, publishedAt: -1 })
        .limit(8)
        .lean(),
      ProductModel.find(baseFilter)
        .populate('categoryId', 'name nameBn slug')
        .populate('vendorId', 'businessName slug district')
        .sort({ popularityScore: -1, viewCount: -1 })
        .limit(8)
        .lean(),
      CategoryModel.find({ isActive: true, parentId: null })
        .sort({ isFeatured: -1, displayOrder: 1 })
        .limit(12)
        .lean(),
      VendorProfileModel.find({ status: 'active' })
        .select('businessName slug district area logoUrl isPopular approvedProductCount')
        .sort({ isPopular: -1, approvedProductCount: -1 })
        .limit(8)
        .lean(),
      PromotionModel.find({
        isActive: true,
        $or: [{ startsAt: null }, { startsAt: { $lte: now } }],
      })
        .sort({ displayOrder: 1 })
        .limit(6)
        .lean(),
    ]);

    return sendSuccess(
      res,
      {
        featuredProducts,
        latestProducts,
        greatDealsProducts,
        popularProducts,
        categories,
        popularVendors,
        promotions,
      },
      'Homepage data retrieved'
    );
  })
);

router.get(
  '/locations',
  asyncHandler(async (_req, res) => {
    const basePublic = activePublicFilter();
    const [grouped, total] = await Promise.all([
      ProductModel.aggregate([
        { $match: { ...basePublic, locationDistrict: { $exists: true, $ne: '' } } },
        {
          $group: {
            _id: {
              division: '$locationDivision',
              district: '$locationDistrict',
            },
            count: { $sum: 1 },
          },
        },
        { $sort: { '_id.district': 1 } },
      ]),
      ProductModel.countDocuments(basePublic),
    ]);

    const districtCounts = new Map<string, number>();
    const divisionMap = new Map<string, Map<string, number>>();
    for (const div of BD_DIVISION_NAMES) {
      divisionMap.set(div, new Map());
    }

    for (const g of grouped) {
      const dist = String(g._id?.district || '').trim();
      if (!dist) continue;
      const count = Number(g.count);
      districtCounts.set(dist, (districtCounts.get(dist) || 0) + count);
      const div = String(g._id?.division || '').trim() || getDivisionForDistrict(dist);
      if (!divisionMap.has(div)) divisionMap.set(div, new Map());
      const distMap = divisionMap.get(div)!;
      distMap.set(dist, (distMap.get(dist) || 0) + count);
    }

    const divisions = BD_DIVISION_NAMES.map((divName) => {
      const distMap = divisionMap.get(divName) || new Map<string, number>();
      const allDistricts = Array.from(new Set([...(BD_DIVISIONS[divName] || []), ...distMap.keys()]));
      const districts = allDistricts.map((d) => ({
        district: d,
        count: distMap.get(d) || 0,
      }));
      const divCount = districts.reduce((sum, d) => sum + d.count, 0);
      return {
        division: divName,
        count: divCount,
        districts,
      };
    });

    const locations = Array.from(districtCounts.entries())
      .map(([district, count]) => ({ district, count }))
      .sort((a, b) => a.district.localeCompare(b.district));

    return sendSuccess(res, { total, divisions, locations }, 'Available locations retrieved');
  })
);

router.get(
  '/suggestions',
  asyncHandler(async (req, res) => {
    const q = typeof req.query.q === 'string' ? sanitizePlainText(req.query.q, 100) : '';
    if (q.length < 2) {
      return sendSuccess(res, { products: [], categories: [] }, 'Suggestions');
    }
    const rx = new RegExp(escapeRegex(q), 'i');

    const [products, categories] = await Promise.all([
      ProductModel.find({
        ...activePublicFilter(),
        $and: [{ $or: [{ title: rx }, { titleBn: rx }, { searchKeywords: rx }] }],
      })
        .select('title slug price priceType images')
        .sort({ popularityScore: -1 })
        .limit(6)
        .lean(),
      CategoryModel.find({ isActive: true, $or: [{ name: rx }, { nameBn: rx }] })
        .select('name nameBn slug')
        .limit(4)
        .lean(),
    ]);

    return sendSuccess(res, { products, categories }, 'Suggestions retrieved');
  })
);

router.get(
  '/public',
  resolveAnonymousVisitor,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>, 20, 60);
    const filter: Record<string, unknown> = activePublicFilter();

    const q = typeof req.query.q === 'string' ? sanitizePlainText(req.query.q, 150) : '';
    const categoryParam = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const vendorParam = typeof req.query.vendor === 'string' ? req.query.vendor.trim() : '';
    const availability = typeof req.query.availability === 'string' ? req.query.availability.trim() : '';
    const division = typeof req.query.division === 'string' ? sanitizePlainText(req.query.division, 80) : '';
    const district = typeof req.query.district === 'string' ? sanitizePlainText(req.query.district, 80) : '';
    const priceType = typeof req.query.priceType === 'string' ? req.query.priceType.trim() : '';
    const ownershipType = typeof req.query.ownershipType === 'string' ? req.query.ownershipType.trim() : '';
    const condition = typeof req.query.condition === 'string' ? req.query.condition.trim() : '';
    const listingType = typeof req.query.listingType === 'string' ? req.query.listingType.trim() : '';
    const deliveryAvailable = req.query.deliveryAvailable === 'true';
    const minPrice = req.query.minPrice !== undefined && req.query.minPrice !== '' ? Number(req.query.minPrice) : null;
    const maxPrice = req.query.maxPrice !== undefined && req.query.maxPrice !== '' ? Number(req.query.maxPrice) : null;
    const sortParam =
      typeof req.query.sort === 'string' && req.query.sort.trim()
        ? req.query.sort.trim()
        : listingType === 'deal'
        ? 'discount'
        : 'popularity';

    if (categoryParam) {
      let cat = null;
      if (Types.ObjectId.isValid(categoryParam)) {
        cat = await CategoryModel.findById(categoryParam).select('_id').lean();
      } else {
        cat = await CategoryModel.findOne({ slug: categoryParam.toLowerCase(), isActive: true })
          .select('_id')
          .lean();
      }
      if (cat) {
        const subcats = await CategoryModel.find({ parentId: cat._id }).select('_id').lean();
        const subIds = subcats.map((s) => s._id);
        const childCats = subIds.length
          ? await CategoryModel.find({ parentId: { $in: subIds } }).select('_id').lean()
          : [];
        const ids = [cat._id, ...subIds, ...childCats.map((c) => c._id)];
        filter.$and = [
          ...((filter.$and as unknown[]) || []),
          { $or: [{ categoryId: { $in: ids } }, { subcategoryId: { $in: ids } }] },
        ];
      } else {
        return sendSuccess(res, [], 'Products retrieved', 200, { page, limit, total: 0, totalPages: 1 });
      }
    }

    if (vendorParam) {
      let vendorDoc = null;
      if (Types.ObjectId.isValid(vendorParam)) {
        vendorDoc = await VendorProfileModel.findById(vendorParam).select('_id').lean();
      } else {
        vendorDoc = await VendorProfileModel.findOne({ slug: vendorParam.toLowerCase(), status: 'active' })
          .select('_id')
          .lean();
      }
      if (vendorDoc) {
        filter.vendorId = vendorDoc._id;
      }
    }

    if (availability && ['in_stock', 'out_of_stock', 'made_to_order'].includes(availability)) {
      filter.availability = availability;
    }

    if (division && !district) {
      const matchedDivKey = Object.keys(BD_DIVISIONS).find(
        (k) => k.toLowerCase() === division.toLowerCase()
      );
      const divDistricts = matchedDivKey ? BD_DIVISIONS[matchedDivKey] : [];
      filter.$and = [
        ...((filter.$and as unknown[]) || []),
        {
          $or: [
            { locationDivision: new RegExp(`^${escapeRegex(division)}$`, 'i') },
            ...(divDistricts.length > 0
              ? [
                  {
                    locationDistrict: {
                      $in: divDistricts.map((d) => new RegExp(`^${escapeRegex(d)}$`, 'i')),
                    },
                  },
                ]
              : []),
          ],
        },
      ];
    }

    if (district) {
      filter.locationDistrict = new RegExp(`^${escapeRegex(district)}$`, 'i');
    }

    if (priceType && ['fixed', 'starting', 'on_request'].includes(priceType)) {
      filter.priceType = priceType;
    }

    if (ownershipType && ['vendor', 'admin'].includes(ownershipType)) {
      filter.ownershipType = ownershipType;
    }

    if (condition && ['new', 'like_new', 'good', 'fair', 'used'].includes(condition)) {
      filter.condition = condition;
    }

    if (listingType === 'deal') {
      filter.listingType = { $ne: 'donate' };
      filter.$and = [
        ...(Array.isArray(filter.$and) ? filter.$and : []),
        {
          $or: [
            { discountPercent: { $gt: 0 } },
            { discountValue: { $gt: 0 } },
          ],
        },
      ];
    } else if (listingType === 'sell') {
      filter.listingType = { $in: ['sell', 'deal'] };
    } else if (listingType === 'donate') {
      filter.listingType = 'donate';
    }

    if (deliveryAvailable) {
      filter.deliveryAvailable = true;
    }

    if ((minPrice !== null && Number.isFinite(minPrice)) || (maxPrice !== null && Number.isFinite(maxPrice))) {
      const priceRange: Record<string, number> = {};
      if (minPrice !== null && Number.isFinite(minPrice)) priceRange.$gte = minPrice;
      if (maxPrice !== null && Number.isFinite(maxPrice)) priceRange.$lte = maxPrice;
      filter.price = priceRange;
    }

    if (q) {
      const tokens = q.split(/\s+/).filter((t) => t.length >= 2);
      const regexConditions = tokens.length > 0
        ? tokens.map((tok) => {
            const rx = new RegExp(escapeRegex(tok), 'i');
            return {
              $or: [
                { title: rx },
                { titleBn: rx },
                { shortDescription: rx },
                { searchKeywords: rx },
              ],
            };
          })
        : [{ title: new RegExp(escapeRegex(q), 'i') }];

      filter.$and = [...((filter.$and as unknown[]) || []), ...regexConditions];
    }

    if (sortParam === 'popularity') {
      const { products, total } = await rankCatalogProductsWithRecommendations({
        filter,
        visitorId: req.visitor?.visitorId,
        trackingOptOut: req.visitor?.trackingOptOut,
        skip,
        limit,
      });

      return sendSuccess(res, products, 'Products retrieved', 200, {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      });
    }

    let sortSpec: Record<string, 1 | -1> = { publishedAt: -1, createdAt: -1 };
    if (sortParam === 'price_asc') sortSpec = { price: 1, publishedAt: -1 };
    else if (sortParam === 'price_desc') sortSpec = { price: -1, publishedAt: -1 };
    else if (sortParam === 'discount') sortSpec = { discountPercent: -1, discountValue: -1, publishedAt: -1 };
    else if (sortParam === 'relevance' && q) sortSpec = { isFeatured: -1, popularityScore: -1, publishedAt: -1 };

    const [products, total] = await Promise.all([
      ProductModel.find(filter)
        .populate('categoryId', 'name nameBn slug')
        .populate('subcategoryId', 'name nameBn slug')
        .populate('vendorId', 'businessName slug district')
        .sort(sortSpec)
        .skip(skip)
        .limit(limit)
        .lean(),
      ProductModel.countDocuments(filter),
    ]);

    return sendSuccess(res, products, 'Products retrieved', 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    });
  })
);

router.get(
  '/slug/:slug',
  asyncHandler(async (req, res) => {
    const product = await ProductModel.findOne({
      slug: String(req.params.slug).toLowerCase(),
      ...activePublicFilter(),
    })
      .populate('categoryId', 'name nameBn slug')
      .populate('subcategoryId', 'name nameBn slug')
      .populate(
        'vendorId',
        'businessName slug district area address description logoUrl publicContactPhone publicContactEmail whatsapp businessHours showPublicContact status'
      )
      .lean();

    if (!product) {
      throw new AppError(404, 'Product not found', 'PRODUCT_NOT_FOUND');
    }

    // Mask vendor contact info if vendor chose not to publish it
    const vendorObj = product.vendorId as unknown as Record<string, unknown> | null;
    if (vendorObj && vendorObj.showPublicContact === false) {
      delete vendorObj.publicContactPhone;
      delete vendorObj.publicContactEmail;
      delete vendorObj.whatsapp;
    }

    const relatedCategoryProducts = await ProductModel.find({
      _id: { $ne: product._id },
      ...activePublicFilter(),
      categoryId: product.categoryId,
    })
      .populate('categoryId', 'name nameBn slug')
      .populate('vendorId', 'businessName slug district')
      .sort({ popularityScore: -1 })
      .limit(4)
      .lean();

    return sendSuccess(res, { product, relatedCategoryProducts }, 'Product retrieved');
  })
);

// ==========================================
// PUBLIC NO-ACCOUNT SELLER SUBMISSION (FACEBOOK MARKETPLACE STYLE)
// ==========================================

router.post(
  '/public-submit',
  resolveAnonymousVisitor,
  validateBody(publicSubmitSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const body = req.body as z.infer<typeof publicSubmitSchema>;
    if (!Types.ObjectId.isValid(body.categoryId)) {
      throw new AppError(400, 'Please select a valid category', 'INVALID_CATEGORY');
    }
    const catExists = await CategoryModel.exists({ _id: body.categoryId, isActive: true });
    if (!catExists) {
      throw new AppError(400, 'Selected category not found or inactive', 'INVALID_CATEGORY');
    }

    if (
      body.listingType !== 'donate' &&
      body.priceType !== 'on_request' &&
      (body.price === undefined || body.price === null)
    ) {
      throw new AppError(400, 'Price is required unless listing as Give for Free or Price on Request', 'PRICE_REQUIRED');
    }

    const cleanDesc = sanitizePlainText(body.description, 10000);
    const shortDesc = body.shortDescription?.trim()
      ? sanitizePlainText(body.shortDescription, 400)
      : cleanDesc.slice(0, 220);

    const slug = await generateUniqueProductSlug(body.title);
    const finalPrice = body.listingType === 'donate' ? 0 : body.priceType === 'on_request' ? null : body.price ?? 0;

    const product = await ProductModel.create({
      title: sanitizePlainText(body.title, 200),
      titleBn: body.titleBn ? sanitizePlainText(body.titleBn, 220) : undefined,
      slug,
      shortDescription: shortDesc,
      description: cleanDesc,
      categoryId: body.categoryId,
      subcategoryId: body.subcategoryId && Types.ObjectId.isValid(body.subcategoryId) ? body.subcategoryId : null,
      vendorId: null,
      ownershipType: 'vendor',
      condition: body.condition,
      listingType: body.listingType,
      discountType: body.listingType === 'donate' ? 'percent' : body.discountType || 'percent',
      discountValue:
        body.listingType === 'donate'
          ? 0
          : Math.max(0, Number(body.discountValue ?? body.discountPercent ?? 0)),
      discountPercent:
        body.listingType === 'donate'
          ? 0
          : (body.discountType || 'percent') === 'fixed'
          ? finalPrice && finalPrice > 0
            ? Math.min(99, Math.round((Math.max(0, Number(body.discountValue || 0)) / finalPrice) * 100))
            : 0
          : Math.min(99, Math.max(0, Number(body.discountValue ?? body.discountPercent ?? 0))),
      priceType: body.listingType === 'donate' ? 'fixed' : body.priceType,
      price: finalPrice,
      currency: 'BDT',
      specifications: sanitizeSpecs(body.specifications),
      searchKeywords: Array.isArray(body.searchKeywords)
        ? body.searchKeywords.map((k) => sanitizePlainText(k, 60)).filter(Boolean)
        : [],
      images: body.images,
      availability: body.availability || 'in_stock',
      inventoryQuantity: body.inventoryQuantity ?? 1,
      deliveryAvailable: body.deliveryAvailable,
      hasWarranty: Boolean(body.hasWarranty),
      warrantyDays: body.hasWarranty ? body.warrantyDays ?? null : null,
      locationDivision: sanitizePlainText(
        body.locationDivision || getDivisionForDistrict(body.locationDistrict),
        80
      ),
      locationDistrict: sanitizePlainText(body.locationDistrict, 80),
      streetAddress: body.streetAddress ? sanitizePlainText(body.streetAddress, 300) : undefined,
      sellerInfo: {
        name: sanitizePlainText(body.sellerName, 120),
        mobile: normalizeBdPhone(body.sellerMobile),
        email: body.sellerEmail ? sanitizePlainText(body.sellerEmail, 140) : undefined,
        whatsapp: sanitizePlainText(body.sellerWhatsapp, 40),
        messenger: body.sellerMessenger ? sanitizePlainText(body.sellerMessenger, 200) : undefined,
      },
      submittedByVisitorId: req.visitor?.visitorId || null,
      status: 'pending_review',
    });

    const normalizedMobile = normalizeBdPhone(body.sellerMobile);
    await SellerContactModel.findOneAndUpdate(
      { mobile: normalizedMobile },
      {
        $set: {
          name: sanitizePlainText(body.sellerName, 120),
          whatsapp: sanitizePlainText(body.sellerWhatsapp, 40),
          ...(body.sellerEmail ? { email: sanitizePlainText(body.sellerEmail, 140) } : {}),
          ...(body.sellerMessenger ? { messenger: sanitizePlainText(body.sellerMessenger, 200) } : {}),
          district: sanitizePlainText(body.locationDistrict, 80),
          lastListingTitle: product.title,
          lastSubmittedAt: new Date(),
        },
        $inc: { totalListings: 1 },
      },
      { upsert: true, new: true }
    );

    await ProductModerationLogModel.create({
      productId: product._id,
      vendorId: null,
      action: 'submitted',
      actorId: new Types.ObjectId(),
      actorRole: 'visitor',
      newStatus: 'pending_review',
    });

    const admins = await UserModel.find({ role: { $in: ['admin', 'super_admin'] }, status: 'active' })
      .select('_id role')
      .lean();
    if (admins.length > 0) {
      await NotificationModel.insertMany(
        admins.map((a) => ({
          recipientUserId: a._id,
          recipientRole: a.role,
          type: 'product_submitted',
          title: 'New Seller Listing for Review',
          message: `"${product.title}" was submitted by ${body.sellerName} and awaits admin approval.`,
          link: `/admin/approvals/${product._id}`,
        }))
      );
    }

    return sendSuccess(
      res,
      product,
      'Your product listing was submitted and is awaiting admin review.',
      201
    );
  })
);

// ==========================================
// VENDOR PRODUCT MANAGEMENT ENDPOINTS
// ==========================================

router.get(
  '/vendor/mine',
  requireAuth,
  requireRole('vendor'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>, 20, 100);
    const filter: Record<string, unknown> = {
      vendorId: new Types.ObjectId(req.auth!.vendorId!),
      ownershipType: 'vendor',
    };

    if (typeof req.query.status === 'string' && req.query.status.trim()) {
      filter.status = req.query.status.trim();
    }
    if (typeof req.query.q === 'string' && req.query.q.trim()) {
      filter.title = new RegExp(escapeRegex(req.query.q.trim()), 'i');
    }

    const [products, total] = await Promise.all([
      ProductModel.find(filter)
        .populate('categoryId', 'name slug')
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      ProductModel.countDocuments(filter),
    ]);

    return sendSuccess(res, products, 'Vendor products retrieved', 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    });
  })
);

router.get(
  '/vendor/mine/:id',
  requireAuth,
  requireRole('vendor'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const product = await ProductModel.findOne({
      _id: req.params.id,
      vendorId: new Types.ObjectId(req.auth!.vendorId!),
      ownershipType: 'vendor',
    })
      .populate('categoryId', 'name slug')
      .lean();
    if (!product) throw new AppError(404, 'Product not found', 'NOT_FOUND');

    const moderationLogs = await ProductModerationLogModel.find({ productId: product._id })
      .sort({ createdAt: -1 })
      .limit(10)
      .lean();

    return sendSuccess(res, { product, moderationLogs }, 'Vendor product retrieved');
  })
);

router.post(
  '/vendor',
  requireAuth,
  requireActiveVendor,
  validateBody(productBaseSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const body = req.body as z.infer<typeof productBaseSchema>;

    if (body.priceType !== 'on_request' && (body.price === undefined || body.price === null)) {
      throw new AppError(400, 'Price is required unless price type is Price on Request', 'PRICE_REQUIRED');
    }

    const catExists = await CategoryModel.exists({ _id: body.categoryId, isActive: true });
    if (!catExists) throw new AppError(400, 'Selected category is invalid or inactive', 'INVALID_CATEGORY');

    const vendor = await VendorProfileModel.findById(req.auth!.vendorId).select('district').lean();
    const slug = await generateUniqueProductSlug(body.title);
    const initialStatus = body.submitForReview ? 'pending_review' : 'draft';

    const product = await ProductModel.create({
      title: sanitizePlainText(body.title, 200),
      titleBn: body.titleBn ? sanitizePlainText(body.titleBn, 220) : undefined,
      slug,
      shortDescription: sanitizePlainText(body.shortDescription, 400),
      description: sanitizePlainText(body.description, 10000),
      categoryId: body.categoryId,
      subcategoryId: body.subcategoryId || null,
      vendorId: req.auth!.vendorId,
      ownershipType: 'vendor',
      priceType: body.priceType,
      price: body.priceType === 'on_request' ? null : body.price,
      specifications: sanitizeSpecs(body.specifications),
      images: body.images,
      availability: body.availability,
      inventoryQuantity: body.inventoryQuantity ?? null,
      lowStockThreshold: body.lowStockThreshold,
      searchKeywords: body.searchKeywords.map((k) => sanitizePlainText(k, 60)).filter(Boolean),
      seoTitle: body.seoTitle ? sanitizePlainText(body.seoTitle, 160) : undefined,
      seoDescription: body.seoDescription ? sanitizePlainText(body.seoDescription, 320) : undefined,
      deliveryAvailable: body.deliveryAvailable,
      hasWarranty: Boolean(body.hasWarranty),
      warrantyDays: body.hasWarranty ? body.warrantyDays ?? null : null,
      locationDistrict: body.locationDistrict || vendor?.district || 'Dhaka',
      status: initialStatus,
    });

    if (initialStatus === 'pending_review') {
      await ProductModerationLogModel.create({
        productId: product._id,
        vendorId: product.vendorId,
        action: 'submitted',
        actorId: req.auth!.sub,
        actorRole: req.auth!.role,
        previousStatus: 'draft',
        newStatus: 'pending_review',
      });

      const admins = await UserModel.find({ role: { $in: ['admin', 'super_admin'] }, status: 'active' })
        .select('_id role')
        .lean();
      if (admins.length > 0) {
        await NotificationModel.insertMany(
          admins.map((a) => ({
            recipientUserId: a._id,
            recipientRole: a.role,
            type: 'product_submitted',
            title: 'Product Awaiting Approval',
            message: `"${product.title}" was submitted for moderation review.`,
            link: '/admin/approvals',
          }))
        );
      }
    }

    return sendSuccess(res, product, 'Product saved successfully', 201);
  })
);

router.patch(
  '/vendor/:id',
  requireAuth,
  requireActiveVendor,
  validateBody(productBaseSchema.partial()),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const body = req.body as Partial<z.infer<typeof productBaseSchema>>;
    const product = await ProductModel.findById(req.params.id);

    if (!product) throw new AppError(404, 'Product not found', 'NOT_FOUND');
    if (product.ownershipType !== 'vendor' || String(product.vendorId) !== req.auth!.vendorId) {
      throw new AppError(403, 'You can only edit your own products', 'FORBIDDEN');
    }
    if (product.status === 'suspended') {
      throw new AppError(403, 'Suspended products cannot be edited by vendor', 'PRODUCT_SUSPENDED');
    }

    // Critical Business Rule:
    // If product is already approved, major content edits do NOT bypass moderation.
    // Instead, save the edits in `pendingRevision` so the previously approved listing stays live
    // until an admin approves the revision.
    if (product.status === 'approved') {
      const revision = {
        title: body.title ? sanitizePlainText(body.title, 200) : product.title,
        titleBn: body.titleBn !== undefined ? sanitizePlainText(body.titleBn, 220) : product.titleBn,
        shortDescription: body.shortDescription
          ? sanitizePlainText(body.shortDescription, 400)
          : product.shortDescription,
        description: body.description ? sanitizePlainText(body.description, 10000) : product.description,
        categoryId: body.categoryId ? new Types.ObjectId(body.categoryId) : product.categoryId,
        subcategoryId:
          body.subcategoryId !== undefined
            ? body.subcategoryId
              ? new Types.ObjectId(body.subcategoryId)
              : null
            : product.subcategoryId,
        priceType: body.priceType ?? product.priceType,
        price: body.price !== undefined ? body.price : product.price,
        specifications: body.specifications
          ? sanitizeSpecs(body.specifications)
          : Object.fromEntries(product.specifications || []),
        images: body.images ?? product.images,
        searchKeywords: body.searchKeywords
          ? body.searchKeywords.map((k) => sanitizePlainText(k, 60)).filter(Boolean)
          : product.searchKeywords,
        seoTitle: body.seoTitle !== undefined ? sanitizePlainText(body.seoTitle, 160) : product.seoTitle,
        seoDescription:
          body.seoDescription !== undefined
            ? sanitizePlainText(body.seoDescription, 320)
            : product.seoDescription,
        submittedAt: new Date(),
      };

      product.pendingRevision = revision;
      product.hasPendingRevision = true;
      await product.save();

      await ProductModerationLogModel.create({
        productId: product._id,
        vendorId: product.vendorId,
        action: 'revision_submitted',
        actorId: req.auth!.sub,
        actorRole: req.auth!.role,
        previousStatus: 'approved',
        newStatus: 'approved',
        reason: 'Vendor submitted edits to an approved listing for re-approval',
      });

      return sendSuccess(
        res,
        product,
        'Edits queued for admin re-approval while your existing approved listing remains live'
      );
    }

    // Draft, pending_review, or rejected products can be edited directly
    const prevStatus = product.status;
    if (body.title) product.title = sanitizePlainText(body.title, 200);
    if (body.titleBn !== undefined) product.titleBn = sanitizePlainText(body.titleBn, 220);
    if (body.shortDescription) product.shortDescription = sanitizePlainText(body.shortDescription, 400);
    if (body.description) product.description = sanitizePlainText(body.description, 10000);
    if (body.categoryId) product.categoryId = new Types.ObjectId(body.categoryId);
    if (body.subcategoryId !== undefined) {
      product.subcategoryId = body.subcategoryId ? new Types.ObjectId(body.subcategoryId) : null;
    }
    if (body.priceType) product.priceType = body.priceType;
    if (body.price !== undefined) product.price = body.priceType === 'on_request' ? null : body.price;
    if (body.specifications) product.specifications = new Map(Object.entries(sanitizeSpecs(body.specifications)));
    const prevImages = Array.isArray(product.images) ? [...product.images] : [];
    if (body.images) product.images = body.images;
    if (body.availability) product.availability = body.availability;
    if (body.inventoryQuantity !== undefined) product.inventoryQuantity = body.inventoryQuantity;
    if (body.lowStockThreshold !== undefined) product.lowStockThreshold = body.lowStockThreshold;
    if (body.searchKeywords) {
      product.searchKeywords = body.searchKeywords.map((k) => sanitizePlainText(k, 60)).filter(Boolean);
    }
    if (body.seoTitle !== undefined) product.seoTitle = sanitizePlainText(body.seoTitle, 160);
    if (body.seoDescription !== undefined) product.seoDescription = sanitizePlainText(body.seoDescription, 320);
    if (body.deliveryAvailable !== undefined) product.deliveryAvailable = body.deliveryAvailable;
    if (body.hasWarranty !== undefined) {
      product.hasWarranty = Boolean(body.hasWarranty);
      if (!product.hasWarranty) product.warrantyDays = null;
    }
    if (body.warrantyDays !== undefined) {
      product.warrantyDays = product.hasWarranty ? body.warrantyDays : null;
    }
    if (body.locationDivision !== undefined) product.locationDivision = sanitizePlainText(body.locationDivision, 80);
    if (body.locationDistrict !== undefined) product.locationDistrict = sanitizePlainText(body.locationDistrict, 80);
    if (body.streetAddress !== undefined) product.streetAddress = sanitizePlainText(body.streetAddress, 300);
    if (body.condition !== undefined) product.condition = body.condition;
    if (body.listingType !== undefined) product.listingType = body.listingType;
    if (body.discountType !== undefined) product.discountType = body.discountType;
    if (body.discountValue !== undefined || body.discountPercent !== undefined) {
      const activeType = body.listingType || product.listingType;
      const discType = body.discountType || product.discountType || 'percent';
      const rawVal = Math.max(0, Number(body.discountValue ?? body.discountPercent ?? 0));
      const basePrice = body.price !== undefined ? body.price : product.price;
      if (activeType === 'donate') {
        product.discountValue = 0;
        product.discountPercent = 0;
      } else {
        product.discountValue = rawVal;
        product.discountPercent =
          discType === 'fixed'
            ? basePrice && basePrice > 0
              ? Math.min(99, Math.round((rawVal / basePrice) * 100))
              : 0
            : Math.min(99, rawVal);
      }
    }

    if (body.submitForReview) {
      product.status = 'pending_review';
      product.rejectionReason = undefined;
    }

    await product.save();

    if (body.images) {
      const nextKeys = new Set(body.images.map((img) => img.key || img.url));
      const removed = prevImages.filter((img) => !nextKeys.has(img.key || img.url));
      if (removed.length > 0) {
        await deleteProductImages(removed);
      }
    }

    if (body.submitForReview && prevStatus !== 'pending_review') {
      await ProductModerationLogModel.create({
        productId: product._id,
        vendorId: product.vendorId,
        action: 'submitted',
        actorId: req.auth!.sub,
        actorRole: req.auth!.role,
        previousStatus: prevStatus,
        newStatus: 'pending_review',
      });
    }

    return sendSuccess(res, product, 'Product updated');
  })
);

router.post(
  '/vendor/:id/submit',
  requireAuth,
  requireActiveVendor,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const product = await ProductModel.findById(req.params.id);
    if (!product) throw new AppError(404, 'Product not found', 'NOT_FOUND');
    if (product.ownershipType !== 'vendor' || String(product.vendorId) !== req.auth!.vendorId) {
      throw new AppError(403, 'Forbidden', 'FORBIDDEN');
    }
    if (!['draft', 'rejected'].includes(product.status)) {
      throw new AppError(400, 'Only draft or rejected listings can be submitted for review', 'INVALID_STATUS');
    }
    const prev = product.status;
    product.status = 'pending_review';
    product.rejectionReason = undefined;
    await product.save();

    await ProductModerationLogModel.create({
      productId: product._id,
      vendorId: product.vendorId,
      action: 'submitted',
      actorId: req.auth!.sub,
      actorRole: req.auth!.role,
      previousStatus: prev,
      newStatus: 'pending_review',
    });

    return sendSuccess(res, product, 'Product submitted for administrator review');
  })
);

router.delete(
  '/vendor/:id',
  requireAuth,
  requireActiveVendor,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const product = await ProductModel.findById(req.params.id);
    if (!product) throw new AppError(404, 'Product not found', 'NOT_FOUND');
    if (product.ownershipType !== 'vendor' || String(product.vendorId) !== req.auth!.vendorId) {
      throw new AppError(403, 'You can only archive your own products', 'FORBIDDEN');
    }

    const wasApproved = product.status === 'approved';
    const imagesToDelete = [...(product.images || [])];
    product.status = 'archived';
    product.images = [];
    await product.save();

    if (imagesToDelete.length > 0) {
      await deleteProductImages(imagesToDelete);
    }

    if (wasApproved && product.vendorId) {
      await VendorProfileModel.updateOne(
        { _id: product.vendorId, approvedProductCount: { $gt: 0 } },
        { $inc: { approvedProductCount: -1 } }
      );
    }

    return sendSuccess(res, { archived: true }, 'Product archived');
  })
);

// ==========================================
// ADMIN PRODUCT MANAGEMENT ENDPOINTS
// ==========================================

router.get(
  '/admin',
  requireAuth,
  requireRole('admin', 'super_admin', 'support_staff'),
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query as Record<string, unknown>, 20, 100);
    const filter: Record<string, unknown> = {};

    if (typeof req.query.status === 'string' && req.query.status.trim()) {
      filter.status = req.query.status.trim();
    }
    if (typeof req.query.ownershipType === 'string' && req.query.ownershipType.trim()) {
      filter.ownershipType = req.query.ownershipType.trim();
    }
    if (typeof req.query.vendorId === 'string' && Types.ObjectId.isValid(req.query.vendorId)) {
      filter.vendorId = new Types.ObjectId(req.query.vendorId);
    }
    if (typeof req.query.categoryId === 'string' && Types.ObjectId.isValid(req.query.categoryId)) {
      filter.categoryId = new Types.ObjectId(req.query.categoryId);
    }
    if (typeof req.query.q === 'string' && req.query.q.trim()) {
      filter.title = new RegExp(escapeRegex(req.query.q.trim()), 'i');
    }

    const [products, total] = await Promise.all([
      ProductModel.find(filter)
        .populate('categoryId', 'name slug')
        .populate('vendorId', 'businessName slug status')
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      ProductModel.countDocuments(filter),
    ]);

    return sendSuccess(res, products, 'Admin products retrieved', 200, {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    });
  })
);

router.get(
  '/admin/:id',
  requireAuth,
  requireRole('admin', 'super_admin', 'support_staff'),
  asyncHandler(async (req, res) => {
    const product = await ProductModel.findById(req.params.id)
      .populate('categoryId', 'name nameBn slug')
      .populate('subcategoryId', 'name nameBn slug')
      .populate('vendorId', 'businessName slug district')
      .lean();
    if (!product) throw new AppError(404, 'Product not found', 'NOT_FOUND');

    const moderationLogs = await ProductModerationLogModel.find({ productId: product._id })
      .sort({ createdAt: -1 })
      .lean();

    return sendSuccess(res, { product, moderationLogs }, 'Admin product retrieved');
  })
);

router.post(
  '/admin',
  requireAuth,
  requireRole('admin', 'super_admin'),
  validateBody(productBaseSchema),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const body = req.body as z.infer<typeof productBaseSchema>;
    if (body.priceType !== 'on_request' && (body.price === undefined || body.price === null)) {
      throw new AppError(400, 'Price is required unless price type is Price on Request', 'PRICE_REQUIRED');
    }
    const catExists = await CategoryModel.exists({ _id: body.categoryId });
    if (!catExists) throw new AppError(400, 'Invalid category', 'INVALID_CATEGORY');

    const slug = await generateUniqueProductSlug(body.title);
    const shouldPublish = body.publishNow !== false;

    const product = await ProductModel.create({
      title: sanitizePlainText(body.title, 200),
      titleBn: body.titleBn ? sanitizePlainText(body.titleBn, 220) : undefined,
      slug,
      shortDescription: sanitizePlainText(body.shortDescription, 400),
      description: sanitizePlainText(body.description, 10000),
      categoryId: body.categoryId,
      subcategoryId: body.subcategoryId || null,
      vendorId: null,
      ownershipType: 'admin',
      priceType: body.priceType,
      price: body.priceType === 'on_request' ? null : body.price,
      specifications: sanitizeSpecs(body.specifications),
      images: body.images,
      availability: body.availability,
      inventoryQuantity: body.inventoryQuantity ?? null,
      lowStockThreshold: body.lowStockThreshold,
      searchKeywords: body.searchKeywords.map((k) => sanitizePlainText(k, 60)).filter(Boolean),
      seoTitle: body.seoTitle ? sanitizePlainText(body.seoTitle, 160) : undefined,
      seoDescription: body.seoDescription ? sanitizePlainText(body.seoDescription, 320) : undefined,
      deliveryAvailable: body.deliveryAvailable,
      hasWarranty: Boolean(body.hasWarranty),
      warrantyDays: body.hasWarranty ? body.warrantyDays ?? null : null,
      locationDivision: sanitizePlainText(
        body.locationDivision || getDivisionForDistrict(body.locationDistrict),
        80
      ),
      locationDistrict: body.locationDistrict || 'Dhaka',
      streetAddress: body.streetAddress ? sanitizePlainText(body.streetAddress, 300) : undefined,
      condition: body.condition,
      listingType: body.listingType,
      discountType: body.listingType === 'donate' ? 'percent' : body.discountType || 'percent',
      discountValue:
        body.listingType === 'donate'
          ? 0
          : Math.max(0, Number(body.discountValue ?? body.discountPercent ?? 0)),
      discountPercent:
        body.listingType === 'donate'
          ? 0
          : (body.discountType || 'percent') === 'fixed'
          ? body.price && body.price > 0
            ? Math.min(99, Math.round((Math.max(0, Number(body.discountValue || 0)) / body.price) * 100))
            : 0
          : Math.min(99, Math.max(0, Number(body.discountValue ?? body.discountPercent ?? 0))),
      isFeatured: body.isFeatured ?? false,
      isPromoted: body.isPromoted ?? false,
      status: shouldPublish ? 'approved' : 'draft',
      approvedBy: shouldPublish ? req.auth!.sub : undefined,
      approvedAt: shouldPublish ? new Date() : undefined,
      publishedAt: shouldPublish ? new Date() : undefined,
    });

    await ProductModerationLogModel.create({
      productId: product._id,
      vendorId: null,
      action: 'admin_published',
      actorId: req.auth!.sub,
      actorRole: req.auth!.role,
      newStatus: product.status,
    });

    await recordAuditLog({
      actorId: req.auth!.sub,
      actorRole: req.auth!.role,
      action: 'admin_product_created',
      targetType: 'Product',
      targetId: String(product._id),
      details: { title: product.title, status: product.status },
      req,
    });

    return sendSuccess(res, product, 'Marketplace product created', 201);
  })
);

router.patch(
  '/admin/:id',
  requireAuth,
  requireRole('admin', 'super_admin'),
  validateBody(
    productBaseSchema.partial().extend({
      status: z.enum(['draft', 'pending_review', 'approved', 'rejected', 'archived', 'suspended']).optional(),
    })
  ),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const body = req.body as Partial<z.infer<typeof productBaseSchema>> & { status?: string };
    const product = await ProductModel.findById(req.params.id);
    if (!product) throw new AppError(404, 'Product not found', 'NOT_FOUND');

    const prevStatus = product.status;
    const prevQty = product.inventoryQuantity;
    const prevAvail = product.availability;

    if (body.title) product.title = sanitizePlainText(body.title, 200);
    if (body.titleBn !== undefined) product.titleBn = sanitizePlainText(body.titleBn, 220);
    if (body.shortDescription) product.shortDescription = sanitizePlainText(body.shortDescription, 400);
    if (body.description) product.description = sanitizePlainText(body.description, 10000);
    if (body.categoryId) product.categoryId = new Types.ObjectId(body.categoryId);
    if (body.subcategoryId !== undefined) {
      product.subcategoryId = body.subcategoryId ? new Types.ObjectId(body.subcategoryId) : null;
    }
    if (body.priceType) product.priceType = body.priceType;
    if (body.price !== undefined) product.price = body.priceType === 'on_request' ? null : body.price;
    if (body.specifications) product.specifications = new Map(Object.entries(sanitizeSpecs(body.specifications)));
    const prevImages = Array.isArray(product.images) ? [...product.images] : [];
    if (body.images) product.images = body.images;
    if (body.availability) product.availability = body.availability;
    if (body.inventoryQuantity !== undefined) product.inventoryQuantity = body.inventoryQuantity;
    if (body.lowStockThreshold !== undefined) product.lowStockThreshold = body.lowStockThreshold;
    if (body.isFeatured !== undefined) product.isFeatured = body.isFeatured;
    if (body.isPromoted !== undefined) product.isPromoted = body.isPromoted;
    if (body.deliveryAvailable !== undefined) product.deliveryAvailable = body.deliveryAvailable;
    if (body.hasWarranty !== undefined) {
      product.hasWarranty = Boolean(body.hasWarranty);
      if (!product.hasWarranty) product.warrantyDays = null;
    }
    if (body.warrantyDays !== undefined) {
      product.warrantyDays = product.hasWarranty ? body.warrantyDays : null;
    }
    if (body.locationDivision !== undefined) product.locationDivision = sanitizePlainText(body.locationDivision, 80);
    if (body.locationDistrict !== undefined) product.locationDistrict = sanitizePlainText(body.locationDistrict, 80);
    if (body.streetAddress !== undefined) product.streetAddress = sanitizePlainText(body.streetAddress, 300);
    if (body.condition !== undefined) product.condition = body.condition;
    if (body.listingType !== undefined) product.listingType = body.listingType;
    if (body.discountType !== undefined) product.discountType = body.discountType;
    if (body.discountValue !== undefined || body.discountPercent !== undefined) {
      const activeType = body.listingType || product.listingType;
      const discType = body.discountType || product.discountType || 'percent';
      const rawVal = Math.max(0, Number(body.discountValue ?? body.discountPercent ?? 0));
      const basePrice = body.price !== undefined ? body.price : product.price;
      if (activeType === 'donate') {
        product.discountValue = 0;
        product.discountPercent = 0;
      } else {
        product.discountValue = rawVal;
        product.discountPercent =
          discType === 'fixed'
            ? basePrice && basePrice > 0
              ? Math.min(99, Math.round((rawVal / basePrice) * 100))
              : 0
            : Math.min(99, rawVal);
      }
    }
    if (body.status) {
      product.status = body.status as typeof product.status;
      if (body.status === 'approved' && !product.publishedAt) {
        product.publishedAt = new Date();
        product.approvedAt = new Date();
        product.approvedBy = new Types.ObjectId(req.auth!.sub);
      }
    }

    await product.save();

    if (body.images) {
      const nextKeys = new Set(body.images.map((img) => img.key || img.url));
      const removed = prevImages.filter((img) => !nextKeys.has(img.key || img.url));
      if (removed.length > 0) {
        await deleteProductImages(removed);
      }
    }

    if (prevQty !== product.inventoryQuantity || prevAvail !== product.availability) {
      await InventoryLogModel.create({
        productId: product._id,
        actorId: req.auth!.sub,
        actorRole: req.auth!.role,
        previousQuantity: prevQty,
        newQuantity: product.inventoryQuantity,
        previousAvailability: prevAvail,
        newAvailability: product.availability,
        reason: 'Updated via admin product editor',
      });
    }

    if (prevStatus !== product.status && product.vendorId) {
      const count = await ProductModel.countDocuments({ vendorId: product.vendorId, status: 'approved' });
      await VendorProfileModel.updateOne({ _id: product.vendorId }, { $set: { approvedProductCount: count } });
    }

    await recordAuditLog({
      actorId: req.auth!.sub,
      actorRole: req.auth!.role,
      action: 'admin_product_updated',
      targetType: 'Product',
      targetId: String(product._id),
      details: { prevStatus, newStatus: product.status },
      req,
    });

    return sendSuccess(res, product, 'Product updated by admin');
  })
);

router.delete(
  '/admin/:id',
  requireAuth,
  requireRole('admin', 'super_admin'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const prodId = String(req.params.id);
    if (!Types.ObjectId.isValid(prodId)) {
      throw new AppError(400, 'Invalid product ID', 'INVALID_ID');
    }
    const product = await ProductModel.findByIdAndDelete(prodId).lean();
    if (!product) throw new AppError(404, 'Product not found', 'NOT_FOUND');

    await Promise.all([
      ProductModerationLogModel.deleteMany({ productId: prodId }),
      InventoryLogModel.deleteMany({ productId: prodId }),
      deleteProductImages(product.images),
    ]);

    await recordAuditLog({
      actorId: req.auth!.sub,
      actorRole: req.auth!.role,
      action: 'admin_product_deleted',
      targetType: 'Product',
      targetId: prodId,
      details: { title: product.title },
      req,
    });

    return sendSuccess(res, { deleted: true, id: prodId }, 'Product permanently deleted');
  })
);

// Single product lookup by ID for authorized vendor or admin
router.get(
  '/:id',
  requireAuth,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const productId = String(req.params.id);
    if (!Types.ObjectId.isValid(productId)) {
      throw new AppError(400, 'Invalid product ID', 'INVALID_ID');
    }
    const product = await ProductModel.findById(productId)
      .populate('categoryId', 'name slug')
      .populate('vendorId', 'businessName slug status')
      .lean();
    if (!product) throw new AppError(404, 'Product not found', 'NOT_FOUND');

    if (!isAdminRole(req.auth!.role)) {
      if (product.ownershipType !== 'vendor' || String(product.vendorId?._id || product.vendorId) !== req.auth!.vendorId) {
        throw new AppError(403, 'Access denied', 'FORBIDDEN');
      }
    }

    return sendSuccess(res, product, 'Product retrieved');
  })
);

/**
 * Automatically archives expired (2-month) listings and deletes all their stored
 * images/variants from Cloudinary or disk so orphaned assets do not accumulate.
 */
export async function cleanupExpiredProducts(): Promise<number> {
  const now = new Date();
  const expiredProducts = await ProductModel.find({
    expiresAt: { $ne: null, $lte: now },
    $or: [{ status: 'approved' }, { 'images.0': { $exists: true } }],
  });

  if (expiredProducts.length === 0) return 0;

  let cleaned = 0;
  for (const product of expiredProducts) {
    const wasApproved = product.status === 'approved';
    const imagesToDelete = [...(product.images || [])];

    if (imagesToDelete.length > 0) {
      await deleteProductImages(imagesToDelete);
    }

    product.status = 'archived';
    product.images = [];
    await product.save();

    if (wasApproved && product.vendorId) {
      await VendorProfileModel.updateOne(
        { _id: product.vendorId, approvedProductCount: { $gt: 0 } },
        { $inc: { approvedProductCount: -1 } }
      );
    }
    cleaned += 1;
  }

  return cleaned;
}

export default router;
