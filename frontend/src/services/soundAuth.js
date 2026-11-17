/**
 * Web Audio API Acoustic Transmitter and Receiver for Class Attendance.
 *
 * Transmitter: Plays frequency-encoded acoustic tones representing the attendance token.
 * Receiver: Uses the device microphone and an FFT AnalyserNode to detect and decode
 *           the broadcasted tones in real-time, automatically signing the student into class.
 */

// Frequency mapping for acoustic transmission (Hz)
const START_FREQ = 1400; // Preamble
const END_FREQ = 3300;   // Postamble
const TONE_DURATION = 0.20; // 200ms per tone
const PAUSE_DURATION = 0.05; // 50ms pause between tones

const CHAR_TO_FREQ = {
  '0': 1600, '1': 1700, '2': 1800, '3': 1900,
  '4': 2000, '5': 2100, '6': 2200, '7': 2300,
  '8': 2400, '9': 2500, 'A': 2600, 'B': 2700,
  'C': 2800, 'D': 2900, 'E': 3000, 'F': 3100,
};

const FREQ_TO_CHAR = {};
Object.entries(CHAR_TO_FREQ).forEach(([char, freq]) => {
  FREQ_TO_CHAR[freq] = char;
});

let audioCtx = null;
function getAudioContext() {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

/**
 * Plays the acoustic sound token broadcast through device speakers.
 */
export async function playSoundToken(token, onProgress = () => {}) {
  const ctx = getAudioContext();
  const cleanToken = token.trim().toUpperCase();
  const sequence = [START_FREQ];

  for (const ch of cleanToken) {
    const f = CHAR_TO_FREQ[ch];
    if (f) sequence.push(f);
  }
  sequence.push(END_FREQ);

  let currentTime = ctx.currentTime + 0.05;

  for (let i = 0; i < sequence.length; i++) {
    const freq = sequence[i];
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, currentTime);

    // Soft attack & release to avoid click artifacts
    gain.gain.setValueAtTime(0.001, currentTime);
    gain.gain.exponentialRampToValueAtTime(0.3, currentTime + 0.02);
    gain.gain.setValueAtTime(0.3, currentTime + TONE_DURATION - 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, currentTime + TONE_DURATION);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(currentTime);
    osc.stop(currentTime + TONE_DURATION);

    setTimeout(() => {
      onProgress({ index: i, total: sequence.length, freq });
    }, (currentTime - ctx.currentTime) * 1000);

    currentTime += TONE_DURATION + PAUSE_DURATION;
  }

  return new Promise((resolve) => {
    setTimeout(() => {
      onProgress({ completed: true });
      resolve();
    }, (currentTime - ctx.currentTime) * 1000);
  });
}

/**
 * Plays a pleasant success chime when attendance is successfully validated.
 */
export function playSuccessChime() {
  try {
    const ctx = getAudioContext();
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.50].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, now + idx * 0.1);
      gain.gain.linearRampToValueAtTime(0.2, now + idx * 0.1 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.1 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.1);
      osc.stop(now + idx * 0.1 + 0.4);
    });
  } catch (e) {
    console.warn("Chime error:", e);
  }
}

/**
 * Starts listening to the microphone for acoustic attendance signals.
 * Returns an object with a stop() function.
 */
export async function startListeningForSound({
  onTokenDetected,
  onSpectrumUpdate = () => {},
  onStatusChange = () => {},
}) {
  let stream = null;
  let isRunning = true;
  let animFrameId = null;

  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    });
  } catch (err) {
    onStatusChange('Microphone access denied or unavailable.');
    throw err;
  }

  const ctx = getAudioContext();
  const source = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 4096;
  analyser.smoothingTimeConstant = 0.4;
  source.connect(analyser);

  const bufferLength = analyser.frequencyBinCount;
  const dataArray = new Uint8Array(bufferLength);
  const sampleRate = ctx.sampleRate;
  const hzPerBin = sampleRate / analyser.fftSize;

  onStatusChange('Listening for teacher sound broadcast...');

  // Detection state
  let state = 'WAIT_START'; // 'WAIT_START' | 'RECEIVING'
  let receivedChars = [];
  let lastChar = null;
  let charHoldFrames = 0;
  let silenceFrames = 0;

  function findDominantFrequency() {
    analyser.getByteFrequencyData(dataArray);

    let maxVal = 0;
    let maxBin = -1;

    // Search between 1300 Hz and 3400 Hz
    const minBin = Math.floor(1300 / hzPerBin);
    const maxSearchBin = Math.ceil(3400 / hzPerBin);

    for (let i = minBin; i <= maxSearchBin; i++) {
      if (dataArray[i] > maxVal) {
        maxVal = dataArray[i];
        maxBin = i;
      }
    }

    // Must exceed threshold
    if (maxVal < 140) {
      return { freq: 0, val: maxVal };
    }

    return { freq: maxBin * hzPerBin, val: maxVal };
  }

  function matchFrequencyToChar(freq) {
    const TOLERANCE = 45; // Hz tolerance
    if (Math.abs(freq - START_FREQ) <= TOLERANCE) return 'START';
    if (Math.abs(freq - END_FREQ) <= TOLERANCE) return 'END';

    for (const [char, targetFreq] of Object.entries(CHAR_TO_FREQ)) {
      if (Math.abs(freq - targetFreq) <= TOLERANCE) {
        return char;
      }
    }
    return null;
  }

  function loop() {
    if (!isRunning) return;

    const { freq, val } = findDominantFrequency();
    onSpectrumUpdate({ freq: Math.round(freq), energy: val, state, length: receivedChars.length });

    const matched = freq > 0 ? matchFrequencyToChar(freq) : null;

    if (matched) {
      silenceFrames = 0;
      if (matched === lastChar) {
        charHoldFrames++;
      } else {
        lastChar = matched;
        charHoldFrames = 1;
      }

      // Stable tone detected (held for >= 3 frames)
      if (charHoldFrames === 3) {
        if (matched === 'START') {
          state = 'RECEIVING';
          receivedChars = [];
          onStatusChange('Detected start signal! Receiving acoustic token...');
        } else if (matched === 'END' && state === 'RECEIVING') {
          if (receivedChars.length >= 4) {
            const token = receivedChars.join('');
            onStatusChange(`Sound token decoded: ${token}!`);
            playSuccessChime();
            onTokenDetected(token);
            stop();
            return;
          } else {
            state = 'WAIT_START';
            receivedChars = [];
            onStatusChange('Signal too short. Re-listening...');
          }
        } else if (state === 'RECEIVING') {
          receivedChars.push(matched);
          onStatusChange(`Receiving: ${receivedChars.join('')}...`);
        }
      }
    } else {
      silenceFrames++;
      if (silenceFrames > 40 && state === 'RECEIVING') {
        // Reset if timed out
        state = 'WAIT_START';
        receivedChars = [];
        onStatusChange('Signal lost. Listening for teacher broadcast...');
      }
    }

    animFrameId = requestAnimationFrame(loop);
  }

  animFrameId = requestAnimationFrame(loop);

  function stop() {
    isRunning = false;
    if (animFrameId) cancelAnimationFrame(animFrameId);
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
    }
    try {
      source.disconnect();
      analyser.disconnect();
    } catch (e) {}
  }

  return { stop };
}
