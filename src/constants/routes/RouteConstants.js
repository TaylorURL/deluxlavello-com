// One table, two consumers: the client wraps each loader in lazy() so a page
// arrives on request, and the server build awaits them so the prerendered HTML
// holds the real page rather than a placeholder.
export const ROUTE_TABLE = [
  { path: '/', load: () => import('@views/home/HomeView.jsx') },
  { path: '/services/', load: () => import('@views/services/ServicesView.jsx') },
  {
    path: '/services/credit-building/',
    load: () => import('@views/services/CreditBuildingView.jsx'),
  },
  { path: '/services/credit-growth/', load: () => import('@views/services/CreditGrowthView.jsx') },
  {
    path: '/services/credit-building-and-growth/',
    load: () => import('@views/services/CreditBuildingAndGrowthView.jsx'),
  },
  {
    path: '/services/debt-lawsuit-response/',
    load: () => import('@views/services/DebtLawsuitResponseView.jsx'),
  },
  { path: '/how-it-works/', load: () => import('@views/companies/HowItWorksView.jsx') },
  { path: '/education/', load: () => import('@views/companies/EducationView.jsx') },
  { path: '/partners/', load: () => import('@views/companies/PartnersView.jsx') },
  { path: '/about/', load: () => import('@views/companies/AboutView.jsx') },
  { path: '/contact/', load: () => import('@views/companies/ContactView.jsx') },
  { path: '/privacy/', load: () => import('@views/legal/PrivacyView.jsx') },
  { path: '/terms/', load: () => import('@views/legal/TermsView.jsx') },
  { path: '/disclaimer/', load: () => import('@views/legal/DisclaimerView.jsx') },
  { path: '*', load: () => import('@views/errors/NotFoundView.jsx') },
];
