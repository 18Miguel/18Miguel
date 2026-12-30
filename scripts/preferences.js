const EDITION_KEY = "edition"

// What the visitor wants, always current. A saved edition wins over the one the device asks for.
export function createPreferences(environment) {
  const reducedMotion = environment.matchMedia("(prefers-reduced-motion: reduce)")
  const moreContrast = environment.matchMedia("(prefers-contrast: more)")
  const darkDevice = environment.matchMedia("(prefers-color-scheme: dark)")
  const listeners = new Set()
  let chosenEdition = readSavedEdition()

  // Storage can be blocked, and then even reaching for it throws.
  function readSavedEdition() {
    try {
      return environment.localStorage.getItem(EDITION_KEY)
    } catch {
      return null
    }
  }

  function notify() {
    listeners.forEach((listener) => listener())
  }

  for (const query of [reducedMotion, moreContrast, darkDevice]) query.addEventListener("change", notify)

  return {
    get allowsMotion() {
      return !reducedMotion.matches
    },
    get wantsMoreContrast() {
      return moreContrast.matches
    },
    get edition() {
      return chosenEdition || (darkDevice.matches ? "evening" : "morning")
    },
    chooseEdition(edition) {
      chosenEdition = edition
      try {
        environment.localStorage.setItem(EDITION_KEY, edition)
      } catch {}
      notify()
    },
    onChange(listener) {
      listeners.add(listener)
    },
  }
}
