import { useT } from '../../i18n/LanguageProvider'
import { track } from '../../lib/analytics'

/** FR | EN, French first. */
export function LangSwitch({ tone = 'light' }: { tone?: 'light' | 'dark' }) {
  const { lang, setLang, t } = useT()
  return (
    <div className={`lang lang-${tone}`} role="group" aria-label={t('lang.switch')}>
      {(['fr', 'en'] as const).map((l) => (
        <button
          key={l}
          type="button"
          lang={l}
          aria-pressed={lang === l}
          aria-label={t(l === 'fr' ? 'lang.fr' : 'lang.en')}
          onClick={() => {
            if (l !== lang) track('lang_switch', { lang: l })
            setLang(l)
          }}
        >
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  )
}
