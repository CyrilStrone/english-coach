import { env } from '@local/core/envs';
import { LayoutApp } from '@local/layouts/layout-app';
import { LayoutErrorRouter } from '@local/layouts/layout-error';

import {
  createRootRoute,
  createRoute,
  createRouter,
  lazyRouteComponent,
  Navigate,
  redirect,
} from '@tanstack/react-router';

export const LayoutRouteRoot = createRootRoute({
  component: LayoutApp,
  errorComponent: LayoutErrorRouter,
  notFoundComponent: () => <Navigate to='/subjects' />,
});

const IndexRoute = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  path: '/',
  beforeLoad: () => {
    throw redirect({ to: '/subjects' });
  },
});

export const PageRouteLibrary = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  component: lazyRouteComponent(() => import('@local/pages/library'), 'PageLibrary'),
  path: '/subjects',
});

export const PageRouteCatalog = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  component: lazyRouteComponent(() => import('@local/pages/library'), 'PageCatalog'),
  path: '/catalog',
});

export const PageRouteEntry = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  component: lazyRouteComponent(() => import('@local/pages/library'), 'PageEntry'),
  path: '/catalog/$entryId',
  validateSearch: (search: Record<string, unknown>) => {
    const type = typeof search.type === 'string' ? search.type : undefined;
    return type ? { type } : {};
  },
});

export const PageRouteTheoryEntry = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  component: lazyRouteComponent(() => import('@local/pages/library'), 'PageTheoryEntry'),
  path: '/theory/$entryId',
});

export const PageRouteTheoryList = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  path: '/theory',
  beforeLoad: () => {
    throw redirect({ to: '/catalog' });
  },
});

export const PageRoutePackTest = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  component: lazyRouteComponent(() => import('@local/pages/library'), 'PagePackTest'),
  path: '/catalog/$entryId/tests/$testSetId',
});

export const PageRoutePractice = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  component: lazyRouteComponent(() => import('@local/pages/practice'), 'PagePractice'),
  path: '/practice',
});

export const PageRoutePracticeSession = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  component: lazyRouteComponent(() => import('@local/pages/practice'), 'PagePracticeSession'),
  path: '/practice/$sessionId',
});

export const PageRouteProgress = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  component: lazyRouteComponent(() => import('@local/pages/progress'), 'PageProgress'),
  path: '/progress',
});

export const PageRouteSettings = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  component: lazyRouteComponent(() => import('@local/pages/ai'), 'PageSettings'),
  path: '/settings',
});

export const PageRouteTaskTypes = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  component: lazyRouteComponent(() => import('@local/pages/task-types'), 'PageTaskTypes'),
  path: '/task-types',
});

const LegacyLibraryRoute = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  path: '/library',
  beforeLoad: () => {
    throw redirect({ to: '/subjects' });
  },
});

const LegacyTestsRoute = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  path: '/tests',
  beforeLoad: () => {
    throw redirect({ to: '/subjects' });
  },
});

const LegacyTestRoute = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  path: '/tests/$testId',
  beforeLoad: () => {
    throw redirect({ to: '/subjects' });
  },
});

const LegacyCardsRoute = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  path: '/cards',
  beforeLoad: () => {
    throw redirect({ to: '/subjects' });
  },
});

const LegacyAttemptRoute = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  path: '/progress/attempts/$attemptId',
  beforeLoad: () => {
    throw redirect({ to: '/progress' });
  },
});

const LegacyCardSessionRoute = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  path: '/progress/cards/$sessionId',
  beforeLoad: () => {
    throw redirect({ to: '/progress' });
  },
});

const LegacyTheorySessionRoute = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  path: '/progress/theory/$sessionId',
  beforeLoad: () => {
    throw redirect({ to: '/progress' });
  },
});

const LegacyAiRoute = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  path: '/ai',
  beforeLoad: () => {
    throw redirect({ to: '/settings' });
  },
});

const routeTree = LayoutRouteRoot.addChildren({
  IndexRoute,
  LegacyLibraryRoute,
  PageRouteLibrary,
  PageRouteCatalog,
  PageRouteEntry,
  PageRouteTheoryList,
  PageRouteTheoryEntry,
  PageRoutePackTest,
  PageRoutePractice,
  PageRoutePracticeSession,
  PageRouteProgress,
  PageRouteSettings,
  PageRouteTaskTypes,
  LegacyTestsRoute,
  LegacyTestRoute,
  LegacyCardsRoute,
  LegacyAttemptRoute,
  LegacyCardSessionRoute,
  LegacyTheorySessionRoute,
  LegacyAiRoute,
});

export const router = createRouter({
  basepath: env.basePath,
  routeTree,
  defaultPreload: 'intent',
  defaultPreloadStaleTime: 0,
  defaultPendingComponent: () => (
    <div className='flex min-h-[50vh] items-center justify-center'>
      <div className='size-8 animate-spin rounded-full border-2 border-muted border-t-primary' />
    </div>
  ),
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
