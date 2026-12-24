const VERSION = 1
const LIMITS = { tileSize: [18, 48], perspective: [0.5, 3] }

function sanitize(value, defaults) {
  const settings = { ...defaults }
  if (!value || typeof value !== 'object') return settings
  if (['light', 'dark'].includes(value.theme)) settings.theme = value.theme
  if (typeof value.sound === 'boolean') settings.sound = value.sound
  for (const [key, [min, max]] of Object.entries(LIMITS)) {
    if (typeof value[key] === 'number' && Number.isFinite(value[key]) && value[key] >= min && value[key] <= max) {
      settings[key] = Math.round(value[key] * 10) / 10
    }
  }
  return settings
}

// Each settings panel owns one board. Only a page's primary panel themes the page.
export function createBoardSettings(board, { id, pageTheme = true } = {}) {
  if (typeof id !== 'string' || !/^[a-z0-9-]+$/i.test(id)) {
    throw new Error('A stable settings id using letters, numbers, or hyphens is required')
  }
  const key = `flip-board:settings:${id}`
  const defaults = sanitize(board.config, { theme: 'dark', tileSize: 28.8, perspective: 1, sound: true })
  let settings = { ...defaults }
  let stored = false
  let storageAvailable = true
  try {
    const value = JSON.parse(localStorage.getItem(key))
    if (value?.version === VERSION) {
      settings = sanitize(value.settings, defaults)
      stored = true
    }
  } catch (error) {
    if (!(error instanceof SyntaxError)) storageAvailable = false
  }

  const root = document.createElement('div')
  root.className = 'board-settings'
  root.innerHTML = `
    <button type="button" class="settings-open" aria-haspopup="dialog">Settings <span aria-hidden="true">⚙</span></button>
    <dialog class="settings-dialog" aria-labelledby="settings-title-${id}">
      <div class="settings-heading">
        <div><p class="settings-eyebrow">YOUR DISPLAY</p><h1 id="settings-title-${id}">Board settings</h1></div>
        <button type="button" class="settings-close" aria-label="Close settings" autofocus>×</button>
      </div>
      <p class="settings-intro">Make it yours. Changes apply instantly.</p>
      <form class="settings-form">
        <fieldset>
          <legend>Appearance</legend>
          <div class="settings-row"><label for="theme-${id}">Theme</label>
            <select id="theme-${id}" name="theme"><option value="dark">Dark</option><option value="light">Light</option></select>
          </div>
          <label class="settings-range" for="tile-size-${id}"><span>Tile size <output name="tileSizeLabel" aria-hidden="true"></output></span>
            <input id="tile-size-${id}" name="tileSize" type="range" min="18" max="48" step="0.1">
          </label>
          <label class="settings-range" for="perspective-${id}"><span>Perspective <output name="perspectiveLabel" aria-hidden="true"></output></span>
            <input id="perspective-${id}" name="perspective" type="range" min="0.5" max="3" step="0.1">
          </label>
        </fieldset>
        <fieldset>
          <legend>Sound</legend>
          <label class="settings-row" for="sound-${id}">Flip sounds
            <input id="sound-${id}" name="sound" type="checkbox" role="switch">
          </label>
          <button type="button" class="settings-test">Test sound</button>
          <p class="settings-audio-status" role="status"></p>
        </fieldset>
        <div class="settings-actions">
          <button type="button" class="settings-replay">Replay board</button>
          <button type="button" class="settings-reset">Reset to defaults</button>
        </div>
      </form>
      <p class="settings-storage" role="status"></p>
      <p class="settings-footnote">Preferences are saved for this board in this browser.</p>
    </dialog>`
  // IDs are generated from an application-supplied identifier, never user input.
  const dialog = root.querySelector('dialog')
  const opener = root.querySelector('.settings-open')
  const close = root.querySelector('.settings-close')
  const form = root.querySelector('form')
  const storageStatus = root.querySelector('.settings-storage')
  const audioStatus = root.querySelector('.settings-audio-status')
  const test = root.querySelector('.settings-test')
  document.body.appendChild(root)
  document.body.classList.add('has-board-settings')

  function apply() {
    board.setTheme(settings.theme)
    board.setTileSize(settings.tileSize)
    board.setPerspective(settings.perspective)
    board.setSound(settings.sound)
    if (pageTheme) document.documentElement.dataset.theme = settings.theme
    root.dataset.theme = settings.theme
    form.elements.theme.value = settings.theme
    form.elements.tileSize.value = settings.tileSize
    form.elements.perspective.value = settings.perspective
    form.elements.sound.checked = settings.sound
    form.elements.tileSizeLabel.value = `${settings.tileSize} px`
    form.elements.perspectiveLabel.value = `${settings.perspective}×`
    test.disabled = !settings.sound
    audioStatus.textContent = settings.sound ? '' : 'Enable flip sounds to try the audio.'
  }

  function showStorageStatus() {
    storageStatus.textContent = storageAvailable
      ? (stored ? 'Preferences saved.' : 'Using default preferences.')
      : 'Preferences apply for this visit. Browser storage is unavailable.'
  }

  opener.addEventListener('click', () => dialog.showModal())
  close.addEventListener('click', () => dialog.close())
  dialog.addEventListener('close', () => opener.focus())
  dialog.addEventListener('keydown', event => {
    if (event.key !== 'Tab') return
    const controls = [...dialog.querySelectorAll('button, input, select')].filter(control => !control.disabled)
    const first = controls[0]
    const last = controls.at(-1)
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  })
  form.addEventListener('submit', event => event.preventDefault())
  form.addEventListener('input', () => {
    settings = sanitize({
      theme: form.elements.theme.value,
      tileSize: Number(form.elements.tileSize.value),
      perspective: Number(form.elements.perspective.value),
      sound: form.elements.sound.checked,
    }, defaults)
    apply()
    try {
      localStorage.setItem(key, JSON.stringify({ version: VERSION, settings }))
      storageAvailable = true
      stored = true
    } catch {
      storageAvailable = false
    }
    showStorageStatus()
  })
  test.addEventListener('click', async () => {
    try {
      await board.testSound()
      audioStatus.textContent = 'Sound test started. If silent, check this tab’s mute setting and your audio output device.'
    } catch {
      audioStatus.textContent = 'Audio could not start. Check browser sound permissions, then try Test sound again.'
    }
  })
  root.querySelector('.settings-replay').addEventListener('click', async () => {
    try {
      await board.prepareSound()
      audioStatus.textContent = settings.sound ? 'Replaying with sound. If silent, check this tab’s mute setting and your audio output device.' : 'Replaying with sound off.'
    } catch {
      audioStatus.textContent = 'Audio could not start. Try Test sound to enable audio. Replaying silently.'
    }
    board.replay()
  })
  root.querySelector('.settings-reset').addEventListener('click', () => {
    settings = { ...defaults }
    apply()
    try {
      localStorage.removeItem(key)
      storageAvailable = true
      stored = false
    } catch {
      storageAvailable = false
    }
    showStorageStatus()
  })
  apply()
  showStorageStatus()

  return {
    element: root,
    destroy() {
      if (dialog.open) dialog.close()
      root.remove()
      if (!document.querySelector('.board-settings')) document.body.classList.remove('has-board-settings')
    },
  }
}
