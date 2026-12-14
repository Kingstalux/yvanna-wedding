import { useStudioT } from './StudioLanguage'
import type { StudioLang } from '.'
import styles from '../AdminLayout.module.css'

/** FR | EN for the studio. */
export function StudioLangSwitch() {
  const { lang, setLang, t } = useStudioT()
  return (
    <div className={styles.langSwitch} role="group" aria-label={t('common.lang')}>
      {(['fr', 'en'] as StudioLang[]).map((l) => (
        <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)} lang={l}>
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  )
}
