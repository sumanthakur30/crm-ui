import { Injectable } from '@angular/core';
import {
  HttpEvent,
  HttpHandler,
  HttpInterceptor,
  HttpRequest,
} from '@angular/common/http';
import { Observable } from 'rxjs';
import { AuthSessionService } from './auth-session.service';
import { TenantService } from './tenant.service';

@Injectable()
export class TenantInterceptor implements HttpInterceptor {
  constructor(
    private readonly tenant: TenantService,
    private readonly auth: AuthSessionService
  ) {}

  intercept(req: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    if (req.url.includes('/api/v1/crm/public/')) {
      return next.handle(req);
    }
    if (!req.url.includes('/api/')) {
      return next.handle(req);
    }
    // Prefer CRM tenant; fall back to auth shopId so Client 360 deep links keep scope after login.
    const shop = (this.auth.getShopId() || this.tenant.shopId || '').trim();
    let tenantId = (this.tenant.tenantId || '').trim();
    if (shop && (!tenantId || tenantId === 'CRM-DEMO-01') && shop !== 'CRM-DEMO-01') {
      tenantId = shop;
      this.tenant.setTenantId(shop);
      this.tenant.setShopId(shop);
    }
    if (!tenantId && shop) {
      tenantId = shop;
    }
    if (!tenantId) {
      return next.handle(req);
    }
    const headers: Record<string, string> = { 'X-Tenant-Id': tenantId };
    if (shop) {
      headers['X-Shop-Id'] = shop;
    }
    return next.handle(req.clone({ setHeaders: headers }));
  }
}
