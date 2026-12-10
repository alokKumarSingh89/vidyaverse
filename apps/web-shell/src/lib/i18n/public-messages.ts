export const supportedLocales = ['en', 'hi'] as const;

export type Locale = (typeof supportedLocales)[number];

const en = {
  tagline: 'Discover. Explore. Understand.',
  explore: 'Explore',
  howItWorks: 'How it works',
  forParents: 'For parents',
  login: 'Log in',
  getStarted: 'Get started',
  tryDemo: 'Try interactive demo',
  previous: 'Previous items',
  next: 'Next items',
  loading: 'Loading...',
  empty: 'No items available.',
  error: 'Something went wrong.',
  retry: 'Try again',
  success: 'Completed successfully.',
  language: 'Language',
  demoNotice: 'Demonstration with sample content.',
} as const;

export type PublicMessageKey = keyof typeof en;

const hi: Record<PublicMessageKey, string> = {
  tagline: 'खोजें। जानें। समझें।',
  explore: 'खोजें',
  howItWorks: 'यह कैसे काम करता है',
  forParents: 'अभिभावकों के लिए',
  login: 'लॉग इन',
  getStarted: 'शुरू करें',
  tryDemo: 'इंटरैक्टिव डेमो देखें',
  previous: 'पिछले विकल्प',
  next: 'अगले विकल्प',
  loading: 'लोड हो रहा है...',
  empty: 'कोई विकल्प उपलब्ध नहीं है।',
  error: 'कुछ समस्या हुई है।',
  retry: 'फिर कोशिश करें',
  success: 'सफलतापूर्वक पूरा हुआ।',
  language: 'भाषा',
  demoNotice: 'उदाहरण सामग्री के साथ प्रदर्शन।',
};

export const publicMessages: Record<
  Locale,
  Record<PublicMessageKey, string>
> = { en, hi };

export function isLocale(value: unknown): value is Locale {
  return value === 'en' || value === 'hi';
}

export function getPublicMessages(locale: Locale) {
  return publicMessages[locale];
}
