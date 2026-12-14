import { useEffect } from 'react'
import { useT } from '../../i18n/LanguageProvider'
import { CornerSprig } from '../ornaments/Botanical'
import { Flourish } from '../ornaments/Ornaments'
import { LangSwitch } from '../sections/LangSwitch'
import '../sections/sections.css'

/** Shown for "/" without a saved link, unknown links and unknown addresses. Reveals nothing. */
export function PersonalPage() {
  const { t } = useT()
  useEffect(() => {
    document.title = t('personal.title')
  }, [t])
  return (
    <main className="state-screen band on-dark personal">
      <CornerSprig className="personal-corner tl" />
      <CornerSprig className="personal-corner br" />
      <div className="personal-lang">
        <LangSwitch tone="dark" />
      </div>
      <Flourish className="flourish" />
      <h1 className="section-title">{t('personal.title')}</h1>
      <p className="lede">{t('personal.text')}</p>
    </main>
  )
}
