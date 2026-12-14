import { useState } from 'react'
import { useToast } from '../components/Toast'
import { SaveBar } from './components/SaveBar'
import { st } from './i18n'
import { studioErrorMessage, useSettings, useUpdateSettings, type SettingsRow } from './queries'

/**
 * Edits a few settings columns as a draft, with a SaveBar. Returns the
 * current values (draft or saved), a setter, and the bar to render.
 */
export function useSettingsForm<K extends keyof SettingsRow>(keys: readonly K[]) {
  const settings = useSettings()
  const update = useUpdateSettings()
  const toast = useToast()
  const [draft, setDraft] = useState<Pick<SettingsRow, K> | null>(null)

  const saved = settings.data
    ? (Object.fromEntries(keys.map((k) => [k, settings.data[k]])) as Pick<SettingsRow, K>)
    : null
  const values = draft ?? saved
  const dirty = draft !== null && JSON.stringify(draft) !== JSON.stringify(saved)

  const set = <F extends K>(key: F, value: SettingsRow[F]) =>
    setDraft((d) => ({ ...(d ?? saved!), [key]: value }))

  const save = async (extra?: (v: Pick<SettingsRow, K>) => string | null) => {
    if (!draft) return
    const problem = extra?.(draft)
    if (problem) return toast(problem, 'error')
    try {
      await update.mutateAsync(draft)
      setDraft(null)
      toast(st('common.saved'))
    } catch (err) {
      toast(studioErrorMessage(err), 'error')
    }
  }

  const bar = ({
    validate,
    inline,
  }: { validate?: (v: Pick<SettingsRow, K>) => string | null; inline?: boolean } = {}) => (
    <SaveBar
      inline={inline}
      dirty={dirty}
      saving={update.isPending}
      onSave={() => save(validate)}
      onDiscard={() => setDraft(null)}
    />
  )

  return { query: settings, values, set, dirty, bar, saveNow: save }
}

