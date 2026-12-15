import { useT } from '../../i18n/LanguageProvider'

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
          onClick={() => setLang(l)}
        >
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  )
}
