const READING_LINE = 0.4 // of the way down the window

const items = [...document.querySelectorAll(".bar a[href^='#']")].map((link) => ({
  link,
  section: document.querySelector(link.hash),
}))
let isScheduled = false

function markCurrentSection() {
  isScheduled = false
  const line = window.innerHeight * READING_LINE
  for (const { link, section } of items) {
    const { top, bottom } = section.getBoundingClientRect()
    if (top <= line && line < bottom) link.setAttribute("aria-current", "true")
    else link.removeAttribute("aria-current")
  }
}

function scheduleMark() {
  if (isScheduled) return
  isScheduled = true
  requestAnimationFrame(markCurrentSection)
}

export function initializeNavigation() {
  window.addEventListener("scroll", scheduleMark, { passive: true })
  window.addEventListener("resize", scheduleMark)
  scheduleMark()
}
