import { ARTBOARD, HEAD_PLACEMENT } from "./artboard.js"
import { drawHead, initializeHead, resizeHeadCanvas } from "./head-renderer.js"
import { clamp, interpolate, smoothingAmount } from "./math.js"

const LOOKING_UP_HEAD_DROP = 14
const HEAD_FOLLOW_SPEED = 5.5
const EYE_FOLLOW_SPEED = 14
const BLINK_SECONDS = 0.17
const CHIN_SHADOW_OFFSET_Y = -26

const characterElement = document.querySelector("#character")
const headElement = document.querySelector("#character-head")
const chinShadowElement = document.querySelector("#chin-shadow")
const pointer = { x: 0, y: 0, isInsidePage: false }
const headDirection = { x: 0, y: 0 }
const eyeDirection = { x: 0, y: 0 }
let secondsUntilBlink = 2

function trackPointer() {
  window.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch") return
    Object.assign(pointer, { x: event.clientX, y: event.clientY, isInsidePage: true })
  })
  document.documentElement.addEventListener("pointerleave", () => {
    pointer.isInsidePage = false
  })
}

export function startCharacter() {
  // The shadow falls from his chin, so it moves with his head.
  for (const element of [headElement, chinShadowElement]) Object.assign(element.style, HEAD_PLACEMENT)
  initializeHead()
  trackPointer()
}

export function resizeCharacter({ characterScale }) {
  characterElement.style.width = `${ARTBOARD.width * characterScale}px`
  characterElement.style.height = `${ARTBOARD.height * characterScale}px`
  resizeHeadCanvas(characterScale * (window.devicePixelRatio || 1))
}

function findLookTarget({ face, viewportWidth, viewportHeight }, elapsedSeconds, allowsMotion) {
  if (!allowsMotion) return { x: 0, y: 0 }
  if (!pointer.isInsidePage) return { x: Math.sin(elapsedSeconds * 0.5) * 0.3, y: 0 }

  return {
    x: clamp((pointer.x - face.x) / (viewportWidth * 0.36), -1, 1),
    y: clamp((pointer.y - face.y) / (viewportHeight * 0.5), -1, 1),
  }
}

function followTarget(direction, target, speed, deltaSeconds) {
  const amount = smoothingAmount(speed, deltaSeconds)
  direction.x = interpolate(direction.x, target.x, amount)
  direction.y = interpolate(direction.y, target.y, amount)
}

function updateBlink(deltaSeconds) {
  secondsUntilBlink -= deltaSeconds
  if (secondsUntilBlink < -BLINK_SECONDS)
    secondsUntilBlink = 2.5 + Math.random() * 3.5

  return secondsUntilBlink < 0 ? Math.sin((-secondsUntilBlink / BLINK_SECONDS) * Math.PI) : 0
}

// Without motion he looks straight ahead and stays still.
export function updateCharacter(geometry, elapsedSeconds, deltaSeconds, allowsMotion) {
  const lookTarget = findLookTarget(geometry, elapsedSeconds, allowsMotion)
  followTarget(headDirection, lookTarget, HEAD_FOLLOW_SPEED, deltaSeconds)
  followTarget(eyeDirection, lookTarget, EYE_FOLLOW_SPEED, deltaSeconds)

  const breathingOffset = allowsMotion ? Math.sin(elapsedSeconds * 1.6) * 1.6 : 0
  const lookingUpOffset = Math.max(0, -headDirection.y) * LOOKING_UP_HEAD_DROP
  const chinPosition = drawHead({
    yaw: headDirection.x,
    tilt: headDirection.y,
    gazeX: clamp(headDirection.x * 0.35 + (eyeDirection.x - headDirection.x) * 1.1, -1, 1),
    gazeY: clamp(eyeDirection.y, -1, 1),
    offsetX: headDirection.x * 7,
    offsetY: headDirection.y * 3 + lookingUpOffset + breathingOffset,
    rollDegrees: headDirection.x * 1.8,
    blinkAmount: allowsMotion ? updateBlink(deltaSeconds) : 0,
  })

  const chinShadowX =
    ARTBOARD.centerX + (chinPosition.x - ARTBOARD.centerX) * 0.8
  chinShadowElement.setAttribute("cx", chinShadowX.toFixed(1))
  chinShadowElement.setAttribute("cy", (chinPosition.y + CHIN_SHADOW_OFFSET_Y).toFixed(1))
}
