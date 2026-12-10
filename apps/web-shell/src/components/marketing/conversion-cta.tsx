'use client';

import { useId } from 'react';

import Link from 'next/link';

import {
  ArrowRight,
  BookOpen,
  Sparkles,
} from 'lucide-react';

import { motion } from 'motion/react';
import { useSafeReducedMotion } from '@/hooks/use-safe-reduced-motion';

import type {
  Locale,
} from '@/lib/i18n/public-messages';

function DiscoveryArtwork() {
  const reducedMotion = useSafeReducedMotion();

  const id = useId();

  const gradientId =
    id + '-book-gradient';

  return (
    <svg
      viewBox="0 0 440 300"
      className="vv-final-cta-artwork"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient
          id={gradientId}
          x1="0"
          y1="0"
          x2="0"
          y2="1"
        >
          <stop
            offset="0%"
            stopColor="#ffffff"
          />

          <stop
            offset="100%"
            stopColor="#e0e7ff"
          />
        </linearGradient>
      </defs>

      <circle
        cx={220}
        cy={150}
        r={122}
        fill="#6366f1"
        opacity={0.13}
      />

      <circle
        cx={220}
        cy={150}
        r={99}
        fill="none"
        stroke="#818cf8"
        strokeDasharray="3 6"
        opacity={0.7}
      />

      <ellipse
        cx={220}
        cy={150}
        rx={194}
        ry={57}
        transform="rotate(-22 220 150)"
        fill="none"
        stroke="#a5b4fc"
        opacity={0.65}
      />

      <ellipse
        cx={220}
        cy={150}
        rx={180}
        ry={68}
        transform="rotate(24 220 150)"
        fill="none"
        stroke="#5eead4"
        opacity={0.4}
      />

      <motion.g
        initial={false}
        whileInView={
          reducedMotion
            ? undefined
            : {
                y: [0, -8, 0],
              }
        }
        viewport={{
          once: true,
          amount: 0.3,
        }}
        transition={{
          duration: 2.8,
          repeat: 0,
          ease: 'easeInOut',
        }}
      >
        <path
          d="M220 116 Q166 86 108 106 V207 Q166 187 220 222 Q274 187 332 207 V106 Q274 86 220 116Z"
          fill={'url(#' + gradientId + ')'}
          stroke="#c7d2fe"
          strokeWidth={2}
          strokeLinejoin="round"
        />

        <path
          d="M220 116 V222"
          stroke="#818cf8"
          strokeWidth={2}
        />

        {[128, 145, 162, 179].map(
          (y) => (
            <g
              key={y}
              stroke="#a5b4fc"
              strokeWidth={2}
              strokeLinecap="round"
              fill="none"
            >
              <path
                d={
                  'M125 ' + y +
                  ' Q166 ' + (y - 8) +
                  ' 205 ' + (y + 9)
                }
              />

              <path
                d={
                  'M235 ' + (y + 9) +
                  ' Q274 ' + (y - 8) +
                  ' 315 ' + y
                }
              />
            </g>
          ),
        )}
      </motion.g>

      <motion.g
        initial={false}
        whileInView={
          reducedMotion
            ? undefined
            : {
                rotate: [0, -8, 0],
                y: [0, -5, 0],
              }
        }
        viewport={{
          once: true,
        }}
        transition={{
          duration: 3.5,
          repeat: 0,
        }}
        style={{
          transformOrigin: '88px 72px',
        }}
      >
        <path
          d="M52 53 L88 34 L124 53 L124 91 L88 111 L52 91Z"
          fill="#818cf8"
          stroke="#c7d2fe"
          strokeWidth={1.5}
        />

        <path
          d="M52 53 L88 72 L124 53 M88 72 V111"
          fill="none"
          stroke="#e0e7ff"
          strokeWidth={1.5}
        />

        <path
          d="M88 72 L124 53 V91 L88 111Z"
          fill="#6366f1"
        />
      </motion.g>

      <motion.g
        initial={false}
        whileInView={
          reducedMotion
            ? undefined
            : {
                y: [0, 6, 0],
              }
        }
        viewport={{
          once: true,
        }}
        transition={{
          duration: 3,
          repeat: 0,
        }}
      >
        <path
          d="M353 68 L389 41 M353 68 L389 94"
          stroke="#99f6e4"
          strokeWidth={7}
          strokeLinecap="round"
        />

        <circle
          cx={353}
          cy={68}
          r={16}
          fill="#2dd4bf"
          stroke="#99f6e4"
        />

        <circle
          cx={389}
          cy={41}
          r={11}
          fill="#ffffff"
        />

        <circle
          cx={389}
          cy={94}
          r={11}
          fill="#ffffff"
        />
      </motion.g>

      <motion.path
        d="M220 20 L227 41 L248 48 L227 55 L220 76 L213 55 L192 48 L213 41Z"
        fill="#fbbf24"
        initial={false}
        whileInView={
          reducedMotion
            ? undefined
            : {
                scale: [1, 1.15, 1],
              }
        }
        viewport={{
          once: true,
        }}
        transition={{
          duration: 1.8,
          repeat: 0,
        }}
        style={{
          transformOrigin: '220px 48px',
        }}
      />

      <circle
        cx={47}
        cy={203}
        r={8}
        fill="#5eead4"
      />

      <circle
        cx={365}
        cy={224}
        r={10}
        fill="#fbbf24"
      />

      <circle
        cx={159}
        cy={267}
        r={5}
        fill="#a5b4fc"
      />

      <circle
        cx={308}
        cy={25}
        r={4}
        fill="#c4b5fd"
      />

      <path
        d="M94 241 V255 M87 248 H101"
        stroke="#a5b4fc"
        strokeWidth={2}
        strokeLinecap="round"
      />

      <path
        d="M402 148 V162 M395 155 H409"
        stroke="#5eead4"
        strokeWidth={2}
        strokeLinecap="round"
      />
    </svg>
  );
}

export function ConversionCta({
  locale,
}: Readonly<{
  locale: Locale;
}>) {
  const hi = locale === 'hi';

  const id = useId();

  return (
    <section
      className="vv-marketing-container vv-final-cta-section"
      aria-labelledby={id}
    >
      <div className="vv-final-cta">
        <div className="vv-final-cta-content">
          <span className="vv-final-cta-label">
            <Sparkles
              size={16}
              aria-hidden="true"
            />

            {hi
              ? 'शिक्षा का नया अनुभव'
              : 'A NEW WAY TO LEARN'}
          </span>

          <h2 id={id}>
            {hi
              ? 'आपकी अगली खोज यहीं से शुरू होती है।'
              : 'Your next discovery starts here.'}
          </h2>

          <p>
            {hi
              ? 'पाठ्यपुस्तकों से आगे बढ़ें। विषयों को देखें, प्रयोग करें और अपनी गति से समझें।'
              : 'Go beyond textbooks. Explore concepts, experiment with interactive models and discover a more engaging way to understand.'}
          </p>

          <div className="vv-final-cta-actions">
            <Link
              href="/register"
              className="vv-final-cta-primary"
            >
              {hi
                ? 'अपना खाता बनाएँ'
                : 'Create your account'}

              <ArrowRight
                size={18}
                aria-hidden="true"
              />
            </Link>

            <Link
              href="/#explore"
              className="vv-final-cta-secondary"
            >
              <BookOpen
                size={17}
                aria-hidden="true"
              />

              {hi
                ? 'इंटरैक्टिव डेमो देखें'
                : 'Explore demonstrations'}
            </Link>
          </div>

          <p className="vv-final-cta-note">
            {hi
              ? 'प्रारंभिक योजना: कक्षा 6–8 · गणित, अंग्रेज़ी और हिंदी'
              : 'Planned pilot: Classes 6–8 · Mathematics, English and Hindi'}
          </p>
        </div>

        <div className="vv-final-cta-visual">
          <DiscoveryArtwork />
        </div>
      </div>
    </section>
  );
}
