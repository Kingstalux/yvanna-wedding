import { useRef, useState } from 'react'
import { Button } from '../../components/Button'
import { Dialog, DialogActions } from '../../components/Dialog'
import { Icon } from '../../components/Icon'
import { IconButton } from '../../components/IconButton'
import { useToast } from '../../components/Toast'
import { mediaUrl } from '../../lib/media'
import { removeMedia, uploadPhoto } from '../../lib/upload'
import { moveSort } from '../helpers'
import { useStudioConfirm } from '../i18n/useStudioConfirm'
import { useStudioT } from '../i18n/StudioLanguage'
import { studioErrorMessage, useRows, useSettings, useTableActions, useUpdateSettings, type Row, type SettingsPatch } from '../queries'
import { Bilingual, Card, Empty, PageHead, QueryState } from '../ui'
import { HeroPhotoField } from '../components/photo/HeroPhotoField'
import styles from '../studio.module.css'
import own from './PhotosPage.module.css'

type Photo = Row<'gallery_photos'>

const MAX_INTRO = 3

/**
 * Every photo of the site in one place: the welcome photo (computer and
 * phone versions) and one shared collection of the couple's photos, used by
 * the gallery and, for those marked, by the introduction.
 */
export function PhotosPage() {
  const { t } = useStudioT()
  const settings = useSettings()
  const updateSettings = useUpdateSettings()
  const photos = useRows('gallery_photos', [['sort'], ['created_at']])
  const actions = useTableActions('gallery_photos')
  const toast = useToast()
  const confirm = useStudioConfirm()
  const input = useRef<HTMLInputElement>(null)
  const replaceInput = useRef<HTMLInputElement>(null)
  const [replacing, setReplacing] = useState<Photo | null>(null)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [editing, setEditing] = useState<Photo | null>(null)
  const list = photos.data ?? []
  const featured = list.filter((p) => p.featured).length
  const s = settings.data

  const saveHero = async (patch: SettingsPatch) => {
    try {
      await updateSettings.mutateAsync(patch)
      toast(t('photos.heroSaved'))
    } catch (err) {
      toast(studioErrorMessage(err), 'error')
      throw err
    }
  }

  const upload = async (files: FileList | null) => {
    if (!files?.length) return
    const all = Array.from(files)
    let sort = Math.max(0, ...list.map((p) => p.sort))
    let failed = 0
    setProgress({ done: 0, total: all.length })
    for (const [i, file] of all.entries()) {
      try {
        const up = await uploadPhoto('gallery', file)
        await actions.insert.mutateAsync({ path: up.path, width: up.width ?? null, height: up.height ?? null, sort: ++sort })
      } catch (err) {
        failed++
        toast(`${file.name} : ${studioErrorMessage(err)}`, 'error')
      }
      setProgress({ done: i + 1, total: all.length })
    }
    setProgress(null)
    if (input.current) input.current.value = ''
    if (all.length - failed > 0) toast(t('photos.added', { n: all.length - failed }))
  }

  const replace = async (file: File | undefined) => {
    const p = replacing
    setReplacing(null)
    if (replaceInput.current) replaceInput.current.value = ''
    if (!p || !file) return
    setProgress({ done: 0, total: 1 })
    try {
      const up = await uploadPhoto('gallery', file)
      await actions.update.mutateAsync({ id: p.id, patch: { path: up.path, width: up.width ?? null, height: up.height ?? null } })
      await removeMedia(p.path)
      toast(t('photos.replaced'))
    } catch (err) {
      toast(studioErrorMessage(err), 'error')
    } finally {
      setProgress(null)
    }
  }

  const remove = async (p: Photo) => {
    if (!(await confirm({ title: t('photos.deleteTitle'), confirmLabel: t('photos.delete'), danger: true }))) return
    try {
      await actions.remove.mutateAsync(p.id)
      await removeMedia(p.path)
    } catch (err) {
      toast(studioErrorMessage(err), 'error')
    }
  }

  const toggleIntro = async (p: Photo) => {
    if (!p.featured && featured >= MAX_INTRO) return toast(t('photos.introFull'), 'error')
    try {
      await actions.update.mutateAsync({ id: p.id, patch: { featured: !p.featured } })
    } catch (err) {
      toast(studioErrorMessage(err), 'error')
    }
  }

  const move = async (i: number, dir: -1 | 1) => {
    for (const patch of moveSort(list, i, dir)) await actions.update.mutateAsync(patch)
  }

  const saveCaption = async () => {
    if (!editing) return
    try {
      await actions.update.mutateAsync({ id: editing.id, patch: { caption_fr: editing.caption_fr, caption_en: editing.caption_en } })
      toast(t('photos.captionSaved'))
      setEditing(null)
    } catch (err) {
      toast(studioErrorMessage(err), 'error')
    }
  }

  return (
    <>
      <PageHead title={t('photos.title')} lede={t('photos.lede')} />

      <Card title={t('photos.heroTitle')} lede={t('photos.heroLede')}>
        <QueryState error={settings.error} loading={settings.isLoading} />
        {s && (
          <div className={styles.grid3}>
            <HeroPhotoField
              slot="hero"
              label={t('photos.heroDesktop')}
              hint={t('photos.heroDesktopHint')}
              path={s.hero_path}
              names={{ first: s.first_name, second: s.second_name }}
              onSaved={(p) => saveHero({ hero_path: p })}
            />
            <HeroPhotoField
              slot="hero_mobile"
              label={t('photos.heroMobile')}
              hint={t('photos.heroMobileHint')}
              path={s.hero_mobile_path}
              names={{ first: s.first_name, second: s.second_name }}
              onSaved={(p) => saveHero({ hero_mobile_path: p })}
            />
          </div>
        )}
      </Card>

      <Card
        title={t('photos.coupleTitle')}
        lede={t('photos.coupleLede')}
        actions={
          <>
            <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => upload(e.target.files)} />
            <Button loading={Boolean(progress)} onClick={() => input.current?.click()}>
              <Icon name="upload" /> {progress ? t('photos.sending', progress) : t('photos.add')}
            </Button>
          </>
        }
      >
        <QueryState error={photos.error} loading={photos.isLoading} />
        {photos.data && list.length === 0 && <Empty>{t('photos.empty')}</Empty>}
        <input ref={replaceInput} type="file" accept="image/*" hidden onChange={(e) => replace(e.target.files?.[0])} />
        <div className={own.grid}>
          {list.map((p, i) => (
            <figure key={p.id} className={own.cell}>
              <div className={own.thumb}>
                <img src={mediaUrl(p.path) ?? ''} alt={p.caption_fr} loading="lazy" />
                {p.featured && <span className={own.flag}>{t('photos.intro')}</span>}
              </div>
              <figcaption>{p.caption_fr || <span className={styles.sub}>{t('photos.noCaption')}</span>}</figcaption>
              <div className={styles.actions}>
                <IconButton icon="chevronLeft" size="sm" label={t('photos.earlier')} disabled={i === 0} onClick={() => move(i, -1)} />
                <IconButton icon="chevronRight" size="sm" label={t('photos.later')} disabled={i === list.length - 1} onClick={() => move(i, 1)} />
                <IconButton icon="heart" size="sm" label={p.featured ? t('photos.introOn') : t('photos.introOff')} onClick={() => toggleIntro(p)} />
                <IconButton icon="edit" size="sm" label={t('photos.editCaption')} onClick={() => setEditing(p)} />
                <IconButton
                  icon="refresh"
                  size="sm"
                  label={t('photos.replace')}
                  onClick={() => {
                    setReplacing(p)
                    replaceInput.current?.click()
                  }}
                />
                <IconButton icon="trash" size="sm" label={t('photos.delete')} onClick={() => remove(p)} />
              </div>
            </figure>
          ))}
        </div>
      </Card>

      <Dialog open={Boolean(editing)} title={t('photos.caption')} onClose={() => setEditing(null)} closeLabel={t('common.close')}>
        {editing && (
          <form
            className={styles.stack}
            onSubmit={(e) => {
              e.preventDefault()
              saveCaption()
            }}
          >
            <img src={mediaUrl(editing.path) ?? ''} alt="" style={{ maxHeight: 220, objectFit: 'contain' }} />
            <Bilingual
              label={t('photos.caption')}
              maxLength={200}
              fr={editing.caption_fr}
              en={editing.caption_en}
              onFr={(v) => setEditing({ ...editing, caption_fr: v })}
              onEn={(v) => setEditing({ ...editing, caption_en: v })}
            />
            <DialogActions>
              <Button variant="ghost" onClick={() => setEditing(null)}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" loading={actions.update.isPending}>
                {t('common.save')}
              </Button>
            </DialogActions>
          </form>
        )}
      </Dialog>
    </>
  )
}
