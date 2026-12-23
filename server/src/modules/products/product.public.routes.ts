import { Router } from 'express';
import { Types } from 'mongoose';
import { ProductModel } from '../../database/models/Product';
import { CategoryModel } from '../../database/models/Category';
import { VendorProfileModel } from '../../database/models/VendorProfile';
import { PromotionModel } from '../../database/models/Promotion';
import { asyncHandler } from '../../middleware/errorMiddleware';
import { AuthenticatedRequest } from '../../middleware/authMiddleware';
import { resolveAnonymousVisitor } from '../../middleware/visitorMiddleware';
import { AppError, parsePagination, sendSuccess } from '../../utils/apiResponse';
import { escapeRegex, sanitizePlainText } from '../../utils/sanitize';
import { rankCatalogProductsWithRecommendations } from '../recommendations/recommendation.service';
import { BD_DIVISIONS, BD_DIVISION_NAMES, getDivisionForDistrict } from '../../utils/bdLocations';
import { activePublicFilter, PUBLIC_PRODUCT_PROJECTION } from './product.helpers';

const router = Router();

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
        .select(PUBLIC_PRODUCT_PROJECTION)
        .populate('categoryId', 'name nameBn slug')
        .populate('vendorId', 'businessName slug district')
        .sort({ publishedAt: -1 })
        .limit(8)
        .lean(),
      ProductModel.find(baseFilter)
        .select(PUBLIC_PRODUCT_PROJECTION)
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
        .select(PUBLIC_PRODUCT_PROJECTION)
        .populate('categoryId', 'name nameBn slug')
        .populate('vendorId', 'businessName slug district')
        .sort({ discountPercent: -1, discountValue: -1, publishedAt: -1 })
        .limit(8)
        .lean(),
      ProductModel.find(baseFilter)
        .select(PUBLIC_PRODUCT_PROJECTION)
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
        $and: [
          { $or: [{ startsAt: null }, { startsAt: { $exists: false } }, { startsAt: { $lte: now } }] },
          { $or: [{ endsAt: null }, { endsAt: { $exists: false } }, { endsAt: { $gte: now } }] },
        ],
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
      } else {
        return sendSuccess(res, [], 'Products retrieved', 200, { page, limit, total: 0, totalPages: 1 });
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
      const tokens = q.split(/\s+/).filter((t) => t.length >= 2).slice(0, 6);
      const qRegex = new RegExp(escapeRegex(q), 'i');
      const matchedVendors = await VendorProfileModel.find({
        businessName: qRegex,
        status: 'active',
      })
        .select('_id')
        .lean();
      const vendorIds = matchedVendors.map((v) => v._id);
      const matchesOfficial = /dey\s*ney|official|দেইনেই|অফিশিয়াল/i.test(q);

      const tokenConditions =
        tokens.length > 0
          ? tokens.map((tok) => {
              const rx = new RegExp(escapeRegex(tok), 'i');
              return {
                $or: [
                  { title: rx },
                  { titleBn: rx },
                  { shortDescription: rx },
                  { searchKeywords: rx },
                  { 'sellerInfo.name': rx },
                  ...(vendorIds.length > 0 ? [{ vendorId: { $in: vendorIds } }] : []),
                  ...(matchesOfficial ? [{ ownershipType: 'admin' }] : []),
                ],
              };
            })
          : [
              {
                $or: [
                  { title: qRegex },
                  { titleBn: qRegex },
                  { 'sellerInfo.name': qRegex },
                  ...(vendorIds.length > 0 ? [{ vendorId: { $in: vendorIds } }] : []),
                  ...(matchesOfficial ? [{ ownershipType: 'admin' }] : []),
                ],
              },
            ];

      filter.$and = [
        ...((filter.$and as unknown[]) || []),
        {
          $or: [
            { $and: tokenConditions },
            { 'sellerInfo.name': qRegex },
            ...(vendorIds.length > 0 ? [{ vendorId: { $in: vendorIds } }] : []),
          ],
        },
      ];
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
        .select(PUBLIC_PRODUCT_PROJECTION)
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
      .select(PUBLIC_PRODUCT_PROJECTION)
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
      .select(PUBLIC_PRODUCT_PROJECTION)
      .populate('categoryId', 'name nameBn slug')
      .populate('vendorId', 'businessName slug district')
      .sort({ popularityScore: -1 })
      .limit(4)
      .lean();

    return sendSuccess(res, { product, relatedCategoryProducts }, 'Product retrieved');
  })
);


export default router;
