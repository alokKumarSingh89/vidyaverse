import type { Metadata } from 'next';

import { notFound } from 'next/navigation';

import { AuthLayout } from '@/components/auth/auth-layout';

import { ResendVerificationForm } from '@/components/auth/resend-verification-form';

export const metadata: Metadata = {
  title: 'Resend verification | VidyaVerse',

  description: 'Request another email verification link for your VidyaVerse account.',

  referrer: 'no-referrer',

  robots: {
    index: false,

    follow: false,
  },
};

export default function ResendVerificationPage() {
  if (process.env.NODE_ENV !== 'development') {
    notFound();
  }

  return (
    <AuthLayout>
      <ResendVerificationForm />
    </AuthLayout>
  );
}
