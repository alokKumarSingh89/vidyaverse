'use client';

import { motion } from 'motion/react';
import { useSafeReducedMotion } from '@/hooks/use-safe-reduced-motion';

import type {
  LucideIcon,
} from 'lucide-react';

export interface DashboardMetric {
  label: string;
  value: string;
  icon: LucideIcon;
  color: string;
  background: string;
}

export function DashboardMetrics({
  metrics,
}: Readonly<{
  metrics: readonly DashboardMetric[];
}>) {
  const reducedMotion = useSafeReducedMotion();

  return (
    <div className="vv-dashboard-metrics">
      {metrics.map((metric) => {
        const Icon = metric.icon;

        return (
          <article
            key={metric.label}
            className="vv-dashboard-metric"
          >
            <span
              className="vv-dashboard-metric-icon"
              style={{
                color: metric.color,
                background: metric.background,
              }}
            >
              <Icon
                size={19}
                aria-hidden="true"
              />
            </span>

            <motion.strong
              key={metric.value}
              initial={{
                opacity: reducedMotion ? 1 : 0.6,
                y: reducedMotion ? 0 : 4,
              }}
              animate={{
                opacity: 1,
                y: 0,
              }}
              transition={{
                duration: reducedMotion ? 0 : 0.25,
              }}
            >
              {metric.value}
            </motion.strong>

            <span className="vv-dashboard-metric-label">
              {metric.label}
            </span>
          </article>
        );
      })}
    </div>
  );
}

export function DashboardProgress({
  value,
  label,
  color = '#4338ca',
}: Readonly<{
  value: number;
  label: string;
  color?: string;
}>) {
  const reducedMotion = useSafeReducedMotion();

  const progress = Math.max(
    0,
    Math.min(100, value),
  );

  return (
    <div className="vv-dashboard-progress">
      <div
        className="vv-dashboard-progress-track"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress}
      >
        <motion.div
          className="vv-dashboard-progress-fill"
          initial={false}
          animate={{
            width: progress + '%',
          }}
          transition={{
            duration: reducedMotion ? 0 : 0.45,
            ease: 'easeOut',
          }}
          style={{
            background: color,
          }}
        />
      </div>

      <span>{progress}%</span>
    </div>
  );
}
