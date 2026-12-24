let audioCtx = null
let audioEnabled = false
let output = null
let flapBuffers = []

export async function initAudio() {
    if (!audioCtx || audioCtx.state === 'closed') {
        audioEnabled = false
        flapBuffers = []
        audioCtx = new (window.AudioContext || window.webkitAudioContext)()
        // Many tiles can land together. Limit their combined output.
        output = audioCtx.createDynamicsCompressor()
        output.threshold.value = -18
        output.ratio.value = 8
        output.connect(audioCtx.destination)
    }

    if (audioCtx.state !== 'running') {
        let timeout
        try {
            await Promise.race([
                audioCtx.resume(),
                new Promise((_, reject) => {
                    timeout = window.setTimeout(() => reject(new Error('Audio startup was blocked')), 2000)
                }),
            ])
        } finally {
            window.clearTimeout(timeout)
        }
    }

    if (audioCtx.state !== 'running') throw new Error('Audio is not running')
    audioEnabled = true
}

export function isAudioReady() {
    return !!audioCtx && audioEnabled && audioCtx.state === 'running'
}

// A dry impact, a small hollow body resonance, and a quieter latch rebound.
// Cache variations so a whole board does not allocate noise buffers per frame.
function makeFlapBuffer() {
    const duration = 0.045
    const buffer = audioCtx.createBuffer(1, Math.ceil(audioCtx.sampleRate * duration), audioCtx.sampleRate)
    const samples = buffer.getChannelData(0)
    const bodyFrequency = 200 + Math.random() * 70
    let previousNoise = 0
    let filtered = 0
    let peak = 0
    for (let i = 0; i < samples.length; i++) {
        const t = i / audioCtx.sampleRate
        const noise = Math.random() * 2 - 1
        const attack = (noise - 0.75 * previousNoise) * Math.exp(-t / 0.0015)
        const body = Math.sin(2 * Math.PI * bodyFrequency * t) * Math.exp(-t / 0.009)
        const shell = Math.sin(2 * Math.PI * 680 * t) * Math.exp(-t / 0.004)
        const rebound = t >= 0.007 ? noise * Math.exp(-(t - 0.007) / 0.0018) : 0
        filtered = 0.55 * (attack + body * 0.45 + shell * 0.18 + rebound * 0.28) + 0.45 * filtered
        samples[i] = filtered
        peak = Math.max(peak, Math.abs(filtered))
        previousNoise = noise
    }
    for (let i = 0; i < samples.length; i++) samples[i] *= 0.9 / Math.max(peak, 0.001)
    return buffer
}

export function playFlipTick({ volume = 0.07 } = {}) {
    if (!isAudioReady()) return
    if (!flapBuffers.length) flapBuffers = Array.from({ length: 6 }, makeFlapBuffer)

    const source = audioCtx.createBufferSource()
    source.buffer = flapBuffers[Math.floor(Math.random() * flapBuffers.length)]
    const gain = audioCtx.createGain()
    gain.gain.value = volume
    source.connect(gain)
    gain.connect(output)
    source.onended = () => {
        source.disconnect()
        gain.disconnect()
    }
    source.start(audioCtx.currentTime)
}

export function bindAudioUnlock() {
    let pending = false
    const unlock = async () => {
        if (pending) return
        pending = true
        try {
            await initAudio()
            window.removeEventListener('click', unlock)
            window.removeEventListener('keydown', unlock)
            window.removeEventListener('touchstart', unlock)
        } catch {
            // A later gesture can retry after a browser/device interruption.
        } finally {
            pending = false
        }
    }

    window.addEventListener('click', unlock)
    window.addEventListener('keydown', unlock)
    window.addEventListener('touchstart', unlock)
}

export async function testFlipSound(shouldPlay = () => true) {
    await initAudio()

    for (let i = 0; i < 8; i++) {
        window.setTimeout(() => {
            if (!shouldPlay()) return
            playFlipTick({
                volume: 0.07,
            })
        }, i * 80)
    }
}
