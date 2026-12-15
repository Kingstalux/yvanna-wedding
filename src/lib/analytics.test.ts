import { describe, expect, it } from 'vitest'
import { analyticsAllowed, analyticsPage, track } from './analytics'

describe('analytics', () => {
  it('never sends the invitation code', () => {
    expect(analyticsPage('/i/Ab12Cd34Ef56Gh78')).toBe('/invitation')
    expect(analyticsPage('/i/Ab12Cd34Ef56Gh78/')).toBe('/invitation')
    expect(analyticsPage('/i/Ab12Cd34Ef56Gh78/cadeaux')).toBe('/invitation/cadeaux')
    expect(analyticsPage('/i/Ab12Cd34Ef56Gh78/rapa')).toBe('/invitation/rapa')
  })

  it('ignores the studio and other pages', () => {
    expect(analyticsPage('/admin')).toBeNull()
    expect(analyticsPage('/admin/invites')).toBeNull()
    expect(analyticsPage('/')).toBeNull()
    expect(analyticsPage('/i/abc/other')).toBeNull()
  })

  it('runs only with an id, on a guest page, outside the preview', () => {
    expect(analyticsAllowed('G-TEST', '/i/abc', '')).toBe(true)
    expect(analyticsAllowed(undefined, '/i/abc', '')).toBe(false)
    expect(analyticsAllowed('', '/i/abc', '')).toBe(false)
    expect(analyticsAllowed('G-TEST', '/i/abc', '?preview=1')).toBe(false)
    expect(analyticsAllowed('G-TEST', '/admin', '')).toBe(false)
  })

  it('does nothing before it is started', () => {
    expect(() => track('section_view', { section: 'rsvp' })).not.toThrow()
  })
})
