# Afterglow Drift

A 3D light-trail survival game for the browser. Ride a holographic glider around a glass bowl in a neon city at night, leave a ribbon of light behind you, and be the last one glowing.

## Getting started

You need [Node.js](https://nodejs.org) 22.12 or newer.

```sh
npm install
npm run dev
```

Open the address it prints, usually http://localhost:5173. The page reloads when you save a file.

| Command           | What it does                             |
| ----------------- | ---------------------------------------- |
| `npm run dev`     | Start the development server             |
| `npm test`        | Run the arena geometry tests             |
| `npm run build`   | Create the production version in `dist/` |
| `npm run preview` | Try the production version locally       |
| `npm run format`  | Format the code with Prettier            |

## Controls

| Action                | Keys                              |
| --------------------- | --------------------------------- |
| Steer                 | Left and right arrows, or A and D |
| Boost                 | Up arrow, W or Shift              |
| Phase through ribbons | Space                             |
| Change camera         | C                                 |
| Pause                 | P or Escape                       |
| Sound on or off       | M                                 |

Touch screens get on-screen buttons. Gamepads are supported but have not been tested.

## Project layout

```
index.html          Page markup
src/
  main.js           Entry point, with the fallback message
  app.js            Setup and the main loop
  config.js         Speeds, sizes, colours, scoring and glider stats
  core/             Shared state, saved settings, maths and the arena shape
  game/             Heats and scoring, movement and collisions, rival steering
  entities/         Gliders, ribbons, fireflies and particles
  world/            Sky, city, water, glass bowl and other scenery
  render/           Renderer, camera, materials, shader snippets and bloom
  audio/            Synthesised music and sound effects
  ui/               HUD, minimap, menus and input
  styles/           CSS
tests/              Unit tests
```

Common changes:

- **Difficulty and feel:** `src/config.js`
- **A new glider:** add its stats to `CRAFTS` in `src/config.js` and its shape to `HULLS` in `src/entities/hulls.js`, in the same order
- **Rival behaviour:** `src/game/rivals.js`
- **Music:** `note()` in `src/audio/sound.js`

### How the curved arena works

Gliders, ribbons and collisions live on a flat map of the bowl, where distance from the centre is distance travelled along the surface. `travel()` moves something across that map, and `lift()` turns a map point into a 3D position. Both are in `src/core/arena.js`. Use map coordinates for game logic and call `lift()` only for drawing.

### Console helpers

While `npm run dev` is running, the browser console has:

```js
afterglow.startAt(4); // jump to heat 4
afterglow.autopilot(true); // let the computer fly your glider
afterglow.state; // look at the game state
```
