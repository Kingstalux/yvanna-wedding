import { useState } from 'react'
import { Button } from '../../components/Button'
import { Dialog, DialogActions } from '../../components/Dialog'
import { Switch } from '../../components/Form'
import { Icon } from '../../components/Icon'
import { IconButton } from '../../components/IconButton'
import { useToast } from '../../components/Toast'
import { mediaUrl } from '../../lib/media'
import { removeMedia } from '../../lib/upload'
import { useStudioT } from '../i18n/StudioLanguage'
import { useStudioConfirm } from '../i18n/useStudioConfirm'
import { studioErrorMessage, useRows, useTableActions, type Row } from '../queries'
import { Badge, Bilingual, Card, Empty, MediaField, PageHead, QueryState } from '../ui'
import { moveSort } from '../helpers'
import styles from '../studio.module.css'

type Chapter = Row<'story_chapters'>
type Draft = Omit<Chapter, 'id' | 'created_at' | 'sort'> & { id?: string }

const blank: Draft = {
  title_fr: '',
  title_en: '',
  date_label_fr: '',
  date_label_en: '',
  body_fr: '',
  body_en: '',
  photo_path: null,
  visible: true,
}

export function StoryPage() {
  const chapters = useRows('story_chapters', [['sort'], ['created_at']])
  const actions = useTableActions('story_chapters')
  const { t } = useStudioT()
  const toast = useToast()
  const confirm = useStudioConfirm()
  const [draft, setDraft] = useState<Draft | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [original, setOriginal] = useState<string | null>(null)
  const list = chapters.data ?? []

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => (d ? { ...d, [k]: v } : d))

  const save = async () => {
    if (!draft) return
    if (!draft.title_fr.trim() || !draft.body_fr.trim()) return setError(t('story.required'))
    const { id, ...row } = draft
    try {
      if (id) await actions.update.mutateAsync({ id, patch: row })
      else await actions.insert.mutateAsync({ ...row, sort: Math.max(0, ...list.map((c) => c.sort)) + 1 })
      if (original && original !== row.photo_path) await removeMedia(original)
      toast(t('story.saved'))
      setDraft(null)
    } catch (err) {
      setError(studioErrorMessage(err))
    }
  }

  const remove = async (c: Chapter) => {
    if (!(await confirm({ title: t('contentPages.deleteTitle', { name: c.title_fr }), confirmLabel: t('common.delete'), danger: true }))) return
    try {
      await actions.remove.mutateAsync(c.id)
      await removeMedia(c.photo_path)
    } catch (err) {
      toast(studioErrorMessage(err), 'error')
    }
  }

  const move = async (i: number, dir: -1 | 1) => {
    for (const p of moveSort(list, i, dir)) await actions.update.mutateAsync(p)
  }

  return (
    <>
      <PageHead
        title={t('story.title')}
        lede={t('story.lede')}
        actions={
          <Button
            onClick={() => {
              setError(null)
              setOriginal(null)
              setDraft(blank)
            }}
          >
            <Icon name="plus" /> {t('story.add')}
          </Button>
        }
      />
      <Card>
        <QueryState error={chapters.error} loading={chapters.isLoading} />
        {chapters.data && list.length === 0 && <Empty>{t('story.empty')}</Empty>}
        <div className={styles.list}>
          {list.map((c, i) => (
            <div key={c.id} className={`${styles.item} ${c.visible ? '' : styles.dimmed}`}>
              {mediaUrl(c.photo_path) ? <img className={styles.thumb} src={mediaUrl(c.photo_path)!} alt="" /> : <span className={styles.thumb} />}
              <div className={styles.itemMain}>
                <strong>{c.title_fr}</strong> {c.date_label_fr && <Badge>{c.date_label_fr}</Badge>} {!c.visible && <Badge>{t('contentPages.hidden')}</Badge>}
                <span className={styles.sub}>{c.body_fr.slice(0, 140)}{c.body_fr.length > 140 ? '…' : ''}</span>
              </div>
              <div className={styles.actions}>
                <IconButton icon="arrowUp" size="sm" label={t('common.moveUp')} disabled={i === 0} onClick={() => move(i, -1)} />
                <IconButton icon="arrowDown" size="sm" label={t('common.moveDown')} disabled={i === list.length - 1} onClick={() => move(i, 1)} />
                <IconButton
                  icon="edit"
                  size="sm"
                  label={t('contentPages.editItem', { name: c.title_fr })}
                  onClick={() => {
                    const { created_at: _c, sort: _s, ...rest } = c
                    setError(null)
                    setOriginal(c.photo_path)
                    setDraft(rest)
                  }}
                />
                <IconButton icon="trash" size="sm" label={t('contentPages.deleteItem', { name: c.title_fr })} onClick={() => remove(c)} />
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Dialog open={Boolean(draft)} title={draft?.id ? t('story.editTitle') : t('story.newTitle')} wide onClose={() => setDraft(null)}>
        {draft && (
          <form
            className={styles.stack}
            onSubmit={(e) => {
              e.preventDefault()
              save()
            }}
          >
            <Bilingual label={t('contentPages.title')} required maxLength={120} fr={draft.title_fr} en={draft.title_en} onFr={(v) => set('title_fr', v)} onEn={(v) => set('title_en', v)} />
            <Bilingual
              label={t('story.dateLabel')}
              hint={t('story.dateHint')}
              maxLength={60}
              fr={draft.date_label_fr}
              en={draft.date_label_en}
              onFr={(v) => set('date_label_fr', v)}
              onEn={(v) => set('date_label_en', v)}
            />
            <Bilingual
              label={t('contentPages.text')}
              multiline
              rows={7}
              required
              maxLength={4000}
              hint={t('story.bodyHint')}
              fr={draft.body_fr}
              en={draft.body_en}
              onFr={(v) => set('body_fr', v)}
              onEn={(v) => set('body_en', v)}
            />
            <MediaField
              label={t('story.photo')}
              folder="story"
              path={draft.photo_path}
              hint={t('story.photoHint')}
              draft
              onChange={(u) => set('photo_path', u?.path ?? null)}
            />
            <Switch label={t('contentPages.visibleOnSite')} checked={draft.visible} onChange={(e) => set('visible', e.target.checked)} />
            {error && (
              <p className={styles.error} role="alert">
                {error}
              </p>
            )}
            <DialogActions>
              <Button variant="ghost" onClick={() => setDraft(null)}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" loading={actions.insert.isPending || actions.update.isPending}>
                {t('common.save')}
              </Button>
            </DialogActions>
          </form>
        )}
      </Dialog>
    </>
  )
}
