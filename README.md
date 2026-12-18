# BONES

A mobile-first pixel dog game: raise BONES on the DOGCAM, fight off the DOGPARK, survive DOGPARK UNLEASHED and WOLFIE, and herd sheep up the mountain.

**To play, open `bones-v0.427a.html` in a browser.** That one file is the whole game, with all art, sound, fonts and code inline. It needs no server, no build step and no other files.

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
| DOGPARK waves | `pkWaveQuota`, `pkSpawnMixBurst`, `WNAME` |
| Birds | `pkBirdPeck`, `pkSpawnBirdStorm` |
| Squirrels | `pkSqTrickle` |
| Boss fight | `pkBossStart`, `WOLF` |
| Sheep herding | `herdLoop`, `herdUpdate`, `HERD_` |
| Touch controls | `makePawStick`, `.gdeck` (CSS) |
| Themes | `THEMES`, `<style id="themeCSS">` |
| Save data | `S.`, `loadGame`, `saveGame` |

## The website

`website/` is the BONES website, in the same black, white and red pixel style as the game and the itch.io art. It is plain static files: `index.html` and `assets/` (screens captured from the game with `itch/press/cap.mjs`, the cover portraits, BONES's run and beg sprites from the game, and the Press Start 2P font).

- Run `./website/build.sh` before uploading it. It copies the newest `bones-v*.html` to `website/play/index.html`, which the PLAY buttons open, and puts the version in the footer. That copy is gitignored.
- Set `ITCH_URL` near the bottom of `website/index.html` to the itch.io page to show the GET IT ON ITCH.IO buttons.
- **It's live on GitHub Pages** at https://sosejjdawgg.github.io/BONES/. `.github/workflows/pages.yml` runs `build.sh` and redeploys on every push to main that changes `website/` or the game, so a new version goes up on its own. You can also run it by hand from the Actions tab (Website, Run workflow).
