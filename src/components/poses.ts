// The mascot's pictures: one sticker per pose, cut from the user's own sticker sheets. The artwork is
// used as it is, never redrawn. The applicant page (Illustration) and the admin helper (Mascot) both
// show her from here.
//
// Every file shares one 288 x 238 canvas (saved 3x) with the same baseline and centre, so swapping one
// pose for another keeps her in place. The white die-cut edge and the soft shadow are in the files.

export const POSE_NAMES = [
  'wave', 'hooray', 'love', 'heart', 'thumbs', 'fists', 'check', 'confetti', 'present', 'idea', 'think',
  'puzzled', 'clock', 'clipboard', 'book', 'mail', 'shy', 'surprised', 'laugh', 'sleep', 'hug', 'worried', 'laptop',
  'mug', 'yawn', 'stretch', 'bow', 'bye',
] as const

export type Pose = (typeof POSE_NAMES)[number]

export const POSE_W = 288
export const POSE_H = 238

const files = import.meta.glob<string>('../assets/mascot/*.webp', { eager: true, query: '?url', import: 'default' })

export const poseUrl = (pose: Pose) => files[`../assets/mascot/${pose}.webp`]

/** fetch the other poses once the page has settled, so a change of mood never shows an empty spot */
export function preloadPoses(poses: readonly Pose[] = POSE_NAMES) {
  const id = window.setTimeout(() => {
    for (const p of poses) new Image().src = poseUrl(p)
  }, 1500)
  return () => window.clearTimeout(id)
}
