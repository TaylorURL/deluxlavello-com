import { lazy } from 'react';
import { ROUTE_TABLE } from '@constants/routes/RouteConstants.js';
import LazyRouteService from '@app/services/routes/LazyRouteService.js';
import { canonicalPath } from '@app/utils/routes/PathUtility.js';

export const LAZY_ROUTES = ROUTE_TABLE.map(({ path, load }) => ({
  path,
  Component: lazy(LazyRouteService(load)),
}));

// The routes with the page at this address already loaded. React empties a served page that is
// still waiting for its file when anything above it changes, such as the year or a saved theme,
// so the file is fetched before the page is adopted.
export async function landedRoutes(pathname) {
  const here = canonicalPath(pathname);
  const landed =
    ROUTE_TABLE.find(({ path }) => path === here) ?? ROUTE_TABLE.find(({ path }) => path === '*');
  try {
    const { default: Component } = await LazyRouteService(landed.load)();
    return LAZY_ROUTES.map((route) =>
      route.path === landed.path ? { ...route, Component } : route,
    );
  } catch {
    // The lazy page fails the same way inside RouteBoundary, which tells the reader.
    return LAZY_ROUTES;
  }
}
