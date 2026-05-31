import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { DomainEvent, EventBus, EventType, OrderCompletedPayload } from '@fems/shared';
import { prisma } from './prisma/client.js';
import { InventoryService } from './services/inventory.service.js';
import { createInventoryRoutes } from './routes/inventory.routes.js';

const PORT = parseInt(process.env.PORT || '4003', 10);
const RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://guest:guest@localhost:5672';

async function bootstrap() {
  const app = express();
  const eventBus = new EventBus(RABBITMQ_URL, 'inventory-service');
  const inventoryService = new InventoryService(eventBus);

  app.use(helmet());
  app.use(cors());
  app.use(express.json());

  app.use('/', createInventoryRoutes(inventoryService));

  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('[inventory-service] Unhandled error:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  });

  await eventBus.connect();

  eventBus.on(EventType.ORDER_COMPLETED, async (event: DomainEvent) => {
    try {
      await inventoryService.handleOrderCompleted(event.payload as unknown as OrderCompletedPayload);
    } catch (error) {
      console.error('[inventory-service] OrderCompleted handler error:', error);
    }
  });

  await eventBus.subscribe([EventType.ORDER_COMPLETED]);

  app.listen(PORT, () => {
    console.log(`[inventory-service] Listening on port ${PORT}`);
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
  console.error('[inventory-service] Failed to start:', error);
  process.exit(1);
});
