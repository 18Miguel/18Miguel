import { interpolate, smoothStep } from "./math.js"

const PAUSE_SECONDS = 0.16
const SMALLEST_MOVE = 0.004 // in screens, so rounding never counts as scrolling
const SECONDS_PER_SCREEN = 0.85
const SHORTEST_GLIDE_SECONDS = 0.45

// Watches the page's position. Once the visitor pauses, it glides to the place `findRest` picks, if any.
// All distances are in screens.
export function createSettling(findRest) {
  let previous
  let gesture // where the visitor started scrolling from, and which way they last went
  let pausedSeconds = 0
  let glide

  function forget() {
    previous = gesture = glide = undefined
    pausedSeconds = 0
  }

  function continueGlide(deltaSeconds) {
    glide.seconds += deltaSeconds
    const progress = Math.min(1, glide.seconds / glide.duration)
    const position = interpolate(glide.from, glide.to, smoothStep(progress))
    if (progress === 1) forget()
    else previous = position
    return position
  }

  return {
    // The page changed under the visitor, so where they were going means nothing now.
    forget,

    // The visitor is doing something themself, so the page stays where they put it.
    interrupt() {
      glide = undefined
      pausedSeconds = 0
    },

    // Where the page should be now, or undefined to leave it to the visitor.
    update(scroll, deltaSeconds) {
      const moved = scroll - (previous ?? scroll)
      if (Math.abs(moved) > SMALLEST_MOVE) {
        glide = undefined
        gesture = { from: gesture?.from ?? previous, direction: Math.sign(moved) }
        pausedSeconds = 0
        previous = scroll
        return
      }
      if (glide) return continueGlide(deltaSeconds)
      previous ??= scroll
      if (!gesture) return

      pausedSeconds += deltaSeconds
      if (pausedSeconds < PAUSE_SECONDS) return
      const to = findRest({ ...gesture, scroll })
      forget()
      if (to === undefined || Math.abs(to - scroll) <= SMALLEST_MOVE) return
      previous = scroll
      const duration = Math.max(SHORTEST_GLIDE_SECONDS, Math.abs(to - scroll) * SECONDS_PER_SCREEN)
      glide = { from: scroll, to, duration, seconds: 0 }
    },
  }
}
