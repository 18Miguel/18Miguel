import { initializeEdition } from "./edition.js"
import { initializeNavigation } from "./navigation.js"
import { createPreferences } from "./preferences.js"
import { createScene } from "./scene.js"

const root = document.documentElement
const preferences = createPreferences(window)

initializeEdition(preferences)
initializeNavigation()
document.querySelector("#save").addEventListener("click", () => window.print())
root.dataset.controls = "ready"

// A short window on a computer means the visitor zoomed in, and there the document reads better on its own.
const sceneFits = matchMedia(root.dataset.sceneNeeds)
let hasFailed = false
const scene = createScene({ preferences, onFailure: () => (hasFailed = true) })

function updateScene() {
  if (sceneFits.matches && !hasFailed) scene.start()
  else scene.stop()
}

sceneFits.addEventListener("change", updateScene)
updateScene()
