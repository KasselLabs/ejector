# Ejector — Project Instructions

## Stack notes (divergences from global defaults)

- **No Strapi backend, no monorepo, no Apollo.** Single Next.js 16 app.
  The app uses payment-backend (paid status, checkout, delivery and render
  jobs), the payment-frontend iframe, and admin.kassellabs.io GraphQL (newsletter).
- **Newsletter preferences.** Legacy `/unsubscribe?email=…` links prefill
  the form. On explicit submission, request a confirmation link with
  `requestNewsletterUnsubscribeLink`. The recipient completes the change on
  Kassel Labs using the credential from the email. Keep the English and
  Brazilian Portuguese prompts aligned.
- **Rendering defaults to the browser.** `@remotion/player` previews the
  animation, `@remotion/web-renderer` exports MP4, and gifenc exports GIF.
  The browser uploads the exact paid MP4 Blob directly to object storage for
  email delivery. Free GIFs and custom character source files stay local.
- **Opt-in server render for paid stock-character MP4s.** A browser capability
  or encode failure before delivery offers **Render on our server** with a
  disclosure about the text and color being sent. The browser sends a job UUID,
  paid tier, stock hex color from `CHARACTER_COLORS`, and the two text fields
  (300 characters each) to payment-backend's
  `POST /payment/ejector/:code/render-jobs`. Payment-backend validates the
  purchase and queues the private renderer. Delivery failures in the browser
  flow use **Retry delivery**.
- **Server job recovery.** After enqueue acknowledgement, the browser persists
  only the job UUID under `ejector-render-job:<payment code>`. While waiting for
  that response, retries in the same tab reuse the in-memory submission and
  UUID. Reloading checks a saved UUID by GET. Polling runs every two seconds
  for up to three minutes, including after the MP4 is ready if email is still
  pending. The verified download stays available if the email status check
  fails or times out. Retrying a confirmed failed render starts a fresh UUID.
  The `?testServerRender=1`
  query exposes the same consent action directly for paid, eligible stock
  selections.
- **Payment is a soft gate.** A client UUID (`ejector-payment-code` in
  localStorage) keys payments; `GET /payment/ejector/:code/paid` on
  payment-backend restores the 24h unlimited-download window.
  GIF = free + watermark; MP4 = $3 (720p watermark) / $5 (1080p clean).
- **Paid delivery depends on payment-backend.** Its
  `/payment/ejector/:code/deliveries` initialize, complete, status, and retry
  routes authorize the payment, derive the recipient from the payment row,
  coordinate the direct object-storage upload, and expose mail-provider
  acceptance. The browser retains only delivery UUID, tier, and filename in
  `ejector-pending-delivery`; it never stores the Blob, payment code, email, or
  public URL in that recovery record. On refresh, only server-confirmed
  uploaded or email-pending work resumes automatically. Retryable email-stage
  or transport failures expose **Retry delivery** and reuse that stored UUID
  without a Blob. If retry returns a fresh upload target, the Blob is no longer
  available: clear the record and tell the user to generate again; never mint a
  replacement UUID implicitly. `NEXT_PUBLIC_PAYMENT_API_URL` is the only public
  frontend setting needed for these routes; storage and mail credentials remain
  server-only. Status polling is 1 Hz for at most 90 seconds; payment-backend
  reserves 120 status reads/minute per IP and payment code (mutations remain
  30/minute).
- **Two sibling repos must deploy together with this app**: payment-backend
  (branch `feat/ejector-app`) and payment-frontend (branch `feat/ejector-app`).
  Neither has an ejector-specific branch on `main`.
- **Animation timing constants** in `src/lib/animationConstants.ts` and the
  helpers in `src/remotion/EjectorComposition.tsx` replicate the legacy
  canvas animation (`git show legacy-canvas:src/util/drawAnimation.js`).
  Do not change them without visual comparison against the legacy output.
  The `legacy-canvas` git tag is the ground truth for animation timing and
  pixel behavior — when in doubt about "what should this look like",
  check out that tag rather than guessing.
- **i18n**: en + pt-BR dictionaries in `src/locales/`, keys are English
  strings, `useT()` from `src/lib/i18n.tsx`.
- **SEO**: `src/app/robots.ts` (allows all crawlers, AI crawlers included)
  and `src/app/sitemap.ts` (homepage only — `/unsubscribe` is `noindex`).
  Favicons/apple-icon come from the App Router file conventions in
  `src/app/` — never re-add a manual `icons` entry to the metadata.
  JSON-LD (`WebApplication` + Kassel Labs `Organization`) is inlined as the
  first child of `<body>` in `src/app/layout.tsx`; its offer prices must stay
  in sync with the real tiers. `AboutSection.tsx` carries the indexable
  on-page copy. `next.config.ts` sets baseline security headers but
  **deliberately allows framing** (third parties iframe the creators).

## Loading behaviour (Core Web Vitals)

Everything heavy is deferred; keep it that way when touching these files:

- `PlayerPreview.tsx` loads the Remotion player through
  `next/dynamic(() => import("./RemotionPlayer"), { ssr: false })`, showing
  `/among-us-background-images/153.png` at the composition's 16:9 aspect as a
  poster while the chunk loads. `RemotionPlayer.tsx` owns the `PlayerRef`
  mute-sync. Deferring the player also defers the composition's own assets
  (`among-us-background.mp4`, `ejected.mp3`).
- The ambient `<audio>` is `preload="none"` and only attempts `play()` when
  `navigator.userActivation.hasBeenActive` — otherwise it waits for the first
  `pointerdown`, so `background.mp3` is never fetched before it can be heard.
- The Remotion preview autoplays and loops, but sound defaults to off for new
  visitors. Explicit sound choices persist in `ejector-sound-on`.
- The map/newsletter panel only docks to the left at 1300px and wider. Below
  that width it stays in normal flow above the 680px editor so the two panels
  never overlap.
- `CreatorGrid.tsx` ("use client", fed by the `MoreCreators` Server Component)
  ships the preview `<video>`s with `preload="none"` and the clip URL in
  `data-src`; one IntersectionObserver (`rootMargin: 200px`) attaches the
  source and starts the silent loop as cards approach the viewport. The links
  and labels must stay in the SSR HTML — that is what makes them crawlable.
- Images use `next/image` with intrinsic `width`/`height` (map thumbnails in
  `SubscribeForm.tsx`); only the hero candidate should ever get `priority`.
  React auto-preloads plain eager `<img>`s at high priority, which is why the
  38px map thumbnails used to be preloaded at full size.
- gtag/GTM `<Script>`s are `strategy="lazyOnload"`.

Caveat measured locally (`npm run build && npx next start`, Lighthouse mobile,
simulated throttling): the player deferral does not improve the *simulated*
LCP — it makes it worse (~2.9s → ~4.0s) because the chunk is discovered after
hydration, while the *observed* paint is unchanged (~70ms) and Speed Index
improves. Re-measure before assuming a change here helped.

## Local env: `.env.test` → `.env.local` seeding

Playwright's `webServer` (`playwright.config.ts`) runs `next dev`, which
reads `.env.local`, not `.env.test`. Locally (not in CI), the webServer
command runs `cp -n .env.test .env.local` before `npm run dev` — `-n`
("no-clobber") means it **only seeds `.env.local` if it doesn't already
exist**, so it never overwrites a developer's real local config.

The footgun: if `.env.test` changes (new stub var, new mock URL) after your
`.env.local` was first seeded, `cp -n` will **not** re-sync it — your local
`.env.local` silently drifts out of date. If `npm run e2e` behaves
unexpectedly locally (e.g. hitting a real backend instead of a mocked
stub, or a "missing env var" symptom that doesn't reproduce in CI), **delete
`.env.local` and let it reseed** before assuming the test itself is wrong.
CI has no such footgun: `ci.yml` unconditionally `cp`s `.env.test` over
`.env.local` every run.

## Testing & TDD

Same rules as star-wars-intro-creator-new: TDD (red/green/refactor), tests
beside source, `.dom.test.ts` for jsdom lib tests, MSW at the network layer
(never module-mock fetch), `page.route()` in E2E, 80%/80% coverage gate on
`src/lib/`.

Sanctioned module mocks (the only ones in this repo — everything
network-shaped stays MSW/`page.route()`):

- `@remotion/web-renderer` — WebCodecs-based MP4 rendering; WebCodecs isn't
  implemented in jsdom, so render-pipeline unit tests mock this module's
  API surface and verify real encoding manually in Chrome.
- `@remotion/player` — a browser-only video player component; component
  tests that render it mock it rather than exercising its internal canvas
  playback loop.
- `next/navigation`'s `useSearchParams` — mocked in component tests per the
  usual Next.js App Router testing pattern.

Canvas-leaf modules (`src/lib/render/captureFrame.ts`,
`src/lib/gifFrames.ts`, `src/lib/cropImage.ts`, `src/lib/characterColor.ts`)
are **not** module-mocked — jsdom + `vitest-canvas-mock` runs their real
control flow (loops, disposal-type branching, GIF frame timing math, pixel
substitution as a pure extracted helper) for real. The one thing that
genuinely cannot run anywhere but a real browser is `captureFrame.ts`'s use
of `OffscreenCanvas` + `VideoFrame` (WebCodecs types with no jsdom
implementation at all); it's excluded from the coverage gate in
`vitest.config.ts`, with a comment explaining why, rather than tested with a
mock that would just assert its own stub. `vitest-canvas-mock` always
returns zeroed `getImageData()` output, so pixel-accuracy in
`characterColor.ts`/`cropImage.ts`/`gifFrames.ts` is verified manually in
Chrome; the jsdom tests cover control flow and (for `characterColor.ts`'s
pixel-matching logic specifically) a pure function extracted so it can be
unit-tested against a plain `Uint8ClampedArray` without a canvas at all.

- `npm test` / `npm run test:watch` / `npm run test:coverage`
- `npm run e2e` / `npm run e2e:ui`
- `npm run lint && npm run typecheck` must pass before every commit.

## Node runtime security

Use Node.js 22.23.4 or a newer security patch within major 22 for
local builds (see `.nvmrc`). Exact runtime inputs address CVE-2026-111497;
keep the pins aligned and rebuild artifacts after runtime updates.
