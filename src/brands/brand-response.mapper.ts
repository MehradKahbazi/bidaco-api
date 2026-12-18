import { Brand } from './entities/brand.entity';

/**
 * Approved response fields for an administrative brand.
 */
export interface BrandResponse {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  logo: string | null;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

/**
 * Maps a brand entity to its approved API response fields.
 *
 * @param brand - Brand entity.
 * @returns Brand response without persistence relations.
 */
export function toBrandResponse(brand: Brand): BrandResponse {
  return {
    id: brand.id,
    name: brand.name,
    slug: brand.slug,
    description: brand.description,
    logo: brand.logo,
    active: brand.active,
    createdAt: brand.createdAt,
    updatedAt: brand.updatedAt,
    deletedAt: brand.deletedAt ?? null,
  };
}
