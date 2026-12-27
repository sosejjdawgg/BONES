# BONES

A mobile-first pixel dog game: raise BONES on the DOGCAM, fight off the DOGPARK, survive DOGPARK UNLEASHED and WOLFIE, and herd sheep up the mountain.

**To play, open `bones-v0.431x.html` in a browser.** That one file is the whole game, with all art, sound, fonts and code inline. It needs no server, no build step and no other files.

## What's in the repo

| Path | What it is |
|---|---|
| `bones-vX.XXXa.html` | The game. The version is in the filename and in the title screen tag. |
| `android/` | Android wrapper: a WebView app around the html. `android/build.sh` builds the APK. |
| `itch/` | itch.io release. `itch/build.sh` makes the upload zip, `STORE-PAGE.md` has the store text, `media/` the cover and screenshots, `press/` the scripts that made them. |
| `website/` | The BONES website. See "The website" below. |
| `COPYRIGHT.md`, `LICENSE` | All rights reserved. BONES is © 2026 James Scott. |

## Working on it

- **Edit the html file directly.** There are no separate sources. Sprites live in it as base64 data URLs, so search by name (for example `const PKDIRS=`) rather than reading the file top to bottom. It is about 14 MB and 34,000 lines.
- **Syntax check after an edit:** pull out the largest `<script>` block and run `node --check` on it.
- **Release a new version:**
  1. Bump the `>v0.XXXa<` tag inside the file.
  2. `git mv` the file to the new version name.
  3. Commit.
- **Android:** run `ANDROID_HOME=<sdk> BONES_KEYSTORE=<keystore.jks> ./android/build.sh`. It needs platform `android-34` and build-tools `35.0.0`, and it reads the version from the html filename. The signing keystore is private and never committed (`android/*.jks` is gitignored).
- **itch.io:** run `./itch/build.sh`, then upload `itch/build/BONES-itch-<version>.zip`. itch needs `index.html` at the top of the zip, which the script handles.

## Where things are in the code

| Area | Search for |
|---|---|
| DOGCAM, the home room | `drawCam`, `CAM.state` |
| DOGCAM 3D, the room you can look around | `ROOM3D`, `#r3` (CSS) |
| DOGPARK waves | `pkWaveQuota`, `pkSpawnMixBurst`, `WNAME` |
| Birds | `pkBirdPeck`, `pkSpawnBirdStorm` |
| Squirrels | `pkSqTrickle` |
| Boss fight | `pkBossStart`, `WOLF` |
| Sheep herding | `herdLoop`, `herdUpdate`, `HERD_` |
| Touch controls | `makePawStick`, `.gdeck` (CSS) |
| Themes | `THEMES`, `<style id="themeCSS">` |
| His needs at a glance on the home screen (HD theme) | `renderVitals`, `#vitals` |
| Save data | `S.`, `loadGame`, `saveGame` |

## The 3D room

Tap a bare bit of the DOGCAM (or pinch it, or press 3D) and the flat room opens into a real one: `ROOM3D`, drawn with [three.js](https://threejs.org) r188. It only reads the game's state and hands every action back to the functions the flat view uses, so there is no second copy of the rules. CHANGE POSITION, at the foot of the home controls, goes in to move the camera; pressing it again leaves the camera where you put it (kept in the save as `S.r3Pos`), and holding it goes back to the flat picture. The comment at the top of `ROOM3D` explains how the flat sprites are given depth and how the retro pixel pass works.

- three.js is bundled inside the html, cut down to the parts in use, so the game still works offline. If `ROOM3D` needs another part, add it to `tools/three-entry.js`, then run `npm i three@0.188.0 esbuild` in a scratch folder with that file and `npx esbuild three-entry.js --bundle --minify --format=iife --global-name=THREE --target=es2019 --legal-comments=none`, and paste the result over the old bundle.
- Called, or with the ball, he comes to the camera: `comeSpot()` asks `ROOM3D.near()` in 3D and uses `SPOT.near` on the flat picture.
- `node tools/fetch-audit.mjs <game.html> [3d]` sends him and the pup for 2,592 balls by walls, bowls and the bin, and fails if either gets stuck or dithers.
- `node tools/room3d-audit.mjs <game.html> <outDir>` opens it in headless Chromium, works every control with real touches, and saves a picture of each step.

### HD

v0.431x is an experimental build. The room is drawn in HD by default; the last button on the 3D bar shows the frames a second and swaps between HD and the old pixel picture (`S.r3Gfx`). A phone without half-float targets, or one that fails to compile a shader, gets the pixel picture by itself.

- **Light:** the room is captured into a small HDR cube a face at a time (`X.cube`), and everything is lit and reflected from that, plus the window, the sun and the lamp. There is no HDRI file to load.
- **Materials:** every object goes through `std()` or `prep()`, which give it roughness and normal maps made in code. The dogs are `reliefHD`.
- **One frame:** scene, floor mirror and velocity, then `air` (contact shadow, occlusion, shafts), `soft`, `comp`, `taa`, `lens` (motion blur, focus), bloom and `film` (ACES, grade, grain).
- **Speed:** `TIERS` has four levels and a governor picks one from the real frame time. `ROOM3D.tier(n)` sets one by hand, 0 best to 3 fastest.
- `room3d-audit.mjs` takes `GFX=retro`, `DPR` and `TIER`, and `ONLY=feet`.

The `hd` theme is the interface that goes with it, and the default. The other eleven themes are unchanged. Check any of them with `THEMES=hd SIZES=390x844,360x640 node tools/ui-audit.mjs <game.html> <outDir>`.

## The website

`website/` is the BONES website, in the same black, white and red pixel style as the game and the itch.io art. It is plain static files: `index.html` and `assets/` (screens captured from the game with `itch/press/cap.mjs`, the cover portraits, BONES's run and beg sprites from the game, and the Press Start 2P font).

- Run `./website/build.sh` before uploading it. It copies the newest `bones-v*.html` to `website/play/index.html`, which the PLAY buttons open, and puts the version in the footer. That copy is gitignored.
- Set `ITCH_URL` near the bottom of `website/index.html` to the itch.io page to show the GET IT ON ITCH.IO buttons.
- **It's live on GitHub Pages** at https://sosejjdawgg.github.io/BONES/. `.github/workflows/pages.yml` runs `build.sh` and redeploys on every push to main that changes `website/` or the game, so a new version goes up on its own. You can also run it by hand from the Actions tab (Website, Run workflow).
