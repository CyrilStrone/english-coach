import '@local/core/i18n/index.ts';
import '@local/index.css';

import App from '@local/app';
import { ClassSw } from '@local/classes/class-sw';
import { env } from '@local/core/envs';
import { logger } from '@local/core/logger';

import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';

import React from 'react';
import ReactDOM from 'react-dom/client';

export const swService = new ClassSw();

try {
  swService.init({
    enabled: env.mode === 'prod',
  });
  swService.setCurrentVersion(env.version ?? null);
} catch (e) {
  logger.warn('SW init failed', e);
}

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Root element #root not found');

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
