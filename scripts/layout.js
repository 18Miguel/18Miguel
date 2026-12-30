const stageElement = document.querySelector("#stage")
const helloElement = document.querySelector("#hello")
const barElement = document.querySelector(".bar")
const wordsElements = [...document.querySelectorAll(".beside .words")]

// The numbers shared with the words beside him live in style.css, so both always agree.
function readNumber(styles, name) {
  const value = parseFloat(styles.getPropertyValue(name))
  if (Number.isNaN(value)) throw new Error(`style.css has no number for ${name}`)
  return value
}

// Everything the geometry needs to know about the page, read while the scene is on.
export function measureLayout() {
  const styles = getComputedStyle(document.documentElement)
  const barTop = barElement.offsetTop
  return {
    viewportWidth: document.documentElement.clientWidth,
    viewportHeight: stageElement.offsetHeight,
    isPortrait: readNumber(styles, "--portrait") === 1,
    designWidth: readNumber(styles, "--design-width"),
    designHeight: readNumber(styles, "--design-height"),
    // The stage's padding holds the centre the frame gives him, already worked out in pixels.
    characterCenter: readNumber(getComputedStyle(stageElement), "padding-left"),
    // Measured on the smallest visible screen, so a phone's own toolbar never hides the bar.
    barTop: helloElement.offsetHeight - (window.innerHeight - barTop),
    barBottom: barTop + barElement.offsetHeight,
    wordsBottom: Math.max(...wordsElements.map((words) => words.offsetTop + words.offsetHeight)),
  }
}
