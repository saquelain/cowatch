# CoWatch for laptops (Chrome extension) 🍿

Watch **Netflix** together on two laptops. Pair with a **one-time code**. Each of you plays
Netflix on your own laptop and account, CoWatch keeps play / pause / seek in sync, and your
**video call sits in a sidebar next to the movie**.

| Call on the right | Call on the left | Floating call |
|---|---|---|
| ![](screenshots/ext_03_sidebar_right.png) | ![](screenshots/ext_04_sidebar_left.png) | ![](screenshots/ext_05_floating.png) |

| Start | Your code | Side panel during the call |
|---|---|---|
| ![](screenshots/ext_01_home.png) | ![](screenshots/ext_02_code.png) | ![](screenshots/ext_06_panel_connected.png) |

*Screenshots come from the end-to-end test, which uses a stand-in page with a test pattern in
place of Netflix and Chrome's fake camera.*

## Why each laptop plays its own Netflix

Netflix video is copy-protected: if you screen-share it (Zoom, Discord, Meet…), the other person
sees a black screen. So nothing is streamed. Both laptops play Netflix themselves and CoWatch
only sends tiny "play / pause / jump to 12:34" messages plus your camera and voice. You each
need access to Netflix: two accounts, or one account whose plan allows two streams at once
(Netflix's household rules may require an "extra member" if you live apart).

## Install (2 minutes, on both laptops)

1. Get this folder onto the laptop: download the repository as a ZIP from GitHub, or the
   `cowatch-extension` artifact from the latest **Build** run in the Actions tab, and unzip it.
2. Open `chrome://extensions` in Chrome (or Edge: `edge://extensions`).
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and pick the `chrome-extension/extension` folder.
5. Pin CoWatch (puzzle-piece icon → pin) so its button is always in the toolbar.

If Netflix was already open, reload that tab once.

## Watch together

1. Both of you open Netflix and click the **CoWatch** button. The CoWatch panel opens on the side.
2. The first time, click **Allow camera & mic** and say yes to Chrome's prompt.
3. One of you clicks **Create a code** and sends the code (`K7P-Q2M`) to the other, e.g. on WhatsApp.
4. The other types it and clicks **Join**.
5. Open a movie or episode. It opens for your partner too. Play, pause and seek on either laptop
   and the other follows.

Once you're connected you can close the CoWatch panel: the call keeps going in the sidebar on
the Netflix page. Open the panel again for settings, or to end the watch party.

## Where the call goes

Choose in the sidebar's title bar, or in **Settings → Video call on Netflix**:

| Layout | What you see |
|---|---|
| **Sidebar on the right** (default) | Your partner's camera, your preview, mic/camera/end buttons, reactions and chat in a column on the right. The movie shrinks to fit the rest of the window. |
| **Sidebar on the left** | The same, on the left (`⇄` swaps sides). |
| **Cameras only, above the movie** (`⬒`) | Just your two faces in a strip in the black band above a widescreen movie, so nothing covers the picture. `⤓` moves it to the band below. Drag the little handle to make it bigger or smaller; double-click the handle to fit the band again. |
| **Floating window** | A small window with just the cameras over the full-width movie. Drag it by its title bar. |
| **Hidden** | No video on the page. You still hear each other, and partner activity still pops up. |

![Cameras only, in the black band above the movie](screenshots/ext_08_cameras_strip.png)

In the floating window and the cameras strip, the title bar and buttons fade out when you
haven't moved the mouse for 2 seconds, like Netflix's own controls; move the mouse to get them
back. Chat and reactions are in the bar that appears at the top right when you move the mouse.

The strip assumes a widescreen film (2.39:1), because Netflix usually puts the black bands
inside the video, where they can't be measured. With a 16:9 show there is little or no band, so
the strip covers the top of the picture a little: make it smaller with the handle, or switch
layouts.

It adapts by itself:
- **Full screen** keeps the sidebar. Netflix's full-screen button, the `f` key and double-click
  make the whole page full screen, so the call stays next to the movie.
- On Netflix's **browse pages** the call shrinks to the floating window so the page isn't
  squeezed. When the player opens, it snaps back to the sidebar.
- **Pop out** (`⧉`) puts your partner's camera in Chrome's picture-in-picture window, which you
  can move anywhere, even onto another screen.
- After you click in the sidebar, `f` (full screen) and space (play/pause) still control the movie.

## Features

Everything has its own switch in **Settings**:

| Feature | Default |
|---|---|
| Video call · Voice chat · Show my camera preview | on |
| Playback sync · Auto re-sync · Open the same title · Show partner activity on the video | on |
| Text chat · Emoji reactions · Sound on new message | on |
| Codes expire after 10 minutes | on |

- **Playback sync**: play, pause and seek on either laptop are mirrored. The one who created the
  code is the reference: every 3 s their position is sent, and the other side quietly re-syncs
  if it drifts more than 2.5 s (buffering, ads, slow seeks). A drift correction never overrides
  something you just did.
- **Open the same title**: when one of you opens a movie or the next episode, the other's Netflix
  tab follows. If you're on different titles, the panel offers **Go to their title** / **Bring them here**.
- **Partner activity on the video**: "Sam paused at 41:12", messages and floating reactions
  appear over the movie, also in full screen.

## How it works

```
 Laptop A                                                     Laptop B
 ┌───────────────────────────┐   WebRTC, direct:              ┌───────────────────────────┐
 │ engine (hidden page)      │◄─ camera, voice, sync, chat ──►│ engine (hidden page)      │
 │   ▲ local video feed      │                                │                           │
 │ side panel · sidebar ◄────┤                                │                           │
 │ Netflix tab: content.js ──┤ play/pause/seek, title         │                           │
 └───────────────────────────┘                                └───────────────────────────┘
          └──── one-time code via the PeerJS pairing server (only to swap the offer) ────┘
```

- **`engine.html/js`**: an offscreen document (a hidden extension page) that owns pairing, the
  WebRTC call and sync logic, so the call survives closing the panel, Netflix navigating between
  titles, and page reloads. It plays your partner's voice.
- **`panel.html/js`**: the side panel (create/join, settings, call controls, chat).
- **`dock.html/js`**: the call inside the Netflix page (sidebar or floating), as an extension
  iframe so Netflix's page can't read it. Video reaches it, and the panel, over a local
  same-machine WebRTC connection from the engine (`lib/feed.js`).
- **`content.js`**: runs on netflix.com. Watches the `<video>` element, tells the engine about
  your play/pause/seek and the title you're on, applies your partner's, places the sidebar and
  shrinks the movie next to it, and draws reactions/messages over the video.
- **`page-bridge.js`**: runs in the page's own JavaScript world, because seeking has to go through
  Netflix's player API (setting `video.currentTime` directly makes Netflix show an error).
- Pairing and messages use the **same protocol as the CoWatch Android app**: same one-time codes,
  PeerJS signaling and sync messages (`lib/pairing.js`, `lib/signaling.js`, `lib/protocol.js`).

No account and no backend of our own. Pairing uses the free public PeerJS server
(`0.peerjs.com`) only to exchange the connection offer. After that everything goes
laptop-to-laptop, and the code is burned. You can use your own `peerjs-server`, STUN and TURN
servers in **Settings → Connection**.

## Development

```bash
cd chrome-extension
npm install
npm test               # unit tests (pairing, protocol, drift correction, signaling, settings)
npm run e2e            # end-to-end: two Chromiums, a local PeerJS server and a fake netflix.com
SCREENSHOTS=1 npm run e2e   # same, and re-renders screenshots/
npm run zip            # cowatch-extension.zip of the extension folder
```

The end-to-end test (`test/e2e/run.mjs`) loads the real extension into two headless Chromium
instances. It points `www.netflix.com` at a local HTTPS stand-in (`test/e2e/fake-netflix.mjs`)
that has a `<video>` player and the same player API shape, then checks 50+ things: pairing,
video in the panel and sidebar, title following, play/pause/seek sync, drift correction, chat,
reactions, full screen, the layouts, closing the panel, hanging up and wrong codes. It needs
`ffmpeg` and `openssl` to make its test video and certificate.

To debug the sync on a real Netflix tab, run `localStorage.cowatchDebug = 1` in that tab's
console and reload: the content script logs every player event and action. The engine can be
inspected from `chrome://extensions` → CoWatch → *Inspect views: engine.html*.

## Known limitations

- **Tested on real Netflix in Brave 1.94 (Chromium 152) on macOS, December 2026.** The
  partner in that test used the stand-in page, so two real Netflix accounts playing at once
  haven't been tried. Three pieces rely on undocumented parts of Netflix's web player and could
  break when Netflix changes it:
  - Seeking, play and pause go through Netflix's in-page player API, the approach other
    watch-party extensions use.
  - The title's name is read from the player's metadata.
  - Sidebar mode shrinks the page so Netflix's player lays out in the remaining space, and
    redirects Netflix's full-screen button to full-screen the whole page.

  If the movie doesn't shrink next to the sidebar, switch to the floating window. Sync doesn't
  depend on the layout.
- Trying it alone on one laptop (say Brave and Chrome as the two people) works, but both share
  one camera, mic and speakers. The camera can freeze in one of them (CoWatch reopens it, and
  says so if that doesn't help), and the two calls echo: turn the mic off on one side or use
  headphones.
- Without a TURN server, some strict corporate/university networks can't connect peer-to-peer.
  Add one in Settings.
- Netflix's ads (on ad-supported plans) play at different times on each laptop. Auto re-sync
  catches up afterwards.
- A title must be available in both of your Netflix regions.
- Headphones give the best experience: the movie and your partner's voice share the laptop speakers.
