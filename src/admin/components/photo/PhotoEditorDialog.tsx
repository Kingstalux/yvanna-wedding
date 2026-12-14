import { useEffect, useState } from 'react'
import { Button } from '../../../components/Button'
import { Dialog, DialogActions } from '../../../components/Dialog'
import { CENTERED, coverRect, cropRect, normalizeCrop, type Crop, type Size } from '../../../lib/crop'
import { loadImage } from '../../../lib/upload'
import { st } from '../../i18n'
import { studioErrorMessage } from '../../queries'
import { CropPreview, Cropper } from './Cropper'
import { PHOTO_SHAPES, type PhotoShape } from './shapes'
import styles from './PhotoEditor.module.css'

export type Loaded = { url: string; img: HTMLImageElement; size: Size }

/**
 * Choose what part of a landing photo to keep and see it as guests will,
 * then save. Ported from Portfolio/wedding. Nothing is uploaded until
 * "Enregistrer la photo".
 */
export function PhotoEditorDialog({
  source,
  shape,
  initialCrop,
  names,
  onCancel,
  onSave,
}: {
  /** A new file, or the stored original fetched back for re-framing. */
  source: Blob
  shape: PhotoShape
  initialCrop?: Crop
  names: { first: string; second: string }
  onCancel: () => void
  onSave: (loaded: Loaded, crop: Crop) => Promise<void>
}) {
  const { aspect } = PHOTO_SHAPES[shape]
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [crop, setCrop] = useState<Crop>(initialCrop ?? CENTERED)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let url = ''
    loadImage(source)
      .then(({ img, url: u }) => {
        url = u
        const size = { w: img.naturalWidth, h: img.naturalHeight }
        setLoaded({ url: u, img, size })
        setCrop((c) => normalizeCrop(size, aspect, c))
      })
      .catch((err) => setError(studioErrorMessage(err)))
    return () => {
      if (url) URL.revokeObjectURL(url)
    }
  }, [source, aspect])

  async function save() {
    if (!loaded) return
    setSaving(true)
    setError(null)
    try {
      await onSave(loaded, crop)
    } catch (err) {
      setError(studioErrorMessage(err))
      setSaving(false)
    }
  }

  const rect = loaded ? cropRect(loaded.size, aspect, crop) : null
  const small = loaded && Math.min(loaded.size.w, loaded.size.h) < 900

  return (
    <Dialog open title={st('crop.title')} wide locked={saving} onClose={onCancel}>
      {!loaded && !error && <p className={styles.note}>{st('crop.opening')}</p>}

      {loaded && rect && (
        <div className={styles.layout}>
          <Cropper url={loaded.url} size={loaded.size} aspect={aspect} crop={crop} onChange={setCrop} />

          <div className={styles.previews}>
            {shape === 'hero' ? (
              <div>
                <p className={styles.previewLabel}>{st('crop.previewBoth')}</p>
                <div className={styles.devices}>
                  <CropPreview url={loaded.url} size={loaded.size} rect={rect} className={styles.desktop}>
                    <HeroText names={names} />
                  </CropPreview>
                  <CropPreview url={loaded.url} size={loaded.size} rect={coverRect(rect, 9 / 16)} className={styles.phone}>
                    <HeroText names={names} />
                  </CropPreview>
                </div>
                <p className={styles.note}>{st('crop.desktopNote')}</p>
              </div>
            ) : (
              <div>
                <p className={styles.previewLabel}>{st('crop.previewPhone')}</p>
                <CropPreview url={loaded.url} size={loaded.size} rect={rect} className={styles.phoneLarge}>
                  <HeroText names={names} />
                </CropPreview>
                <p className={styles.note}>{st('crop.phoneNote')}</p>
              </div>
            )}
            {small && <p className={styles.note}>{st('crop.small')}</p>}
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}

      <DialogActions>
        <Button variant="ghost" onClick={onCancel} disabled={saving}>
          {st('common.cancel')}
        </Button>
        <Button onClick={save} loading={saving} disabled={!loaded}>
          {saving ? st('common.saving') : st('crop.save')}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

/** The names as they sit on the landing photo: centred, over a soft vignette. */
function HeroText({ names }: { names: { first: string; second: string } }) {
  return (
    <div className={styles.heroText} aria-hidden="true">
      <span>{names.first}</span>
      <em>&amp;</em>
      <span>{names.second}</span>
    </div>
  )
}
