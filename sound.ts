// Sounds are synthesised on the fly, so the game ships no audio files.
export type Settings = {
  sound: boolean
  music: boolean
  volume: number
  calm: boolean
}

const KEY = 'haven-settings'
const defaults: Settings = {
  sound: true,
  music: false,
  volume: 0.5,
  calm: false,
}

export function loadSettings(): Settings {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
  } catch {
    return { ...defaults }
  }
}
export const saveSettings = (s: Settings) => localStorage.setItem(KEY, JSON.stringify(s))

let audio: AudioContext | undefined
/** Browsers only allow audio after a tap or key press, so call this from one. */
export function unlock() {
  audio ??= new AudioContext()
  if (audio.state === 'suspended') void audio.resume()
}
function tone(frequency: number, start: number, length: number, gain: number) {
  if (!audio || audio.state !== 'running' || gain <= 0) return
  const at = audio.currentTime + start
  const oscillator = audio.createOscillator(),
    envelope = audio.createGain()
  oscillator.type = 'triangle'
  oscillator.frequency.value = frequency
  envelope.gain.setValueAtTime(0, at)
  envelope.gain.linearRampToValueAtTime(gain, at + 0.02)
  envelope.gain.exponentialRampToValueAtTime(0.001, at + length)
  oscillator.connect(envelope).connect(audio.destination)
  oscillator.start(at)
  oscillator.stop(at + length)
}

const effects = {
  done: [523, 784],
  coin: [988, 1319],
  bell: [659, 523, 784],
  no: [220, 175],
}
export function play(effect: keyof typeof effects, s: Settings) {
  if (s.sound) effects[effect].forEach((f, i) => tone(f, i * 0.09, 0.25, 0.18 * s.volume))
}

const tune = [262, 330, 392, 440, 392, 330, 294, 330]
/** A slow, quiet loop; returns a function that stops it. */
export function music(s: Settings) {
  if (!s.music) return () => {}
  let step = 0
  const id = setInterval(() => {
    tone(tune[step % tune.length], 0, 1.4, 0.07 * s.volume)
    if (step % 4 === 0) tone(tune[step % tune.length] / 2, 0, 2.4, 0.06 * s.volume)
    step++
  }, 900)
  return () => clearInterval(id)
}
