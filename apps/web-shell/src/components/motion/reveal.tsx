'use client';

import { motion } from 'motion/react';
import { useSafeReducedMotion } from '@/hooks/use-safe-reduced-motion';
import type { ReactNode } from 'react';

interface RevealProps {
  children: ReactNode;
  className?: string;
  delay?: number;
}

export function Reveal({ children, className, delay = 0 }: Readonly<RevealProps>) {
  const reduced = useSafeReducedMotion();

  return (
    <motion.div
      className={className}
      initial={false}
      whileInView={
        reduced
          ? undefined
          : {
              y: [12, 0],
              opacity: [0.75, 1],
            }
      }
      viewport={{ once: true, amount: 0.15 }}
      transition={{
        duration: 0.45,
        delay,
        ease: 'easeOut',
      }}
    >
      {children}
    </motion.div>
  );
}
