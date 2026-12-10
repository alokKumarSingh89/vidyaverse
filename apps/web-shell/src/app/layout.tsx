import './public-marketing.css';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { Inter, Noto_Sans_Devanagari } from 'next/font/google';

import { MotionProvider } from '@/components/motion/motion-provider';

import './globals.css';
import './public-studio.css';
import './public-subjects.css';
import './public-education.css';
import './public-laboratories.css';
import './public-hero.css';
import './public-header.css';
import './public-ai-learning.css';
import './public-assessments.css';
import './public-immersive.css';
import './public-learning-dashboard.css';
import './public-closing-sections.css';
import './public-refinement.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const devanagari = Noto_Sans_Devanagari({
  subsets: ['devanagari'],
  variable: '--font-devanagari',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'VidyaVerse — Discover. Explore. Understand.',
    template: '%s | VidyaVerse',
  },
  description: 'Learn through interactive visualizations, experiments and intelligent practice.',
  applicationName: 'VidyaVerse',
};

interface RootLayoutProps {
  children: ReactNode;
}

export default function RootLayout({ children }: Readonly<RootLayoutProps>) {
  return (
    <html lang="en">
      <body className={`${inter.variable} ${devanagari.variable}`}>
        <MotionProvider>{children}</MotionProvider>
      </body>
    </html>
  );
}
