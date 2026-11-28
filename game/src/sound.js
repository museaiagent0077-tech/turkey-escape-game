// Sound, synthesised with WebAudio: no audio files, no network. Every
// effect is a short oscillator or noise burst, created on the first user
// gesture (browsers refuse audio before one). M toggles mute.

export function createSound() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context === null) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        context = new AudioContext();
      } catch {
        context = null;
      }
    }
    if (context !== null && context.state === 'suspended') context.resume();
    return context;
  }

  function tone(frequency, duration, type, volume, slideTo) {
    const audio = ensure();
    if (audio === null || muted) return;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, audio.currentTime);
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, audio.currentTime + duration);
    gain.gain.setValueAtTime(volume, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration);
    oscillator.connect(gain);
    gain.connect(audio.destination);
    oscillator.start();
    oscillator.stop(audio.currentTime + duration);
  }

  function noise(duration, volume) {
    const audio = ensure();
    if (audio === null || muted) return;
    const length = Math.floor(audio.sampleRate * duration);
    const buffer = audio.createBuffer(1, length, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) data[index] = (Math.random() * 2 - 1) * (1 - index / length);
    const source = audio.createBufferSource();
    const gain = audio.createGain();
    gain.gain.setValueAtTime(volume, audio.currentTime);
    source.buffer = buffer;
    source.connect(gain);
    gain.connect(audio.destination);
    source.start();
  }

  return {
    /** Warm up the audio context from a user gesture. */
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
    /** Two quick gobbles when a run starts. */
    gobble() {
      tone(320, 0.09, 'square', 0.08, 180);
      setTimeout(() => tone(280, 0.12, 'square', 0.08, 150), 110);
    },
    /** A bright pop when the turkey grabs corn. */
    pickup() {
      tone(660, 0.08, 'sine', 0.12, 990);
    },
    /** A low thud when the turkey is hit. */
    hit() {
      tone(140, 0.25, 'sawtooth', 0.16, 60);
      noise(0.12, 0.1);
    },
    /** A whoosh for the dash. */
    dash() {
      noise(0.18, 0.08);
      tone(500, 0.16, 'sine', 0.05, 900);
    },
    /** A short alarm when the farmer spots the turkey. */
    spotted() {
      tone(880, 0.1, 'square', 0.07);
      setTimeout(() => tone(880, 0.1, 'square', 0.07), 140);
    },
    /** A little fanfare for escaping. */
    win() {
      const notes = [523, 659, 784, 1047];
      notes.forEach((note, index) => {
        setTimeout(() => tone(note, 0.22, 'triangle', 0.12), index * 130);
      });
    },
    /** A dull knock for the game-over screen. */
    over() {
      tone(220, 0.3, 'triangle', 0.12, 110);
      setTimeout(() => tone(165, 0.4, 'triangle', 0.12, 82), 200);
    },
  };
}
