# NEXORA Terra, Space & Humanity 0.2.0

## Added research and prototypes
- `app/src/main/assets/space/index.html`: portals for open Earth-observation imagery, satellite missions, planets, galaxies, scientific origins and plural human worldviews.
- `app/src/main/assets/mission/index.html`: local public-good planning prototype with illustrative priority scoring and problem-specific response templates.
- `web/ninja-shobu/`: web distribution copy of the standalone Ninja Shobu game, manifest, offline service worker and icon.
- Android app continues to include the standalone `:ninjashobu` module.

## Space data
The observatory links to NASA Worldview, NASA Earth Observatory, Copernicus Browser, USGS EarthExplorer, NASA Earth/planetary mission catalogs, Webb image gallery, ESA Euclid, NASA Eyes, NASA ADS, NASA PDS and ESA PSA. This first version links to public data portals; it does not claim a live satellite feed or direct spacecraft control.

## Humanity and origins
The page separates the scientific account (cosmology, evolution, archaeology, genetics) from philosophical and religious traditions. No universal conclusion about a metaphysical purpose or post-mortem destiny is asserted. Unresolved questions remain explicitly labeled.

## Public benefit
The local planning prototype is not connected to government databases and does not make decisions about people. Its scoring is demonstrative only. A real deployment requires public governance, legal basis, LGPD controls, data minimization, accessibility, human oversight, appeals, independent audits and evaluation.

## Ninja Shobu global web distribution
- The web copy is adapted for browser/PWA use and keeps progress in browser localStorage.
- Service worker caches the self-contained game shell for later offline launches.
- No online accounts, chat, telemetry or multiplayer are introduced.
- Global hosting is prepared for GitHub Pages via `.github/workflows/deploy-ninja-shobu-pages.yml`.
- A public URL is not live until GitHub Pages is enabled for the repository and the deployment workflow succeeds.
- The native Android APK remains separately built from `ninjashobu/src/main/assets/index.html`.

## Limitations
No live API integrations, satellite image downloads, backend inference, public-sector integration or human-subject data processing are included in this milestone. The APK must pass CI build, archive, signature, checksum and emulator checks before being described as ready.

## Núcleo de Conhecimento
`app/src/main/assets/knowledge/index.html` adds an offline local search index with source links for astronomy, Earth observation, human origins, food security, water, health, education, algorithms, AI and public governance. It is a curated retrieval/search layer, not a generative model and not an exhaustive archive of AI training knowledge.

## Current mission notes (December 2026)
- NASA Worldview offers a large catalog of global satellite imagery layers; availability and latency vary by sensor and product.
- NASA's Terra science data collection ended on 1 December 2026; its historical archive remains useful.
- ESA's Euclid first major data release was announced on 12 November 2026, with observations covering more than one billion objects.
- Satellite-derived indicators must be validated against ground observations and socioeconomic context.

## GitHub Pages setup for global Ninja Shobu access
1. In repository Settings → Pages, select GitHub Actions as the build/deployment source.
2. Run the manual workflow `Publish Ninja Shobu web edition` from the active branch after review.
3. Verify the deployed game and PWA install/offline behavior on multiple browsers and devices.
4. Expected path when Pages is active: `https://josetdossantos.github.io/Nextory/ninja-shobu/`.
The public URL is not considered live until the deployment succeeds.

## Open data source registry
`app/src/main/assets/knowledge/sources.json` registers 15 candidate sources for Earth observation, Brazil, global development, food systems and AI governance. It records coverage, URL, access method, update cadence, licensing caveats and privacy notes. Registry inclusion is not a claim that every source has a stable API or unrestricted redistribution license; terms and metadata must be checked before ingestion.
