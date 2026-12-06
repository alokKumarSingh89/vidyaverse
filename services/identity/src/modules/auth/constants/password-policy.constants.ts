export const PASSWORD_POLICY = {
  minimumLength: 15,

  maximumLength: 128,

  hashing: {
    memoryCost: 19456,

    timeCost: 2,

    parallelism: 1,

    hashLength: 32,
  },
} as const;
