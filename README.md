# Dino Builder

A toy-dino assembly and exploration game for a 4-year-old, made with [Clay Engine](https://clayengine.ai) (0.5.10).
Built to play with touch or mouse, with big buttons, no timers and no fail states.

![Dino Builder](media/screenshot.png)

## Download

- **Android phone (APK, 66.7 MB, Android 8+, ARM64, landscape):**
  [latest APK](https://github.com/mansyar/dino-builder/releases/latest/download/Dino-Builder.apk) — one fixed link that always serves the newest release.
  Open it on the phone, allow "Install unknown apps" for the browser / file manager, then install and open **Dino Builder**.
  All releases are on the [Releases page](https://github.com/mansyar/dino-builder/releases).
- **Windows PC:** a zipped desktop build is attached to each release as `Dino-Builder-windows-x64.zip` (unzip, then run `Dino Builder.exe`).

## How it plays

1. **Pick a dino** from the shelf — Triceratops, T-Rex, Brachiosaurus, Stegosaurus, Pterodactyl, Sarcosuchus, Megalodon, Ankylosaurus and Parasaurolophus.
2. **Build it** — drag the 6 parts (head, tail, four legs/arms/fins) from the tray onto the glowing silhouettes. They snap into place.
3. **Tighten the screws** — press and hold a screw: cross-head screws are turned with the yellow screwdriver, hex bolts with the red wrench. Turn the dino around with the 🔄 button to reach the other side.
4. **Celebrate** — the finished dino hops, "RAWR!" bursts out with confetti, and its sticker is awarded.
5. **Explore!** — once a dino is built, it moves into an open-world habitat seen in first person:
   walk, jump, swim, dive, discover dinos hiding behind trees, pet them, take photos, play fetch with the bouncy ball, collect 12 hidden stars and feed snacks.
6. **My Dino Book** — an album with a portrait of every creature, where it lives, found/friend/photo counts, badges and polaroid-style photos taken in the habitat.

Everything is saved between sessions: built dinos and stickers (storage key `collection`), and habitat discoveries, friends, photos, stars, snacks and fetch games (storage key `habitat`).

## Controls

| | Mouse / touch | Keyboard | Gamepad (Explorer) |
| --- | --- | --- | --- |
| Build | drag parts, press-and-hold screws | | |
| Walk | green paw button | W / S / arrows | left stick / D-pad |
| Turn | ◀ ▶ buttons | A / D | left stick |
| Look | drag the view | | right stick |
| Jump / rise | Jump button | Space | A |
| Dive | Dive button (while swimming) | C / Ctrl | B |
| Run | | Shift | RT |
| Pet | Pet button or tap the screen | | X |
| Photo | camera button | | Y |
| Throw ball | Throw! button | | RB |
| Feed | Feed button | | LB |
| Home | home button | | Start |

Landscape orientation is recommended.

## Project layout

- `main.ts` — entry: CSS + stage + game.
- `src/game/` — playroom: state machine (`game.ts`), layout/config (`config.ts`), stage & lighting (`stage.ts`), input (`pointer.ts`), confetti/sparkle pool (`effects.ts`), synthesized sounds (`audio.ts`).
- `src/habitat/` — open world: terrain math & layout (`ground.ts`), world meshes/shaders (`world.ts`, `terrain.*.glsl`, `water.*.glsl`), player & camera (`habitat.ts`), creatures & AI (`creatures.ts`), habitat audio (`habAudio.ts`), save data (`habSave.ts`), Play pack (`play.ts`).
- `src/ui/` — DOM HUD, album and inline SVG art (`ui.ts`, `ui.css`, `album.ts`, `dinoArt.ts`).
- `models/` — procedural models authored with `clay/modeling` (mm, Z-up) and baked to `assets/models/*.glb`: the 9 creatures, the stage, and habitat props (`nature.ts`).
- `assets/` — baked GLBs and SVG textures.
- `.agents/tests/` — automated Clay tests (full build/take-apart loop, habitat, play pack, album, gamepad, memory checks, demo recording).
- `AGENTS.md` — detailed engineering notes for the project.

## Develop

Requires the [Clay CLI](https://clayengine.ai) 0.5.10.

```sh
clay run                       # run the game with hot reload
clay check                     # type-check the project
clay test .agents/tests/full-flow.ts --size 1280x720 --timeout 300
clay test .agents/tests/habitat.ts --size 1280x720 --timeout 400
clay test .agents/tests/play.ts --size 1280x720 --timeout 420
clay bake models/dino.ts       # re-bake one model after editing it
```

## Builds

- **Windows / macOS / Linux desktop:** `clay build` → `dist/<title>/`.
- **Android APK:** Clay only packages mobile apps from its macOS (Apple Silicon) installation. The
  [`Android APK`](.github/workflows/android.yml) GitHub Actions workflow does it on free public-repo
  Apple Silicon runners (`macos-15` and `macos-26` in parallel, because queued macOS runners are
  sometimes dropped when capacity is tight): it downloads the macOS Clay CLI, signs in, installs
  Android SDK platform 36 and build-tools 36.0.0, runs `clay build --target android` and uploads
  `DinoBuilder-android-apk-<runner>` (`Dino Builder.apk`, debug-signed, ARM64, Android 8+).
  Run it from **Actions → Android APK → Run workflow**, or: `gh workflow run android.yml`.
  With the game built on a Windows PC without action access: `gh run download -R mansyar/dino-builder -n DinoBuilder-android-apk-macos-26`
  (or download the artifact zip from the run page), unzip it and copy `Dino Builder.apk` to the phone
  (USB / Google Drive), allow "Install unknown apps" for the file manager, tap the APK, hold the phone in landscape.
  The APK is debug-signed for sideloading, targets Android 8+ (minSdk 26) and is ARM64 only.
  **Making a release:** bump `version` in `clay.json`, commit, then push a tag (`git tag v1.2.0 && git push origin v1.2.0`)
  or run the workflow manually with the `release` input set to the tag (e.g. `v1.2.0`). The `release` job then attaches the
  APK to the GitHub Release as `Dino-Builder.apk` (a stable download URL, see above); pushing the tag also triggers the build.
  Repository secrets needed: `CLAY_TOKEN`, `CLAY_CRED_B64`, `CLAY_CRED_NAME`. If the macOS Clay CLI does not accept the
  stored credential, the job starts a Clay device sign-in and posts the sign-in link as a temporary issue named
  `ci-login-link-<run id>`: open the link in a browser, sign in with the Clay account, and the build continues on its own
  (the issue is closed and then deleted).
