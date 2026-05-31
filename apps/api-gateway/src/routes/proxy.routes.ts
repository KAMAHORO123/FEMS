import { Router } from 'express';
import { createProxyMiddleware, Options } from 'http-proxy-middleware';
import { AuthRequest, errorResponse, forwardUserHeaders, UserRole } from '@fems/shared';
import { serviceUrls } from '../config/services.js';
import {
  allAuthenticatedRoles,
  createRouteGuard,
  customerRoles,
  staffAndAdmin,
  technicianRoles,
} from '../middleware/auth.middleware.js';

function attachUserHeaders(proxyReq: import('http').ClientRequest, req: AuthRequest): void {
  const headers = forwardUserHeaders(req);
  for (const [key, value] of Object.entries(headers)) {
    proxyReq.setHeader(key, value);
  }
}

function prefixPath(basePath: string) {
  return (path: string) => {
    if (path === '/' || path === '') {
      return basePath;
    }
    return `${basePath}${path}`;
  };
}

function createServiceProxy(target: string, pathRewrite?: Options['pathRewrite']) {
  const options: Options = {
    target,
    changeOrigin: true,
    ...(pathRewrite ? { pathRewrite } : {}),
    on: {
      proxyReq: (proxyReq, req) => {
        attachUserHeaders(proxyReq, req as AuthRequest);
      },
      error: (err, _req, res) => {
        console.error('[api-gateway] Proxy error:', err.message);
        if ('writeHead' in res && typeof res.writeHead === 'function') {
          res.writeHead(502, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, message: 'Upstream service unavailable' }));
        }
      },
    },
  };

  return createProxyMiddleware(options);
}

const authGuard = createRouteGuard({
  publicPaths: [
    '/api/auth/signup',
    '/api/auth/login',
    '/api/auth/google',
    '/api/auth/verify-otp',
    '/api/auth/resend-otp',
    '/api/auth/forgot-password',
    '/api/auth/reset-password',
  ],
});

const customerGuard = createRouteGuard({
  roleRules: [
    { methods: ['GET'], pattern: /^\/api\/customers$/, roles: staffAndAdmin },
    { methods: ['POST'], pattern: /^\/api\/customers$/, roles: staffAndAdmin },
    { methods: ['PUT', 'DELETE'], pattern: /^\/api\/customers\/[^/]+$/, roles: staffAndAdmin },
    {
      methods: ['POST', 'PUT', 'DELETE'],
      pattern: /^\/api\/customers\/[^/]+\/(addresses|notes)/,
      roles: allAuthenticatedRoles,
    },
  ],
});

const productGuard = createRouteGuard({
  optionalAuthPrefixes: ['/api/products'],
  roleRules: [
    { methods: ['POST'], pattern: /^\/api\/products/, roles: staffAndAdmin },
    { methods: ['PUT', 'PATCH'], pattern: /^\/api\/products/, roles: staffAndAdmin },
    { methods: ['DELETE'], pattern: /^\/api\/products/, roles: staffAndAdmin },
  ],
});

const orderGuard = createRouteGuard({
  roleRules: [
    { methods: ['PATCH'], pattern: /^\/api\/orders\/[^/]+\/status$/, roles: staffAndAdmin },
    {
      methods: ['GET', 'POST', 'PUT', 'DELETE'],
      pattern: /^\/api\/(cart|checkout|orders|invoices)/,
      roles: customerRoles,
    },
  ],
});

const assetGuard = createRouteGuard({
  roleRules: [
    { methods: ['POST'], pattern: /^\/api\/assets\/[^/]+\/book-refill$/, roles: customerRoles },
    { methods: ['POST', 'PATCH'], pattern: /^\/api\/assets/, roles: staffAndAdmin },
    { methods: ['GET'], pattern: /^\/api\/assets/, roles: allAuthenticatedRoles },
  ],
});

const serviceRequestGuard = createRouteGuard({
  roleRules: [
    { methods: ['GET'], pattern: /^\/api\/services\/requests$/, roles: staffAndAdmin },
    { methods: ['POST'], pattern: /^\/api\/services\/requests$/, roles: customerRoles },
    { methods: ['GET'], pattern: /^\/api\/services\/requests\/my$/, roles: customerRoles },
    { methods: ['GET'], pattern: /^\/api\/services\/requests\/assigned$/, roles: technicianRoles },
    { methods: ['PATCH'], pattern: /^\/api\/services\/requests\/[^/]+\/assign$/, roles: staffAndAdmin },
    { methods: ['PATCH'], pattern: /^\/api\/services\/requests\/[^/]+\/status$/, roles: technicianRoles },
    { methods: ['POST'], pattern: /^\/api\/services\/requests\/[^/]+\/notes$/, roles: allAuthenticatedRoles },
    { methods: ['POST'], pattern: /^\/api\/services\/requests\/[^/]+\/complete$/, roles: technicianRoles },
  ],
});

const notificationGuard = createRouteGuard({
  roleRules: [
    {
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
      pattern: /^\/api\/notifications/,
      roles: allAuthenticatedRoles,
    },
  ],
});

const reportingGuard = createRouteGuard({
  roleRules: [
    { methods: ['GET', 'POST'], pattern: /^\/api\/reports/, roles: staffAndAdmin },
    { methods: ['GET'], pattern: /^\/api\/analytics\/dashboard$/, roles: staffAndAdmin },
    { methods: ['GET'], pattern: /^\/api\/analytics\/customer-dashboard$/, roles: [UserRole.CUSTOMER, UserRole.ADMIN, UserRole.STAFF] },
    { methods: ['GET'], pattern: /^\/api\/analytics\/technician-dashboard$/, roles: technicianRoles },
  ],
});

const escalationGuard = createRouteGuard({
  roleRules: [
    {
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
      pattern: /^\/api\/escalations/,
      roles: staffAndAdmin,
    },
  ],
});

export function createProxyRoutes(): Router {
  const router = Router();

  router.use('/api/auth', authGuard, createServiceProxy(serviceUrls.auth));

  router.use(
    '/api/customers',
    customerGuard,
    createServiceProxy(serviceUrls.customer, prefixPath('/customers'))
  );

  router.use(
    '/api/products',
    productGuard,
    createServiceProxy(serviceUrls.inventory, prefixPath('/products'))
  );

  router.use('/api/cart', orderGuard, createServiceProxy(serviceUrls.order, prefixPath('/cart')));
  router.use('/api/checkout', orderGuard, createServiceProxy(serviceUrls.order, prefixPath('/checkout')));
  router.use('/api/orders', orderGuard, createServiceProxy(serviceUrls.order, prefixPath('/orders')));
  router.use('/api/invoices', orderGuard, createServiceProxy(serviceUrls.order, prefixPath('/invoices')));

  router.use('/api/assets', assetGuard, createServiceProxy(serviceUrls.asset, prefixPath('/assets')));
  router.use(
    '/api/services',
    serviceRequestGuard,
    createServiceProxy(serviceUrls.serviceRequest, prefixPath('/services'))
  );
  router.use(
    '/api/notifications',
    notificationGuard,
    createServiceProxy(serviceUrls.notification, prefixPath('/notifications'))
  );
  router.use('/api/reports', reportingGuard, createServiceProxy(serviceUrls.reporting, prefixPath('/reports')));
  router.use('/api/analytics', reportingGuard, createServiceProxy(serviceUrls.reporting, prefixPath('/analytics')));
  router.use(
    '/api/escalations',
    escalationGuard,
    createServiceProxy(serviceUrls.escalation, prefixPath('/escalations'))
  );

  router.use((_req, res) => {
    errorResponse(res, 'Route not found', 404);
  });

  return router;
}
