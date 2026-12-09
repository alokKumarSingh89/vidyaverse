import { ArrowUpRight, GraduationCap } from 'lucide-react';
import Link from 'next/link';

const navigation = [
  { label: 'Explore', href: '/#explore' },
  { label: 'How it works', href: '/#how-it-works' },
  { label: 'For parents', href: '/#parents' },
] as const;

export function PublicHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-line bg-surface/95 backdrop-blur">
      <div className="vv-container flex h-18 max-w-[calc(var(--vv-content-width)+var(--vv-page-gutter)*2)] items-center justify-between gap-4  ">
        <Link href="/" aria-label="VidyaVerse home" className="flex shrink-0 items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-primary text-white">
            <GraduationCap size={24} strokeWidth={1.8} />
          </span>

          <span className="text-xl font-bold tracking-tight text-heading">
            Vidya<span className="text-primary">Verse</span>
          </span>
        </Link>

        <nav aria-label="Main navigation" className="hidden items-center gap-8 md:flex">
          {navigation.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-sm font-medium text-body transition-colors hover:text-primary"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <Link
          href="/#interactive-demo"
          className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-primary px-4 py-3 text-sm font-semibold whitespace-nowrap text-white transition-colors hover:bg-primary-hover"
        >
          Try demo
          <ArrowUpRight size={16} />
        </Link>
      </div>
    </header>
  );
}
