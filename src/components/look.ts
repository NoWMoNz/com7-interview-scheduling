// Which of her two looks she wears: plain, or the round black glasses. Nobody picks it: it is
// drawn at random once each time the app loads, and the applicant page and the admin helper
// share that one draw, so she never wears glasses in one place and not in the other.

export type Look = 'plain' | 'glasses'

export const LOOK: Look = Math.random() < 0.5 ? 'glasses' : 'plain'
