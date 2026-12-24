import gsap from './vendor/gsap/index.js'
import { bindAudioUnlock, initAudio, playFlipTick, testFlipSound } from './flip_sound.js'

bindAudioUnlock()

gsap.defaults({
  duration: 1,
  ease: 'none',
})

const DEFAULTS = {
  boardSelector: '.board',
  columns: 16,
  perspective: 1,
  tileSize: 28.8,
  theme: 'dark',
  sound: true,
  characters: 'abcdefghijklmnopqrstuvwxyz0123456789 .,:!?-/',
}

class FlipSlot {
  constructor(boardConfig, options = {}) {
    const {
      characters = boardConfig.characters,
      color = 'canvasText',
      pad = 0,
    } = options

    this.boardConfig = boardConfig
    this.characters = [...new Set(Array.from(` ${characters}`))]
    this.colorSet = color
    this.pad = pad
    this.currentIndex = 0
    this.targetCharacter = ' '
    this.element = this.create()
    this.panels = Array.from(this.element.children)
    this.rotateBottom = gsap.quickSetter(this.panels[1], 'rotateX', 'deg')
    this.rotateTop = gsap.quickSetter(this.panels[2], 'rotateX', 'deg')
    this.paint(0)
  }

  set chars(value) {
    this.stop()
    const current = this.characters[this.currentIndex]
    this.characters = [...new Set(Array.from(` ${value}`))]
    this.currentIndex = Math.max(0, this.characters.indexOf(current))
    this.targetCharacter = this.characters[this.currentIndex]
    this.paint(0)
  }

  set color(value) {
    this.colorSet = value
    this.element.style.setProperty('--color', value)
  }

  create() {
    const element = document.createElement('div')
    element.className = 'flip'
    element.style.setProperty('--color', this.colorSet)
    for (let i = 0; i < 4; i++) element.appendChild(document.createElement('div'))
    return element
  }

  paint(progress) {
    const whole = Math.floor(progress)
    const fraction = progress - whole
    const index = (this.currentIndex + whole) % this.characters.length
    const next = (index + 1) % this.characters.length
    const [unfoldTop, unfoldBottom, foldTop, foldBottom] = this.panels
    unfoldTop.textContent = unfoldBottom.textContent = this.characters[next]
    foldTop.textContent = foldBottom.textContent = this.characters[index]
    // Fold the outgoing top first, then land the incoming bottom.
    const folding = Math.min(1, fraction * 2)
    const unfolding = Math.max(0, fraction * 2 - 1)
    this.rotateTop(-180 * folding)
    this.rotateBottom(180 * (1 - unfolding))
    unfoldTop.style.filter = `brightness(${folding})`
    foldBottom.style.filter = `brightness(${1 - unfolding})`
  }

  stop() {
    this.tween?.kill()
    this.tween = null
    if (this.motion) {
      this.currentIndex = (this.currentIndex + Math.floor(this.motion.progress)) % this.characters.length
      this.motion = null
    }
    this.paint(0)
  }

  flip(character, delay = 0, force = false) {
    if (this.destroyed) return
    const desired = this.characters.includes(character) ? character : ' '
    if (!force && desired === this.targetCharacter) return
    this.stop()
    this.targetCharacter = desired
    const desiredIndex = this.characters.indexOf(desired)
    const shift = (desiredIndex - this.currentIndex + this.characters.length) % this.characters.length
    const cycles = force ? Math.max(1, this.pad) : this.pad
    const totalSteps = shift + cycles * this.characters.length
    if (!totalSteps) return

    this.motion = { progress: 0 }
    let completedSteps = 0
    this.tween = gsap.to(this.motion, {
      progress: totalSteps,
      delay,
      // A fixed 80 ms per flap keeps individual impacts visible at 60 Hz.
      ease: 'none',
      duration: totalSteps * 0.08,
      onUpdate: () => {
        this.paint(this.motion.progress)
        const steps = Math.floor(this.motion.progress)
        const ticks = steps - completedSteps
        // Advance even while muted/hidden; never catch up old sound on return.
        completedSteps = steps
        if (this.boardConfig.sound && !document.hidden) {
          for (let i = 0; i < ticks; i++) {
            playFlipTick()
          }
        }
      },
      onComplete: () => {
        this.currentIndex = desiredIndex
        this.motion = null
        this.tween = null
        this.paint(0)
      },
    })
  }

  destroy() {
    if (this.destroyed) return
    this.stop()
    gsap.killTweensOf(this.panels)
    this.destroyed = true
    this.element.remove()
  }
}

class FlipLine {
  constructor(boardConfig, options = {}) {
    this.boardConfig = boardConfig
    this.colorSet = options.color ?? 'canvasText'
    this.length = options.length ?? boardConfig.columns
    this.padding = options.pad ?? 0
    this.characters = options.characters ?? boardConfig.characters
    this.setup()
  }

  setup() {
    if (this.element) {
      for (const flip of this.flips) flip.destroy()
      this.element.innerHTML = ''
    } else {
      this.element = Object.assign(document.createElement('div'), {
        className: 'flip-line',
      })
    }

    this.flips = []

    for (let i = 0; i < this.length; i++) {
      const slot = new FlipSlot(this.boardConfig, {
        pad: this.padding,
        characters: this.characters,
        color: this.colorSet,
      })
      this.element.appendChild(slot.element)
      this.flips.push(slot)
    }
  }

  set lineLength(value) {
    this.length = value
    this.setup()
  }

  set pad(value) {
    this.padding = value
    for (const flip of this.flips) flip.pad = value
  }

  set color(value) {
    this.colorSet = value
    for (const flip of this.flips) flip.color = value
  }

  set chars(value) {
    this.characters = value
    for (const flip of this.flips) flip.chars = value
  }

  run(text = '', alignment = 'left', force = false) {
    if (this.destroyed) return
    const normalized =
      alignment === 'right'
        ? text.toLowerCase().padStart(this.length, ' ')
        : text.toLowerCase().padEnd(this.length, ' ')

    const letters = Array.from(normalized.slice(0, this.length))

    for (let i = 0; i < this.length; i++) {
      this.flips[i]?.flip(letters[i] ?? ' ', i / 10, force)
    }
  }

  destroy() {
    if (this.destroyed) return
    for (const flip of this.flips) flip.destroy()
    this.flips = []
    this.element.remove()
    this.destroyed = true
  }
}

export function createFlipBoard(options = {}) {
  const boardConfig = { ...DEFAULTS, ...options }

  const boardElement = document.querySelector(boardConfig.boardSelector)
  if (!boardElement) {
    throw new Error(`Board element not found: ${boardConfig.boardSelector}`)
  }
  boardElement.dataset.theme = boardConfig.theme
  boardElement.style.setProperty('--perspective', boardConfig.perspective)
  boardElement.style.setProperty('--tile-size', `${boardConfig.tileSize}px`)

  const registry = []
  let destroyed = false

  function assertActive() {
    if (destroyed) throw new Error('Board has been destroyed')
  }

  function clear() {
    for (const item of registry) item.line.destroy()
    registry.length = 0
  }

  function normalizeLine(lineOptions = {}) {
    return {
      text: lineOptions.text ?? '',
      alignment: lineOptions.alignment ?? 'left',
      color: lineOptions.color ?? 'canvasText',
      pad: lineOptions.pad ?? 0,
      length: lineOptions.length ?? boardConfig.columns,
      characters: lineOptions.characters ?? boardConfig.characters,
    }
  }

  function addLine(lineOptions = {}) {
    assertActive()
    // Audio startup or an idle tab can leave GSAP's root time behind wall time.
    // Refresh it before attaching tweens so their first frame cannot jump ahead.
    gsap.ticker.tick()
    const normalizedConfig = normalizeLine(lineOptions)
    const line = new FlipLine(boardConfig, normalizedConfig)
    boardElement.appendChild(line.element)
    line.run(normalizedConfig.text, normalizedConfig.alignment)

    registry.push({
      config: normalizedConfig,
      line,
    })

    return line
  }

  function renderLines(lines = []) {
    assertActive()
    gsap.ticker.tick()
    for (let i = 0; i < lines.length; i++) {
      const config = normalizeLine(lines[i])
      const item = registry[i]
      if (!item) {
        addLine(config)
        continue
      }
      if (item.line.length !== config.length) item.line.lineLength = config.length
      if (item.line.characters !== config.characters) item.line.chars = config.characters
      if (item.line.colorSet !== config.color) item.line.color = config.color
      item.line.pad = config.pad
      item.config = config
      item.line.run(config.text, config.alignment)
    }
    for (const item of registry.splice(lines.length)) item.line.destroy()
  }

  function replay() {
    assertActive()
    gsap.ticker.tick()
    for (const item of registry) {
      item.line.run(item.config.text, item.config.alignment, true)
    }
  }

  function destroy() {
    if (destroyed) return
    clear()
    destroyed = true
  }

  function setTheme(theme) {
    assertActive()
    boardConfig.theme = theme
    boardElement.dataset.theme = theme
  }

  function setPerspective(perspective) {
    assertActive()
    boardConfig.perspective = perspective
    boardElement.style.setProperty('--perspective', perspective)
  }

  function setTileSize(size) {
    assertActive()
    boardConfig.tileSize = size
    boardElement.style.setProperty('--tile-size', `${size}px`)
  }

  function setSound(enabled) {
    assertActive()
    boardConfig.sound = Boolean(enabled)
  }

  return {
    config: boardConfig,
    element: boardElement,
    clear,
    destroy,
    addLine,
    renderLines,
    replay,
    setTheme,
    setPerspective,
    setTileSize,
    setSound,
    prepareSound: () => {
      assertActive()
      if (boardConfig.sound) return initAudio()
    },
    testSound: () => {
      assertActive()
      if (boardConfig.sound) return testFlipSound(() => boardConfig.sound && !destroyed)
    },
  }
}
