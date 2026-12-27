import type { GalleryPhoto } from './types'

/*
 * The Rapa section shows a single photo of the whole fabric, folded: the one
 * the couple uploads in the studio, otherwise the supplied photo
 * (brand/rapa2.jpg, prepared by scripts/brand-assets.py).
 */
export const BUILT_IN_RAPA_PHOTO: GalleryPhoto = {
  id: 'rapa-folded',
  url: '/rapa/rapa-2.webp',
  width: 660,
  height: 688,
  caption_fr: 'Le pagne du mariage, plié',
  caption_en: 'The traditional African fabric, folded',
}

export function rapaPhoto(uploadedUrl: string | null): GalleryPhoto {
  if (!uploadedUrl) return BUILT_IN_RAPA_PHOTO
  return { ...BUILT_IN_RAPA_PHOTO, id: 'rapa-upload', url: uploadedUrl, width: null, height: null }
}
