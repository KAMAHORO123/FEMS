import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import {
  AssetEventPayload,
  DomainEvent,
  EventBus,
  EventType,
  SERVICE_PORTS,
  successResponse,
} from '@fems/shared';
import { prisma } from './prisma/client.js';
import { EscalationService } from './services/escalation.service.js';
import { createEscalationRoutes } from './routes/escalation.routes.js';

const PORT = parseInt(process.env.PORT || String(SERVICE_PORTS.ESCALATION), 10);
const RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://guest:guest@localhost:5672';
const SERVICE_NAME = 'escalation-service';

async function bootstrap() {
  const app = express();
  const eventBus = new EventBus(RABBITMQ_URL, SERVICE_NAME);
  const escalationService = new EscalationService(eventBus);

  app.use(helmet());
  app.use(cors());
  app.use(express.json());

  app.get('/health', (_req, res) => {
    successResponse(res, 'Escalation service is healthy', { service: SERVICE_NAME });
  });

  app.post('/internal/asset-expired', async (req, res) => {
    try {
      const payload = req.body as AssetEventPayload;
      if (!payload?.assetId || !payload?.customerId) {
        return res.status(400).json({ success: false, message: 'assetId and customerId are required' });
      }
      const escalation = await escalationService.handleAssetExpired(payload);
      successResponse(res, 'Expired asset processed', { escalationId: escalation?.id ?? null });
    } catch (error) {
      res.status(500).json({ success: false, message: (error as Error).message });
    }
  });

  app.use('/escalations', createEscalationRoutes(escalationService));

  app.use((_req, res) => {
    res.status(404).json({ success: false, message: 'Route not found' });
  });

  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error(`[${SERVICE_NAME}] Unhandled error:`, err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  });

  await eventBus.connect();

  eventBus.on(EventType.ASSET_EXPIRED, async (event: DomainEvent) => {
    try {
      await escalationService.handleAssetExpired(event.payload as unknown as AssetEventPayload);
    } catch (error) {
      console.error(`[${SERVICE_NAME}] AssetExpired handler error:`, error);
    }
  });

  await eventBus.subscribe([EventType.ASSET_EXPIRED]);

  app.listen(PORT, () => {
    console.log(`[${SERVICE_NAME}] Listening on port ${PORT}`);
  });

  const shutdown = async () => {
    await eventBus.close();
    await prisma.$disconnect();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((error) => {
  console.error(`[${SERVICE_NAME}] Failed to start:`, error);
  process.exit(1);
});
