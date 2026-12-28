const KEY = 'cc.roar.best'

/** Best roar on this phone. Scores depend on the microphone, so they stay on the device. */
export function bestRoar(): number {
  try {
    return Number(localStorage.getItem(KEY)) || 0
  } catch {
    return 0
  }
}
export function saveRoar(score: number) {
  try {
    if (score > bestRoar()) localStorage.setItem(KEY, String(score))
  } catch {
    /* private mode */
  }
}
