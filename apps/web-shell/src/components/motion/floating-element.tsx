'use client';

import { motion, useInView } from 'motion/react';
import { useSafeReducedMotion } from '@/hooks/use-safe-reduced-motion';

import { useRef } from 'react';
import type { ReactNode } from 'react';

interface FloatingElementProps {
  children: ReactNode;
  className?: string;
  distance?: number;
  paused?: boolean;
}

export function FloatingElement({
  children,
  className,
  distance = 8,
  paused = false,
}: Readonly<FloatingElementProps>) {
  const ref = useRef<HTMLDivElement>(null);
  const visible = useInView(ref);
  const reduced = useSafeReducedMotion();

  const active = visible && reduced === false && !paused;

  return (
    <motion.div
      ref={ref}
      className={className}
      animate={active ? { y: [0, -distance, 0] } : { y: 0 }}
      transition={
        active
          ? {
              duration: 3.5,
              repeat: Infinity,
              ease: 'easeInOut',
            }
          : { duration: 0 }
      }
    >
      {children}
    </motion.div>
  );
}
