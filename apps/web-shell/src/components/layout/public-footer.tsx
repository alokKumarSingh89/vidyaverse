import Link from 'next/link';

import { BrandLogo } from '@/components/brand/brand-logo';
import type { Locale } from '@/lib/i18n/public-messages';

export function PublicFooter({ locale = 'en' }: Readonly<{ locale?: Locale }>) {
  const hi = locale === 'hi';

  const links = [
    ['/contact', hi ? 'संपर्क' : 'Contact'],
    ['/support', hi ? 'सहायता' : 'Support'],
    ['/privacy', hi ? 'गोपनीयता' : 'Privacy'],
    ['/terms', hi ? 'शर्तें' : 'Terms'],
    ['/accessibility', hi ? 'सुगम्यता' : 'Accessibility'],
  ];

  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="vv-marketing-container grid gap-8 py-12 md:grid-cols-3">
        <div>
          <Link href="/" aria-label="VidyaVerse home">
            <BrandLogo locale={locale} />
          </Link>

          <p className="mt-4 text-sm leading-relaxed text-muted">
            {hi
              ? 'एलकेजी से स्नातकोत्तर तक इंटरैक्टिव शिक्षा।'
              : 'Interactive education from first discoveries to advanced degrees.'}
          </p>
        </div>

        <nav aria-label={hi ? 'सहायता' : 'Support'} className="flex flex-col gap-3">
          {links.map(([href, label]) => (
            <Link key={href} href={href} className="text-sm hover:text-primary">
              {label}
            </Link>
          ))}
        </nav>

        <div>
          <p className="font-semibold text-heading">{hi ? 'उत्पाद की स्थिति' : 'Product status'}</p>

          <p className="mt-3 text-sm leading-relaxed text-muted">
            {hi
              ? 'सार्वजनिक डेमो। कुछ सुविधाएँ भविष्य के लिए प्रस्तावित हैं।'
              : 'Public demonstration. Some capabilities are planned for future releases.'}
          </p>
        </div>
      </div>
    </footer>
  );
}
