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
    eyebrow: 'গোপনীয়তা ও তথ্য সুরক্ষা',
    title: 'দেইনেই প্রাইভেসি নীতিমালা',
    updated: 'সর্বশেষ হালনাগাদ: ডিসেম্বর ২০২৬',
    intro:
      'দেইনেই (DeyNey) একটি অ্যাকাউন্ট-বিহীন কমিউনিটি মার্কেটপ্লেস। এখানে পণ্য ব্রাউজ করতে, অর্ডার করতে কিংবা নিজের পণ্য বিক্রি বা বিনামূল্যে শেয়ার করতে কোনো ব্যবহারকারীর অ্যাকাউন্ট খুলতে হয় না। আপনার ব্যক্তিগত তথ্য কীভাবে সংগৃহীত, ব্যবহৃত ও সুরক্ষিত থাকে তা নিচে বিস্তারিতভাবে তুলে ধরা হলো।',
    cards: [
      {
        icon: Database,
        title: '১. আমরা কী কী তথ্য সংগ্রহ করি',
        points: [
          'স্বেচ্ছায় প্রদত্ত যোগাযোগ ও অর্ডার তথ্য: আপনি যখন সরাসরি অর্ডার করেন (/checkout), পণ্য পোস্ট করেন (/sell), কোনো পণ্যের বিষয়ে বার্তা পাঠান, বিক্রেতা রিপোর্ট করেন বা আমাদের সাথে যোগাযোগ করেন (/contact), তখন আপনার নাম, মোবাইল নম্বর, হোয়াটসঅ্যাপ নম্বর (প্রযোজ্য ক্ষেত্রে), ঐচ্ছিক ইমেইল এবং বিভাগ/জেলা/ঠিকানা সংগ্রহ করা হয়।',
          'প্রথম-পক্ষের বেনামি ভিজিটর ও সেশন তথ্য: সার্ভার থেকে একটি এনক্রিপ্টেড ও স্বাক্ষরিত httpOnly প্রথম-পক্ষের কুকি (bh_vid), ব্রাউজার ট্যাবের সেশন আইডি (bh_session_id) এবং ভাষার পছন্দ (deyney_lang) ব্যবহার করা হয়।',
          'আচরণগত ইন্টারঅ্যাকশন সিগন্যাল: পণ্যের পৃষ্ঠা দেখা, সময় কাটানো (dwell time), সার্চ শব্দ, ফিল্টার ও সর্টিং ব্যবহার এবং যোগাযোগ বা চ্যাট বাটনে ক্লিক করার মতো অজ্ঞাতনামা ইভেন্ট সংরক্ষণ করা হয়।',
        ],
      },
      {
        icon: Eye,
        title: '২. আপনার তথ্য যেভাবে ব্যবহৃত হয়',
        points: [
          'অর্ডার ও ডেলিভারি পরিচালনা: আপনার ক্যাশ অন ডেলিভারি অর্ডার নিশ্চিত করতে, ঠিকানা যাচাই করতে এবং কুরিয়ার সার্ভিসের মাধ্যমে পণ্য পৌঁছে দিতে।',
          'সরাসরি যোগাযোগ ও সহায়তা: বিক্রেতা বা দেইনেই সাপোর্ট টিমের সাথে আপনার বার্তা, লাইভ চ্যাট বা সাপোর্ট অনুরোধ সমন্বয় করতে।',
          'মার্কেটপ্লেস নিরাপত্তা ও রিপোর্ট পর্যালোচনা: প্রতারণা বা নীতিমালা ভঙ্গের রিপোর্ট যাচাই করে ক্ষতিকর বিজ্ঞাপন অপসারণ করতে।',
          'ব্যক্তিগতকৃত সুপারিশ (Recommendations): আপনার সাম্প্রতিক দেখা পণ্য (Recently Viewed) এবং একই ধরনের পণ্য (Similar Products) দেখানোর জন্য অজ্ঞাতনামা পছন্দ প্রোফাইল তৈরি করতে।',
        ],
      },
      {
        icon: Cookie,
        title: '৩. কুকি ও প্রথম-পক্ষের ট্র্যাকিং',
        points: [
          'দেইনেই কোনো তৃতীয়-পক্ষের বিজ্ঞাপন নেটওয়ার্ক, ট্র্যাকিং পিক্সেল বা ক্রস-সাইট মার্কেটিং কুকি ব্যবহার করে না।',
          'সব ভিজিটর শনাক্তকরণ আমাদের নিজস্ব সার্ভারে স্বাক্ষরিত httpOnly কুকি (bh_vid) দিয়ে সম্পন্ন হয়, যাতে ক্লায়েন্ট-সাইড স্ক্রিপ্টের মাধ্যমে তা পরিবর্তন করা না যায়।',
          'ভাষার পছন্দ সেশন কুকি (deyney_lang) হিসেবে থাকে এবং ব্রাউজার সেশন শেষে নতুন ভিজিটে বাংলা ভাষা ডিফল্ট হিসেবে চালু হয়।',
        ],
      },
      {
        icon: Clock,
        title: '৪. তথ্য সংরক্ষণ ও স্বয়ংক্রিয় অপসারণ',
        points: [
          'স্বয়ংক্রিয় মেয়াদোত্তীর্ণ ও ছবি অপসারণ: কমিউনিটি বিক্রেতার বিজ্ঞাপন অনুমোদনের ২ মাস পর স্বয়ংক্রিয়ভাবে আর্কাইভ হয়ে যায় এবং সংশ্লিষ্ট সব ছবি আমাদের ক্লাউড স্টোরেজ থেকে স্থায়ীভাবে মুছে ফেলা হয়।',
          'আচরণগত ডেটার মেয়াদ: বেনামি আচরণগত ইভেন্ট এবং সেশন ডেটা নির্ধারিত সময়সীমা শেষে ডাটাবেস থেকে স্বয়ংক্রিয়ভাবে মুছে যায়।',
          'অর্ডার ও রিপোর্ট রেকর্ড: লেনদেন সংক্রান্ত নথি ও নিরাপত্তা রিপোর্ট কেবল প্রয়োজনীয় প্রশাসনিক ও আইনি যাচাইয়ের জন্য সংরক্ষিত থাকে।',
        ],
      },
      {
        icon: Lock,
        title: '৫. আপনার নিয়ন্ত্রণ ও অধিকার',
        points: [
          'পার্সোনালাইজেশন নিয়ন্ত্রণ: আপনি যেকোনো সময় ব্যক্তিগতকৃত সুপারিশ (Personalized Recommendations) বন্ধ করতে পারেন। অপ্ট-আউট করলে আপনার অজ্ঞাতনামা পছন্দ প্রোফাইল আপডেট হওয়া বন্ধ থাকে।',
          'ইতিহাস মুছে ফেলার অধিকার: আপনি চাইলে এক ক্লিকেই আপনার ব্রাউজিং ও সার্চ ইতিহাস সার্ভার ও ব্রাউজার থেকে মুছে ফেলতে পারেন।',
          'তথ্য সংশোধন বা অপসারণের অনুরোধ: কোনো অর্ডার, বিজ্ঞাপন বা যোগাযোগের তথ্য সংশোধন কিংবা মুছে ফেলতে চাইলে আমাদের যোগাযোগ পৃষ্ঠার মাধ্যমে সরাসরি অনুরোধ জানাতে পারেন।',
        ],
      },
    ],
    controlsBtn: 'পার্সোনালাইজেশন ও ডেটা নিয়ন্ত্রণ খুলুন',
    contactCta: 'প্রাইভেসি সংক্রান্ত প্রশ্ন আছে? যোগাযোগ করুন',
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
      <section className="hero-canvas relative overflow-hidden rounded-lg border border-[#495057]/40 px-4 py-6 text-[#F8F9FA] shadow-md sm:px-9 sm:py-8">
        <div className="relative z-10 space-y-2 sm:space-y-2.5">
          <span className="inline-flex items-center gap-1.5 rounded border border-white/15 bg-white/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#DEE2E6] sm:px-3 sm:text-[11px]">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            {copy.eyebrow}
          </span>
          <h1 className="text-xl font-extrabold tracking-tight text-[#F8F9FA] sm:text-3xl">
            {copy.title}
          </h1>
          <p className="text-[11px] font-medium text-[#ADB5BD] sm:text-xs">{copy.updated}</p>
          <p className="max-w-3xl pt-1 text-xs leading-relaxed text-[#CED4DA] sm:text-sm">{copy.intro}</p>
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
          className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-md bg-brand-primary px-4 text-xs font-bold text-[#F8F9FA] shadow-sm transition-colors hover:bg-brand-secondary sm:w-auto"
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
