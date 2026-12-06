import type { Metadata } from 'next';

import { AuthLayout } from '@/components/auth/auth-layout';

import { RegistrationForm } from '@/components/auth/registration-form';

import { notFound } from 'next/navigation';

export const metadata: Metadata = {
  title: 'Create account',

  description: 'Start your learning journey with VidyaVerse.',

  robots: {
    index: false,
    follow: false,
  },
};

export default function RegisterPage() {
  if (process.env.NODE_ENV !== 'development') {
    notFound();
  }

  return (
    <AuthLayout>
      <RegistrationForm />
    </AuthLayout>
  );
}
