import type { NavItem } from './sections/Header'
import type { Invitation, PublicContent } from './types'

type Pick = (fr: string, en: string) => string

/** Which parts of the invitation this guest sees (the studio's switches plus content). */
export function visibleSections(content: PublicContent, invitation: Invitation, pick: Pick) {
  const s = content.settings
  const rapa = s.show_rapa && invitation.scope !== 'yaounde'
  return {
    intro: s.show_intro,
    story: s.show_story && content.story.length > 0,
    programme: s.show_programme,
    rapa,
    gallery: s.show_gallery,
    letter: s.show_letter && !!pick(s.letter_fr, s.letter_en).trim(),
    gifts: s.show_gifts && (content.registryCount > 0 || s.show_donation),
    dress: s.show_dress,
    // Reception tables: only for guests who accepted for the Yaoundé day.
    table: s.show_table && !!invitation.rsvp?.attending && invitation.rsvp.attend_yaounde,
    rsvp: s.show_rsvp,
    wishes: s.show_wishes,
  }
}

export type Sections = ReturnType<typeof visibleSections>

/** The header menu, in page order. */
export function navItems(sections: Sections): NavItem[] {
  return [
    sections.story && { id: 'story', label: 'nav.story' as const },
    sections.programme && { id: 'programme', label: 'nav.programme' as const },
    sections.rapa && { id: 'rapa', label: 'nav.rapa' as const },
    sections.gallery && { id: 'gallery', label: 'nav.gallery' as const },
    sections.gifts && { id: 'gifts', label: 'nav.gifts' as const },
    sections.dress && { id: 'dress', label: 'nav.dress' as const },
    sections.table && { id: 'table', label: 'nav.table' as const },
    sections.rsvp && { id: 'rsvp', label: 'nav.rsvp' as const },
    sections.wishes && { id: 'wishes', label: 'nav.wishes' as const },
  ].filter(Boolean) as NavItem[]
}
