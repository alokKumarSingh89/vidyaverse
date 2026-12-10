export const methodologyAssets = {
  discover: '/images/methodology/discover.svg',
  interact: '/images/methodology/interact.svg',
  experiment: '/images/methodology/experiment.svg',
  understand: '/images/methodology/understand.svg',
} as const;

export type MethodologyAssetId = keyof typeof methodologyAssets;
