let context: AudioContext | undefined

/** Call from a tap: browsers only allow sound after one. */
export function prepareSound(): void {
  try {
    context ??= new AudioContext()
    if (context.state === 'suspended') void context.resume()
  } catch {
    /* no sound on this device */
  }
}

/** Three short rising tones, loud enough for a gym but not harsh. */
export function ring(): void {
  if (!context || context.state !== 'running') return
  const start = context.currentTime + 0.02
  for (const [i, frequency] of [660, 660, 990].entries()) {
    const at = start + i * 0.22
    const tone = context.createOscillator()
    const volume = context.createGain()
    tone.type = 'triangle'
    tone.frequency.value = frequency
    volume.gain.setValueAtTime(0, at)
    volume.gain.linearRampToValueAtTime(0.5, at + 0.015)
    volume.gain.exponentialRampToValueAtTime(0.001, at + (i === 2 ? 0.5 : 0.18))
    tone.connect(volume).connect(context.destination)
    tone.start(at)
    tone.stop(at + 0.55)
  }
}

export function buzz(): void {
  navigator.vibrate?.([180, 90, 180, 90, 320])
}
