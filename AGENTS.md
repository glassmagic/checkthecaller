# Check the Caller

This is the static fraud-awareness site in `glassmagic/checkthecaller`, published as **Stay Safer Online** at `https://staysaferonline.co.uk` and aimed at older viewers. It uses plain HTML, CSS and JavaScript plus the supplied videos. Its landing page is the World Window: an animated canvas globe (`world.js`) behind the shared-code entry form. After the code, a navigation bar offers four parts: an HTML presentation (*Staying Safer in an ever Changing Digital World*, 16 pages), the *Check the Caller* phone scam film, a QR code scam film and the *Can you spot AI?* video quiz. Keep the large text, clear controls, 30-second choice, both endings and optional commentary replay. Keep explanations over the film and avoid automatic page scrolling.

## World Window and navigation

- The landing page (`#access-page`) is the World Window: a brand bar (`#i-world` mark and `staysaferonline.co.uk`), the “Stay Safer Online” heading, the code form and the canvas globe `#world-canvas` drawn by `world.js`. `world.js` loads eagerly (`<script src="world.js" defer>`) unlike the section players, because the globe is the first screen. It draws from static coastline polygons and gradients with no images, libraries or network requests, responds to mouse movement, honours `prefers-reduced-motion`, and stops while hidden. Keep it dependency-free.
- Once the code is accepted, the same canvas is moved into slide 1's `#cover-world`, so the globe carries into the presentation. `access.js` hides `#access-page`, shows the header `#site-header`, and opens the presentation at slide 1 — or at the hash target if a valid one is present.
- The brand is **Stay Safer Online** in the page title, `application-name`, `apple-mobile-web-app-title`, `og:site_name` and the header; the phone film is still titled *Check the Caller*. Keep the page title, bookmark icons and home-screen title consistent. Existing saved bookmarks may retain an earlier name.
- The header nav has four buttons (`open-presentation`, `open-film`, `open-qr`, `open-quiz`), always available once unlocked, with `aria-current="page"` on the active one. There is no menu page and no `#menu` hash: old menu, welcome, tutorial and project bookmarks open the presentation.
- The address hash is the single source of truth: `#slide-N` (1–16), `#film`, `#qr`, `#quiz`. `sectionFor()` and `route()` in `access.js` map anything else to the last slide viewed. A section's script (`app.js`, `qr.js`, `quiz.js`, `presentation.js`) loads only when first chosen, so opening the landing page or presentation must never start a video download; `world.js` is the only script loaded with the page.
- Leaving a section (`reveal()` in `access.js`) pauses every hidden `<video>`, because a hidden video keeps playing sound. Keep that for every film and the quiz.
- On the landing page only the entry form is visible and everything else is hidden; entry checks the code against `access-verifier.json` (see “uv and the access page”).

## Domain change (19 December 2026)

The live site moved from `checkthecaller.co.uk` to **`https://staysaferonline.co.uk`**. Use the new domain in anything you write, check or report (deploy verification, links, copy, docs). The old domain still works but only as a 301 redirect via `_redirects`; do not treat it as the production address or remove the redirect. The Netlify project name, its `checkthecaller.netlify.app` subdomain, the site ID, the GitHub repository and the film's title *Check the Caller* are unchanged. Netlify's project switcher now labels this project `staysaferonline.co.uk`; it is still the same site.

## GitHub workflow

- Since October 2026 the workflow is direct commits to `main`: make the change, run the checks, commit and push to `main`. Do not open feature branches or pull requests going forward.
- The empty repository was bootstrapped with the finished site on `main`.
- Keep the repository public as configured. Do not change its visibility without an explicit request.
- If a pull request from the earlier workflow is still open, ask the user how to finish it rather than merging or closing it unasked.

### Routine change process

Adapted from Playgraze's `AGENTS.md` process to this site's build and player checks.

1. Read this file and check `git status` and the current branch before editing; work on `main`. Preserve unrelated user changes.
2. Make the requested change and run the relevant checks below. Keep small copy or documentation changes lean: inspect all affected occurrences and the diff, without unrelated refactors or new test infrastructure.
3. Commit and push directly to `main`. Describe what changed and the checks actually performed in the report to the user.
4. Verify the production deploy is ready for the pushed `main` commit and that the affected public files are served. Use commit IDs to track deployment; this site does not use Playgraze's game-specific PR/version-number convention.

## Netlify deployment

- This project uses Netlify's native GitHub integration, like Playgraze. Pushes to `main` trigger production builds; a pull request (now rare) receives a Deploy Preview. GitHub Actions is not needed to deploy.
- Netlify project: `checkthecaller`, team `adampowell-is`, site ID `bbc760d7-a824-4ee4-9035-3de1f74e4ac3`. Netlify URL: `https://checkthecaller.netlify.app`; primary custom domain: `https://staysaferonline.co.uk` (moved from `checkthecaller.co.uk` on 19 December 2026). `checkthecaller.co.uk` and its `www` remain Netlify domain aliases so the certificate covers them, and `_redirects` sends them to the new domain with a 301; keep both until old printed links no longer matter. PR previews: `https://deploy-preview-<PR number>--checkthecaller.netlify.app`.
- Build settings live in Netlify: production branch `main`, build command `make build`, publish directory `dist`, no base directory.
- Keep that single source of build configuration; do not add a redundant `netlify.toml` or GitHub Actions deployment workflow.
- Never publish the repository root. `scripts/site.py` copies only approved public files into `dist`.
- Keep `.netlify/`, generated `dist/`, `.preview-servers/`, `.mcp_memory/`, environment files and Python caches out of Git.
- The local Netlify link is stored in ignored `.netlify/state.json`. Read the site ID there; never copy Playgraze's ID or modify its deployment.
- Builds are triggered by the Netlify GitHub App (installation `139677806`), which must have access to `glassmagic/checkthecaller`. The repository has **no** repository-level webhook and must not get one: a leftover legacy `api.netlify.com/hooks/github` webhook was the original cause of merges not deploying (GitHub reported 204 OK deliveries while Netlify created no build). If a repo webhook to Netlify reappears, the link is wrong; re-link the repository through the Netlify UI rather than adding hooks.
- Deploy Preview URLs (not production) carry an injected Netlify toolbar: a `/.netlify/scripts/cdp` script that 404s and a 48px iframe framing `app.netlify.com`. The `_headers` CSP blocks both, so previews show a grey strip with a broken-image icon at the foot of the page. Our own HTML contains no Netlify markup and production has no injection, so this is preview-only cosmetic noise. Do not broaden the CSP to accommodate it; if it needs to go, turn off the Netlify Drawer in the project's Deploy Preview settings.
- Preserve Netlify hosting. Do not register or deploy this project with another hosting service unless the user asks.
- The original videos are currently under GitHub's regular Git per-file size limit and are tracked directly. Do not silently replace them, convert them to LFS pointers or include duplicate copies from `dist`.

### Deployment verification and troubleshooting

Use the authenticated Netlify CLI from this project. Inspect actual deploy records when a build does not appear (for a rare open PR, `gh pr view <number> --repo glassmagic/checkthecaller --json state,isDraft,statusCheckRollup` shows its preview checks):

```sh
netlify api listSiteDeploys --data '{"site_id":"bbc760d7-a824-4ee4-9035-3de1f74e4ac3","per_page":5}'
```

Compare `context`, `review_id`, `commit_ref`, `state` and `error_message` with the intended production commit. A successful webhook response alone does not prove that Netlify created a build. Do not trigger repeated production builds just to test documentation changes. For routine low-risk changes, hand over the change promptly; wait for a production build when deployment is the task or the change warrants it.

Setup status checked on 7 September 2026 (recheck before treating it as current):

- Automatic production deploys from `main` are confirmed working. After re-linking the repository in Netlify (which replaced the stale legacy webhook with the GitHub App event path), a push produced a Netlify build one second later with no manual trigger. Before the re-link, two merges produced no build at all and were deployed manually. The commit IDs that recorded this were rewritten away on 27 September 2026 and are deliberately not cited here.
- Manual fallback if a push does not build within a minute: `netlify api createSiteBuild --data '{"site_id":"bbc760d7-a824-4ee4-9035-3de1f74e4ac3"}'`. This builds on Netlify from the repository's `main`; nothing is uploaded from the local machine. Prefer it over `netlify deploy --build --prod`, which publishes the local working tree and uploads the ~170 MB `dist`.
- Do not diagnose a missing build as an untrusted-contributor problem without evidence: the sole team member is an Owner linked to GitHub `glassmagic`, and held builds would show `deploy_pending_review_reason` on `listSiteBuilds`. The failure mode seen here created no build record at all.
- Automatic PR Deploy Previews are confirmed working since the re-link: a pull request received a `deploy-preview` deploy within 30 seconds of its push, with no manual trigger.
- DNS for both domains is at Fasthosts (livedns nameservers), not Netlify DNS: an apex ALIAS record to `apex-loadbalancer.netlify.com` and a `www` CNAME to `checkthecaller.netlify.app.`. Do not move the nameservers or replace the ALIAS with fixed A records unasked.
- `https://staysaferonline.co.uk` passes HTTPS validation and returns HTTP 200; the old domain answers with a 301 to it. Do not disable certificate verification.
- No deployment setup work is outstanding. Do not re-verify or re-link unless a push fails to build.
- History was rewritten on 27 September 2026 to remove personal details and a superseded access code from every commit. Commit IDs from before that date no longer exist, so do not trust one quoted in an older note, issue or pull request. Netlify deploys predating the rewrite were deleted for the same reason, so there is nothing to roll back to.

## Work and checks

- `make help`, `make about`, `make run`, `make stop`, `make build`, `make local` and `make test` are the supported commands. `make run PORT=8080` selects another port.
- `make stop` shuts down project preview servers only. `tests/preview_integration.py` also stops all project previews; do not run it casually during unrelated changes.
- `make local` creates ignored `local/index.html` with embedded public resources and the shared-code verifier, plus sixteen adjacent videos (two phone endings, two portrait versions, three QR videos and nine quiz clips). Preserve deferred section startup and direct `file:` playback; never package the access code or the plain-text source in `private/`.
- Run `make test` for player/access/packaging changes. It uses Node's built-in test runner and `uv run --locked python -m unittest discover -s tests -p 'test_*.py'`.
- Run `make build` and `git diff --check` before delivery. Describe the checks actually performed; simulated media tests do not establish real-browser playback.
- Check the Netlify deploy record for real build errors, and verify the matching commit when reporting a deployment as ready. Do not treat a local build or successful Git push as proof of deployment.
- Commentary cue times refer to the original unsafe video. Update them only against the dialogue, not by guessing.

## Mobile video and interface

- Keep the Stay Safer Online page title, bookmark icons and home-screen title consistent; the phone film itself is still titled *Check the Caller*. Existing saved bookmarks may retain a name previously chosen by the viewer.
- Upright phones (max-width 650px) use the pre-rendered `assets/portrait-*.mp4` files; desktop and landscape retain the source `.m4v` files (phone film only: the QR film and the AI quiz have no portrait cuts). Preserve playback position, chosen branch, commentary state and pauses when switching orientation.
- Mobile reframing lives in `media/portrait-framing.json`: zero-based 24 fps frames, exclusive shot ends, poses `[frame, centre x, width]`. Prefer closer, steady framing with a fixed width within each shot. Pan only to follow action; widen only to retain separated phone/card/face details. Do not add arbitrary zoom pulses or interpolate across hard cuts.
- Generate derivatives offline with `uv run --locked --group media scripts/render_portrait.py --proof-dir /tmp/portrait-proof` (Pillow + FFmpeg/ffprobe), inspect the sheets, then run `uv run --locked --group media scripts/verify_portrait.py`. Commit the framing plan, manifest, verification report, portrait poster and both MP4s together. Preserve 2039 right / 2161 wrong frames at 24 fps, the 30-second branch point and original AAC packets. Keep these optional rendering dependencies out of Netlify builds.
- The outcome page has no “Your result” strip; navigation is invisible there while reserving its space. Result screens reserve their largest page before playback. Avoid nested scroll areas and automatic scrolling. Check choice, all result pages and all commentary pauses at 320×568 and a larger portrait viewport. Keep buttons readable and reachable without reducing text to fit.
- Compact commentary stays paused until Continue film; desktop retains the 12-second timer with Keep paused. Preserve the existing cue times and all six explanations.
- Background preloading begins on `canplaythrough`, fetches only the other ending for the current presentation, and uses the completed local blob on selection. Never wait for an unfinished background download before starting the selected film. Keep normal loading/Retry as fallback and cancel obsolete requests on rotation.
- `_headers` must permit `connect-src 'self'` and `media-src 'self' blob:` for preloading. Do not broaden these to external domains. Validate actual cached playback in the browser, as simulated media tests alone cannot verify decoding or response headers.

## Presentation, navigation and shared design

- The presentation in `index.html` (`#presentation`, pages `#slide-1` to `#slide-16`) is the HTML version of `Staying-Safer-in-a-Digital-World-updated.pptx`. Keep its wording, page order and page count matching the deck unless the user supplies a new deck. The `.pptx` is reference material only (project root, if present) and is never copied into `dist`.
- Approved adaptations to the updated deck: page 12 uses the neutral heading “Two types of topical scams to watch for”, tidied spelling and punctuation, and mint/teal and lavender/purple panels with matching badges and numbers. The other-scams strip is neutral grey. Page 16 uses lighter coloured text highlights and white advice links for contrast. Keep the initial page counter and navigation tests at sixteen pages. Page 1 is the cover, headed “Staying Safer in an ever Changing Digital World” and bylined with the date only. Page 2 carries no presenter introduction: it is the agenda alone, headed “Presented in six parts”, with six cards linking to slides 3, 7, 11, 13, 14 and 15. Part one (slides 3–6) is the digital footprint; part two (slides 7–10) covers calls, messages and blocking, with the practical blocking step on page 10; part three is the QR page (11) and the sophisticated-scams page (12); part four is the presenter's own Online Banking and Purchases page (13); part five is the presenter's own Email security and alias services page (14); part six is the presenter's own phone number security page (15); and page 16 closes with the three habits and advice links.
- Compare rendered PowerPoint slides when changing the presentation design. Desktop uses a 16:9 minimum canvas that grows with content; phones reflow the cards and diagrams with 20px body text. Never shrink or clip a whole slide to make it fit. The presentation's Calibri-compatible Carlito fonts are self-hosted in `assets/fonts/`, with their OFL licence, and included in the packaging allowlist. Keep this typography scoped to the presentation.
- `presentation.js` navigates pages and keeps every slide within the screen: the block list at the top of the file marks the items that can be split across numbered screens, so Back/Next move through a long slide's screens before changing slides while the slide picker and counter keep the original slide numbers. A single item may still grow past the frame at high zoom to stay readable; never shrink or clip a whole slide to fit.
- Every screen sits on one canvas: the teal ground and soft shapes are `body` and its pseudo-elements, with white cards on top. Controls placed directly on the canvas use the `.text-on-dark` / `.deck-nav` styles. The slide diagrams are CSS connectors and one inline SVG (see the page comments in `styles.css`); they are hidden below 650px, where cards stack.
- The site's palette is sampled from the slides and lives in `:root` in `styles.css` (teal `#0f7675`/`#05726d`, orange `#e4562e`, yellow `#f6b93c`, purple `#6a4d8f`, green `#2d9f5a`, charcoal text `#1e2c2c`, and the pale mint/peach/lavender/leaf/cream card tints). Reuse those tokens; do not reintroduce the earlier lime accent or serif headings.
- Icons are inline SVG `<symbol>`s at the top of `index.html`, used through `<use href="#i-name">`. Add to that sprite rather than adding image files or emoji; the supplied Click to Pay mark (`assets/click-to-pay.jpg`, listed in the packaging allowlist and sized by `.scam-example-icon img`) is the one image in a slide's icon set.
- The film's copy uses the presentation's language: the choice is *say yes* versus *say no, hang up and check*; warning signs cite the three responses; the advice page is *Stop, check, report, ask*; the closing line is *Be Enlightened, not Frightened*. Keep the film and the presentation saying the same thing when either changes.
- `tests/presentation.test.cjs` reads the page ids from `index.html` (sixteen slides); `tests/access.test.cjs` covers the landing page, navigation, routing and on-demand script loading. Run `make test` after touching any of `index.html`, `access.js`, `presentation.js`, `app.js` or `world.js`.

## QR code film

- `qr.js` is the QR code film's player; its markup is `#qr-experience` in `index.html`, and every element id in it starts `qr-` so it can never collide with the phone film's (`tests/player.test.cjs` requires unique ids). Keep `qr.js` separate from `app.js`: the two films share a look, not a state machine.
- The videos are `assets/QRScamAssets/QRFraudPart1.m4v` (lead-in), `QR Fraud Answer 1.m4v` (scammed) and `QR Fraud Answer 2.m4v` (check first). The names contain spaces and are written literally in `qr.js` and `scripts/site.py`; do not rename a file without changing both, and keep the `make local` bundle in step (it copies videos by file name and rewrites the paths in the embedded scripts).
- The lead-in ends on a frame that already carries the A and B wording, so the page's buttons must never cover it. The wording ends about 72% down the frame: on wide screens the buttons dock in the bottom fifth, and at 900px and below they sit beneath the picture. The endings carry no option text or buttons of their own; the buttons belong to the site.
- Keep the story's facts: the sign prints `townpark.example`, the fake page is `townpark-pay.example`, and the two stickers are on a car park sign and a pub menu. TownPark and `.example` are fictional, and the notice saying so must stay visible. The advice must keep the caveat that a legitimate company may use a separate payment provider, so a different address means verify, not proof of fraud. Final message: “Pause. Check the address. Verify with the business.”
- The result panel shares a grid cell with the picture (`.qr-stage`) so it grows with its content instead of spilling out; do not return it to absolute positioning. Reaching it must never scroll the page or add a nested scroll area.
- Leaving a film for the navigation bar or the film's menu button pauses its video (`reveal()` in `access.js`); see the World Window and navigation rules above.
- The QR videos are web-optimised (CRF 23 H.264, audio copied, `+faststart`, a keyframe every 48 frames; about 13 MB for all three against 62 MB as supplied). Prepare any replacement the same way: `ffmpeg -i IN.m4v -map 0:v:0 -map 0:a:0 -c:v libx264 -preset slow -crf 23 -profile:v high -level 4.0 -pix_fmt yuv420p -g 48 -keyint_min 24 -c:a copy -movflags +faststart OUT.m4v`. Keep the frame count and duration of each clip, because the player relies on the `ended` event and the lead-in's final frame carries the A and B wording. Do not commit an unoptimised export.
- There are no portrait renditions of the QR videos. If they are added, follow the phone film's rules above for framing and for switching on orientation.
- `tests/qr.test.cjs` covers the player; the routing and pause behaviour are in `tests/access.test.cjs`; `tests/test_site.py` covers the offline bundle's film and QR sections. Run `make test` after touching `qr.js`, the QR markup or `access.js`.

## AI video quiz

- `quiz.js` is the quiz player; its markup is `#quiz-experience` in `index.html`, and every element id inside starts `quiz-` (the `#quiz-clip` template included) so it can never collide with the films' ids. Keep `quiz.js` separate from `app.js` and `qr.js`: the parts share a look, not code.
- Three rounds, each with three clips A, B and C of about eight seconds: The man (On the hill), The woman (On the beach) and The animals (In the village). All nine clips were made with AI. The rounds and clip paths are declared in the `rounds` array at the top of `quiz.js`; keep the round names and titles in step with the markup.
- Files live in `assets/quiz/` as `<subject>-<letter>.mp4` with a matching `.jpg` poster (`man`, `woman`, `animals`; `a`, `b`, `c`). The supplied originals stay in the ignored `assets/AIVideos/` folder and are never published. Replacements use H.264 at the original frame size and rate, CRF 20, AAC audio copied from the original and `+faststart`. Keep each slot's file name; the posters are embedded in the offline build and the MP4s sit beside `index.html`. There are no portrait cuts: phones show the 16:9 clips at full width.
- The quiz opens with a short guide (`#quiz-intro`, no video players); the hash is `#quiz`. Each round shows its three clips with play buttons and an “X is AI” tick box. **Play all** plays A, B, C once in order and then waits; viewers can stop the sequence, replay any clip, tick any number of clips (including none) and go Back to earlier rounds without losing choices. **Next round** moves on; on the last round the button reads **See answers**.
- The reveal leads with the answer (“All nine videos were made with AI.”), shows all nine posters, the score (“You spotted X out of 9”, one point per ticked clip), a per-round breakdown, a lesson on AI video and phone impersonation that links to slide 12 (`quiz-open-presentation`), and a **Try again** button that clears the answers and restarts at round 1. There is no time limit. Leaving `#quiz` stops every quiz video (`stopAll()` on `hashchange`).
- `tests/quiz.test.cjs` covers the player; `tests/access.test.cjs` covers routing and pause behaviour; `tests/test_site.py` covers the offline bundle's quiz section. `scripts/site.py` lists the clips and posters in `PUBLIC_FILES` via `QUIZ_FILES`. Run `make test` after touching `quiz.js`, the quiz markup or `access.js`.

## uv and the access page

- Use uv for Python environments and dependencies. Commit `pyproject.toml`, `uv.lock` and `.python-version`; keep `.venv` ignored. Make commands use `uv run --locked`. Pillow belongs to the optional `media` group, never normal builds.
- `requirements.txt` bootstraps only the pinned uv executable through Netlify's Python dependency installer. Keep application dependencies in `pyproject.toml` / `uv.lock`. Preserve the remote `make build` / `dist` settings, and verify a real Netlify build after changing dependency management.
- `make access-code` (also `make private`) runs `scripts/access-code.cjs` to generate `access-verifier.json` with a fresh random salt, PBKDF2-SHA256 parameters and a hash of the normalised code. Keep `access.js` in sync. The hosted page fetches the verifier and the offline build embeds it. Neither version needs speaker information. Never commit the code, personal details or local `private/` files. Tests generate their own verifier with a throwaway code. The landing page is initially visible and everything else hidden; section scripts load only after their part is chosen (`world.js` is the only script loaded with the page).
- The gate is not authentication: the pages and video files remain public, and a short code can be guessed offline against the public verifier. Do not describe it as private or secure access. A stronger access requirement needs a separate hosting/authentication design.
- Keep the audience in mind: a visible, masked code field, readable error messages, large buttons and keyboard access. Do not use emoji in the interface. Use SVG or CSS shapes for play/pause icons.
- The safe-steps wording is “Wait five minutes before you call your bank.” Avoid “calling back”, which could imply returning the scammer's call.
