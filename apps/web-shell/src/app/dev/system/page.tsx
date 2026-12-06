import type { Metadata } from 'next';

import { ArrowLeft, Code2 } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { PublicHeader } from '@/components/layout/public-header';
import { PublicFooter } from '@/components/layout/public-footer';
import { ServiceStatus } from '@/components/system/service-status';

export const metadata: Metadata = {
  title: 'Service diagnostics',
  robots: {
    index: false,
    follow: false,
  },
};

export default function SystemDiagnosticsPage() {
  if (process.env.NODE_ENV !== 'development') {
    notFound();
  }

  return (
    <div className="flex min-h-screen flex-col">
      <PublicHeader />

      <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-12 lg:px-10">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm font-medium text-muted transition-colors hover:text-primary"
        >
          <ArrowLeft size={16} />
          Back to home
        </Link>

        <div className="mt-8 flex items-start gap-4">
          <span className="rounded-xl bg-primary-soft p-3 text-primary">
            <Code2 size={26} />
          </span>

          <div>
            <p className="text-xs font-semibold tracking-widest text-primary uppercase">
              Engineering / System health
            </p>

            <h1 className="mt-2 text-3xl font-bold tracking-tight text-heading sm:text-4xl">
              Service diagnostics
            </h1>

            <p className="mt-3 text-sm leading-7 text-muted">
              Monitor connectivity between application services.
            </p>
          </div>
        </div>

        <div className="mt-8">
          <ServiceStatus />
        </div>

        <p className="mt-6 text-xs leading-6 text-muted">
          This workspace is available only in development mode. Connectivity checks do not guarantee
          that every service operation is healthy.
        </p>
      </main>

      <PublicFooter />
    </div>
  );
}
