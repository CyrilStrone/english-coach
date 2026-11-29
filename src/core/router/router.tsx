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

import {
  cardsSearchSchema,
  practiceSearchSchema,
  testsSearchSchema,
  validateILayoutRouteRootSearch,
} from './router.search';

export const LayoutRouteRoot = createRootRoute({
  component: LayoutApp,
  validateSearch: validateILayoutRouteRootSearch,
  errorComponent: LayoutErrorRouter,
  notFoundComponent: () => <Navigate to='/tests' />,
});

const IndexRoute = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  path: '/',
  beforeLoad: () => {
    throw redirect({ to: '/tests' });
  },
});

export const PageRouteTests = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  component: lazyRouteComponent(() => import('@local/pages/tests'), 'PageTests'),
  path: '/tests',
  validateSearch: testsSearchSchema,
});

export const PageRouteTest = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  component: lazyRouteComponent(() => import('@local/pages/tests'), 'PageTestRunner'),
  path: '/tests/$testId',
});

const LegacyPracticeRoute = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  path: '/practice',
  validateSearch: practiceSearchSchema,
  beforeLoad: ({ search }) => {
    throw redirect({ to: '/tests', search: { type: 'test', topic: search.topic } });
  },
});

const LegacyTestRoute = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  path: '/practice/$testId',
  beforeLoad: ({ params }) => {
    throw redirect({ to: '/tests/$testId', params: { testId: params.testId } });
  },
});

const LegacyCardsRoute = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  path: '/cards',
  validateSearch: cardsSearchSchema,
  beforeLoad: ({ search }) => {
    throw redirect({ to: '/tests', search: { type: 'cards', topic: search.topic } });
  },
});

export const PageRouteTheory = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  component: lazyRouteComponent(() => import('@local/pages/theory'), 'PageTheory'),
  path: '/theory',
});

export const PageRouteTheoryTopic = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  component: lazyRouteComponent(() => import('@local/pages/theory'), 'PageTheoryTopic'),
  path: '/theory/$topicId',
});

export const PageRouteProgress = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  component: lazyRouteComponent(() => import('@local/pages/progress'), 'PageProgress'),
  path: '/progress',
});

export const PageRouteAttempt = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  component: lazyRouteComponent(() => import('@local/pages/progress'), 'PageAttempt'),
  path: '/progress/attempts/$attemptId',
});

export const PageRouteCardSession = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  component: lazyRouteComponent(() => import('@local/pages/progress'), 'PageCardSession'),
  path: '/progress/cards/$sessionId',
});

export const PageRouteTheorySession = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  component: lazyRouteComponent(() => import('@local/pages/progress'), 'PageTheorySession'),
  path: '/progress/theory/$sessionId',
});

export const PageRouteSettings = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  component: lazyRouteComponent(() => import('@local/pages/ai'), 'PageSettings'),
  path: '/settings',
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
  PageRouteTests,
  PageRouteTest,
  LegacyPracticeRoute,
  LegacyTestRoute,
  LegacyCardsRoute,
  PageRouteTheory,
  PageRouteTheoryTopic,
  PageRouteProgress,
  PageRouteAttempt,
  PageRouteCardSession,
  PageRouteTheorySession,
  PageRouteSettings,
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
