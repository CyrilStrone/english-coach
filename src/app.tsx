import { Toaster } from '@local/components/ui/sonner';
import { ProviderLanguage } from '@local/contexts/context-language';
import { ProviderPWA } from '@local/contexts/context-pwa';
import { ProviderRunActivity } from '@local/contexts/context-run-activity';
import { ProviderTheme } from '@local/contexts/context-theme';
import { ProviderPacks } from '@local/features/packs/packs.provider';
import { ProviderStorage } from '@local/features/storage/storage.provider';
import { ProviderSubject } from '@local/features/subjects/subject.provider';
import { ProviderSync } from '@local/features/sync/sync.provider';
import { SyncDialog } from '@local/features/sync/sync-dialog';
import { LayoutErrorBoundary } from '@local/layouts/layout-error';
import { LayoutRouter } from '@local/layouts/layout-router';

function App() {
  return (
    <ProviderLanguage>
      <LayoutErrorBoundary>
        <ProviderPWA>
          <ProviderTheme>
            <ProviderStorage>
              <ProviderPacks>
                <ProviderSubject>
                  <ProviderRunActivity>
                    <ProviderSync>
                      <LayoutRouter />
                      <SyncDialog />
                      <Toaster />
                    </ProviderSync>
                  </ProviderRunActivity>
                </ProviderSubject>
              </ProviderPacks>
            </ProviderStorage>
          </ProviderTheme>
        </ProviderPWA>
      </LayoutErrorBoundary>
    </ProviderLanguage>
  );
}

export default App;
