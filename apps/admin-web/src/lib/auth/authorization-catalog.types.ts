export interface PermissionCatalogItem {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly description: string | null;
}

export interface RoleCatalogItem {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly description: string | null;
  readonly permissions: readonly PermissionCatalogItem[];
}

export interface PermissionCatalog {
  readonly items: readonly PermissionCatalogItem[];
}

export interface RoleCatalog {
  readonly items: readonly RoleCatalogItem[];
}
