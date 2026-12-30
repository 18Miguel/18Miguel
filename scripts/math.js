export function clamp(value, minimum = 0, maximum = 1) {
  return Math.min(maximum, Math.max(minimum, value))
}

export function interpolate(start, end, amount) {
  return start + (end - start) * amount
}

export function progressBetween(value, start, end) {
  return clamp((value - start) / (end - start))
}

export function smoothStep(amount) {
  return amount * amount * (3 - 2 * amount)
}

export function smoothingAmount(speed, deltaSeconds) {
  return 1 - Math.exp(-deltaSeconds * speed)
}
