import { progressBetween } from "./math.js"

const characterElement = document.querySelector("#character")
const screenElement = document.querySelector("#screen")
const tintElement = document.querySelector("#screen-tint")
const lampElement = document.querySelector("#lamp")

function place({ left, top, scale }) {
  return `translate(${left}px, ${top}px) scale(${scale})`
}

export function updateCamera(geometry, zoom) {
  const { character, screen } = geometry.findView(zoom)
  characterElement.style.visibility = lampElement.style.visibility = character ? "" : "hidden"
  if (character) characterElement.style.transform = place(character)

  screenElement.style.transform = screen ? place(screen) : "none"
  screenElement.style.clipPath = screen
    ? `inset(${screen.crop.top}px ${screen.crop.sides}px ${screen.crop.bottom}px round ${screen.cornerRadius}px)`
    : "none"
  tintElement.style.opacity = 0.85 * (1 - progressBetween(zoom, 0.45, 0.95))
}
