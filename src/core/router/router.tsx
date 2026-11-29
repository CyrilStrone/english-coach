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
  notFoundComponent: () => <Navigate to='/library' />,
});

const IndexRoute = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  path: '/',
  beforeLoad: () => {
    throw redirect({ to: '/library' });
  },
});

export const PageRouteLibrary = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  component: lazyRouteComponent(() => import('@local/pages/library'), 'PageLibrary'),
  path: '/library',
});

export const PageRoutePack = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  component: lazyRouteComponent(() => import('@local/pages/library'), 'PagePack'),
  path: '/library/$packId',
});

export const PageRoutePackTheory = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  component: lazyRouteComponent(() => import('@local/pages/library'), 'PagePackTheory'),
  path: '/library/$packId/theory/$sectionId',
});

export const PageRoutePackTest = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  component: lazyRouteComponent(() => import('@local/pages/library'), 'PagePackTest'),
  path: '/library/$packId/tests/$testSetId',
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

const LegacyTestsRoute = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  path: '/tests',
  beforeLoad: () => {
    throw redirect({ to: '/library' });
  },
});

const LegacyTestRoute = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  path: '/tests/$testId',
  beforeLoad: () => {
    throw redirect({ to: '/library' });
  },
});

const LegacyPracticeRoute = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  path: '/practice',
  beforeLoad: () => {
    throw redirect({ to: '/library' });
  },
});

const LegacyPracticeTestRoute = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  path: '/practice/$testId',
  beforeLoad: () => {
    throw redirect({ to: '/library' });
  },
});

const LegacyCardsRoute = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  path: '/cards',
  beforeLoad: () => {
    throw redirect({ to: '/library' });
  },
});

const LegacyTheoryRoute = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  path: '/theory',
  beforeLoad: () => {
    throw redirect({ to: '/library' });
  },
});

const LegacyTheoryTopicRoute = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  path: '/theory/$topicId',
  beforeLoad: () => {
    throw redirect({ to: '/library' });
  },
});

const LegacyCatalogRoute = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  path: '/catalog',
  beforeLoad: () => {
    throw redirect({ to: '/library' });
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
  PageRouteLibrary,
  PageRoutePack,
  PageRoutePackTheory,
  PageRoutePackTest,
  PageRouteProgress,
  PageRouteSettings,
  LegacyTestsRoute,
  LegacyTestRoute,
  LegacyPracticeRoute,
  LegacyPracticeTestRoute,
  LegacyCardsRoute,
  LegacyTheoryRoute,
  LegacyTheoryTopicRoute,
  LegacyCatalogRoute,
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
