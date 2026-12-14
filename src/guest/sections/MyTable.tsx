import { useT } from '../../i18n/LanguageProvider'
import { CornerSprig } from '../ornaments/Botanical'
import { Flourish, Gem } from '../ornaments/Ornaments'
import { SectionHead } from './common'

/** Shown to guests who accepted for the Yaoundé day: their reception table. */
export function MyTable({
  table,
  showMates,
  evening,
}: {
  table: { name: string; mates: string[] } | null
  showMates: boolean
  /** "samedi 20 février 2027": the day of the reception, from the Programme. */
  evening: string | null
}) {
  const { t } = useT()
  return (
    <section className="section band band-night band-seam on-dark my-table" id="table" aria-labelledby="table-title">
      <div className="narrow center">
        <SectionHead id="table-title" eyebrow="table.eyebrow" title="table.title" />
        {table ? (
          <div className="place-card" data-reveal>
            <CornerSprig className="place-corner tl" />
            <CornerSprig className="place-corner br" />
            <Gem className="place-gem" />
            <p className="place-label">{t('table.yours')}</p>
            <p className="place-name">{table.name}</p>
            <Flourish className="place-flourish" />
            {evening && <p className="place-day">{t('table.day', { date: evening })}</p>}
            <p className="place-welcome script">{t('table.welcome')}</p>
            {showMates && table.mates.length > 0 && (
              <div className="place-mates">
                <p className="eyebrow">{t('table.mates')}</p>
                <ul>
                  {table.mates.map((m, i) => (
                    <li key={`${m}-${i}`}>{m}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ) : (
          <div className="place-card is-pending" data-reveal>
            <Gem className="place-gem" />
            <p className="place-pending">{t('table.pending')}</p>
          </div>
        )}
      </div>
    </section>
  )
}
