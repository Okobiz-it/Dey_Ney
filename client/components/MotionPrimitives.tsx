'use client';

import React from 'react';
import { motion } from 'framer-motion';

export const MOTION_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function FadeInSection({
  children,
  className,
  delay = 0,
  y = 18,
  ariaLabelledBy,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  y?: number;
  ariaLabelledBy?: string;
}) {
  return (
    <motion.section
      aria-labelledby={ariaLabelledBy}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.08 }}
      transition={{ duration: 0.5, delay, ease: MOTION_EASE }}
      className={className}
    >
      {children}
    </motion.section>
  );
}
