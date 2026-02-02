// ============================================
// oncall.sh — Audio Engine (Web Audio API)
// No external files needed — pure synthesis
// ============================================

const AudioEngine = (() => {
  let ctx = null;
  let muted = false;
  let initialized = false;

  function init() {
    if (initialized) return;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      initialized = true;
    } catch (e) {
      console.warn('Web Audio API not supported');
    }
  }

  function ensureContext() {
    if (!ctx) init();
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  // Play a tone
  function playTone(freq, duration, type = 'square', volume = 0.1, delay = 0) {
    const c = ensureContext();
    if (!c || muted) return;

    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, c.currentTime + delay);
    gain.gain.setValueAtTime(volume, c.currentTime + delay);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + delay + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(c.currentTime + delay);
    osc.stop(c.currentTime + delay + duration);
  }

  // Pager alert klaxon
  function pagerAlert() {
    const c = ensureContext();
    if (!c || muted) return;

    // Two-tone siren
    for (let i = 0; i < 4; i++) {
      playTone(880, 0.15, 'square', 0.08, i * 0.3);
      playTone(660, 0.15, 'square', 0.08, i * 0.3 + 0.15);
    }
  }

  // Keyboard click
  function keyClick() {
    const c = ensureContext();
    if (!c || muted) return;

    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(800 + Math.random() * 400, c.currentTime);
    gain.gain.setValueAtTime(0.02, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.03);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(c.currentTime);
    osc.stop(c.currentTime + 0.03);
  }

  // Success jingle
  function success() {
    playTone(523, 0.15, 'sine', 0.08, 0);
    playTone(659, 0.15, 'sine', 0.08, 0.15);
    playTone(784, 0.2, 'sine', 0.08, 0.3);
  }

  // Failure buzz
  function failure() {
    playTone(200, 0.3, 'sawtooth', 0.06, 0);
    playTone(150, 0.4, 'sawtooth', 0.06, 0.3);
  }

  // Terminal beep
  function beep() {
    playTone(1000, 0.08, 'sine', 0.05);
  }

  // Action select
  function actionSelect() {
    playTone(600, 0.05, 'square', 0.03, 0);
    playTone(900, 0.08, 'square', 0.03, 0.05);
  }

  // Data reveal (when output appears)
  function dataReveal() {
    for (let i = 0; i < 5; i++) {
      playTone(300 + i * 100, 0.04, 'square', 0.015, i * 0.03);
    }
  }

  // Communication send
  function commSend() {
    playTone(440, 0.1, 'sine', 0.04, 0);
    playTone(660, 0.1, 'sine', 0.04, 0.1);
    playTone(880, 0.15, 'sine', 0.04, 0.2);
  }

  function toggleMute() {
    muted = !muted;
    return muted;
  }

  function isMuted() {
    return muted;
  }

  return {
    init,
    pagerAlert,
    keyClick,
    success,
    failure,
    beep,
    actionSelect,
    dataReveal,
    commSend,
    toggleMute,
    isMuted
  };
})();
