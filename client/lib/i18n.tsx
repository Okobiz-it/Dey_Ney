'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';

export type AppLang = 'bn' | 'en';

const STORAGE_KEY = 'deyney_lang';

export const TRANSLATIONS = {
  bn: {
    nav: {
      home: 'হোম',
      shop: 'শপ',
      sell: 'বিক্রি করুন',
      deals: 'সেরা ডিল',
      donate: 'ফ্রি দিন',
      allBangladesh: 'সারা বাংলাদেশ',
      searchPlaceholder: 'পণ্য খুঁজুন...',
      searchBtn: 'খুঁজুন',
      sellProductsBtn: 'পণ্য বিক্রি করুন',
      categories: 'ক্যাটাগরি',
      recentSearches: 'সাম্প্রতিক অনুসন্ধান',
      products: 'পণ্যসমূহ',
      privacySettings: 'প্রাইভেসি সেটিংস',
    },
    hero: {
      title: 'কিনুন। বেচুন। শেয়ার করুন। যত্ন নিন।',
      subtitle: 'ভালোবাসা ও বিশ্বাসের একটি মার্কেটপ্লেস।',
      cta: 'এখনই দেখুন',
    },
    quickCards: {
      buy: 'পণ্য কিনুন',
      buySub: 'যাচাইকৃত পণ্য ব্রাউজ করুন',
      sell: 'পণ্য বিক্রি করুন',
      sellSub: 'অ্যাকাউন্ট ছাড়াই পোস্ট করুন',
      deals: 'সেরা ডিল',
      dealsSub: 'সাশ্রয়ী মূল্যে দারুণ অফার',
      free: 'ফ্রি দিন',
      freeSub: 'প্রয়োজনীয় জিনিস শেয়ার করুন',
    },
    home: {
      categories: 'ক্যাটাগরি',
      pickedForYou: 'আপনার জন্য বাছাইকৃত',
      trendingNow: 'এখন জনপ্রিয়',
      recentlyViewed: 'সম্প্রতি দেখা হয়েছে',
      featured: 'বিশেষ কালেকশন',
      latestArrivals: 'সর্বশেষ পণ্য',
      viewAllProducts: 'সব পণ্য দেখুন',
      noListings: 'এখনো কোনো পণ্য প্রকাশিত হয়নি।',
      districtBannerTitle: 'দেশের ৬৪ জেলায় বিক্রি করুন দেয়নে-তে',
      districtBannerSub:
        'কোনো অ্যাকাউন্ট ছাড়াই আপনার পণ্যের বিজ্ঞাপন দিন। অ্যাডমিন অনুমোদনের পর বিজ্ঞাপনটি ২ মাস সক্রিয় থাকবে।',
      districtBannerCta: 'বিজ্ঞাপন দিন',
    },
    card: {
      viewDetails: 'বিস্তারিত দেখুন',
      giveForFree: 'ফ্রি / দান',
      priceOnRequest: 'আলোচনা সাপেক্ষে',
      fromPrefix: 'শুরু ',
      officialSeller: 'দেয়নে অফিশিয়াল',
      communitySeller: 'বিক্রেতা',
    },
    catalog: {
      catalogTitle: 'মার্কেটপ্লেস ক্যাটালগ',
      resultsFor: 'ফলাফল:',
      listingsAvailable: 'টি যাচাইকৃত পণ্য পাওয়া গেছে',
      acrossBangladesh: 'সারা বাংলাদেশে',
      inDistrict: 'জেলায়',
      loadingListings: 'পণ্য লোড হচ্ছে...',
      filters: 'ফিল্টার',
      sortNewest: 'সাজান: নতুন',
      sortPopular: 'সাজান: জনপ্রিয়',
      sortPriceAsc: 'দাম: কম থেকে বেশি',
      sortPriceDesc: 'দাম: বেশি থেকে কম',
      sortRelevance: 'প্রাসঙ্গিকতা',
      clearAll: 'সব মুছুন',
      categories: 'ক্যাটাগরি',
      allCategories: 'সব ক্যাটাগরি',
      location: 'অবস্থান',
      priceBdt: 'মূল্য (৳)',
      clear: 'মুছুন',
      apply: 'প্রয়োগ করুন',
      sellerType: 'বিক্রেতার ধরন',
      allSellers: 'সব বিক্রেতা',
      official: 'দেয়নে অফিশিয়াল',
      communitySellers: 'কমিউনিটি বিক্রেতা',
      listingType: 'বিজ্ঞাপনের ধরন',
      allListings: 'সব বিজ্ঞাপন',
      forSale: 'বিক্রয়ের জন্য',
      greatDeals: 'সেরা ডিল',
      giveForFree: 'ফ্রি / দান',
      condition: 'পণ্যের অবস্থা',
      anyCondition: 'যেকোনো অবস্থা',
      condNew: 'নতুন',
      condLikeNew: 'প্রায় নতুন',
      condGood: 'ভালো অবস্থা',
      condFair: 'মোটামুটি ভালো',
      condUsed: 'ব্যবহৃত',
      availability: 'স্টক অবস্থা',
      anyAvailability: 'সব স্টক',
      inStock: 'স্টকে আছে',
      madeToOrder: 'অর্ডার অনুযায়ী তৈরি',
      outOfStock: 'স্টক নেই',
      pricingDelivery: 'মূল্য ও ডেলিভারি',
      deliveryOnly: 'শুধু ডেলিভারিযোগ্য পণ্য',
      noMatchesTitle: 'কোনো মিল পাওয়া যায়নি',
      noMatchesSub: 'দামের সীমা বাড়িয়ে বা ফিল্টার পরিবর্তন করে আবার চেষ্টা করুন।',
      resetFilters: 'ফিল্টার রিসেট করুন',
      prev: 'পূর্ববর্তী',
      next: 'পরবর্তী',
    },
    detail: {
      back: 'ফিরে যান',
      description: 'পণ্যের বিবরণ',
      showContact: 'মোবাইল নম্বর দেখুন',
      sendInquiry: 'বার্তা পাঠান',
      requestCallback: 'কলব্যাক অনুরোধ করুন',
      chatAdmin: 'দেয়নে অ্যাডমিনের সাথে চ্যাট',
      chatSeller: 'বিক্রেতার সাথে চ্যাট করুন',
      safetyTips: 'নিরাপত্তা পরামর্শ',
      tip1: 'যাচাই না করে অগ্রিম টাকা পাঠানো থেকে বিরত থাকুন',
      tip2: 'পণ্য হাতে পেয়ে গুণগত মান ও বিবরণ যাচাই করুন',
      tip3: 'নিরাপদ যোগাযোগের জন্য দেয়নে লাইভ চ্যাট বা ইনকোয়ারি ব্যবহার করুন',
      sendDirectInquiry: 'সরাসরি বার্তা পাঠান',
      similarProducts: 'অনুরূপ পণ্য',
      fixedPrice: 'নির্ধারিত মূল্য',
      startingPrice: 'শুরুর মূল্য',
      quotePrice: 'দামের জন্য যোগাযোগ করুন',
      freeGiveaway: 'বিনামূল্যে শেয়ার / দান',
    },
    sell: {
      heading: 'দেয়নে-তে পণ্য বিক্রি বা শেয়ার করুন',
      subheading:
        'কোনো অ্যাকাউন্টের প্রয়োজন নেই। নিচের তথ্য পূরণ করে জমা দিন — অ্যাডমিন যাচাইয়ের পর আপনার বিজ্ঞাপনটি ২ মাস লাইভ থাকবে।',
      expiryWarningTitle: 'গুরুত্বপূর্ণ সতর্কবার্তা: ২ মাস পর স্বয়ংক্রিয়ভাবে আনলিস্ট',
      expiryWarningBody:
        'অ্যাডমিন অনুমোদনের পর আপনার পণ্যটি ঠিক ২ মাস (৬০ দিন) মার্কেটপ্লেসে সক্রিয় থাকবে এবং ২ মাস পর স্বয়ংক্রিয়ভাবে ওয়েবসাইট থেকে আনলিস্ট হয়ে যাবে।',
      step1: '১. আপনার যোগাযোগের তথ্য',
      nameLabel: 'আপনার নাম *',
      mobileLabel: 'মোবাইল নম্বর (বাংলাদেশ) *',
      whatsappLabel: 'হোয়াটসঅ্যাপ নম্বর *',
      districtLabel: 'জেলা / অবস্থান *',
      emailLabel: 'ইমেইল (ঐচ্ছিক)',
      step2: '২. পণ্যের বিবরণ',
      productName: 'পণ্যের নাম *',
      category: 'ক্যাটাগরি *',
      selectCategory: 'ক্যাটাগরি নির্বাচন করুন',
      subcategory: 'সাব-ক্যাটাগরি (ঐচ্ছিক)',
      condition: 'পণ্যের অবস্থা *',
      listingType: 'বিজ্ঞাপনের ধরন *',
      pricingOption: 'মূল্যের ধরন',
      priceBdt: 'মূল্য (৳) *',
      description: 'পণ্যের বিস্তারিত বিবরণ *',
      deliveryAvailable: 'সারা বাংলাদেশে কুরিয়ার / ডেলিভারি সুবিধা আছে',
      step3: '৩. পণ্যের ছবি * (সর্বোচ্চ ৩টি)',
      addPhotos: 'ছবি যোগ করুন',
      uploading: 'আপলোড হচ্ছে...',
      photoHint: 'পরিষ্কার JPEG, PNG বা WebP ছবি আপলোড করুন (সর্বোচ্চ ৩টি)।',
      submitBtn: 'অ্যাডমিন রিভিউয়ের জন্য জমা দিন',
      submitting: 'জমা হচ্ছে...',
      successTitle: 'বিজ্ঞাপনটি রিভিউয়ের জন্য জমা হয়েছে!',
      successBody:
        'ধন্যবাদ! আপনার পণ্যটি দেয়নে অ্যাডমিন রিভিউ তালিকায় পাঠানো হয়েছে। অনুমোদিত হলে এটি স্বয়ংক্রিয়ভাবে ২ মাস সক্রিয় থাকবে।',
      browseBtn: 'মার্কেটপ্লেস দেখুন',
      postAnotherBtn: 'আরেকটি পণ্য যোগ করুন',
    },
    chat: {
      title: 'দেয়নে অফিশিয়াল সাপোর্ট',
      adminOnline: 'অ্যাডমিন অনলাইনে আছেন',
      adminOffline: 'অ্যাডমিন অফলাইনে · বার্তা সংরক্ষিত',
      autoClear: '২৪ ঘণ্টা পর অটো-ডিলিট',
      offlineNotice: 'অ্যাডমিন এখন অফলাইনে। আপনি যেকোনো সময় বার্তা পাঠাতে পারেন।',
      callback: 'কলব্যাক',
      currentProduct: 'বর্তমান পণ্য:',
      sayHello: 'হ্যালো বলুন! পণ্য, দাম বা ডেলিভারি সম্পর্কে জানতে চান।',
      placeholderOnline: 'বার্তা লিখুন...',
      placeholderOffline: 'বার্তা লিখে রাখুন, অ্যাডমিন দেখলে উত্তর দেবেন...',
    },
    footer: {
      tagline: 'কিনুন। বেচুন। শেয়ার করুন। যত্ন নিন। সারা বাংলাদেশের ৬৪ জেলার বিশ্বস্ত কমিউনিটি মার্কেটপ্লেস।',
      marketplace: 'মার্কেটপ্লেস',
      shopAll: 'সব পণ্য দেখুন',
      deals: 'সেরা ডিল',
      free: 'ফ্রি দিন',
      sellManage: 'বিক্রি ও পরিচালনা',
      sellNoAccount: 'পণ্য বিক্রি করুন (অ্যাকাউন্ট ছাড়াই)',
      adminLogin: 'অ্যাডমিন লগইন',
      privacy: 'গোপনীয়তা',
      personalization: 'পার্সোনালাইজেশন',
      privacyNotice: 'গোপনীয়তা নীতি',
    },
  },
  en: {
    nav: {
      home: 'Home',
      shop: 'Shop',
      sell: 'Sell',
      deals: 'Deals',
      donate: 'Donate',
      allBangladesh: 'All Bangladesh',
      searchPlaceholder: 'Search products...',
      searchBtn: 'Search',
      sellProductsBtn: 'Sell Products',
      categories: 'Categories',
      recentSearches: 'Recent Searches',
      products: 'Products',
      privacySettings: 'Privacy Settings',
    },
    hero: {
      title: 'Buy. Sell. Share. Care.',
      subtitle: 'A marketplace with a heart.',
      cta: 'Explore Now',
    },
    quickCards: {
      buy: 'Buy Products',
      buySub: 'Browse verified listings',
      sell: 'Sell Products',
      sellSub: 'Post without an account',
      deals: 'Get Great Deals',
      dealsSub: 'Save on curated offers',
      free: 'Give for Free',
      freeSub: 'Share items with care',
    },
    home: {
      categories: 'Categories',
      pickedForYou: 'Picked for you',
      trendingNow: 'Trending Now',
      recentlyViewed: 'Recently Viewed',
      featured: 'Featured',
      latestArrivals: 'Latest Arrivals',
      viewAllProducts: 'View all products',
      noListings: 'No listings published yet.',
      districtBannerTitle: 'Sell Across 64 Districts on DeyNey',
      districtBannerSub:
        'Post your listing without creating an account. Admin-reviewed listings stay active for 2 months.',
      districtBannerCta: 'Sell a Product',
    },
    card: {
      viewDetails: 'View Details',
      giveForFree: 'Give for Free',
      priceOnRequest: 'Price on request',
      fromPrefix: 'From ',
      officialSeller: 'DeyNey Official',
      communitySeller: 'Community Seller',
    },
    catalog: {
      catalogTitle: 'Marketplace Product Catalog',
      resultsFor: 'Results for',
      listingsAvailable: 'verified listings available',
      acrossBangladesh: 'across Bangladesh',
      inDistrict: 'in',
      loadingListings: 'Loading listings...',
      filters: 'Filters',
      sortNewest: 'Sort: Newest',
      sortPopular: 'Sort: Most Popular',
      sortPriceAsc: 'Price: Low to High',
      sortPriceDesc: 'Price: High to Low',
      sortRelevance: 'Sort: Relevance',
      clearAll: 'Reset all',
      categories: 'Categories',
      allCategories: 'All Categories',
      location: 'Location',
      priceBdt: 'Price, BDT (৳)',
      clear: 'Clear',
      apply: 'Apply',
      sellerType: 'Seller Type',
      allSellers: 'All Sellers',
      official: 'DeyNey Official',
      communitySellers: 'Community Sellers',
      listingType: 'Listing Type',
      allListings: 'All Listings',
      forSale: 'For Sale',
      greatDeals: 'Great Deals',
      giveForFree: 'Give for Free',
      condition: 'Condition',
      anyCondition: 'Any Condition',
      condNew: 'Brand New',
      condLikeNew: 'Like New',
      condGood: 'Good',
      condFair: 'Fair',
      condUsed: 'Used',
      availability: 'Availability',
      anyAvailability: 'Any Availability',
      inStock: 'In Stock',
      madeToOrder: 'Made to Order',
      outOfStock: 'Out of Stock',
      pricingDelivery: 'Pricing & Delivery',
      deliveryOnly: 'Delivery Available Only',
      noMatchesTitle: 'No matching listings found',
      noMatchesSub: 'Try clearing a few filters, expanding your price range, or selecting All Bangladesh.',
      resetFilters: 'Reset Filters',
      prev: 'Previous',
      next: 'Next',
    },
    detail: {
      back: 'Back',
      description: 'Description',
      showContact: 'Show Mobile Number',
      sendInquiry: 'Send Inquiry',
      requestCallback: 'Request call back',
      chatAdmin: 'Chat with DeyNey Admin',
      chatSeller: 'Chat with seller',
      safetyTips: 'Safety tips',
      tip1: 'Avoid paying in advance without verifying the seller',
      tip2: 'Inspect product specs and quality upon delivery',
      tip3: 'Use DeyNey Live Chat or Inquiry for recorded communication',
      sendDirectInquiry: 'Send Direct Inquiry',
      similarProducts: 'Similar Products',
      fixedPrice: 'Fixed price',
      startingPrice: 'Starting price',
      quotePrice: 'Contact for quotation',
      freeGiveaway: 'Free community giveaway',
    },
    sell: {
      heading: 'Sell or Share a Product on DeyNey',
      subheading:
        'No account needed. Fill out your contact and product details below — admin approves listings before publication, and approved listings remain active for 2 months.',
      expiryWarningTitle: 'Auto-Unlist Notice: Active for 2 Months Only',
      expiryWarningBody:
        'Once approved by admin, your listing stays live for 2 months and will automatically unlist from the marketplace after 2 months.',
      step1: '1. Your Contact Details',
      nameLabel: 'Your Name *',
      mobileLabel: 'Mobile Number (BD) *',
      whatsappLabel: 'WhatsApp Number *',
      districtLabel: 'Location / District *',
      emailLabel: 'Email (Optional)',
      step2: '2. Product Details',
      productName: 'Product Name *',
      category: 'Category *',
      selectCategory: 'Select Category',
      subcategory: 'Subcategory (Optional)',
      condition: 'Product Condition *',
      listingType: 'Listing Type *',
      pricingOption: 'Pricing Option',
      priceBdt: 'Price (BDT ৳) *',
      description: 'Product Description *',
      deliveryAvailable: 'Courier / Delivery Available Across Bangladesh',
      step3: '3. Product Photos * (Up to 3)',
      addPhotos: 'Add Photos',
      uploading: 'Uploading...',
      photoHint: 'Click Add Photos to upload clear JPEG, PNG, or WebP photos (maximum 3 photos).',
      submitBtn: 'Submit Listing for Admin Review',
      submitting: 'Submitting Listing...',
      successTitle: 'Listing Submitted for Review!',
      successBody:
        'Thank you! Your listing has been sent to the DeyNey admin review queue. Once approved, it will go live on the marketplace automatically for 2 months.',
      browseBtn: 'Browse Marketplace',
      postAnotherBtn: 'Post Another Item',
    },
    chat: {
      title: 'DeyNey Official Support',
      adminOnline: 'Admin Online',
      adminOffline: 'Admin Offline · Messages saved',
      autoClear: '24h auto-clear',
      offlineNotice: 'Admin is offline. Send your message anytime—it is saved for them.',
      callback: 'Callback',
      currentProduct: 'Current product:',
      sayHello: 'Say hello! Ask about specs, pricing, or delivery across Bangladesh.',
      placeholderOnline: 'Write a message...',
      placeholderOffline: 'Leave a message for when admin is online...',
    },
    footer: {
      tagline: 'Buy. Sell. Share. Care. A trusted Bangladeshi community marketplace across 64 districts.',
      marketplace: 'Marketplace',
      shopAll: 'Shop All Products',
      deals: 'Great Deals',
      free: 'Give for Free',
      sellManage: 'Sell & Manage',
      sellNoAccount: 'Sell a Product (No Account Needed)',
      adminLogin: 'Admin Login',
      privacy: 'Privacy',
      personalization: 'Personalization',
      privacyNotice: 'Privacy Notice',
    },
  },
} as const;

interface LanguageContextValue {
  lang: AppLang;
  setLang: (lang: AppLang) => void;
  t: (typeof TRANSLATIONS)['bn'] | (typeof TRANSLATIONS)['en'];
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'bn',
  setLang: () => undefined,
  t: TRANSLATIONS.bn,
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<AppLang>('bn');

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === 'en' || saved === 'bn') {
        setLangState(saved);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const setLang = (next: AppLang) => {
    setLangState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
      document.documentElement.lang = next;
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <LanguageContext.Provider value={{ lang, setLang, t: TRANSLATIONS[lang] }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
