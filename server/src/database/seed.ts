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
  const sampleProducts = [
    {
      title: '84-Count Half-Silk Dhakaiya Jamdani Saree (Emerald & Gold)',
      titleBn: '৮৪ কাউন্ট হাফ-সিল্ক ঢাকাইয়া জামদানি শাড়ি',
      slug: '84-count-half-silk-dhakaiya-jamdani-emerald',
      shortDescription: 'Authentic handwoven Rupganj Jamdani saree with intricate terchha motif and zari border.',
      description: 'Woven over 18 days by master artisans in Noapara Jamdani Palli, Narayanganj. Lightweight, breathable 84-count warp with shimmering gold zari work suitable for Eid, weddings, and cultural celebrations.',
      categoryId: catMap.get('handloom-fashion')._id,
      subcategoryId: catMap.get('jamdani-muslin')._id,
      vendorId: jamdaniVendor._id,
      ownershipType: 'vendor',
      priceType: 'fixed',
      price: 12500,
      specifications: { Material: 'Half-Silk Cotton', Origin: 'Rupganj, Narayanganj', Count: '84 Count', Length: '12 Haat + Blouse Piece' },
      availability: 'in_stock',
      inventoryQuantity: 8,
      searchKeywords: ['jamdani', 'saree', 'handloom', 'dhakaiya', 'eid'],
      status: 'approved',
      isFeatured: true,
      popularityScore: 28,
      viewCount: 64,
      locationDistrict: 'Narayanganj',
      bg: '#EEF4F1',
      accent: '#135D4F',
    },
    {
      title: 'Pure Cotton Tangail Taant Saree — Terracotta Border',
      titleBn: 'খাঁটি সুতি টাঙ্গাইল তাঁতের শাড়ি',
      slug: 'pure-cotton-tangail-taant-saree-terracotta',
      shortDescription: 'Soft daily-wear Tangail handloom cotton saree crafted for humid Bangladeshi weather.',
      description: '100% combed cotton Tangail taant saree with breathable weave and classic terracotta par. Ideal for office wear and daytime events.',
      categoryId: catMap.get('handloom-fashion')._id,
      subcategoryId: catMap.get('jamdani-muslin')._id,
      vendorId: jamdaniVendor._id,
      ownershipType: 'vendor',
      priceType: 'fixed',
      price: 2450,
      specifications: { Material: '100% Cotton', Origin: 'Tangail', Care: 'Gentle hand wash' },
      availability: 'in_stock',
      inventoryQuantity: 22,
      searchKeywords: ['tangail', 'taant', 'cotton', 'saree'],
      status: 'approved',
      isFeatured: false,
      popularityScore: 19,
      viewCount: 41,
      locationDistrict: 'Narayanganj',
      bg: '#F7F2EB',
      accent: '#B96B33',
    },
    {
      title: '1200VA Pure Sine Wave IPS & Solar Hybrid Inverter',
      titleBn: '১২০০ ভিএ পিওর সাইন ওয়েভ সোলার আইপিএস',
      slug: '1200va-pure-sine-wave-ips-solar-hybrid',
      shortDescription: 'Reliable home & office backup inverter with fast battery charging and overload protection.',
      description: 'Designed for Bangladesh grid conditions with wide input voltage window (100V–280V), intelligent battery management, and dual solar/grid charging support.',
      categoryId: catMap.get('electronics-gadgets')._id,
      subcategoryId: catMap.get('solar-power-backup')._id,
      vendorId: techVendor._id,
      ownershipType: 'vendor',
      priceType: 'fixed',
      price: 16800,
      specifications: { Capacity: '1200VA / 960W', Waveform: 'Pure Sine Wave', Warranty: '24 Months Service', Brand: 'VoltaBD' },
      availability: 'in_stock',
      inventoryQuantity: 14,
      searchKeywords: ['ips', 'inverter', 'solar', 'power backup', 'electronics'],
      status: 'approved',
      isFeatured: true,
      popularityScore: 34,
      viewCount: 89,
      locationDistrict: 'Dhaka',
      bg: '#EDF3F4',
      accent: '#247C6B',
    },
    {
      title: 'Dual-Band Wi-Fi 6 Gigabit Mesh Router (3-Pack)',
      titleBn: 'ওয়াই-ফাই ৬ গিগাবিট মেশ রাউটার',
      slug: 'dual-band-wifi-6-gigabit-mesh-router',
      shortDescription: 'Whole-home high-speed wireless coverage for multi-floor apartments and offices in Dhaka.',
      description: 'AX3000 dual-band mesh system covering up to 5,500 sq ft with seamless roaming, parental controls, and gigabit Ethernet backhaul.',
      categoryId: catMap.get('electronics-gadgets')._id,
      vendorId: techVendor._id,
      ownershipType: 'vendor',
      priceType: 'starting',
      price: 9200,
      specifications: { Standard: 'Wi-Fi 6 (802.11ax)', Ports: '3x Gigabit LAN/WAN', Warranty: '1 Year Official' },
      availability: 'in_stock',
      inventoryQuantity: 9,
      searchKeywords: ['router', 'wifi 6', 'mesh', 'networking', 'internet'],
      status: 'approved',
      isFeatured: true,
      popularityScore: 22,
      viewCount: 52,
      locationDistrict: 'Dhaka',
      bg: '#EFF2F6',
      accent: '#1D4ED8',
    },
    {
      title: 'Handcrafted Golden Jute Woven Storage Basket Set (3 Pcs)',
      titleBn: 'হাতে তৈরি সোনালি পাটের ঝুড়ি সেট',
      slug: 'handcrafted-golden-jute-woven-basket-set',
      shortDescription: 'Export-grade natural Bangladeshi jute storage baskets with cotton-braided handles.',
      description: 'Curated directly by BongoHaat Marketplace Craft Division from women-led artisan cooperatives in Bogura and Jamalpur. Durable, eco-friendly, and chemical-free.',
      categoryId: catMap.get('home-craft')._id,
      subcategoryId: catMap.get('jute-cane-decor')._id,
      vendorId: null,
      ownershipType: 'admin',
      priceType: 'fixed',
      price: 1850,
      specifications: { Material: '100% Natural Jute', Origin: 'Bogura, Bangladesh', Pieces: '3 Nested Baskets' },
      availability: 'in_stock',
      inventoryQuantity: 35,
      searchKeywords: ['jute', 'basket', 'craft', 'decor', 'eco friendly'],
      status: 'approved',
      isFeatured: true,
      popularityScore: 26,
      viewCount: 57,
      locationDistrict: 'Dhaka',
      bg: '#F7F5EE',
      accent: '#A16207',
    },
    {
      title: 'Sundarbans Raw Khulna Mangrove Honey (1 Kg Glass Jar)',
      titleBn: 'সুন্দরবনের খাঁটি মধু (১ কেজি)',
      slug: 'sundarbans-raw-khulna-mangrove-honey-1kg',
      shortDescription: 'Unprocessed seasonal Sundarbans Khalisha flower honey tested for purity.',
      description: 'Sourced from licensed honey collectors in Satkhira and Khulna edges of the Sundarbans. Cold-filtered and packed in food-grade sealed glass jars.',
      categoryId: catMap.get('agro-specialty-food')._id,
      vendorId: null,
      ownershipType: 'admin',
      priceType: 'fixed',
      price: 1350,
      specifications: { Origin: 'Satkhira / Sundarbans', 'Net Weight': '1000g', Packaging: 'Sealed Glass Jar' },
      availability: 'in_stock',
      inventoryQuantity: 48,
      searchKeywords: ['honey', 'sundarbans', 'organic', 'agro', 'khulna'],
      status: 'approved',
      isFeatured: true,
      popularityScore: 31,
      viewCount: 73,
      locationDistrict: 'Khulna',
      bg: '#FAF3E3',
      accent: '#B45309',
    },
    {
      title: 'Commercial Garment Steam Iron & Boiler Unit (Custom Quote)',
      titleBn: 'কমার্শিয়াল গার্মেন্টস স্টিম আয়রন ও বয়লার',
      slug: 'commercial-garment-steam-iron-boiler-unit',
      shortDescription: 'Heavy-duty industrial steam pressing system for tailoring studios and RMG sample rooms.',
      description: 'Available in 3.5L and 5L stainless-steel boiler configurations with nationwide installation support. Contact for bulk factory pricing.',
      categoryId: catMap.get('industrial-machinery')._id,
      vendorId: techVendor._id,
      ownershipType: 'vendor',
      priceType: 'on_request',
      price: null,
      specifications: { Capacity: '3.5L / 5L Boiler', Voltage: '220V Single Phase', Warranty: '1 Year Parts' },
      availability: 'made_to_order',
      inventoryQuantity: null,
      searchKeywords: ['boiler', 'steam iron', 'garment', 'industrial', 'machinery'],
      status: 'approved',
      isFeatured: false,
      popularityScore: 14,
      viewCount: 29,
      locationDistrict: 'Dhaka',
      bg: '#F1F3F5',
      accent: '#334155',
    },
    {
      title: 'Hand-Embroidered Nakshi Kantha Throw Blanket (Pending Review)',
      titleBn: 'হাতে সেলাই করা নকশী কাঁথা',
      slug: 'hand-embroidered-nakshi-kantha-throw-blanket',
      shortDescription: 'Traditional Jamalpur Nakshi Kantha stitched on soft layered cotton voile.',
      description: 'Submitted by Narayanganj Jamdani & Loom House for marketplace moderation review.',
      categoryId: catMap.get('home-craft')._id,
      vendorId: jamdaniVendor._id,
      ownershipType: 'vendor',
      priceType: 'fixed',
      price: 4200,
      specifications: { Material: 'Cotton Voile', Origin: 'Jamalpur', Size: '7ft x 8ft' },
      availability: 'in_stock',
      inventoryQuantity: 6,
      searchKeywords: ['nakshi kantha', 'craft', 'blanket'],
      status: 'pending_review',
      isFeatured: false,
      popularityScore: 0,
      viewCount: 0,
      locationDistrict: 'Narayanganj',
      bg: '#F9F3EE',
      accent: '#9A3412',
    },
  ];

  const photoMap: Record<string, string> = {
    '84-count-half-silk-dhakaiya-jamdani-emerald': 'jamdani-saree.jpg',
    'pure-cotton-tangail-taant-saree-terracotta': 'tangail-saree.jpg',
    '1200va-pure-sine-wave-ips-solar-hybrid': 'solar-ips.jpg',
    'dual-band-wifi-6-gigabit-mesh-router': 'wifi-router.jpg',
    'handcrafted-golden-jute-woven-basket-set': 'jute-baskets.jpg',
    'sundarbans-raw-khulna-mangrove-honey-1kg': 'sundarbans-honey.jpg',
    'commercial-garment-steam-iron-boiler-unit': 'steam-boiler.jpg',
    'hand-embroidered-nakshi-kantha-throw-blanket': 'nakshi-kantha.jpg',
  };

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
