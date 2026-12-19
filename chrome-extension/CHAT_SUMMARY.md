# What this work built: the CoWatch Chrome extension (not the mobile app)

This is a summary of the Claude Code conversation that produced the `chrome-extension/` folder
on the branch `claude/serene-galileo-n73mpo` of `saquelain/cowatch`.

**In one line:** we built a **Chrome / Brave extension for laptops** that lets two people watch
**Netflix** together with a video call next to the movie. We did **not** build or change the
Android (mobile) app. That app lives in `app/` and was made earlier, in separate work. This branch
starts from it and adds only the `chrome-extension/` folder, a link to it in the top-level
README, and a GitHub Actions workflow that tests and zips the extension
(`.github/workflows/extension.yml`).

## Why an extension, and not the phone app or screen sharing

The goal was "two people, two laptops, watch Netflix together". Netflix video is copy-protected:
screen-sharing it (Zoom, Meet, Discord, or the phone app's video streaming) shows the other person
a black screen. So each laptop plays Netflix itself, and an extension in the browser keeps both
players in sync and runs the video call. Only an extension can reach the Netflix player in the
page, so this had to be an extension, not the mobile app.

## What the extension does

- **Pairing with a one-time code** (`K7P-Q2M`), using the same protocol as the Android app (same
  codes, PeerJS signaling and sync messages). The public PeerJS server is used only for the few
  seconds of pairing.
- **Peer-to-peer video call** (WebRTC): camera, mic, text chat and emoji reactions go directly
  laptop to laptop. No server is involved during the movie.
- **Netflix sync:** play, pause and seek on either laptop and the other follows, through
  Netflix's own player API. Quiet drift correction keeps them together. When one person opens a
  title, it opens for the other, by name.
- **Where the call sits on the Netflix page** (chosen in the call's title bar or in Settings):
  - a sidebar on the right or left, with the movie in the space next to it (full screen keeps it)
  - a floating window you can drag
  - **cameras only, in the black band above the movie** (or below it), so nothing covers the
    picture
  - hidden
- **Camera layouts:** "my camera in the corner", or both cameras the same size (stacked, or side
  by side in the strip).
- **Buttons fade out** after 2 seconds without mouse movement, leaving only the faces.
- **Camera reliability:** a watchdog reopens a camera that freezes, and clear messages explain
  why a camera can't start: macOS privacy setting, browser permission, in use by another app, or
  no camera. An "Allow" flow handles short-lived browser permissions.
- **Settings:** every feature has its own on/off switch. There are optional TURN server fields
  for networks where a direct connection fails.

## How it was checked

- **Automated:** 10 unit tests, plus an end-to-end test (97 checks). The end-to-end test runs
  two real Chromium browsers with the extension, a local PeerJS server and a stand-in Netflix
  page, and covers pairing, the call, sync, chat, every layout, full screen, the camera watchdog
  and the permission errors. Run it with `npm test` and `npm run e2e` in `chrome-extension/`.
- **On real Netflix:** tested in Brave on a Mac. Pairing, title following, play/pause/seek sync,
  the sidebar and floating layouts, full screen, and chat and reactions worked. Then two people
  used it on one laptop (Brave + Chrome), which led to the camera fixes above.
- **Not yet tried on real Netflix:** the cameras-only strip, and two separate Netflix accounts
  at the same time.

## How people install it (free)

No Chrome Web Store listing: that costs a one-time $5 developer fee, which we chose not to pay.
Instead:

1. Run `npm run zip` in `chrome-extension/` and send the zip.
2. Unzip it, open `chrome://extensions` (or `brave://extensions`), turn on **Developer mode** and
   click **Load unpacked**.
3. For an update, send a new zip and press ↻ on the CoWatch card.

## Options discussed but not done

- **Chrome Web Store (unlisted):** possible later, costs $5.
- **Microsoft Edge Add-ons store:** free to publish, but it only installs in Edge.
- **A desktop app instead of the extension:** possible, but it needs a special Electron build
  with Netflix's DRM (castlabs) and signing. On macOS it also needs Apple's paid signing or a
  workaround for the "can't be opened" warning. It would be more fragile than the extension, so
  it wasn't built.

## Where things are

| Path | What it is |
|---|---|
| `chrome-extension/extension/` | The extension itself (load this folder unpacked) |
| `chrome-extension/README.md` | User guide: install, layouts, settings, privacy |
| `chrome-extension/test/` | Unit tests and the end-to-end test |
| `chrome-extension/screenshots/` | Screenshots from the end-to-end test |
| `app/` | The Android app: **not changed by this work** |
