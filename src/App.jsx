import { Suspense, useEffect, useState } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import Footer from '@components/layout/Footer.jsx';
import Header from '@components/layout/Header.jsx';
import IconSprite from '@components/layout/IconSprite.jsx';
import SplitRail from '@taylorurl/split-rail';
import RouteBoundary from '@components/layout/RouteBoundary.jsx';
import ViewFrame from '@components/layout/ViewFrame.jsx';
import ThumbBar from '@components/layout/ThumbBar.jsx';
import UtilityBar from '@components/layout/UtilityBar.jsx';
import { PreferencesProvider } from '@context/preferences/PreferencesContext.jsx';
import usePreferences from '@hooks/preferences/usePreferences.js';
import { LAZY_ROUTES } from '@app/services/routes/LandingRouteService.js';
import useTranslation from '@hooks/translations/useTranslation.js';
import { firmYear } from '@app/utils/dates/YearUtility.js';

// Pages load on request. The server build passes every page resolved, and the browser passes the
// one it landed on, so the prerendered page is never replaced by an empty one.
export default function App({ routes = LAZY_ROUTES, year }) {
  return (
    <PreferencesProvider>
      <Site routes={routes} year={year} />
    </PreferencesProvider>
  );
}

function Site({ routes, year: servedYear }) {
  const { pathname } = useLocation();
  const { language } = usePreferences();
  useTranslation(language, pathname);

  // The year the document was built in, until the page is running and can ask
  // the clock. Both read the firm's own zone.
  const [year, setYear] = useState(servedYear ?? firmYear());
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setYear(firmYear());
  }, []);

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to Content
      </a>
      <IconSprite />
      <UtilityBar />
      <Header />
      <main id="main" tabIndex={-1} className="focus-visible:outline-none">
        <RouteBoundary at={pathname}>
          <Suspense fallback={null}>
            <Routes>
              {routes.map(({ path, Component }) => (
                <Route
                  key={path}
                  path={path}
                  element={
                    <ViewFrame>
                      <Component />
                    </ViewFrame>
                  }
                />
              ))}
            </Routes>
          </Suspense>
        </RouteBoundary>
      </main>
      <Footer year={year}>
        <SplitRail version={__BUILD_VERSION__} year={Number(year)} />
      </Footer>
      <ThumbBar />
    </>
  );
}
