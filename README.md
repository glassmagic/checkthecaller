# Check the Caller

A single-page, accessible site published as **Stay Safer Online**, with four parts behind a shared code. The navigation bar links the presentation *Staying Safer in an ever Changing Digital World*, the *Check the Caller* phone scam film, the QR code scam film and the *Can you spot AI?* video quiz. Built with plain HTML, CSS and JavaScript. No npm packages, backend, accounts, analytics or external services are used.

## Commands

[uv](https://docs.astral.sh/uv/guides/projects/) and Make are the local requirements. uv manages Python (3.13, recorded in `.python-version`) and the project environment. Tests also use Node.js.

```sh
make help                 # List commands
make about                # Explain the project
make run                  # Build, serve and open the site in your browser
make run PORT=8080        # Use another port
make stop                 # Stop all preview servers for this project
make build                # Produce a self-contained dist/ folder
make local                # Produce local/index.html with its adjacent video files
make test                 # Run player, access and packaging checks
```

Press Ctrl+C to stop the local server. It listens on localhost only and supports byte-range requests so videos can seek to the selected ending without downloading the whole file first. Without Make, use `uv run --locked scripts/site.py run` or `uv run --locked scripts/site.py build`.

`make stop` stops every preview started from this project, including previews running on different ports or in other terminals. Each preview registers a private shutdown token in `.preview-servers/`; the stop command contacts only those registered localhost servers. It does not kill processes by name or affect unrelated sites. Stale records are cleaned up when a server has already stopped. These local records are never included in dist. Without Make, use `uv run --locked scripts/site.py stop`.

## Offline copy

Run `make local` (or `uv run --locked scripts/site.py local`). It creates `local/index.html` plus sixteen video files beside it. These include the two phone-film endings and their portrait versions, three QR code film videos and nine quiz clips. Copy the whole `local/` folder to your computer or USB drive, then double-click `index.html` to open it in a current desktop browser. No web server, installation or internet connection is needed to view the copy. Use the usual access code.

The HTML includes the styles, scripts, images, Carlito fonts and their licence, and the sealed payload that the access code unlocks. That payload carries no personal details, and neither the code nor the plain-text source in `private/` is ever packaged. All 16 presentation pages, both films, the phone commentary and the quiz work offline. Videos load directly from the adjacent files, without fetch-based background downloads. The advice links to external websites still need internet access.

Keep all seventeen files together with their generated names. Re-running `make local` replaces the generated folder, so edit the source files rather than this copy. The folder is ignored by Git and excluded from the Netlify build. After changing the code or site, rebuild and redistribute the offline copy; existing copies do not update automatically.

## Python dependency management

`pyproject.toml` and committed `uv.lock` are the source of project dependencies. `uv run --locked` creates/synchronises `.venv` automatically and refuses an out-of-date lockfile. Build, preview and tests need no third-party Python libraries. The optional `media` group locks Pillow for the offline portrait tools; FFmpeg remains a system tool. Use `uv add --group media <package>` for media dependencies and commit the updated manifest and lock together. `.venv` is ignored and never published.

Netlify's [Python dependency installation](https://docs.netlify.com/build/configure-builds/manage-dependencies/#python-dependencies) reads `requirements.txt` to bootstrap the pinned uv executable before `make build`. That file contains only uv; application dependencies stay in `pyproject.toml` and `uv.lock`. Netlify's build command and publish directory remain `make build` and `dist`.

## Access-code entry page

Visitors enter the shared access code directly on the World Window page. Matching ignores case and spaces at either end. Successful entry is remembered for this browser tab's session; a new session asks again. If storage is unavailable, entry still works, but refreshing asks again. The World Window is the landing page: an animated dot-globe drawn on a canvas by `world.js` (no images or libraries) beside the form, honouring reduced-motion preferences and pausing when the tab is hidden. After a successful entry the same globe appears on the presentation's first slide, and the presentation opens at slide 1.

The code is stored nowhere in this repository or the published site. Entering it decrypts `speaker.enc.json`, sealed with AES-GCM under a key derived from the code with PBKDF2-SHA256 (300,000 iterations); a wrong code simply fails to decrypt. That decryption is the check that admits a visitor, so the file stays published even though no page displays its contents.

The presentation names nobody. Page 1 is bylined with the date alone and page 2 is the agenda, so there are no personal details in the markup for a scraper to read or for the sealed file to supply. Anything still inside `speaker.enc.json` is readable by everyone who has the shared code, so keep personal text out of `private/speaker.json` as well.

To set or change the code, or the details: keep the plain text in `private/speaker.json` (ignored by Git; copy `private/speaker.example.json` to start), then run `make private`, type the code when asked (or pass `ACCESS_CODE=...`), rebuild and deploy. Anyone with the old code must be given the new one. Because the whole repository is public, never commit the plain-text file or the code, and remember that codes used before this scheme remain visible in Git history, so choose a fresh one.

Each section loads its script on first use. Opening the presentation never starts a video download. Decryption needs Web Crypto, which browsers provide on HTTPS and on localhost; the local preview serves on 127.0.0.1. Invalid or empty codes show a readable error; an interrupted player-script download can be retried. The access page uses a masked password field, large controls and no emoji. The film's play icons use SVG/CSS shapes.

This is a lightweight entry screen, **not authentication**. The static HTML and videos remain publicly accessible, and a short code can be guessed offline against the sealed file, so it deters casual scraping rather than a determined attacker. The site remains a static Netlify Drop package without a backend.

## Presentation and navigation

The presentation is a native HTML version of `Staying-Safer-in-a-Digital-World-updated.pptx` (16 pages, with approved wording and readability refinements), in `index.html` under `#presentation`, with `presentation.js` for navigation. Page 12 covers AI impersonation, QR-code phishing and other scams, page 13 carries the presenter's online banking tips, pages 14 and 15 the email and phone number advice, and page 16 closes with the three habits and advice links. One page shows at a time with large Back/Next buttons; the arrow, Page Up/Down, Home and End keys also work. Icons are inline SVG symbols, not images or emoji: on page 12 each panel carries a subject icon and every example sits beside its own icon rather than a number, so the lists do not read as ordered steps.

All 16 slides share the available height between the header and navigation controls. If a slide needs more space, Back and Next move through its numbered screens before changing slides. The contents and slide picker still use the original slide numbers. A single item can grow beyond the frame at high zoom to keep it readable. The presentation is set in Carlito, the metric-compatible match for the deck's Calibri, self-hosted in `assets/fonts/` with its SIL Open Font Licence. That typography is scoped to the presentation; the navigation and film keep the system sans-serif. On phones the cards and diagrams reflow at 20px body text instead of shrinking a whole page.

The access form opens slide 1 directly. The four navigation buttons remain available across the presentation, both films and the AI quiz. Selecting Presentation returns to the last slide viewed in the open page. Slide 2 links to each part. The slide counter opens a list of all 16 headings.

The address hash records the current section or slide. For example, `#slide-4` opens page 4, `#film` opens the phone film, `#qr` opens the QR code film and `#quiz` opens the video quiz. Older project, welcome, tutorial and menu bookmarks open the presentation. A direct link to an existing section still takes visitors to that section after code entry. Page 8 links to the phone film, page 11 to the QR film and page 12 to the AI video quiz. The closing page links to both films.

The film's wording follows the presentation: the choice is *say yes* versus *say no, hang up and check*; the warning signs name the three responses (silence with silence, question with question, yes with no); and the closing advice is *Stop, check, report, ask*. The site's colours (teal, orange, yellow, purple, green and the pale card tints) are sampled from the slides, and every screen shares the title slide's teal canvas with its soft shapes. The slide diagrams (the device ring with spokes, the public/private iceberg, the routes bracketing into the scammer, the photo leader lines, the branching call and the arrows between the four steps) are drawn with CSS and one inline SVG; on narrow screens the cards stack and the connecting lines are dropped.

## Can you spot AI?

The quiz opens at `#quiz` with a short guide. Each round shows three eight-second clips. **Play all** plays A, B and C once in order, then waits for the viewer to move on. Viewers can stop the sequence, replay individual clips, tick any number of clips, including none, and revisit earlier rounds before seeing the result. Each tick earns one point because all nine clips were made with AI. After the last round, the quiz reveals all nine clips together, followed by the scores and an example of a fake request for money. The lesson links to the AI-powered scams section on slide 12.

The original clips stay in the ignored `assets/AIVideos/` folder. The selected clips and their matching posters live in `assets/quiz/`. The table lists the local picker codes in viewing order.

| Round | A | B | C |
| --- | --- | --- | --- |
| Man | M3 | M4 | M1 |
| Woman | W5 | W2 | W1 |
| Animals | A1 | A3 | A6 |

To replace a clip, keep the slot name (for example, `man-a.mp4` and `man-a.jpg`). Use H.264 at the original frame size and rate with CRF 20, AAC audio copied from the original and `+faststart`. The offline build embeds the posters and places the MP4s beside the HTML.

## QR code film

The *QR code film* button opens `#qr`. It follows the phone film's format but is built from three separate videos in `assets/QRScamAssets/` rather than one video with a branch point: `QRFraudPart1.m4v` (about 54 seconds) is the lead-in, and `QR Fraud Answer 1.m4v` and `QR Fraud Answer 2.m4v` (about 14 and 17 seconds) are the alternative endings. The filenames, spaces included, are referenced in `qr.js` and `scripts/site.py`; if you replace a video, keep its name or update both.

**The story.** A man replaces the QR code on a car park payment sign, and on a pub menu, with his own stickers. A driver scans the car park one and reaches a convincing payment page at `townpark-pay.example`, while the sign prints `townpark.example`. The lead-in stops on a frame with the A and B wording and "What would you do?" already in the picture.

**The choice.** When the lead-in ends, the site's own two buttons appear: *Enter your details and continue* plays the scammed ending, and *Check the website address first* plays the check-first ending. On wide screens they dock beneath the wording in the video without covering it; on screens up to 900px wide they sit below the picture. The endings start straight on the action and carry no option text of their own.

**After an ending** the viewer sees the outcome, then a *What to remember* page: pause, check the address, verify with the business. It includes the point that a real company may use a separate payment provider with a different address, so an unfamiliar address is a reason to verify rather than proof of fraud, and links to the presentation's QR code page (`#slide-11`). Replay options let the viewer watch the other ending, start again or return to the presentation. TownPark and the `.example` addresses are fictional, and a notice under the player says so.

**Behaviour.** `qr.js` loads only when the film is chosen, so opening the presentation never starts a video download. Once the lead-in can play through, the two endings are fetched one at a time at low priority, and a finished download is used directly; an unfinished one never delays the chosen ending. Offline (`file:`) copies skip the background fetch and play the adjacent files. Leaving any film pauses its video. There are no portrait-cropped versions of these videos, so phones show the 16:9 picture at full width with the controls and choices beneath.

**Video encoding.** The three videos are web-optimised H.264 at 1280×720 and 24 fps, about 13 MB in total (the supplied originals were 62 MB at 5 to 7 Mbps). The audio was copied untouched, the unused embedded cover image was dropped, the file index sits at the front so playback starts before the download finishes, and keyframes fall every two seconds so scrubbing is instant. Frame counts and durations match the originals exactly. To prepare a replacement, use:

```sh
ffmpeg -i IN.m4v -map 0:v:0 -map 0:a:0 -c:v libx264 -preset slow -crf 23 -profile:v high -level 4.0 -pix_fmt yuv420p -g 48 -keyint_min 24 -c:a copy -movflags +faststart OUT.m4v
```

## Netlify Drop

Run `make build`, then drag the **dist folder** into Netlify Drop. It contains `index.html`, the stylesheet, the six scripts (`access.js`, `world.js`, `presentation.js`, `app.js`, `qr.js`, `quiz.js`), the sealed `speaker.enc.json`, the presentation fonts in `assets/fonts/` with their licence, posters, bookmark icons, Netlify response headers, the phone films and their portrait versions, three QR videos and nine quiz clips. The source `.pptx` and `private/speaker.json` are not published. There is no server to deploy and no build command needed on Netlify. The package is approximately 219 MiB.

Only an explicit list of public files is copied. Source scripts, tests, local memory and other hidden files are excluded. A missing required asset fails the build before replacing an existing dist folder. Rebuilding replaces generated dist contents, so edit the source files rather than dist.

## GitHub and automatic Netlify deploys

Source repository: [glassmagic/checkthecaller](https://github.com/glassmagic/checkthecaller). The remote is `https://github.com/glassmagic/checkthecaller.git`.

Production: [staysaferonline.co.uk](https://staysaferonline.co.uk), also served at [checkthecaller.netlify.app](https://checkthecaller.netlify.app). Manage the site in the [Netlify dashboard](https://app.netlify.com/projects/checkthecaller). It belongs to the same Netlify team as Playgraze (`adampowell-is`), with site ID `bbc760d7-a824-4ee4-9035-3de1f74e4ac3`.

Changes are committed directly to `main` (no feature branches or pull requests since October 2026): make the change, run the checks, commit and push, and the push triggers the Netlify production build. The initial import seeded the empty repository's `main` branch.

Netlify is connected directly to GitHub, so no GitHub Actions deployment workflow or deployment token in the repository is needed. Settings are stored in Netlify, as they are for Playgraze:

PR previews use `https://deploy-preview-<PR number>--checkthecaller.netlify.app`. Netlify is configured to add their status and URL to the GitHub PR. The primary custom domain is `staysaferonline.co.uk`; the former domain `checkthecaller.co.uk` (and `www`) stays attached as an alias and `_redirects` sends it there with a 301. DNS for both is managed at Fasthosts.

Repository events are delivered through the Netlify GitHub App, which must have access to `checkthecaller`. There is no repository-level Netlify webhook; the old legacy webhook prevented builds and was removed when the repository was re-linked. Native GitHub App notifications report build status, checks and preview links. No Actions deployment workflow is needed.

| Setting | Value |
| --- | --- |
| Production branch | `main` |
| Build command | `make build` |
| Publish directory | `dist` |
| Base directory | Empty (repository root) |
| Deploy Previews | Enabled for pull requests |

Playgraze publishes its repository root without a build command. This site publishes `dist` because it packages videos and must exclude local scripts, tests and private runtime files. The local Netlify CLI connection is in ignored `.netlify/state.json`. Existing Make commands and Netlify Drop remain available.

Both videos are tracked directly in Git, and `dist` is ignored. Each video is below GitHub's 100 MiB per-file limit, although GitHub warns for files over 50 MiB. See [GitHub's large-file guidance](https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github) before replacing them with larger files.

## Story behaviour

- Both films open with a brief introduction and a Start film button. Playback begins only when the viewer chooses it.
- The shared introduction uses the right-ending film, with the matching portrait version on upright phones.
- Playback pauses at the 30-second boundary and displays two equally styled choices, with no time limit.
- “Follow the caller’s instructions” plays `ScamProtection_Wrong.m4v` from 30 seconds.
- “End the call and check independently” plays `ScamProtection_Right.m4v` from 30 seconds.
- When an ending finishes, the viewer can watch the other ending from 30 seconds or restart the entire story.
- Choices and conclusions appear over the film, within the same player area. Endings use six short pages (outcome, three warning signs, safe next steps, and replay choices), with Back/Next controls instead of an internal scrollbar. The outcome offers shortcuts to the warning signs or replay choices. Its navigation strip is invisible; advice pages show Back/Next without changing the reserved player height. The player reserves the largest explanation’s space from the start, including at enlarged text sizes. Transitions never scroll the page, and normal page scrolling is not trapped when the pointer is over the video.
- The playback position control cannot skip past the introduction’s decision or rewind an ending into the shared opening. Pause, sound controls, loading feedback and retry are provided.

The boundary uses video-frame callbacks, media events and a short fallback timer, and clamps the playhead to 30 seconds. Browsers schedule callbacks rather than guarantee frame-exact editing; a suspended or busy browser may briefly run past the boundary before it is clamped. The choice overlay hides playback while the choice is pending.

## Mobile framing and loading

Portrait phones up to 650 CSS pixels wide use dedicated 576 × 1024, 24 fps MP4s (about 11–12 MB each). Desktop and landscape use the original films. Rotating preserves the current time, chosen ending and paused state. Choices, short result pages and commentary are arranged for a narrow screen, with large buttons and ordinary page scrolling. The title and bookmark/home-screen icons use **Check the Caller**.

The mobile crops are baked into the videos, so they change at the original shot-cut frames without depending on JavaScript callbacks. Most shots hold a fixed crop width with gentle horizontal movement when necessary. Wider views retain the phone, card and face when those cannot all fit a tight portrait crop; a dim blurred surround fills the remaining space. Camera zooms already present in the originals remain.

`media/portrait-framing.json` records zero-based frames, exclusive shot ends and crop poses. After changing the plan, install FFmpeg/ffprobe and use the optional uv `media` group to regenerate and verify:

```sh
uv run --locked --group media scripts/render_portrait.py --proof-dir /tmp/checkthecaller-portrait-proof
uv run --locked --group media scripts/verify_portrait.py
```

Inspect the proof sheets, particularly every cut and the phone/card actions. Commit the two derived MP4s, portrait poster, framing plan, manifest and verification report together. The manifest records source/output hashes; verification checks encoded cut-boundary frames and unchanged AAC audio packets. These tools run offline and are **not** part of `make build`; deployment uses uv and Make without installing the optional media group.

Once the active film reports that it can play through, the other ending downloads in the background at low priority. A completed download is reused directly when selected. An unfinished or failed download never blocks the choice: the normal media loader takes over. Rotation cancels obsolete background requests. The Netlify Content Security Policy permits only same-origin downloads and local media blobs for this feature. Browsers may defer loading on constrained connections, so background preparation reduces rather than guarantees the absence of buffering.

## Accessibility and editing

### Guided commentary replay

After either ending, **Watch with commentary** replays the unsafe version from zero. Six on-screen explanations pause the video. On phones they use shorter wording and wait for **Continue film**, giving unlimited reading time. On desktop they resume after 12 seconds. **Keep paused** gives unlimited reading time; **Continue film** resumes immediately. Switching to another tab during a commentary pause holds it until the viewer chooses to continue. **Exit commentary** starts the normal interactive story again. The replay reuses the unsafe film for the current orientation; no voice services or runtime libraries are needed.

The replay passes through the original 30-second choice automatically. Completing it shows the unsafe outcome and the usual replay options. Rewinding lets the viewer see the explanations again; seeking forward stops at the first unseen warning. Error retries preserve the guided replay and already-seen warnings. The notes and their controls stay over the film without scrolling the page.

The cue positions in `COMMENTARY_CUES` in `app.js` were aligned using a local speech transcription of the supplied unsafe video:

| Video time | Commentary |
| --- | --- |
| 11.50 seconds | An unexpected caller claiming to be from the bank’s fraud team |
| 16.90 seconds | A claim that money is at risk, creating fear and urgency |
| 42.80 seconds | Asking for the full card number as a supposed security check |
| 51.90 seconds | Asking her to read out a one-time text code |
| 58.35 seconds | Dismissing the text’s “do not share” warning |
| 64.90 seconds | Claiming the money will be moved to a “safe account” |

These are media timestamps; commentary pauses add to the total viewing time. Adjust the cue times if the source video changes. Advice is based on [Take Five’s impersonation guidance](https://www.takefive-stopfraud.org.uk/protect-yourself/impersonation-fraud/) and [its guidance on protecting information and one-time codes](https://www.takefive-stopfraud.org.uk/protect-yourself/).

### Page accessibility

The page uses large controls, high contrast, visible keyboard focus, a skip link, screen-reader announcements, no time-limited choices and responsive layouts. It respects reduced motion and browser text sizing. The supplied videos do not include subtitle tracks; captions have not been fabricated. For a captioned release, add checked WebVTT files and switch the matching `<track>` when changing videos.

Edit `index.html` for page and choice wording, `styles.css` for appearance and `app.js` for outcome wording and the `CHOICE_TIME` constant. Keep the original video filenames unless you also update their references in the HTML, JavaScript and the `PUBLIC_FILES` list in `scripts/site.py`.

## Checks

`make test` covers the film player, the access code and section routing (including decryption and on-demand script loading), presentation navigation, and packaging. The regression checks use Node.js’s built-in test runner and Python’s standard library through uv:

```sh
make test
uv run --locked tests/preview_integration.py  # Localhost checks; stops all project previews
```

The player tests simulate media events; they do not replace testing actual playback in your target browsers. Before sharing widely, watch each path with sound on the devices your viewers use.

Deployed automatically from `main` via the Netlify GitHub App.
