# flip-board

A browser-based split-flap / Vestaboard-style board built with HTML, CSS, and JavaScript.

The project is designed as a **generic flip-board engine**:
- `flip.js` is the reusable board renderer
- `flip_sound.js` handles optional flip sound effects
- individual HTML pages act as the **use-case layer**, deciding what data to fetch, transform, and display

This means the same board engine can be used for:
- incident counters
- weather boards
- status dashboards
- countdowns
- custom messages
- any other board-style display

---

## Project structure

- `index.html` — incident counter example page
- `weather_board.html` — weather example page using a real weather API
- `flip.css` — board styling and flip-panel visuals
- `flip.js` — reusable flip-board engine
- `flip_sound.js` — modular audio helpers for flip sounds
- `incident.json` — sample incident data source
- `flip.html` — original/reference markup experiment

---

## How it works

The project is split into two layers:

### 1. Engine layer
The engine lives in `flip.js` and exposes:

- `createFlipBoard(options)`

That function creates a board instance and returns an API you can use to:

- render lines
- add lines
- clear the board
- replay the animation
- change theme
- change perspective
- enable/disable sound
- test sound

### 2. Page/use-case layer
Each HTML page imports `createFlipBoard()` and decides:

- what board settings to use
- what data to fetch
- how to transform that data into board lines
- what colors/alignment/padding to apply

This keeps business logic out of the engine.

---

## Running locally

Because some pages use `fetch()` to load local JSON or call APIs, open the project through a local web server rather than directly as a `file://` page.

### Option 1: Python launcher

With Python 3.9 or newer, create a virtual environment once from the project directory:

```bash
python3 -m venv .venv
```

Activate it and start the launcher:

```bash
source .venv/bin/activate
python local_app.py
```

On Windows PowerShell, activate with `.venv\Scripts\Activate.ps1` instead.
Activate the environment again in each new terminal session. Run `deactivate`
when finished. The `.venv` directory is excluded from Git.

This starts a local server at `http://127.0.0.1:8000` and opens the incident
board in your default browser. No Python packages need to be installed.
Press **Ctrl+C** in the terminal to stop the server.
The launcher disables browser caching so refreshes pick up local file edits.
Restart the launcher after changes to `local_app.py` itself.

Choose another board or port, or leave the browser closed:

```bash
python local_app.py --page weather
python local_app.py --page status --port 8080
python local_app.py --no-browser
```

The launcher serves files relative to its own location, so you can also run it
by its full path from another directory. It serves static files; weather still
requires an internet connection. GSAP is served locally from `vendor/gsap`;
fonts and normalization CSS currently use external hosts.
It does not add automatic board refresh; that is a separate enhancement.

For a wall display on another device on your local network:

```bash
python local_app.py --host 0.0.0.0 --no-browser
```

On that device, open `http://<this-computer-LAN-IP>:8000/index.html` (or the
weather/status page). Localhost access is the default; LAN access is opt-in.
Use this development server on a trusted local network, not as a public server.
Run `python local_app.py --help` for all options. Existing static hosting works
without this launcher.

### Option 2: VS Code Live Server
Open the project folder in VS Code and launch the page with **Live Server**.

### Option 3: Python HTTP server

```bash
python3 -m http.server 8000
```

Then open:

```text
http://localhost:8000/index.html
```

You can also open other pages the same way, for example:

```text
http://localhost:8000/weather_board.html
```

---

## Why `file://` does not work reliably

Opening `index.html` directly in the browser may show the page shell and background, but requests like:

```js
fetch('./incident.json')
```

are commonly blocked by browser security rules for local files.

Use Live Server or a local HTTP server instead.

---

## Reusable board API

### Board settings

On the incident, weather, and status pages, open **Settings** in the upper-right
corner to adjust the theme, tile size (18–48 px), perspective (0.5–3), and flip
sounds. Changes apply immediately without rebuilding the board. **Test sound**
is available when sound is enabled; **Replay board** animates the current message.
Close the panel with its close button or Escape. Keyboard focus stays inside the
open panel and returns to Settings when it closes.

Preferences are saved separately for each board type in this browser and origin
(the protocol, host, and port). They are not shared across browsers, devices, or
different local-server ports. If browser storage is unavailable, controls still
work for the current visit and the panel explains that preferences cannot be saved.
**Reset to defaults** clears only the current board's saved preferences and
restores its original theme, tile size, perspective, and sound setting. Incident
and weather default to sound on; status defaults to sound off. All use a dark
theme and 28.8 px tiles; perspective defaults to 1 (1.2 for status).

The optional page-layer module `board_settings.js` exports
`createBoardSettings(board, { id, pageTheme })`. Include `board_settings.css`
alongside it, use a stable unique id for each board's preferences, and call the
returned controller's `destroy()` before destroying its board. The primary panel
also themes the page background; set `pageTheme: false` for additional boards.
Rendering themes, tile sizes, and perspectives are scoped to their board elements.
Board selection, weather location, and data-refresh controls are follow-up work.

Settings checks are available at `http://127.0.0.1:8000/tests/settings.html`.

### JavaScript API

`flip.js` exports:

```js
import { createFlipBoard } from './flip.js'
```

Basic usage:

```js
const board = createFlipBoard({
  boardSelector: '.board',
  columns: 16,
  theme: 'dark',
  perspective: 1,
  tileSize: 28.8,
  sound: true,
})

board.renderLines([
  { text: 'hello world' },
  { text: 'flip-board', color: 'hsl(44, 100%, 50%)' },
  { text: 'ready', alignment: 'right' },
])
```

### Supported board options

```js
{
  boardSelector: '.board',
  columns: 16,
  perspective: 1,
  tileSize: 28.8,
  theme: 'dark',
  sound: true,
  characters: 'abcdefghijklmnopqrstuvwxyz0123456789 .,:!?-/'
}
```

### Supported line options

```js
{
  text: 'example',
  alignment: 'left',   // or 'right'
  color: 'canvasText', // follows the board theme
  pad: 0,
  length: 16,
  characters: 'abcdefghijklmnopqrstuvwxyz0123456789 .,:!?-/'
}
```

---

## Engine methods

A created board instance provides:

- `board.renderLines(lines)` — updates rows in place and animates changed characters
- `board.addLine(line)` — appends a single line
- `board.clear()` — clears the board
- `board.destroy()` — clears the board and permanently disposes its animations
- `board.replay()` — replays the current lines
- `board.setTheme(theme)` — updates the theme
- `board.setPerspective(value)` — updates flip perspective
- `board.setTileSize(pixels)` — updates tile size without rebuilding tiles
- `board.setSound(enabled)` — enables/disables sound
- `board.testSound()` — plays a sound test

Rows are matched by their position. Compatible tiles are reused, while changing
a row's length rebuilds that row and disposes its previous tiles. Removed rows
are disposed automatically. A new character request interrupts the old animation
at its last completed character; the latest request wins. Unchanged characters
continue any existing animation without restarting it. `replay()` forces every
tile through at least one full cycle before returning to the current message.

`clear()` is safe during animation and leaves the board ready for reuse.
`destroy()` is repeatable; create a new board instance before rendering again.
Scheduled sound cancellation is tracked separately in enhancement #5.

To run the engine lifecycle checks, start the local server and open
`http://127.0.0.1:8000/tests/flip-board.html`. The page reports checks for tile
reuse, changed characters, wraparound, interrupted updates, replay, row removal,
and animation disposal. It uses the local GSAP modules and needs no test packages.

---

## Example: incident board

`index.html` is an example that:
1. creates a board
2. fetches `incident.json`
3. filters incident keys ending in `.date`
4. finds the most recent incident
5. calculates days since that incident
6. renders the result as board lines

### Example `incident.json`

```json
{
  "incident.5.date": "2025-12-10",
  "_comment_incident_2025-12-10": "Example incident note",
  "incident.4.date": "2025-10-23",
  "incident.3.date": "2025-08-18",
  "incident.2.date": "2025-06-03",
  "incident.1.date": "2025-05-15"
}
```

Comment fields are fine as long as the page logic filters only keys ending in `.date`.

---

## Example: weather board

`weather_board.html` is an example that:
1. creates a board
2. geocodes a place name
3. calls a live weather API
4. transforms the weather response into board lines

This page demonstrates that `flip.js` is generic and can drive a completely different board without changing the engine itself.

---

## Audio

Flip sound support is handled by `flip_sound.js`.

Notes:
- sound is optional
- browsers typically require a user interaction before audio playback is allowed
- after enabling sound, use **Replay board** to hear one click per completed
  character transition, including intermediate characters and full replay cycles
- the sound is a synthesized mechanical clack (a dry impact, hollow body, and
  latch rebound), not a recording of a Vestaboard; Test sound uses the same sample
- each flap takes 80 ms: the outgoing top folds, then the incoming bottom lands;
  the impact is triggered at that landing, with the same cadence throughout
- clicks follow animation progress instead of a capped, separately timed burst;
  muted or hidden-page transitions do not queue sound to play later
- use `board.testSound()` if you want to verify that audio is working

---

## Styling

`flip.css` handles:
- split-flap layout
- board appearance
- tile shaping
- light/dark theme behavior
- background grid styling

The board width is determined by the number of columns created in JavaScript, not just CSS.

---

## Example use cases

This project can be adapted for many board scenarios, including:

- incident counter boards
- weather boards
- release countdown boards
- service health/status boards
- motivational message boards
- custom dashboard widgets

---

## Current status

This project has evolved from a prototype into a reusable engine, but it is still a lightweight front-end project and can be refined further.

Likely future improvements:
- additional example pages
- better theming controls
- optional control panel module
- real recorded flap audio samples
- external config/data adapters
- packaging as a reusable component

---

## Notes

- Serve the project over HTTP, not `file://`
- Keep page-specific logic in the HTML page or a page-specific module
- Keep board rendering logic in `flip.js`
- Keep audio logic in `flip_sound.js`
