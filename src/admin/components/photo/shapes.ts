/** The shape each landing photo is shown in on the site. */
export const PHOTO_SHAPES = {
  hero: { aspect: 16 / 9, maxWidth: 2400 }, // computers and tablets
  heroMobile: { aspect: 9 / 16, maxWidth: 1080 }, // phones held upright
} as const
export type PhotoShape = keyof typeof PHOTO_SHAPES
