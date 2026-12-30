const SILENT_VOLUME = 0.0001
const NOTES = { morning: [494, 740], evening: [494, 294] }

const button = document.querySelector("#edition")
let audioContext

function playNote([startFrequency, endFrequency]) {
  audioContext ??= new AudioContext()
  audioContext.resume()
  const oscillator = audioContext.createOscillator()
  const volume = audioContext.createGain()
  const start = audioContext.currentTime
  const end = start + 0.22
  oscillator.frequency.setValueAtTime(startFrequency, start)
  oscillator.frequency.exponentialRampToValueAtTime(endFrequency, end)
  volume.gain.setValueAtTime(0.05, start)
  volume.gain.exponentialRampToValueAtTime(SILENT_VOLUME, end)
  oscillator.connect(volume).connect(audioContext.destination)
  oscillator.start(start)
  oscillator.stop(end)
}

export function initializeEdition(preferences) {
  function show() {
    document.documentElement.dataset.edition = preferences.edition
    button.setAttribute("aria-checked", preferences.edition === "evening")
  }

  show()
  preferences.onChange(show)
  button.addEventListener("click", () => {
    preferences.chooseEdition(preferences.edition === "evening" ? "morning" : "evening")
    playNote(NOTES[preferences.edition])
  })
}
