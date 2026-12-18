import { Media } from './entities/media.entity';

/**
 * Approved response fields for a public media-library record.
 */
export type MediaResponse = {
  id: number;
  path: string;
  mimeType: string | null;
  width: number | null;
  height: number | null;
  size: number | null;
  createdAt: Date;
  updatedAt: Date;
};

/**
 * Maps a media entity to its approved API response.
 *
 * Internal persistence fields and entity relations are excluded.
 *
 * @param media - Media entity.
 * @returns Approved media response.
 */
export function toMediaResponse(media: Media): MediaResponse {
  return {
    id: media.id,
    path: media.path,
    mimeType: media.mimeType,
    width: media.width,
    height: media.height,
    size: media.size,
    createdAt: media.createdAt,
    updatedAt: media.updatedAt,
  };
}
