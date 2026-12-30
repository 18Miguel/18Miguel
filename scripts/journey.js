import { clamp, interpolate, progressBetween, smoothingAmount, smoothStep } from "./math.js"
import { createSettling } from "./settling.js"

// When things happen, in screens of scroll.
const MOVING = {
  opening: { zoom: [0.08, 1.15], reading: [1.15, 2.2], length: 2.35 },
  ending: { zoom: [0.1, 1.1], length: 1.2 },
}
const STILL = {
  opening: { zoom: [0.5, 0.5001], reading: [0, 0.0001], length: 1 },
  ending: { zoom: [0.4, 0.4001], length: 0.8 },
}
const HELLO_FADE = [0.08, 0.36]
const BYE_FADE = [0.75, 1]
const REST_AFTER_READING = 0.1
const FURTHEST_SHIFT = 1.2
const FOLLOW_SPEED = 11
const CLOSE_ENOUGH = 0.0004
const LARGEST_FOLLOWED_JUMP = 1.5
const OVERSHOOT = 0.3

// Everything the scene shows as the visitor travels, and where each stop is. All distances are in screens.
export function planJourney({ allowsMotion }) {
  const { opening, ending } = allowsMotion ? MOVING : STILL
  const biography = opening.length - REST_AFTER_READING
  const settling = createSettling(findRest)
  let endingStart = Infinity
  let followed // trails behind the page, so the camera moves smoothly

  function follow(scroll, deltaSeconds) {
    const distance = Math.abs(scroll - followed)
    const jumps = !allowsMotion || followed === undefined || distance < CLOSE_ENOUGH || distance > LARGEST_FOLLOWED_JUMP
    followed = jumps ? scroll : interpolate(followed, scroll, smoothingAmount(FOLLOW_SPEED, deltaSeconds))
  }

  // Between two stops nothing is fully readable, so the page goes on to the next one. The document in the
  // middle always scrolls freely.
  function findRest({ from, scroll, direction }) {
    if (scroll > 0 && scroll < biography) {
      // Coming back up from the document, a little too far still means the biography.
      const cameBack = from > opening.length && scroll > biography - OVERSHOOT
      return direction > 0 || cameBack ? biography : 0
    }
    const bye = endingStart + ending.length
    if (scroll > endingStart && scroll < bye) return direction > 0 ? bye : endingStart
  }

  return {
    openingHeight: opening.length + 1,
    endingHeight: ending.length + 1,

    get stops() {
      return { hello: 0, biography, bye: endingStart + ending.length }
    },

    // The page was measured again, so the ending may have moved.
    placeEnding(start) {
      endingStart = start
      settling.forget()
    },

    interrupt: settling.interrupt,

    // The scene for a page scrolled to `scroll`. When `settleAt` has a value, the page should move there.
    travel(scroll, deltaSeconds) {
      follow(scroll, deltaSeconds)
      const zoomIn = smoothStep(progressBetween(followed, ...opening.zoom))
      const zoomOut = smoothStep(progressBetween(followed - endingStart, ...ending.zoom))
      return {
        zoom: zoomIn - zoomOut,
        reading: progressBetween(followed, ...opening.reading),
        // The laptop's page scrolls with the real one, so both read as the same page.
        biographyShift: clamp(scroll - opening.length, 0, FURTHEST_SHIFT),
        talkShift: clamp(endingStart - scroll, 0, FURTHEST_SHIFT),
        helloOpacity: 1 - progressBetween(followed, ...HELLO_FADE),
        byeOpacity: progressBetween(zoomOut, ...BYE_FADE),
        settleAt: allowsMotion ? settling.update(scroll, deltaSeconds) : undefined,
      }
    },
  }
}
