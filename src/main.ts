import { platformBrowserDynamic } from '@angular/platform-browser-dynamic';

import { AppModule } from './app/app.module';

platformBrowserDynamic()
  .bootstrapModule(AppModule)
  .then(() => {
    if ('serviceWorker' in navigator) {
      // Drop stale shells that may have cached HTTP 401 for SPA deep links like /accounts/4.
      navigator.serviceWorker
        .getRegistrations()
        .then((regs) => Promise.all(regs.map((r) => r.update())))
        .finally(() => {
          navigator.serviceWorker.register('/sw.js').catch(() => undefined);
        });
    }
  })
  .catch((err) => console.error(err));
