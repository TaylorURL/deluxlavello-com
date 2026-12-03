<img src="public/og-card.png" width="520" alt="Delux Financial Solutions">

# Delux Financial Solutions

Website for a credit education practice in Houston, Texas, in English and Spanish.

[deluxlavello.com](https://deluxlavello.com)

Explains the services and the process, then sends people to book a free first consultation. React, prerendered per route.

## How the Spanish works

Pages are written once, in English. `src/constants/translations/es.json` maps each English string to its Spanish, and `src/utils/translations/TranslationUtility.js` walks the text nodes plus the `aria-label`, `alt` and `title` attributes and swaps them in place. There's no translation markup in the components, and a phrase used on several pages is translated once.

The catch is that React keeps writing to the nodes it owns. Each node remembers the English it was given and what's currently shown. If it holds neither, React rewrote it, and that text is the new English. A `MutationObserver` batches changes into one pass per microtask, and a pass with nothing to change writes nothing, which is what keeps it from looping.

I'd rather pay for a pass over the text on each change than thread a translation hook through every view.

Language and theme (light, dark, slate, system) are saved in `localStorage` and applied by a head script before first paint. `PreferencesContext` starts from the served defaults so hydration matches, then picks up the saved values.

## When a release moves a page

Each page is its own file, named with a hash of what's in it. A release writes a new set of names and drops the old ones, so a tab left open across a release asks for a file that is no longer there. `src/services/routes/LazyRouteService.js` asks again with a `retry` parameter on the address, because the browser keeps the failed import under the original address and a plain second call never reaches the network. Same trick the images use.

If the file is genuinely gone, the document loads again, once per visit. The allowance comes back as soon as any page arrives, so a page that is missing for good never turns into a refresh loop.

`RouteBoundary` is there for the reader neither of those helped. It sits above the loading boundary, so the header and footer stay up and the page area gets a reload button and a link home.

## Adding a page

1. A view in `src/views/<domain>/<Name>View.jsx`.
2. A line in `src/constants/routes/RouteConstants.js`.
3. Its title and description in `src/constants/seo/MetaConstants.js`.
4. Its Spanish in `src/constants/translations/es.json`. `npm run i18n` builds the site and lists every visible string that still has none.

`scripts/prerender.js` writes each route to its own document, with its meta, structured data and the Spanish strings that page uses.

## Running it

```bash
npm install
npm run dev
npm run build
npm test        # builds, loads each page into jsdom, mounts the app and checks what a reader sees
```

Node 22, nothing to configure. `npm run i18n` needs Python 3.

A failed image gets one more try a moment later. That rule sits in the head script rather than the bundle, because the first images load before the bundle exists.

React 19, React Router 7, Vite 7, Tailwind CSS 3, on Vercel. Proprietary, see [LICENSE.md](LICENSE.md).

Built and maintained by [TaylorURL](https://www.taylorurl.com).
