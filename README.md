# EXPOSURE

A single-player, first-person ASCII horror game for phones and desktops. Find the house in the woods, photograph evidence and return to the roadside. The person living there moves in real time.

## Play locally

Serve the repository root with any static server. For example, run `python3 -m http.server 8000` and open [localhost](http://localhost:8000/). The game uses browser modules and relative URLs. There is no install, build step or external runtime service.

For GitHub Pages, select **Settings → Pages → Deploy from a branch → main → /(root)** and save.

## Controls

- Tap the middle of the scene to move, open a door or examine a surface. Tap the edges to turn. A plus sign indicates a side exit. Doors stay open until closed.
- Keyboard controls include A/D to turn, S to reverse, W or E to interact, C for the camera, Space to shoot with the camera up, F for light, Shift for quiet movement, Tab for photos and Escape to pause.
- Face a desk or table and examine it for a closer look. Wait for STEADY. Flash takes more battery and carries farther than a regular shutter. Duplicate photos count only once per object.
- Turn off your light and break line of sight before hiding. Time keeps passing in Photos. Use the pause button to stop the simulation.
- The main exit is south of the foyer. Follow the path south to Roadside, then face south and choose Escape. The three difficulty targets are 45, 60 and 80 points.
- A finished run saves to the browser archive using IndexedDB. Active runs end on reload. There is no account or cloud save.

## Prototype scope

The scene renderer draws real monospace characters into a grayscale canvas with fixed perspectives. The interface and title use HTML, CSS and a distressed bitmap wordmark. The black censor mask replaces the subject entirely. No uncensored graphic exists.

Six site presets vary corridor length, room pools and furnishing. They currently share a central hall, two wings, a keyed cellar and two approaches through the forest. The built-in simulation uses discrete viewpoints and simple door-based visibility. These first cases are short. More distinct architecture, longer investigations, encounter tuning and additional audio are future work.

- `art.js` draws the character buffer, landscape, room views and subjects.
- `world.js` generates and validates cases, controls the patrol and scores evidence.
- `app.js` handles controls, sound, photography, reports and local storage.
- `audio/` contains four original effects generated with Sound and compressed to mono MP3. No music or spoken dialogue.

Run `node --test world.test.mjs` with Node 22.12+ to exercise generation, replay, door state, scoring, stealth and pursuit.
