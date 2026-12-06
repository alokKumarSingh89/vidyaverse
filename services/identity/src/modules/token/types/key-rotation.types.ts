export interface VerificationKeyFile {
  readonly publicKeyPath: string;
}

export interface SigningKeyRingOptions {
  readonly activePrivateKeyPath: string;

  readonly activePublicKeyPath?: string;

  readonly additionalVerificationKeys: readonly VerificationKeyFile[];
}

export interface SigningKeyRingManifest {
  readonly version: 1;

  readonly activePrivateKeyPath: string;

  readonly activePublicKeyPath?: string;

  readonly additionalPublicKeyPaths: readonly string[];
}
