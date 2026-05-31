import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'path';
import { EventBus, successResponse } from '@fems/shared';
import { createRoutes } from './routes/index.js';
import { ensureInvoicesDir, INVOICES_DIR } from './services/pdf.service.js';

const PORT = parseInt(process.env.PORT || '4004', 10);
const RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://guest:guest@localhost:5672';

async function bootstrap() {
  ensureInvoicesDir();

  const app = express();
  const eventBus = new EventBus(RABBITMQ_URL, 'order-billing-service');
  await eventBus.connect();

  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors());
  app.use(express.json());

  app.get('/health', (_req, res) => {
    successResponse(res, 'Order billing service is healthy', { service: 'order-billing-service' });
  });

  app.use('/invoices', express.static(INVOICES_DIR));
  app.use('/', createRoutes(eventBus));

  app.use((_req, res) => {
    res.status(404).json({ success: false, message: 'Route not found' });
  });

  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('[OrderBilling] Unhandled error:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  });

  const server = app.listen(PORT, () => {
    console.log(`[OrderBilling] Running on port ${PORT}`);
    console.log(`[OrderBilling] Invoice storage: ${path.resolve(INVOICES_DIR)}`);
  });

  server.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`[OrderBilling] Port ${PORT} is already in use. Stop the other process and restart.`);
      process.exit(1);
    }
    throw err;
  });

  const shutdown = async () => {
    server.close();
    await eventBus.close();
    process.exit(0);
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

bootstrap().catch((error) => {
  console.error('[OrderBilling] Failed to start:', error);
  process.exit(1);
});
