// The character's drawing, in artboard units. Everything about where his parts are is stated here once.
export const ARTBOARD = { width: 800, height: 1365, centerX: 400 }
export const LAPTOP_SCREEN = { width: 505, height: 329.2, centerX: 400, centerY: 993.1, cornerRadius: 12 }
export const LAPTOP_BOTTOM = 1245
export const NECK_Y = 698

// His head was drawn larger than it is shown: it shrinks towards his neck, then drops a little.
const HEAD_SCALE = 0.85
const HEAD_DROP = 13.65

export const HAIR_TOP = placeOnHead(165)
export const FACE_CENTER_Y = placeOnHead(526)
export const HEAD_PLACEMENT = {
  transform: `translateY(${(HEAD_DROP / ARTBOARD.height) * 100}%) scale(${HEAD_SCALE})`,
  transformOrigin: `${(ARTBOARD.centerX / ARTBOARD.width) * 100}% ${(NECK_Y / ARTBOARD.height) * 100}%`,
}

function placeOnHead(drawnY) {
  return NECK_Y + HEAD_DROP + (drawnY - NECK_Y) * HEAD_SCALE
}
