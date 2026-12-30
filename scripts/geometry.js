import { ARTBOARD, FACE_CENTER_Y, HAIR_TOP, LAPTOP_BOTTOM, LAPTOP_SCREEN } from "./artboard.js"
import { clamp, interpolate, progressBetween, smoothStep } from "./math.js"

const PORTRAIT_DESIGN_WIDTH = 571
const CHARACTER_SCALE = 0.72
const SMALLEST_CHARACTER_SCALE = 0.16 // any smaller and nobody can tell what is on his laptop
const MAXIMUM_TALL_VIEWPORT_ENLARGEMENT = 1.15
const SPACE_ABOVE_HAIR = 12
const SPACE_BELOW_WORDS = 14
const SPACE_BELOW_LAPTOP = 6
const EDGES_OPEN = [0.86, 1] // when the laptop's edges open up to the whole window

function fitLandscape({ viewportWidth, viewportHeight, designWidth, designHeight, barBottom }) {
  const heightScale = viewportHeight / designHeight
  const designPixel = Math.min(viewportWidth / designWidth, heightScale)
  const enlargement = clamp(heightScale / designPixel, 1, MAXIMUM_TALL_VIEWPORT_ENLARGEMENT)
  // The bar is above him, so his hair stays below it.
  const hairLimit = barBottom + SPACE_ABOVE_HAIR
  const scale = Math.min(
    designPixel * CHARACTER_SCALE * enlargement,
    (viewportHeight - hairLimit) / (ARTBOARD.height - HAIR_TOP),
  )
  return { scale, top: viewportHeight - ARTBOARD.height * scale }
}

function fitPortrait({ viewportWidth, viewportHeight, designHeight, barTop, wordsBottom }) {
  // The words sit above him and the bar below him, so he fills what is left between them.
  const laptopLimit = barTop - SPACE_BELOW_LAPTOP
  const scale = Math.min(
    Math.min(viewportHeight / designHeight, viewportWidth / PORTRAIT_DESIGN_WIDTH) * CHARACTER_SCALE,
    (laptopLimit - wordsBottom - SPACE_BELOW_WORDS) / (LAPTOP_BOTTOM - HAIR_TOP),
  )
  return { scale, top: laptopLimit - LAPTOP_BOTTOM * scale }
}

// Where he and his laptop's screen are, in pixels, for a window of any shape. It only calculates: layout.js
// measures the page and camera.js moves it.
export function planGeometry(measurements) {
  const { viewportWidth, viewportHeight, isPortrait, characterCenter } = measurements
  const { scale: characterScale, top: characterTop } = isPortrait ? fitPortrait(measurements) : fitLandscape(measurements)
  const characterLeft = characterCenter - ARTBOARD.centerX * characterScale
  const laptop = {
    x: characterLeft + LAPTOP_SCREEN.centerX * characterScale,
    y: characterTop + LAPTOP_SCREEN.centerY * characterScale,
    width: LAPTOP_SCREEN.width * characterScale,
    height: LAPTOP_SCREEN.height * characterScale,
  }
  // The page covers the laptop's screen, so whatever doesn't fit is cropped.
  const pageScale = Math.max(laptop.width / viewportWidth, laptop.height / viewportHeight)

  function findFocusY(zoom, zoomScale, centering) {
    if (!isPortrait) return interpolate(laptop.y, viewportHeight / 2, centering)
    // On tall screens the laptop grows upwards from the bar, so no body shows below it.
    const screenToBottom = (LAPTOP_BOTTOM - LAPTOP_SCREEN.centerY) * characterScale
    const pinnedY = laptop.y + screenToBottom * (1 - zoomScale)
    return interpolate(pinnedY, viewportHeight / 2, smoothStep(progressBetween(zoom, ...EDGES_OPEN)))
  }

  return {
    viewportWidth,
    viewportHeight,
    characterScale,
    fits: characterScale >= SMALLEST_CHARACTER_SCALE,
    face: { x: characterCenter, y: characterTop + FACE_CENTER_Y * characterScale },

    // At 0 he is whole, and at 1 or more the page fills the window and there is no laptop left to see.
    findView(zoom) {
      if (zoom >= 1) return { character: null, screen: null }
      const zoomScale = Math.pow(1 / pageScale, zoom)
      const centering = pageScale < 1 ? (zoomScale - 1) / (1 / pageScale - 1) : zoom
      const focusX = interpolate(laptop.x, viewportWidth / 2, centering)
      const focusY = findFocusY(zoom, zoomScale, centering)

      const scale = pageScale * zoomScale
      const cropAmount = 1 - progressBetween(zoom, ...EDGES_OPEN)
      const cropX = Math.max(0, (viewportWidth - laptop.width / pageScale) / 2) * cropAmount
      const cropY = Math.max(0, (viewportHeight - laptop.height / pageScale) / 2) * cropAmount
      // A tall page only partly fits on the laptop, so there it stays on its first lines the whole way.
      const topShift = cropY * (isPortrait ? 1 : 1 - centering)

      return {
        character: {
          left: focusX - LAPTOP_SCREEN.centerX * characterScale * zoomScale,
          top: focusY - LAPTOP_SCREEN.centerY * characterScale * zoomScale,
          scale: zoomScale,
        },
        screen: {
          left: focusX - (viewportWidth / 2) * scale,
          top: focusY - (viewportHeight / 2 - topShift) * scale,
          scale,
          crop: { top: cropY - topShift, sides: cropX, bottom: cropY + topShift },
          cornerRadius: ((LAPTOP_SCREEN.cornerRadius * characterScale) / pageScale) * cropAmount,
        },
      }
    },
  }
}
