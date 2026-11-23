import { Toaster } from '@local/components/ui/sonner';
import { ProviderLanguage } from '@local/contexts/context-language';
import { ProviderPWA } from '@local/contexts/context-pwa';
import { ProviderTheme } from '@local/contexts/context-theme';
import { ProviderStorage } from '@local/features/storage/storage.provider';
import { LayoutErrorBoundary } from '@local/layouts/layout-error';
import { LayoutRouter } from '@local/layouts/layout-router';

function App() {
  return (
    <ProviderLanguage>
      <LayoutErrorBoundary>
        <ProviderPWA>
          <ProviderTheme>
            <ProviderStorage>
              <LayoutRouter />
              <Toaster />
            </ProviderStorage>
          </ProviderTheme>
        </ProviderPWA>
      </LayoutErrorBoundary>
    </ProviderLanguage>
  );
}

export default App;
