import { Button } from '../../components/Button'
import { TextField } from '../../components/Form'
import { IconButton } from '../../components/IconButton'
import { st } from '../i18n'
import styles from '../studio.module.css'
import { MAX_COLOURS, type DressColour } from '../colours'

/** A short ordered list of colours (picker + French/English name). */
export function DressColours({ value, onChange }: { value: DressColour[]; onChange: (v: DressColour[]) => void }) {
  const patch = (i: number, p: Partial<DressColour>) => onChange(value.map((c, j) => (j === i ? { ...c, ...p } : c)))
  const move = (i: number, d: -1 | 1) => {
    const next = [...value]
    ;[next[i], next[i + d]] = [next[i + d], next[i]]
    onChange(next)
  }
  return (
    <div className={styles.swatches}>
      {value.length === 0 && <p className={styles.hint}>{st('texts.coloursEmpty')}</p>}
      {value.map((c, i) => (
        <div key={i} className={styles.swatchRow}>
          <label className={styles.swatchPick} style={{ background: c.hex }}>
            <span className="sr-only">{st('texts.colourPick')}</span>
            <input type="color" value={c.hex} onChange={(e) => patch(i, { hex: e.target.value })} />
          </label>
          <TextField look="box" label={st('texts.colourFr')} value={c.name_fr} maxLength={40} onChange={(e) => patch(i, { name_fr: e.target.value })} />
          <TextField look="box" label={st('texts.colourEn')} value={c.name_en} maxLength={40} onChange={(e) => patch(i, { name_en: e.target.value })} />
          <div className={styles.swatchActions}>
            <IconButton size="sm" icon="arrowUp" label={st('texts.colourUp')} disabled={i === 0} onClick={() => move(i, -1)} />
            <IconButton size="sm" icon="arrowDown" label={st('texts.colourDown')} disabled={i === value.length - 1} onClick={() => move(i, 1)} />
            <IconButton size="sm" icon="trash" label={st('texts.colourRemove')} onClick={() => onChange(value.filter((_, j) => j !== i))} />
          </div>
        </div>
      ))}
      <div className={styles.row}>
        <Button
          size="sm"
          variant="ghost"
          disabled={value.length >= MAX_COLOURS}
          onClick={() => onChange([...value, { hex: '#c9a227', name_fr: '', name_en: '' }])}
        >
          {st('texts.colourAdd')}
        </Button>
        <span className={styles.hint}>{st('texts.coloursMax', { max: MAX_COLOURS })}</span>
      </div>
    </div>
  )
}
