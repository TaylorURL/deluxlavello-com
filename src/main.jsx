import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from '@app/App.jsx';
import { landedRoutes } from '@app/services/routes/LandingRouteService.js';
import { canonicalPath } from '@app/utils/routes/PathUtility.js';
import { META } from '@constants/seo/MetaConstants.js';
import './styles/index.css';

const container = document.getElementById('root');
const tree = (routes) => (
  <StrictMode>
    <BrowserRouter>
      <App routes={routes} year={container.dataset.year} />
    </BrowserRouter>
  </StrictMode>
);

// Hydrate only when the prerendered stamp matches this address ('*' is the 404
// page); the dev server's shell has no stamp, so it renders from scratch.
const stamp = container.getAttribute('data-prerendered');
const path = window.location.pathname;
const agrees = stamp === '*' ? !META[canonicalPath(path)] : stamp === path;

if (agrees) {
  landedRoutes(path).then((routes) => hydrateRoot(container, tree(routes)));
} else {
  createRoot(container).render(tree());
}
