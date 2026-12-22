'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  Clock,
  Cookie,
  Database,
  Eye,
  Lock,
  Mail,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { useLanguage } from '@/lib/i18n';
import { useMarketplaceUi } from '@/components/Providers';
import { MOTION_EASE } from '@/components/MotionPrimitives';

const POLICY_SECTIONS = {
  bn: {
    eyebrow: 'প্রাইভেসি ও তথ্য সুরক্ষা',
    title: 'দেইনেই প্রাইভেসি নীতিমালা',
    updated: 'সর্বশেষ আপডেট: ডিসেম্বর ২০২৬',
    intro:
      'দেইনেই (DeyNey) বাংলাদেশের একটি উন্মুক্ত কমিউনিটি মার্কেটপ্লেস। এখানে পণ্য দেখতে, অর্ডার করতে কিংবা নিজের পণ্য বিক্রি বা বিনামূল্যে শেয়ার করতে আলাদা কোনো অ্যাকাউন্ট খুলতে হয় না। আপনার তথ্য কীভাবে সংগ্রহ, ব্যবহার ও সুরক্ষিত রাখা হয় তা নিচে সহজভাবে তুলে ধরা হলো।',
    cards: [
      {
        icon: Database,
        title: '১. আমরা কী কী তথ্য সংগ্রহ করি',
        points: [
          'অর্ডার ও যোগাযোগের তথ্য: আপনি যখন সরাসরি অর্ডার করেন (/checkout), বিজ্ঞাপন জমা দেন (/sell), কোনো পণ্য নিয়ে প্রশ্ন করেন, বিক্রেতার নামে রিপোর্ট করেন অথবা আমাদের সাথে যোগাযোগ করেন (/contact), তখন আপনার দেওয়া নাম, মোবাইল নম্বর, হোয়াটসঅ্যাপ নম্বর (প্রযোজ্য ক্ষেত্রে), ঐচ্ছিক ইমেইল এবং বিভাগ/জেলা ও ঠিকানা সংরক্ষণ করা হয়।',
          'নিরাপদ ভিজিটর ও সেশন কুকি: আপনার ব্রাউজিং অভিজ্ঞতা সহজ রাখতে আমাদের সার্ভার একটি স্বাক্ষরিত httpOnly ফার্স্ট-পার্টি কুকি (bh_vid), ব্রাউজার ট্যাবের সেশন আইডি (bh_session_id) এবং ভাষার পছন্দ (deyney_lang) ব্যবহার করে।',
          'সাধারণ ব্রাউজিং তথ্য: কোন পণ্য দেখা হয়েছে, কতক্ষণ দেখা হয়েছে, কী সার্চ করা হয়েছে বা কোন ফিল্টার ব্যবহার করা হয়েছে — ব্যক্তিগত পরিচয় ছাড়াই কেবল এই সাধারণ তথ্যগুলো পণ্যের সাজেশন উন্নত করতে রাখা হয়।',
        ],
      },
      {
        icon: Eye,
        title: '২. আপনার তথ্য কেন ব্যবহার করা হয়',
        points: [
          'অর্ডার ও ডেলিভারি সম্পন্ন করতে: আপনার ক্যাশ অন ডেলিভারি অর্ডার ফোনে নিশ্চিত করতে, ঠিকানা যাচাই করতে এবং কুরিয়ারের মাধ্যমে পণ্য পৌঁছে দিতে।',
          'সরাসরি যোগাযোগ ও কাস্টমার সাপোর্টে: বিক্রেতা বা দেইনেই সাপোর্ট টিমের কাছে আপনার বার্তা, লাইভ চ্যাট ও সহায়তার অনুরোধ পৌঁছে দিতে।',
          'মার্কেটপ্লেসের নিরাপত্তা রক্ষায়: প্রতারণা, ভুল তথ্য বা নিয়ম ভঙ্গের রিপোর্ট যাচাই করে ক্ষতিকর বিজ্ঞাপন দ্রুত সরিয়ে ফেলতে।',
          'মানানসই পণ্যের সাজেশন দেখাতে: আপনার "সম্প্রতি যা দেখেছেন" এবং "একই ধরনের আরও পণ্য" অংশে প্রাসঙ্গিক পণ্য তুলে ধরতে।',
        ],
      },
      {
        icon: Cookie,
        title: '৩. কুকি ও ফার্স্ট-পার্টি ট্র্যাকিং',
        points: [
          'দেইনেই কোনো থার্ড-পার্টি অ্যাড নেটওয়ার্ক, সোশ্যাল ট্র্যাকিং পিক্সেল বা অন্য ওয়েবসাইটে নজরদারির কুকি ব্যবহার করে না।',
          'ভিজিটর শনাক্তকরণ সম্পূর্ণ আমাদের নিজস্ব সার্ভারের নিরাপদ httpOnly কুকি (bh_vid) দিয়ে হয়, যা বাইরে থেকে বা ব্রাউজার স্ক্রিপ্ট দিয়ে জাল করা যায় না।',
          'ভাষার পছন্দ সেশন কুকি (deyney_lang) হিসেবে থাকে—ফলে নতুন ভিজিটে বাংলা ডিফল্ট থাকে এবং ব্রাউজ করার সময় আপনার বেছে নেওয়া ভাষা অটুট থাকে।',
        ],
      },
      {
        icon: Clock,
        title: '৪. তথ্য কতদিন থাকে ও কীভাবে মুছে যায়',
        points: [
          '২ মাস পর বিজ্ঞাপন ও ছবি স্বয়ংক্রিয়ভাবে মুছে যাওয়া: ব্যক্তিগত বিক্রেতার বিজ্ঞাপন অনুমোদনের ২ মাস পর স্বয়ংক্রিয়ভাবে বন্ধ হয়ে যায় এবং সংশ্লিষ্ট ছবিগুলো ক্লাউড স্টোরেজ থেকে স্থায়ীভাবে মুছে ফেলা হয়।',
          'ব্রাউজিং তথ্যের মেয়াদ: ব্যক্তিগত পরিচয়বিহীন ব্রাউজিং ও সার্চ ডেটা নির্ধারিত সময় পর ডাটাবেস থেকে আপনা-আপনি মুছে যায়।',
          'অর্ডার ও নিরাপত্তা রেকর্ড: ডেলিভারি যাচাই, অভিযোগ নিষ্পত্তি ও প্ল্যাটফর্মের নিরাপত্তার স্বার্থে কেবল প্রয়োজনীয় সময় পর্যন্ত অর্ডার ও রিপোর্টের তথ্য সংরক্ষিত থাকে।',
        ],
      },
      {
        icon: Lock,
        title: '৫. আপনার নিয়ন্ত্রণ ও অধিকার',
        points: [
          'পার্সোনালাইজেশন বন্ধ রাখার সুবিধা: নিচের সেটিংস বাটন থেকে আপনি যেকোনো সময় পছন্দভিত্তিক পণ্যের সাজেশন বন্ধ বা চালু করতে পারেন।',
          'হিস্ট্রি মুছে ফেলার সুবিধা: মাত্র এক ক্লিকেই আপনার ব্রাউজিং পছন্দ ও সার্চ হিস্ট্রি সার্ভার এবং ব্রাউজার থেকে মুছে ফেলতে পারবেন।',
          'তথ্য সংশোধন বা মুছে ফেলার অনুরোধ: আপনার দেওয়া কোনো বিজ্ঞাপন, অর্ডার বা যোগাযোগের তথ্য সংশোধন কিংবা মুছে ফেলতে চাইলে যোগাযোগ পেজ থেকে আমাদের জানাতে পারেন।',
        ],
      },
    ],
    controlsBtn: 'পার্সোনালাইজেশন ও ডেটা সেটিংস খুলুন',
    contactCta: 'প্রাইভেসি বিষয়ে প্রশ্ন আছে? যোগাযোগ করুন',
  },
  en: {
    eyebrow: 'Privacy & Data Protection',
    title: 'DeyNey Privacy Policy',
    updated: 'Last Updated: December 2026',
    intro:
      'DeyNey is an account-free community marketplace. You can browse listings, place direct orders, and sell or donate items without creating a customer account. This policy explains exactly what information we collect, how server-side tracking and recommendations operate, and how you control your data.',
    cards: [
      {
        icon: Database,
        title: '1. Information We Collect',
        points: [
          'Voluntary Contact, Order & Listing Details: When you place an order (/checkout), post a listing (/sell), send a product inquiry, report a seller, or contact support (/contact), we collect the name, Bangladeshi mobile number, WhatsApp number (if applicable), optional email, and division/district/street address you submit.',
          'First-Party Anonymous Visitor & Session Identifiers: Our server issues a cryptographically signed httpOnly cookie (bh_vid), pairs it with a tab-scoped session ID (bh_session_id in sessionStorage), and stores your session language preference (deyney_lang).',
          'Behavioral Interaction Signals: Anonymized marketplace events including product impressions, clicks, product views, dwell time, search queries, applied filters, sort changes, and contact/chat button clicks.',
        ],
      },
      {
        icon: Eye,
        title: '2. How We Use Your Information',
        points: [
          'Order Fulfillment & Delivery: Confirming Cash on Delivery orders, calculating inside/outside Dhaka delivery charges, and dispatching shipments via courier partners.',
          'Direct Communication & Support: Routing inquiries, live chat messages, and support requests to DeyNey Official staff or marketplace sellers.',
          'Marketplace Safety & Moderation: Reviewing seller reports alongside listing details to remove fraudulent or policy-violating listings.',
          'Personalized Discovery: Powering your "Recently Viewed" rail and "Similar Products" recommendations using time-decayed category, keyword, and price-band affinities.',
        ],
      },
      {
        icon: Cookie,
        title: '3. Cookies & First-Party Tracking',
        points: [
          'DeyNey does not load third-party ad networks, social tracking pixels, or cross-site marketing trackers.',
          'Visitor identity is managed strictly via our signed first-party httpOnly cookie (bh_vid), which cannot be tampered with or forged from client-side scripts.',
          'Language preference is stored as a session cookie (deyney_lang) so every new browser session starts in Bangla while keeping your active tab choice seamless across reloads.',
        ],
      },
      {
        icon: Clock,
        title: '4. Data Retention & Automatic Deletion',
        points: [
          '2-Month Listing & Media Cleanup: Community seller listings automatically expire and archive 2 months after approval, and all associated product images are permanently deleted from cloud storage.',
          'Behavioral Event TTL: Anonymous behavioral events and visitor preference snapshots automatically expire after the configured retention window.',
          'Order & Safety Records: Order records and submitted seller reports are retained only as long as needed for delivery verification, dispute resolution, and marketplace safety.',
        ],
      },
      {
        icon: Lock,
        title: '5. Your Privacy Controls & Rights',
        points: [
          'Opt Out of Personalization: You can disable personalized behavioral profiling at any time using the Personalization Controls dialog below.',
          'Erase Anonymous History: You can clear your server-side behavioral profile and local search history at any time.',
          'Access or Deletion Requests: To update or remove contact details from a submitted listing or order, reach out anytime via our Contact Us page.',
        ],
      },
    ],
    controlsBtn: 'Open Personalization & Data Controls',
    contactCta: 'Have a privacy question? Contact Us',
  },
} as const;

export default function PrivacyPage() {
  const { lang } = useLanguage();
  const { openPrivacy } = useMarketplaceUi();
  const copy = POLICY_SECTIONS[lang];

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: MOTION_EASE }}
      className="mx-auto max-w-4xl space-y-6 pb-8"
    >
      {/* Header Banner */}
      <section className="hero-canvas relative overflow-hidden rounded-lg border border-[#545659]/40 px-4 py-6 text-[#fafafa] shadow-md sm:px-9 sm:py-8">
        <div className="relative z-10 space-y-2 sm:space-y-2.5">
          <span className="inline-flex items-center gap-1.5 rounded border border-white/15 bg-white/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#e5e5e6] sm:px-3 sm:text-[11px]">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            {copy.eyebrow}
          </span>
          <h1 className="text-xl font-extrabold tracking-tight text-[#fafafa] sm:text-3xl">
            {copy.title}
          </h1>
          <p className="text-[11px] font-medium text-[#989a9e] sm:text-xs">{copy.updated}</p>
          <p className="max-w-3xl pt-1 text-xs leading-relaxed text-[#d5d6d7] sm:text-sm">{copy.intro}</p>
        </div>
      </section>

      {/* Policy Sections */}
      <div className="space-y-4">
        {copy.cards.map((section) => {
          const Icon = section.icon;
          return (
            <section
              key={section.title}
              className="rounded-lg border border-border bg-surface p-4 shadow-sm sm:p-6"
            >
              <div className="flex items-center gap-2.5 border-b border-border pb-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border bg-surface-warm text-brand-primary sm:h-8 sm:w-8">
                  <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                </span>
                <h2 className="text-sm font-extrabold text-ink-primary sm:text-base">{section.title}</h2>
              </div>
              <ul className="mt-3 list-disc space-y-2 pl-4 text-xs leading-relaxed text-ink-secondary sm:mt-3.5 sm:pl-5 sm:text-sm">
                {section.points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      {/* Personalization Controls & Contact Actions */}
      <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4 shadow-sm sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:p-5">
        <button
          type="button"
          onClick={openPrivacy}
          className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-md bg-brand-primary px-4 text-xs font-bold text-[#fafafa] shadow-sm transition-colors hover:bg-brand-secondary sm:w-auto"
        >
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          {copy.controlsBtn}
        </button>
        <Link
          href="/contact"
          className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-md border border-border bg-surface-warm px-4 text-xs font-bold text-ink-primary transition-colors hover:border-brand-primary sm:w-auto"
        >
          <Mail className="h-4 w-4" aria-hidden="true" />
          {copy.contactCta}
        </Link>
      </div>
    </motion.div>
  );
}
