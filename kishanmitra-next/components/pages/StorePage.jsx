'use client';
import { ShoppingBag } from 'lucide-react';
import { useApp, Action } from '../Provider';
import { Shell, Note } from '../ui/NeoUI';

/**
 * Store marketplace UI is disabled in KrishiMitra AI public navigation per project scope.
 * Source file is preserved without deleting component history.
 */
export function StorePage() {
  const { t } = useApp();
  return (
    <Shell section="store" badge="DISABLED">
      <div className="panel yellowbg stack">
        <div className="row">
          <ShoppingBag size={24} />
          <h2>{t('store')}</h2>
        </div>
        <Note tone="pinkbg">{t('storeDisabledNote')}</Note>
        <div>
          <Action to="detect" kind="dark">
            {t('detect')}
          </Action>
        </div>
      </div>
    </Shell>
  );
}
