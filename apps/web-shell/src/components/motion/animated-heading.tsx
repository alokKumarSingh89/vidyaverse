'use client';

import { motion, useReducedMotion } from 'motion/react';

interface AnimatedHeadingProps {
  text: string;
  className?: string;
}

export function AnimatedHeading({ text, className }: Readonly<AnimatedHeadingProps>) {
  const reduced = useReducedMotion();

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
