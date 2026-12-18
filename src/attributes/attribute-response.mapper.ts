import { Attribute } from './entities/attribute.entity';
import { AttributeValue } from './entities/attribute-value.entity';

/**
 * Approved response fields for an administrative attribute value.
 */
export interface AttributeValueResponse {
  id: number;
  value: string;
  slug: string | null;
  colorHex: string | null;
  sortOrder: number | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

/**
 * Approved response fields for an administrative attribute.
 */
export interface AttributeResponse {
  id: number;
  name: string;
  slug: string;
  type: Attribute['type'];
  scope: Attribute['scope'];
  unit: string | null;
  filterable: boolean;
  searchable: boolean;
  active: boolean;
  sortOrder: number;
  values: AttributeValueResponse[];
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

/**
 * Maps an attribute value to its approved response fields.
 *
 * @param value - Attribute value entity.
 * @returns Attribute value without persistence relations.
 */
export function toAttributeValueResponse(
  value: AttributeValue,
): AttributeValueResponse {
  return {
    id: value.id,
    value: value.value,
    slug: value.slug,
    colorHex: value.colorHex,
    sortOrder: value.sortOrder,
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
    deletedAt: value.deletedAt ?? null,
  };
}

/**
 * Maps an attribute to its approved response fields.
 *
 * @param attribute - Attribute entity.
 * @returns Attribute without internal persistence relations.
 */
export function toAttributeResponse(attribute: Attribute): AttributeResponse {
  return {
    id: attribute.id,
    name: attribute.name,
    slug: attribute.slug,
    type: attribute.type,
    scope: attribute.scope,
    unit: attribute.unit,
    filterable: attribute.filterable,
    searchable: attribute.searchable,
    active: attribute.active,
    sortOrder: attribute.sortOrder,
    values: (attribute.values ?? []).map(toAttributeValueResponse),
    createdAt: attribute.createdAt,
    updatedAt: attribute.updatedAt,
    deletedAt: attribute.deletedAt ?? null,
  };
}
