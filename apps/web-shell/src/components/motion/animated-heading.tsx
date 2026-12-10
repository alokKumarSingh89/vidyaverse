'use client';

import { motion } from 'motion/react';
import { useSafeReducedMotion } from '@/hooks/use-safe-reduced-motion';

interface AnimatedHeadingProps {
  text: string;
  className?: string;
}

export function AnimatedHeading({ text, className }: Readonly<AnimatedHeadingProps>) {
  const reduced = useSafeReducedMotion();

  return (
    <motion.span
      className={className}
      initial={false}
      whileInView={reduced ? undefined : { opacity: [0.65, 1], y: [5, 0] }}
      viewport={{ once: true }}
      transition={{ duration: 0.5 }}
      style={{ display: 'inline-block' }}
    >
      {text}
    </motion.span>
  );
}
