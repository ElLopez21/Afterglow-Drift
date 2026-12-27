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
| `npm test`        | Run the arena and ability tests          |
| `npm run build`   | Create the production version in `dist/` |
| `npm run preview` | Try the production version locally       |
| `npm run format`  | Format the code with Prettier            |

## Controls

| Action                | Keys                              |
| --------------------- | --------------------------------- |
| Steer                 | Left and right arrows, or A and D |
| Boost                 | Up arrow, W or Shift              |
| Phase through ribbons | Space                             |
| Special ability       | E, when the meter is full         |
| Change camera         | C                                 |
| Pause                 | P or Escape                       |
| Sound on or off       | M                                 |

Touch screens get on-screen buttons. Gamepads are supported but have not been tested.

## Riders

Each glider has a holographic rider with a special ability. The meter under the charge bar fills over time, and faster when you catch fireflies, fly close to ribbons or take down rivals.

| Rider | Glider | Ability      | What it does                                                                                           |
| ----- | ------ | ------------ | ------------------------------------------------------------------------------------------------------ |
| Marea | Ray    | Undertow     | A wave claims nearby ribbons. You fly through them for four seconds, and rivals it catches are stunned |
| Miri  | Moth   | Dust Lullaby | Every rival is slow and clumsy for five seconds                                                        |
| Pinn  | Needle | Threadcutter | A homing dash that shatters any rival it hits. Ribbons still shatter her                               |

## Arenas

Every heat has its own arena, and the city's colours get hotter as you climb. Obstacles are solid, so phasing does not get you through them. After heat 6 the arenas repeat from the second one, faster each time round.

| Heat | Arena        | What is in it                                               |
| ---- | ------------ | ----------------------------------------------------------- |
| 1    | Glass garden | A ring of pillars                                           |
| 2    | Tower forest | Three rings of pillars with tight gaps                      |
| 3    | Turnstiles   | Turning bars                                                |
| 4    | Slow orbit   | Three rings of rolling orbs, turning in opposite directions |
| 5    | Geyser field | Vents that show a filling ring, then erupt                  |
| 6    | Meltdown     | A bit of everything                                         |

### Rider models and pictures

The 3D riders, menu portraits and ability icons are made in Blender by the scripts in `tools/blender/`. You only need this to change how they look:

```sh
pip install bpy==5.3.1 shapely pillow   # needs Python 3.13
python tools/blender/build.py           # rebuilds everything in src/assets/
python tools/blender/build.py blend     # writes riders.blend, to open in Blender
```

The girls are chibis, about two heads tall. Outfits, hair, faces and poses are in `riders.py`. `kit.py` has the shapes they are built from, and `toon.py` the soft shading for the pictures.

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
  audio/            Music, voices and synthesised effects
  ui/               HUD, minimap, menus and input
  styles/           CSS
  assets/           Music, voices, rider models and menu pictures
tests/              Unit tests
tools/blender/      Scripts that build the riders in Blender
tools/voices/       Script that records the voice lines
```

Common changes:

- **Difficulty and feel:** `src/config.js`
- **A new glider:** add its stats to `CRAFTS` in `src/config.js` and its shape to `HULLS` in `src/entities/hulls.js`, in the same order. It needs a rider too
- **A rider:** text and colours in `RIDERS` and ability numbers in `ABILITIES` and `SPECIAL`, all in `src/config.js`. Her ability is in `src/game/abilities.js`, her 3D model in `tools/blender/riders.py`, and her splash art in `src/ui/splashArt.js`
- **An arena:** names, hints and colours in `ARENAS` in `src/config.js`, and obstacles in `LAYOUTS` in `src/core/obstacles.js`
- **Rival behaviour:** `src/game/rivals.js`
- **Music:** replace `src/assets/music.mp3`, then set `MUSIC_START` and `MUSIC_END` in `src/audio/sound.js`
- **Voice lines:** replace `src/assets/voice-0.mp3` to `voice-2.mp3`, or change the words in `tools/voices/build.py`

### How the curved arena works

Gliders, ribbons and collisions live on a flat map of the bowl, where distance from the centre is distance travelled along the surface. `travel()` moves something across that map, and `lift()` turns a map point into a 3D position. Both are in `src/core/arena.js`. Use map coordinates for game logic and call `lift()` only for drawing.

### Console helpers

While `npm run dev` is running, the browser console has:

```js
afterglow.startAt(4); // jump to heat 4
afterglow.autopilot(true); // let the computer fly your glider
afterglow.special(); // fill the meter and use the special ability
afterglow.state; // look at the game state
```
