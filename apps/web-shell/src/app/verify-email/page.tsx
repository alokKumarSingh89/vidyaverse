import type { Metadata } from 'next';

import { notFound } from 'next/navigation';

import { AuthLayout } from '@/components/auth/auth-layout';

import { EmailVerificationForm } from '@/components/auth/email-verification-form';

export const metadata: Metadata = {
  title: 'Verify your email',

  description: 'Activate your VidyaVerse learning account.',

  referrer: 'no-referrer',

  robots: {
    index: false,

    follow: false,
  },
};

export default function VerifyEmailPage() {
  if (process.env.NODE_ENV !== 'development') {
    notFound();
  }

  return (
    <AuthLayout>
      <EmailVerificationForm />
    </AuthLayout>
  );
}
