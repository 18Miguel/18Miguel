import assert from "node:assert/strict"
import { test } from "node:test"
import { planJourney } from "../scripts/journey.js"

const ENDING_START = 8
const FRAME = 1 / 60

function startJourney({ allowsMotion = true } = {}) {
  const journey = planJourney({ allowsMotion })
  journey.placeEnding(ENDING_START)
  return journey
}

const sceneAt = (scroll, options) => startJourney(options).travel(scroll, FRAME)

// Scrolls a page as a browser would: the visitor's own moves first, then wherever the journey settles it.
function scrollPage(journey, positions, seconds = 5) {
  let scroll
  for (scroll of positions) journey.travel(scroll, FRAME)
  for (let time = 0; time < seconds; time += FRAME) scroll = journey.travel(scroll, FRAME).settleAt ?? scroll
  return scroll
}

for (const allowsMotion of [true, false]) {
  const options = { allowsMotion }
  const { stops, openingHeight, endingHeight } = startJourney(options)

  test(`every stop is fully readable (motion: ${allowsMotion})`, () => {
    assert.equal(sceneAt(stops.hello, options).helloOpacity, 1)

    const biography = sceneAt(stops.biography, options)
    assert.equal(biography.zoom, 1)
    assert.equal(biography.reading, 1)
    assert.equal(biography.biographyShift, 0)

    const bye = sceneAt(stops.bye, options)
    assert.equal(bye.byeOpacity, 1)
    assert.equal(bye.zoom, 0)
  })

  test(`the journey is tall enough to reach every stop (motion: ${allowsMotion})`, () => {
    assert.ok(stops.biography <= openingHeight - 1)
    assert.ok(stops.bye <= ENDING_START + endingHeight - 1)
  })

  test(`hello and bye never show together (motion: ${allowsMotion})`, () => {
    for (let scroll = 0; scroll <= stops.bye; scroll += 0.05) {
      const { helloOpacity, byeOpacity } = sceneAt(scroll, options)
      assert.ok(helloOpacity === 0 || byeOpacity === 0, `both show at ${scroll}`)
    }
  })
}

test("the laptop's page leaves with the real one", () => {
  assert.ok(sceneAt(startJourney().openingHeight + 1).biographyShift > 1)
})

test("the camera trails behind the page, then catches up", () => {
  const journey = startJourney()
  journey.travel(0, FRAME)
  const first = journey.travel(0.6, FRAME).zoom
  let last
  for (let frame = 0; frame < 9; frame++) last = journey.travel(0.6, FRAME).zoom
  assert.ok(first < last)
  assert.ok(last <= sceneAt(0.6).zoom)
})

test("a long jump doesn't replay the journey", () => {
  const journey = startJourney()
  journey.travel(0, FRAME)
  assert.equal(journey.travel(5, FRAME).zoom, 1)
})

test("a pause between stops goes on to the next one", () => {
  const { stops } = startJourney()
  assert.equal(scrollPage(startJourney(), [0, 0.1]), stops.biography)
  assert.equal(scrollPage(startJourney(), [stops.biography, 2.1]), stops.hello)
  assert.equal(scrollPage(startJourney(), [7.9, 8.2]), stops.bye)
  assert.equal(scrollPage(startJourney(), [stops.bye, 9]), ENDING_START)
})

test("coming back up a little too far still means the biography", () => {
  const { stops } = startJourney()
  assert.equal(scrollPage(startJourney(), [3, 2.6, 2.1]), stops.biography)
  assert.equal(scrollPage(startJourney(), [3, 2.6, 1.5]), stops.hello)
})

test("the document scrolls freely", () => {
  for (const position of [2.5, 4, 7.9]) assert.equal(scrollPage(startJourney(), [position - 0.2, position]), position)
})

test("nothing settles before the visitor scrolls, or without motion", () => {
  assert.equal(scrollPage(startJourney(), [1]), 1)
  assert.equal(scrollPage(startJourney({ allowsMotion: false }), [0, 0.3]), 0.3)
})

test("the page never moves on its own while the visitor holds it", () => {
  const journey = startJourney()
  journey.travel(0, FRAME)
  for (let frame = 0; frame < 120; frame++) {
    journey.interrupt()
    assert.equal(journey.travel(0.5, FRAME).settleAt, undefined)
  }
  assert.equal(scrollPage(journey, [0.5]), journey.stops.biography)
})

test("the visitor can turn a glide around", () => {
  const journey = startJourney()
  const midway = scrollPage(journey, [0, 0.1], 1)
  assert.ok(midway > 0.1 && midway < journey.stops.biography)
  journey.interrupt()
  assert.equal(scrollPage(journey, [midway - 0.1]), journey.stops.hello)
})
