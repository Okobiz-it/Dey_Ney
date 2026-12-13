import fs from 'fs/promises';
import path from 'path';
import sharp from 'sharp';
import { env } from '../config/env';
import { connectDatabase, disconnectDatabase } from './connection';
import { createStorageAdapter } from '../modules/uploads/storageAdapter';
import { UserModel } from './models/User';
import { VendorProfileModel } from './models/VendorProfile';
import { CategoryModel } from './models/Category';
import { ProductModel } from './models/Product';
import { PromotionModel } from './models/Promotion';
import { RecommendationConfigModel, DEFAULT_RECOMMENDATION_CONFIG } from './models/RecommendationConfig';
import { MarketplaceSettingModel } from './models/MarketplaceSetting';
import { hashPassword } from '../utils/crypto';
import { logger } from '../utils/logger';
import { buildSeedProducts } from './seedProducts';

const storageAdapter = createStorageAdapter();

async function uploadRealSeedPhoto(photoFilename: string, targetName: string): Promise<string | null> {
  try {
    const filePath = path.resolve(process.cwd(), 'uploads', 'seed-photos', photoFilename);
    const raw = await fs.readFile(filePath);
    const buf = await sharp(raw)
      .rotate()
      .resize({ width: 900, height: 675, fit: 'cover' })
      .webp({ quality: 86 })
      .toBuffer();
    const stored = await storageAdapter.save(`seed/${targetName}`, buf, 'image/webp');
    return stored.url;
  } catch {
    return null;
  }
}

async function ensureSeedImage(filename: string, bgHex: string, title: string, accentHex: string): Promise<string> {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="800" y2="600" gradientUnits="userSpaceOnUse">
          <stop stop-color="${bgHex}"/>
          <stop offset="1" stop-color="#FFFFFF"/>
        </linearGradient>
      </defs>
      <rect width="800" height="600" fill="url(#g)"/>
      <rect x="36" y="36" width="728" height="528" rx="8" fill="none" stroke="${accentHex}" stroke-width="2" stroke-opacity="0.3"/>
      <path d="M400 120L490 210L400 300L310 210L400 120Z" fill="${accentHex}" fill-opacity="0.14"/>
      <path d="M400 145L465 210L400 275L335 210L400 145Z" stroke="${accentHex}" stroke-width="2.5" stroke-opacity="0.5"/>
      <circle cx="400" cy="210" r="24" fill="${accentHex}" fill-opacity="0.22"/>
      <text x="400" y="370" font-family="sans-serif" font-size="30" font-weight="700" fill="#18231F" text-anchor="middle">${title.replace(/&/g, '&amp;')}</text>
      <text x="400" y="410" font-family="sans-serif" font-size="16" font-weight="600" fill="${accentHex}" text-anchor="middle">BongoHaat Verified Marketplace</text>
    </svg>
  `;

  const buf = await sharp(Buffer.from(svg)).webp({ quality: 86 }).toBuffer();
  const stored = await storageAdapter.save(`seed/${filename}`, buf, 'image/webp');
  return stored.url;
}

export async function runSeed() {
  await connectDatabase(env.MONGODB_URI);

  await Promise.all([
    RecommendationConfigModel.findOneAndUpdate(
      { key: 'default' },
      { $setOnInsert: { key: 'default', ...DEFAULT_RECOMMENDATION_CONFIG } },
      { upsert: true }
    ),
    MarketplaceSettingModel.findOneAndUpdate(
      { key: 'global' },
      { $setOnInsert: { key: 'global' } },
      { upsert: true }
    ),
  ]);

  // 1. Admin User
  const adminPasswordHash = await hashPassword('Admin@123456');
  const admin = await UserModel.findOneAndUpdate(
    { email: 'admin@bongohaat.local' },
    {
      $setOnInsert: {
        email: 'admin@bongohaat.local',
        passwordHash: adminPasswordHash,
        role: 'super_admin',
        name: 'Tariqul Islam (Marketplace Admin)',
        phone: '+8801711000001',
        status: 'active',
        emailVerified: true,
      },
    },
    { upsert: true, new: true }
  );

  // 2. Demo Vendors
  const vendorPasswordHash = await hashPassword('Vendor@123456');

  const jamdaniUser = await UserModel.findOneAndUpdate(
    { email: 'jamdani@bongohaat.local' },
    {
      $setOnInsert: {
        email: 'jamdani@bongohaat.local',
        passwordHash: vendorPasswordHash,
        role: 'vendor',
        name: 'Rafiqul Haque',
        phone: '+8801712000002',
        status: 'active',
        emailVerified: true,
      },
    },
    { upsert: true, new: true }
  );

  const techUser = await UserModel.findOneAndUpdate(
    { email: 'techcraft@bongohaat.local' },
    {
      $setOnInsert: {
        email: 'techcraft@bongohaat.local',
        passwordHash: vendorPasswordHash,
        role: 'vendor',
        name: 'Nusrat Jahan',
        phone: '+8801813000003',
        status: 'active',
        emailVerified: true,
      },
    },
    { upsert: true, new: true }
  );

  const pendingUser = await UserModel.findOneAndUpdate(
    { email: 'pending@bongohaat.local' },
    {
      $setOnInsert: {
        email: 'pending@bongohaat.local',
        passwordHash: vendorPasswordHash,
        role: 'vendor',
        name: 'Kamrul Hasan',
        phone: '+8801914000004',
        status: 'pending',
        emailVerified: true,
      },
    },
    { upsert: true, new: true }
  );

  const [jamdaniLogo, techLogo] = await Promise.all([
    ensureSeedImage('vendor-jamdani.webp', '#F7F6F1', 'Dhakaiya Weavers', '#135D4F'),
    ensureSeedImage('vendor-tech.webp', '#F3F7F6', 'Bangla TechCraft', '#247C6B'),
  ]);

  const jamdaniVendor = await VendorProfileModel.findOneAndUpdate(
    { userId: jamdaniUser._id },
    {
      $set: { logoUrl: jamdaniLogo },
      $setOnInsert: {
        userId: jamdaniUser._id,
        businessName: 'Narayanganj Jamdani & Loom House',
        slug: 'narayanganj-jamdani-loom-house',
        contactPerson: 'Rafiqul Haque',
        email: 'jamdani@bongohaat.local',
        phone: '+8801712000002',
        district: 'Narayanganj',
        area: 'Rupganj',
        address: 'Noapara Jamdani Palli, Rupganj, Narayanganj',
        description: 'Authentic handloom Jamdani sarees, panjabis, and home textiles directly from Rupganj artisans.',
        publicContactPhone: '+8801712000002',
        whatsapp: '+8801712000002',
        businessHours: 'Sat–Thu, 9:00 AM – 8:00 PM',
        showPublicContact: true,
        status: 'active',
        isPopular: true,
        approvedBy: admin._id,
        approvedAt: new Date(),
      },
    },
    { upsert: true, new: true }
  );

  const techVendor = await VendorProfileModel.findOneAndUpdate(
    { userId: techUser._id },
    {
      $set: { logoUrl: techLogo },
      $setOnInsert: {
        userId: techUser._id,
        businessName: 'Dhaka Smart Electronics & Hardware',
        slug: 'dhaka-smart-electronics',
        contactPerson: 'Nusrat Jahan',
        email: 'techcraft@bongohaat.local',
        phone: '+8801813000003',
        district: 'Dhaka',
        area: 'Elephant Road',
        address: 'Multiplan Center, New Elephant Road, Dhaka 1205',
        description: 'Wholesale and retail electronics, solar inverters, networking gear, and office accessories across Bangladesh.',
        publicContactPhone: '+8801813000003',
        whatsapp: '+8801813000003',
        businessHours: 'Daily except Tue, 10:00 AM – 8:30 PM',
        showPublicContact: true,
        status: 'active',
        isPopular: true,
        approvedBy: admin._id,
        approvedAt: new Date(),
      },
    },
    { upsert: true, new: true }
  );

  await VendorProfileModel.findOneAndUpdate(
    { userId: pendingUser._id },
    {
      $setOnInsert: {
        userId: pendingUser._id,
        businessName: 'Sylhet Tea & Organic Harvest',
        slug: 'sylhet-tea-organic-harvest',
        contactPerson: 'Kamrul Hasan',
        email: 'pending@bongohaat.local',
        phone: '+8801914000004',
        district: 'Sylhet',
        area: 'Zindabazar',
        description: 'Single-estate Sylhet orthodox tea and honey.',
        status: 'pending',
      },
    },
    { upsert: true, new: true }
  );

  // 3. Categories (Parent & Child)
  const categorySpecs = [
    { name: 'Handloom & Fashion', nameBn: 'তাঁত ও ফ্যাশন', slug: 'handloom-fashion', isFeatured: true, displayOrder: 1, attributeSchema: ['Material', 'Origin', 'Color', 'Size'] },
    { name: 'Electronics & Gadgets', nameBn: 'ইলেকট্রনিক্স', slug: 'electronics-gadgets', isFeatured: true, displayOrder: 2, attributeSchema: ['Brand', 'Warranty', 'Power', 'Connectivity'] },
    { name: 'Home & Craft', nameBn: 'ঘর ও হস্তশিল্প', slug: 'home-craft', isFeatured: true, displayOrder: 3, attributeSchema: ['Material', 'Dimensions', 'Finish'] },
    { name: 'Agro & Specialty Food', nameBn: 'কৃষি ও খাদ্যপণ্য', slug: 'agro-specialty-food', isFeatured: true, displayOrder: 4, attributeSchema: ['Origin', 'Net Weight', 'Packaging'] },
    { name: 'Industrial & Machinery', nameBn: 'শিল্প ও যন্ত্রপাতি', slug: 'industrial-machinery', isFeatured: false, displayOrder: 5, attributeSchema: ['Capacity', 'Voltage', 'Warranty'] },
  ];

  const catMap = new Map<string, any>();
  for (const c of categorySpecs) {
    const img = await ensureSeedImage(`cat-${c.slug}.webp`, '#F2F5F3', c.name, '#135D4F');
    const doc = await CategoryModel.findOneAndUpdate(
      { slug: c.slug },
      { $set: { imageUrl: img }, $setOnInsert: { ...c, isActive: true } },
      { upsert: true, new: true }
    );
    catMap.set(c.slug, doc);
  }

  const subCats = [
    { name: 'Jamdani & Muslin', nameBn: 'জামদানি ও মসলিন', slug: 'jamdani-muslin', parentSlug: 'handloom-fashion' },
    { name: 'Solar & Power Backup', nameBn: 'সোলার ও পাওয়ার', slug: 'solar-power-backup', parentSlug: 'electronics-gadgets' },
    { name: 'Jute & Cane Decor', nameBn: 'পাট ও বেতের পণ্য', slug: 'jute-cane-decor', parentSlug: 'home-craft' },
  ];

  for (const sc of subCats) {
    const parent = catMap.get(sc.parentSlug);
    const doc = await CategoryModel.findOneAndUpdate(
      { slug: sc.slug },
      {
        $setOnInsert: {
          name: sc.name,
          nameBn: sc.nameBn,
          slug: sc.slug,
          parentId: parent._id,
          isActive: true,
          displayOrder: 1,
        },
      },
      { upsert: true, new: true }
    );
    catMap.set(sc.slug, doc);
  }

  // 4. Demo Products (Vendor Approved, Admin Owned, and Pending Review)
  const { sampleProducts, photoMap } = buildSeedProducts(catMap, jamdaniVendor, techVendor);

  for (const item of sampleProducts) {
    const realPhoto = photoMap[item.slug]
      ? await uploadRealSeedPhoto(photoMap[item.slug], `prod-${item.slug}.webp`)
      : null;
    const imgUrl =
      realPhoto || (await ensureSeedImage(`prod-${item.slug}.webp`, item.bg, item.title.slice(0, 34), item.accent));
    await ProductModel.findOneAndUpdate(
      { slug: item.slug },
      {
        $set: {
          images: [{ url: imgUrl, alt: item.title, isMain: true, variants: { medium: imgUrl, thumb: imgUrl } }],
        },
        $setOnInsert: {
          title: item.title,
          titleBn: item.titleBn,
          slug: item.slug,
          shortDescription: item.shortDescription,
          description: item.description,
          categoryId: item.categoryId,
          subcategoryId: item.subcategoryId || null,
          vendorId: item.vendorId,
          ownershipType: item.ownershipType,
          priceType: item.priceType,
          price: item.price,
          specifications: item.specifications,
          availability: item.availability,
          inventoryQuantity: item.inventoryQuantity,
          searchKeywords: item.searchKeywords,
          status: item.status,
          isFeatured: item.isFeatured,
          popularityScore: item.popularityScore,
          viewCount: item.viewCount,
          locationDistrict: item.locationDistrict,
          approvedBy: item.status === 'approved' ? admin._id : undefined,
          approvedAt: item.status === 'approved' ? new Date() : undefined,
          publishedAt: item.status === 'approved' ? new Date() : undefined,
        },
      },
      { upsert: true }
    );
  }

  // Update vendor approved product counts
  for (const v of [jamdaniVendor, techVendor]) {
    const cnt = await ProductModel.countDocuments({ vendorId: v._id, status: 'approved' });
    await VendorProfileModel.updateOne({ _id: v._id }, { $set: { approvedProductCount: cnt } });
  }

  // 5. Promotions
  const promoImg = await ensureSeedImage('promo-bangla.webp', '#135D4F', 'Artisan & Tech Showcase', '#D99A4A');
  await PromotionModel.findOneAndUpdate(
    { title: 'Verified Local Craft, Tech & Trade' },
    {
      $set: {
        imageUrl: promoImg,
        subtitle: 'Browse transparent BDT (৳) listings and connect directly with vetted Bangladeshi sellers.',
      },
      $setOnInsert: {
        title: 'Verified Local Craft, Tech & Trade',
        badgeText: 'Bangladeshi Marketplace',
        targetUrl: '/products',
        placement: 'hero',
        displayOrder: 1,
        isActive: true,
      },
    },
    { upsert: true }
  );

  logger.info('Seed completed successfully!');
  await disconnectDatabase();
}

runSeed().catch((err) => {
  logger.error({ err }, 'Seed failed');
  process.exit(1);
});

