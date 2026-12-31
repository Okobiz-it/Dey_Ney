export type LegalPageSlug = 'privacy' | 'terms';

export interface LegalLocaleContent {
  eyebrow: string;
  title: string;
  updated: string;
  intro: string;
  content: string;
}

export interface LegalPageContent {
  slug: LegalPageSlug;
  en: LegalLocaleContent;
  bn: LegalLocaleContent;
}
