# Project

Site for a credit education practice in Houston, Texas, in English and Spanish. React, prerendered per route, deployed on Vercel.

## Commands

```bash
npm install
npm run dev
npm run lint && npm run format:check && npm run build
npm test        # builds, loads each page into jsdom, mounts the app and checks what a reader sees
npm run i18n    # builds, then lists every visible string with no Spanish (needs Python 3)
```

Node 22, nothing to configure.

## Spanish

- Write pages once, in English. `src/constants/translations/es.json` maps each English string to its Spanish. Add no translation markup to components; a phrase used on several pages is translated once.
- `src/services/translations/TranslationService.js` walks the text nodes plus the `aria-label`, `alt` and `title` attributes and swaps them in place. One pass per change costs less upkeep than a translation hook in every view.
- React keeps writing to the nodes it owns. Each node remembers its English and what is shown; a node holding neither was rewritten by React, and that text is the new English.
- A `MutationObserver` batches changes into one pass per microtask. Keep the rule that a pass with nothing to change writes nothing: it is what stops the loop.

## Preferences

Language and theme (light, dark, slate, system) are saved in `localStorage` and applied by the head script in `index.html` before first paint. `PreferencesContext` starts from the served defaults so hydration matches, then picks up the saved values.

## When a release moves a page

- Each page is its own hashed file, so a tab left open across a release asks for a file that is gone. `src/services/imports/ImportRetryService.js` asks again with a `retry` parameter on the address, because the browser caches the failed import under the original address and a plain second call never reaches the network.
- If the file is really gone, the document reloads, once per visit. The allowance comes back when any page arrives, so a page missing for good never becomes a refresh loop.
- The page a reader lands on is loaded before React adopts the served markup (`src/services/routes/LandingRouteService.js`). Adopting first lets any state change empty the page until its file arrives, and the footer jumps.
- `RouteBoundary` sits above the loading boundary: header and footer stay up, and the page area gets a reload button and a link home.

## Images

A failed image is asked for again with `?retry=1`, then, inside a `<picture>`, once more at its plain `<img src>`. Keep both in the head script, `src/components/layout/ErrorReportScript.html`, not the bundle: the first images load before the bundle exists.

## Adding a page

1. A view in `src/views/<domain>/<Name>View.jsx`.
2. A line in `src/constants/routes/RouteConstants.js`.
3. Its title and description in `src/constants/seo/MetaConstants.js`.
4. Its Spanish in `src/constants/translations/es.json`; `npm run i18n` lists what is missing.

`scripts/PrerenderService.js` writes each route to its own document, with its meta, structured data and the Spanish strings that page uses.
