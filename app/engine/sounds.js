// All sound is synthesized locally. The first click on Sound creates the graph.
export function createAudio() {
  let ctx,
    master,
    verb,
    wind,
    depth,
    on = false,
    snooze
  function begin() {
    ctx = new AudioContext()
    master = ctx.createGain()
    master.gain.value = 0
    const comp = ctx.createDynamicsCompressor()
    comp.threshold.value = -19
    comp.ratio.value = 5
    comp.knee.value = 18
    master.connect(comp).connect(ctx.destination)
    verb = ctx.createConvolver()
    const ir = ctx.createBuffer(2, ctx.sampleRate * 2.82, ctx.sampleRate)
    for (let k = 0; k < 2; k++) {
      let d = ir.getChannelData(k)
      for (let i = 0; i < d.length; i++)
        d[i] = (Math.random() - 0.5) * Math.pow(1 - i / d.length, 3.4) * (i < 0.034 * ctx.sampleRate ? 0.04 : 1)
    }
    verb.buffer = ir
    const wet = ctx.createGain()
    wet.gain.value = 0.53
    verb.connect(wet).connect(master)
    wind = ctx.createBuffer(1, ctx.sampleRate * 5, ctx.sampleRate)
    let d = wind.getChannelData(0)
    for (let j = 0; j < d.length; j++) d[j] = Math.random() * 2 - 1
    depth = ctx.createGain()
    depth.gain.value = 0.02
    depth.connect(master)
    for (let [freq, volume, rate, bend] of [
      [146, 0.35, 0.081, 59],
      [820, 0.012, 0.043, 210],
      [2170, 0.006, 0.075, 490],
    ]) {
      const src = ctx.createBufferSource()
      src.buffer = wind
      src.loop = true
      const filter = ctx.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.value = freq
      filter.Q.value = 3
      const lfo = ctx.createOscillator(),
        strength = ctx.createGain()
      lfo.frequency.value = rate
      strength.gain.value = bend
      lfo.connect(strength).connect(filter.frequency)
      lfo.start()
      const gain = ctx.createGain()
      gain.gain.value = volume
      src.connect(filter).connect(gain).connect(master)
      src.start(0, Math.random() * 4)
    }
    for (let f of [55, 82.407, 110.22, 163.88]) {
      const o = ctx.createOscillator()
      o.frequency.value = f
      const g = ctx.createGain()
      g.gain.value = f === 55 ? 0.7 : 0.3
      o.connect(g).connect(depth)
      o.start()
    }
    document.addEventListener('visibilitychange', () => {
      if (on) {
        if (document.hidden) ctx.suspend()
        else ctx.resume()
      }
    })
  }
  function note({ pan = 0, delay = 0, f = 220, to = f, life = 0.9, v = 0.08, attack = 0.013, type = 'sine' }) {
    let t = ctx.currentTime + delay,
      end = t + life,
      src,
      filter,
      voice
    if (type === 'noise') {
      src = ctx.createBufferSource()
      src.buffer = wind
      src.loop = true
      filter = ctx.createBiquadFilter()
      filter.type = 'lowpass'
      src.connect(filter)
      voice = filter
    } else {
      src = ctx.createOscillator()
      src.type = type
      voice = src
    }
    voice.frequency.setValueAtTime(f, t)
    voice.frequency.exponentialRampToValueAtTime(to, end)
    const env = ctx.createGain()
    env.gain.setValueAtTime(0.0001, t)
    env.gain.exponentialRampToValueAtTime(v, t + attack)
    env.gain.exponentialRampToValueAtTime(0.0001, end)
    const stereo = ctx.createStereoPanner()
    stereo.pan.value = pan
    voice.connect(env).connect(stereo)
    stereo.connect(master)
    stereo.connect(verb)
    src.start(t)
    src.stop(end + 0.05)
  }
  function cue(id, value = 0, x = 16) {
    if (!on) return
    let pan = Math.min(1, Math.max(-1, (x - 16) / 22))
    const play = (f, to, life, v, type = 'sine', delay = 0, attack = 0.019) =>
      note({ f, to, life, v, type, delay, attack, pan })
    if (id === 'gate') {
      play(260, 66, 0.66, 0.15, 'triangle', 0, 0.08)
      play(1340, 117, 0.84, 0.25, 'noise')
      play(590, 57, 0.42, 0.48, 'noise', 0.54)
      play(89, 41, 0.53, 0.17, 'sine', 0.55)
    } else if (id === 'fireball') {
      play(270, 3800, value + 0.17, 0.23, 'noise', 0, value * 0.83)
      play(158, 28, 1.31, 0.32, 'sine', value)
      play(2300, 51, 1.9, 0.61, 'noise', value)
    } else if (id === 'lightning') {
      play(6900, 890, 0.34, 0.31, 'noise', 0, 0.004)
      play(261, 32, 1.7, 0.17, 'triangle', 0.016)
      for (let i = 0; i < 5; i++) play(4214, 160, 0.39, 0.27, 'noise', 0.093 * i, 0.004)
    } else if (id === 'frost') {
      play(4500, 1700, 2.14, 0.083, 'noise', 0, 0.34)
      for (let i = 0; i < 9; i++) {
        let f = 880 * [1, 1.5, 2.01, 2.5][i % 4]
        play(f, f * 1.016, 1.35, 0.029, 'sine', 0.074 * i)
      }
    } else if (id === 'starfall') {
      for (let i = 0; i < 16; i++) {
        let f = [330, 440, 550, 660, 880][i % 5]
        play(f * 1.35, f, 1.18, 0.04, 'sine', 0.16 * i)
        play(940, 65, 0.76, 0.205, 'noise', 0.16 * i + 0.72)
      }
    } else {
      const notes =
        id === 'archive'
          ? [440, 659, 880]
          : id === 'furnace'
            ? [110, 220, 330]
            : [55, 110, 164.81, 220, 329.63, 440, 659.25]
      if (!value) notes.reverse()
      notes.forEach((f, i) => {
        play(f, f * 1.002, 3.8, 0.12 / (1 + 0.22 * i), 'sine', i * 0.157, 0.065)
        play(f * 2.012, f * 2.01, 1.9, 0.025, 'sine', i * 0.157)
      })
      if (id === 'heart') play(240, 65, 3.5, 0.42, 'noise', 0, 0.7)
    }
  }
  return {
    cue,
    toggle(enable) {
      try {
        if (!ctx) begin()
        on = enable
        clearTimeout(snooze)
        if (on) ctx.resume()
        else snooze = setTimeout(() => ctx.suspend(), 480)
        master.gain.setTargetAtTime(on ? 0.58 : 0, ctx.currentTime, 0.078)
        if (on) note({ f: 329.6, to: 330, life: 1.68, v: 0.072 })
        return on
      } catch {
        on = false
        return false
      }
    },
    level(k) {
      if (on && depth) depth.gain.setTargetAtTime(0.028 + 0.058 * k, ctx.currentTime, 0.3)
    },
  }
}
