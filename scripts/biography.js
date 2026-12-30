import { clamp, interpolate } from "./math.js"

const UNREAD_WORD_OPACITY = 0.16
const WORDS_LIT_FROM_THE_START = 3
const WORDS_LIT_TOGETHER = 3

const biographyElement = document.querySelector("#biography")
const litElement = document.querySelector("#lit-biography")
let words = []

function wrapWord(...content) {
  const element = document.createElement("span")
  element.className = "word"
  element.append(...content)
  return element
}

// The laptop shows a copy of the document's biography. Each word becomes its own span. Punctuation stays with the word before it, so a line never starts with a comma.
export function prepareWords() {
  const pieces = []
  for (const node of [...biographyElement.cloneNode(true).childNodes]) {
    if (node.nodeType === Node.ELEMENT_NODE) {
      pieces.push(wrapWord(node))
      continue
    }
    const [attached, ...rest] = node.textContent.split(/\s+/)
    if (attached && pieces.length) pieces.at(-1).append(attached)
    else if (attached) pieces.push(wrapWord(attached))
    pieces.push(...rest.filter(Boolean).map((text) => wrapWord(text)))
  }
  litElement.replaceChildren(...pieces.flatMap((piece) => [piece, " "]))
  words = pieces
}

export function lightWords(readingProgress) {
  const litCount = WORDS_LIT_FROM_THE_START + readingProgress * (words.length + WORDS_LIT_TOGETHER)
  words.forEach((element, index) => {
    const amount = index < WORDS_LIT_FROM_THE_START ? 1 : clamp((litCount - index) / WORDS_LIT_TOGETHER)
    element.style.opacity = interpolate(UNREAD_WORD_OPACITY, 1, amount)
  })
}
