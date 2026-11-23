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

import { cardsSearchSchema, practiceSearchSchema, validateILayoutRouteRootSearch } from './router.search';

export const LayoutRouteRoot = createRootRoute({
  component: LayoutApp,
  validateSearch: validateILayoutRouteRootSearch,
  errorComponent: LayoutErrorRouter,
  notFoundComponent: () => <Navigate to='/practice' />,
});

const IndexRoute = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  path: '/',
  beforeLoad: () => {
    throw redirect({ to: '/practice' });
  },
});

export const PageRoutePractice = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  component: lazyRouteComponent(() => import('@local/pages/practice'), 'PagePractice'),
  path: '/practice',
  validateSearch: practiceSearchSchema,
});

export const PageRouteTest = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  component: lazyRouteComponent(() => import('@local/pages/practice'), 'PageTestRunner'),
  path: '/practice/$testId',
});

export const PageRouteCards = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  component: lazyRouteComponent(() => import('@local/pages/cards'), 'PageCards'),
  path: '/cards',
  validateSearch: cardsSearchSchema,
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

export const PageRouteAi = createRoute({
  getParentRoute: () => LayoutRouteRoot,
  component: lazyRouteComponent(() => import('@local/pages/ai'), 'PageAi'),
  path: '/ai',
});

const routeTree = LayoutRouteRoot.addChildren({
  IndexRoute,
  PageRoutePractice,
  PageRouteTest,
  PageRouteCards,
  PageRouteTheory,
  PageRouteTheoryTopic,
  PageRouteProgress,
  PageRouteAttempt,
  PageRouteAi,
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
