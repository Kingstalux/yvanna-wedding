import imageCompression from 'browser-image-compression'
import { MEDIA_BUCKET } from './media'
import { supabase } from './supabase'

/*
 * Uploads to the "media" storage bucket (only the couple's account may).
 * Photos are shrunk in the browser first: a 6 MB phone photo becomes about
 * 400 KB, so guests on mobile data load the page quickly.
 */

export type MediaFolder = 'hero' | 'hero/originals' | 'intro' | 'story' | 'gallery' | 'music' | 'gifts' | 'rapa'

const MAX_AUDIO_BYTES = 15 * 1024 * 1024

export type Uploaded = { path: string; width?: number; height?: number }

/**
 * A failed studio upload. The message is a code, not a sentence: the studio
 * turns it into French or English (studioErrorMessage), so this file stays
 * free of any language. `detail` carries the storage error, if any.
 */
export type UploadErrorCode = 'photo_type' | 'audio_type' | 'audio_size' | 'failed' | 'image_open' | 'image_prepare'
export class UploadError extends Error {
  readonly code: UploadErrorCode
  readonly detail: string
  constructor(code: UploadErrorCode, detail = '') {
    super(code)
    this.name = 'UploadError'
    this.code = code
    this.detail = detail
  }
}

/** Width and height of an image file, read in the browser. */
async function imageSize(file: Blob): Promise<{ width: number; height: number }> {
  const bitmap = await createImageBitmap(file)
  const size = { width: bitmap.width, height: bitmap.height }
  bitmap.close()
  return size
}

export async function uploadPhoto(
  folder: MediaFolder,
  file: File,
  /** Larger limits for a landing-photo original, which is cropped later. */
  opts: { maxSide?: number; maxMB?: number } = {},
): Promise<Uploaded> {
  if (!file.type.startsWith('image/')) throw new UploadError('photo_type')
  const compressed = await imageCompression(file, {
    maxWidthOrHeight: opts.maxSide ?? 2000,
    maxSizeMB: opts.maxMB ?? 0.5,
    fileType: 'image/jpeg',
    initialQuality: 0.82,
    useWebWorker: true,
  })
  const { width, height } = await imageSize(compressed)
  // A random name: nobody can guess the address, and replacing a photo never
  // shows an old cached copy.
  const path = `${folder}/${crypto.randomUUID()}.jpg`
  const { error } = await supabase.storage
    .from(MEDIA_BUCKET)
    .upload(path, compressed, { contentType: 'image/jpeg', cacheControl: '31536000' })
  if (error) throw new UploadError('failed', error.message)
  return { path, width, height }
}

export async function uploadAudio(file: File): Promise<Uploaded> {
  if (!file.type.startsWith('audio/')) throw new UploadError('audio_type')
  if (file.size > MAX_AUDIO_BYTES)
    throw new UploadError('audio_size')
  const ext = file.name.split('.').pop()?.toLowerCase() || 'mp3'
  const path = `music/${crypto.randomUUID()}.${ext}`
  const { error } = await supabase.storage
    .from(MEDIA_BUCKET)
    .upload(path, file, { contentType: file.type, cacheControl: '31536000' })
  if (error) throw new UploadError('failed', error.message)
  return { path }
}

/** Removes a file that's no longer used. Failures are ignored (an orphan file is harmless). */
export async function removeMedia(path: string | null | undefined): Promise<void> {
  if (!path) return
  await supabase.storage.from(MEDIA_BUCKET).remove([path])
}

/** Loads a chosen photo so it can be shown and cropped in the browser. */
export function loadImage(file: Blob): Promise<{ img: HTMLImageElement; url: string }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => resolve({ img, url })
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new UploadError('image_open'))
    }
    img.src = url
  })
}

/**
 * Cuts the chosen rectangle out of the photo and saves it as a JPEG of at most
 * `maxWidth` pixels wide (never enlarged), ready to upload.
 */
export async function renderCrop(
  img: HTMLImageElement,
  rect: { sx: number; sy: number; sw: number; sh: number },
  maxWidth: number,
): Promise<{ blob: Blob; width: number; height: number }> {
  const width = Math.round(Math.min(maxWidth, rect.sw))
  const height = Math.round((width * rect.sh) / rect.sw)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, rect.sx, rect.sy, rect.sw, rect.sh, 0, 0, width, height)
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', 0.85),
  )
  if (!blob) throw new UploadError('image_prepare')
  return { blob, width, height }
}

/** Uploads an already-cropped photo (from the photo editor). */
export async function uploadPhotoBlob(
  folder: MediaFolder,
  photo: { blob: Blob; width: number; height: number },
): Promise<Uploaded> {
  const path = `${folder}/${crypto.randomUUID()}.jpg`
  const { error } = await supabase.storage
    .from(MEDIA_BUCKET)
    .upload(path, photo.blob, { contentType: 'image/jpeg', cacheControl: '31536000' })
  if (error) throw new UploadError('failed', error.message)
  return { path, width: photo.width, height: photo.height }
}

/*
 * Payment proofs for Rapa orders go to the PRIVATE "rapa-proofs" bucket, at
 * <proof_key>/proof.<ext>. The database only accepts that one file while the
 * order is pending (see migration 5). Photos are compressed first.
 */
export const PROOF_BUCKET = 'rapa-proofs'
const MAX_PROOF_BYTES = 8 * 1024 * 1024
const PROOF_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']

export class ProofError extends Error {}

export async function uploadProof(proofKey: string, file: File): Promise<string> {
  if (!PROOF_TYPES.includes(file.type) && !file.type.startsWith('image/'))
    throw new ProofError('proof_type')
  let body: Blob = file
  let ext = 'pdf'
  let contentType = 'application/pdf'
  if (file.type !== 'application/pdf') {
    body = await imageCompression(file, {
      maxWidthOrHeight: 1800,
      maxSizeMB: 0.8,
      fileType: 'image/jpeg',
      initialQuality: 0.85,
      useWebWorker: true,
    })
    ext = 'jpg'
    contentType = 'image/jpeg'
  }
  if (body.size > MAX_PROOF_BYTES) throw new ProofError('proof_size')
  const path = `${proofKey}/proof.${ext}`
  const { error } = await supabase.storage
    .from(PROOF_BUCKET)
    .upload(path, body, { contentType, upsert: false })
  if (error) throw new ProofError('proof_upload')
  return path
}
