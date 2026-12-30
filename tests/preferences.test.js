import assert from "node:assert/strict"
import { test } from "node:test"
import { createPreferences } from "../scripts/preferences.js"

function createVisitor({ savedEdition = null, storageIsBlocked = false, asksFor = [] } = {}) {
  const queries = new Map()
  const saved = new Map(savedEdition ? [["edition", savedEdition]] : [])
  return {
    saved,
    matchMedia(text) {
      const query = Object.assign(new EventTarget(), { matches: asksFor.some((part) => text.includes(part)) })
      queries.set(text, query)
      return query
    },
    get localStorage() {
      if (storageIsBlocked) throw new Error("Storage is blocked")
      return { getItem: (key) => saved.get(key) ?? null, setItem: (key, value) => saved.set(key, value) }
    },
    change(part, matches) {
      const query = [...queries].find(([text]) => text.includes(part))[1]
      query.matches = matches
      query.dispatchEvent(new Event("change"))
    },
  }
}

test("a change on the device reaches the page without a reload", () => {
  const visitor = createVisitor()
  const preferences = createPreferences(visitor)
  let changes = 0
  preferences.onChange(() => changes++)

  assert.equal(preferences.allowsMotion, true)
  visitor.change("reduced-motion", true)
  assert.equal(preferences.allowsMotion, false)
  visitor.change("contrast", true)
  assert.equal(preferences.wantsMoreContrast, true)
  assert.equal(changes, 2)
})

test("the edition follows the device until the visitor chooses one", () => {
  const visitor = createVisitor({ asksFor: ["color-scheme"] })
  const preferences = createPreferences(visitor)

  assert.equal(preferences.edition, "evening")
  preferences.chooseEdition("morning")
  assert.equal(preferences.edition, "morning")
  assert.equal(visitor.saved.get("edition"), "morning")
  visitor.change("color-scheme", true)
  assert.equal(preferences.edition, "morning")
})

test("a saved edition wins over the device", () => {
  assert.equal(createPreferences(createVisitor({ savedEdition: "evening" })).edition, "evening")
})

test("choosing an edition still works when storage is blocked", () => {
  const preferences = createPreferences(createVisitor({ storageIsBlocked: true }))
  preferences.chooseEdition("evening")
  assert.equal(preferences.edition, "evening")
})
