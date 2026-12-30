import { lightWords, prepareWords } from "./biography.js"
import { updateCamera } from "./camera.js"
import { resizeCharacter, startCharacter, updateCharacter } from "./character.js"
import { planGeometry } from "./geometry.js"
import { planJourney } from "./journey.js"
import { measureLayout } from "./layout.js"

const MAXIMUM_FRAME_SECONDS = 0.04

const root = document.documentElement
const wordsElement = document.querySelector("#lit-biography")
const talkElement = document.querySelector("#talk")
const helloElement = document.querySelector("#hello")
const byeElement = document.querySelector("#bye")
const contactElement = document.querySelector("#contact")

// The scene decorates the document and never holds content of its own, so it can stop at any time.
export function createScene({ preferences, onFailure }) {
  let journey
  let geometry
  let plannedMotion
  let isPrepared = false
  let isWanted = false
  let isRunning = false
  let isTouching = false
  let nextFrame = 0
  let previousFrameTime = 0

  function updateLayout() {
    if (!isRunning) return
    geometry = planGeometry(measureLayout())
    // In a window too small for him, the document stands on its own until there is room again.
    if (!geometry.fits) return keepPlace(rest)
    resizeCharacter(geometry)
    journey.placeEnding(contactElement.offsetTop / geometry.viewportHeight)
  }

  function resize() {
    if (isRunning) updateLayout()
    else if (isWanted) keepPlace(run)
  }

  function planAgain() {
    if (!isRunning) return
    plannedMotion = preferences.allowsMotion
    journey = planJourney({ allowsMotion: plannedMotion })
    root.style.setProperty("--opening", journey.openingHeight)
    root.style.setProperty("--ending", journey.endingHeight)
    root.style.setProperty("--about", journey.stops.biography)
    updateLayout()
  }

  function showBeside(element, opacity) {
    element.style.opacity = opacity
    element.classList.toggle("is-away", opacity < 0.5)
  }

  function shiftPage(element, screens) {
    element.style.visibility = Math.abs(screens) > 1 ? "hidden" : "visible"
    element.style.translate = `0 ${screens * geometry.viewportHeight}px`
  }

  function drawFrame(frameTime) {
    const deltaSeconds = Math.min(MAXIMUM_FRAME_SECONDS, Math.max(0, frameTime - previousFrameTime) / 1000)
    previousFrameTime = frameTime
    if (isTouching) journey.interrupt()

    const scene = journey.travel(window.scrollY / geometry.viewportHeight, deltaSeconds)
    updateCamera(geometry, scene.zoom)
    if (scene.zoom < 1) updateCharacter(geometry, frameTime / 1000, deltaSeconds, preferences.allowsMotion)
    lightWords(preferences.wantsMoreContrast ? 1 : scene.reading)
    shiftPage(wordsElement, -scene.biographyShift)
    shiftPage(talkElement, scene.talkShift)
    showBeside(helloElement, scene.helloOpacity)
    showBeside(byeElement, scene.byeOpacity)
    if (scene.settleAt !== undefined)
      window.scrollTo({ top: scene.settleAt * geometry.viewportHeight, behavior: "instant" })
  }

  function fail(error) {
    console.warn("The scene is unavailable, showing the document on its own.", error)
    stop()
    onFailure()
  }

  function renderFrame(frameTime) {
    try {
      drawFrame(frameTime)
      nextFrame = requestAnimationFrame(renderFrame)
    } catch (error) {
      fail(error)
    }
  }

  // The words beside him fade as you travel, so reaching them by keyboard brings you back to their stop.
  function goToStopOnFocus(element, name) {
    element.addEventListener("focusin", () => {
      if (isRunning) window.scrollTo(0, journey.stops[name] * geometry.viewportHeight)
    })
  }

  function letVisitorInterrupt() {
    const options = { passive: true, capture: true }
    for (const type of ["wheel", "keydown", "pointerdown"])
      window.addEventListener(type, () => journey.interrupt(), options)
    for (const type of ["touchstart", "touchend", "touchcancel"])
      window.addEventListener(type, (event) => (isTouching = event.touches.length > 0), options)
  }

  function prepare() {
    if (isPrepared) return
    isPrepared = true
    prepareWords()
    startCharacter()
    letVisitorInterrupt()
    goToStopOnFocus(helloElement, "hello")
    goToStopOnFocus(byeElement, "bye")
    new ResizeObserver(updateLayout).observe(document.querySelector("main"))
    window.addEventListener("resize", resize)
    document.fonts.ready.then(updateLayout)
    preferences.onChange(() => {
      if (preferences.allowsMotion !== plannedMotion) keepPlace(planAgain)
    })
  }

  function run() {
    if (isRunning) return
    try {
      root.dataset.scene = "on"
      isRunning = true
      prepare()
      planAgain()
      if (isRunning) nextFrame = requestAnimationFrame(renderFrame)
    } catch (error) {
      fail(error)
    }
  }

  function start() {
    isWanted = true
    run()
  }

  function stop() {
    isWanted = false
    rest()
  }

  function rest() {
    cancelAnimationFrame(nextFrame)
    isRunning = false
    delete root.dataset.scene
    for (const name of ["--opening", "--ending", "--about"]) root.style.removeProperty(name)
    for (const element of [helloElement, byeElement]) {
      element.style.opacity = ""
      element.classList.remove("is-away")
    }
  }

  return {
    start: () => keepPlace(start),
    stop: () => keepPlace(stop),
  }
}

// Starting, stopping or shortening the journey changes the page's height. The reader stays at the same section.
function keepPlace(change) {
  const sections = [...document.querySelectorAll("main > section:not(#top, #about)")]
  const reading = sections.findLast((section) => section.getBoundingClientRect().top <= window.innerHeight * 0.4)
  const topBefore = reading?.getBoundingClientRect().top
  change()
  if (!reading) return
  window.scrollBy({ top: reading.getBoundingClientRect().top - topBefore, behavior: "instant" })
}
