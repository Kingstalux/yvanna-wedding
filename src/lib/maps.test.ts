import { expect, it } from 'vitest'
import { mapsUrl } from './maps'

it('builds a Google Maps search link', () => {
  expect(mapsUrl("Mairie d'Efoulan, Yaoundé")).toBe(
    "https://www.google.com/maps/search/?api=1&query=Mairie%20d'Efoulan%2C%20Yaound%C3%A9",
  )
  expect(mapsUrl('  ')).toBeNull()
})
