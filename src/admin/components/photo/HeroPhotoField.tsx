import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { Button } from '../../../components/Button'
import { useToast } from '../../../components/Toast'
import { cropRect, type Crop } from '../../../lib/crop'
import { mediaUrl } from '../../../lib/media'
import { supabase } from '../../../lib/supabase'
import { removeMedia, renderCrop, uploadPhoto, uploadPhotoBlob, UploadError } from '../../../lib/upload'
import { st } from '../../i18n'
import { studioErrorMessage } from '../../queries'
import styles from '../../studio.module.css'
import { PhotoEditorDialog, type Loaded } from './PhotoEditorDialog'
import { PHOTO_SHAPES, type PhotoShape } from './shapes'

type Slot = 'hero' | 'hero_mobile'
type Source = { slot: string; original_path: string; crop: unknown }

/** The stored originals and framings of the landing photos (studio only). */
function usePhotoSources() {
  return useQuery({
    queryKey: ['admin', 'photo_sources'],
    queryFn: async () => {
      const { data, error } = await supabase.from('photo_sources').select('slot, original_path, crop')
      if (error) throw error
      return new Map((data as Source[]).map((r) => [r.slot, r]))
    },
  })
}

const asCrop = (v: unknown): Crop | undefined => {
  const c = v as Partial<Crop> | null
  return c && typeof c.u === 'number' && typeof c.v === 'number' && typeof c.zoom === 'number'
    ? { u: c.u, v: c.v, zoom: c.zoom }
    : undefined
}

/**
 * A landing photo: choose a file, frame it in the editor, save. The original
 * is kept (never shown to guests) so the framing can be changed later with
 * "Recadrer"; guests only receive the cropped image.
 */
export function HeroPhotoField({
  slot,
  label,
  hint,
  path,
  names,
  onSaved,
}: {
  slot: Slot
  label: string
  hint: string
  path: string | null
  names: { first: string; second: string }
  /** Stores the new cropped image path (or null) in the settings. */
  onSaved: (path: string | null) => Promise<void>
}) {
  const shape: PhotoShape = slot === 'hero' ? 'hero' : 'heroMobile'
  const { aspect, maxWidth } = PHOTO_SHAPES[shape]
  const sources = usePhotoSources()
  const source = sources.data?.get(slot)
  const queryClient = useQueryClient()
  const toast = useToast()
  const input = useRef<HTMLInputElement>(null)
  const [editing, setEditing] = useState<{ blob: Blob; file?: File; crop?: Crop } | null>(null)
  const [busy, setBusy] = useState(false)
  const url = mediaUrl(path)

  const pick = (file: File | undefined) => {
    if (input.current) input.current.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) return toast(studioErrorMessage(new UploadError('photo_type')), 'error')
    setEditing({ blob: file, file })
  }

  const reframe = async () => {
    if (!source) return
    setBusy(true)
    try {
      const res = await fetch(mediaUrl(source.original_path)!)
      if (!res.ok) throw new Error(String(res.status))
      setEditing({ blob: await res.blob(), crop: asCrop(source.crop) })
    } catch (err) {
      toast(studioErrorMessage(err), 'error')
    } finally {
      setBusy(false)
    }
  }

  const save = async (loaded: Loaded, crop: Crop) => {
    if (!editing) return
    // A new file: keep a reduced original for later re-framing.
    let originalPath = source?.original_path ?? null
    let oldOriginal: string | null = null
    if (editing.file) {
      const original = await uploadPhoto('hero/originals', editing.file, { maxSide: 3200, maxMB: 1.6 })
      oldOriginal = originalPath
      originalPath = original.path
    }
    const photo = await renderCrop(loaded.img, cropRect(loaded.size, aspect, crop), maxWidth)
    const uploaded = await uploadPhotoBlob('hero', photo)
    await onSaved(uploaded.path)
    const { error } = await supabase.from('photo_sources').upsert({
      slot,
      original_path: originalPath!,
      width: loaded.size.w,
      height: loaded.size.h,
      crop,
      updated_at: new Date().toISOString(),
    })
    if (error) throw error
    await removeMedia(path)
    if (oldOriginal) await removeMedia(oldOriginal)
    await queryClient.invalidateQueries({ queryKey: ['admin'] })
    setEditing(null)
  }

  const clear = async () => {
    setBusy(true)
    try {
      await onSaved(null)
      await removeMedia(path)
      if (source) {
        await supabase.from('photo_sources').delete().eq('slot', slot)
        await removeMedia(source.original_path)
      }
      await queryClient.invalidateQueries({ queryKey: ['admin'] })
    } catch (err) {
      toast(studioErrorMessage(err), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={styles.media}>
      <p className={styles.mediaLabel}>{label}</p>
      <div className={styles.mediaPreview} style={{ aspectRatio: slot === 'hero' ? '16 / 9' : '9 / 16', maxHeight: 360 }}>
        {url ? <img src={url} alt="" /> : <span>{st('ui.noPhoto')}</span>}
        {busy && <span className={styles.mediaBusy}>{st('ui.uploading')}</span>}
      </div>
      <div className={styles.row}>
        <input ref={input} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
        <Button size="sm" variant="ghost" disabled={busy} onClick={() => input.current?.click()}>
          {path ? st('ui.replace') : st('ui.chooseFile')}
        </Button>
        {path && source && (
          <Button size="sm" variant="ghost" loading={busy} onClick={reframe}>
            {st('crop.reframe')}
          </Button>
        )}
        {path && (
          <Button size="sm" variant="danger" disabled={busy} onClick={clear}>
            {st('ui.remove')}
          </Button>
        )}
      </div>
      <p className={styles.hint}>{hint}</p>
      {editing && (
        <PhotoEditorDialog
          source={editing.blob}
          shape={shape}
          initialCrop={editing.crop}
          names={names}
          onCancel={() => setEditing(null)}
          onSave={save}
        />
      )}
    </div>
  )
}
