import assert from "node:assert/strict"
import { test } from "node:test"
import { HAIR_TOP, LAPTOP_BOTTOM, LAPTOP_SCREEN } from "../scripts/artboard.js"
import { planGeometry } from "../scripts/geometry.js"

const BAR_HEIGHT = 52
const WORDS_HEIGHT = 255

// The measurements layout.js would take in a window of this size.
function measure(viewportWidth, viewportHeight) {
  const isPortrait = viewportWidth <= viewportHeight
  const barTop = isPortrait ? viewportHeight - 14 - BAR_HEIGHT : 14
  return {
    viewportWidth,
    viewportHeight,
    isPortrait,
    designWidth: 1440,
    designHeight: 900,
    characterCenter: viewportWidth * (isPortrait ? 0.5 : 0.58),
    barTop,
    barBottom: barTop + BAR_HEIGHT,
    wordsBottom: WORDS_HEIGHT,
  }
}

const WINDOWS = [
  [1440, 900],
  [1920, 1080],
  [3440, 1440],
  [1024, 768],
  [844, 390],
  [390, 844],
  [375, 667],
  [820, 1180],
]

function assertClose(actual, expected, message) {
  assert.ok(Math.abs(actual - expected) < 0.5, `${message}: ${actual} is not ${expected}`)
}

// The part of the page left visible after the crop, in window pixels.
function findVisiblePage({ screen }, { viewportWidth, viewportHeight }) {
  const { left, top, scale, crop } = screen
  return {
    left: left + crop.sides * scale,
    top: top + crop.top * scale,
    right: left + (viewportWidth - crop.sides) * scale,
    bottom: top + (viewportHeight - crop.bottom) * scale,
  }
}

for (const [width, height] of WINDOWS) {
  const measurements = measure(width, height)
  const geometry = planGeometry(measurements)
  const name = `${width}x${height}`

  test(`the page covers exactly the laptop's screen when he is whole (${name})`, () => {
    const view = geometry.findView(0)
    const { character } = view
    const visible = findVisiblePage(view, measurements)
    const laptopLeft = character.left + (LAPTOP_SCREEN.centerX - LAPTOP_SCREEN.width / 2) * geometry.characterScale
    const laptopTop = character.top + (LAPTOP_SCREEN.centerY - LAPTOP_SCREEN.height / 2) * geometry.characterScale
    assertClose(visible.left, laptopLeft, "left")
    assertClose(visible.top, laptopTop, "top")
    assertClose(visible.right, laptopLeft + LAPTOP_SCREEN.width * geometry.characterScale, "right")
    assertClose(visible.bottom, laptopTop + LAPTOP_SCREEN.height * geometry.characterScale, "bottom")
  })

  test(`the page fills the window as the zoom ends, without a jump (${name})`, () => {
    const visible = findVisiblePage(geometry.findView(0.99999), measurements)
    assertClose(visible.left, 0, "left")
    assertClose(visible.top, 0, "top")
    assertClose(visible.right, width, "right")
    assertClose(visible.bottom, height, "bottom")
    assert.deepEqual(geometry.findView(1), { character: null, screen: null })
  })

  test(`he stays clear of the bar and the words (${name})`, () => {
    const { top } = geometry.findView(0).character
    const hair = top + HAIR_TOP * geometry.characterScale
    const laptopBottom = top + LAPTOP_BOTTOM * geometry.characterScale
    assert.ok(geometry.fits)
    assert.ok(hair >= (measurements.isPortrait ? measurements.wordsBottom : measurements.barBottom))
    assert.ok(laptopBottom <= (measurements.isPortrait ? measurements.barTop : height))
  })
}

test("a window with no room for him doesn't fit", () => {
  for (const [width, height] of [[375, 420], [320, 330], [300, 305], [320, 200]])
    assert.equal(planGeometry(measure(width, height)).fits, false, `${width}x${height}`)
})
