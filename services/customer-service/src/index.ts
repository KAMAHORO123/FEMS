import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { DomainEvent, EventBus, EventType } from '@fems/shared';
import { prisma } from './prisma/client.js';
import { CustomerService, UserRegisteredPayload } from './services/customer.service.js';
import { createCustomerRoutes } from './routes/customer.routes.js';

const PORT = parseInt(process.env.PORT || '4002', 10);
const RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://guest:guest@localhost:5672';
const JWT_SECRET = process.env.JWT_SECRET;

async function bootstrap() {
  const app = express();
  const eventBus = new EventBus(RABBITMQ_URL, 'customer-service');
  const customerService = new CustomerService(eventBus);

  app.use(helmet());
  app.use(cors());
  app.use(express.json());

  app.use('/customers', createCustomerRoutes(customerService, JWT_SECRET));

  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('[customer-service] Unhandled error:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  });

  await eventBus.connect();

  eventBus.on(EventType.USER_REGISTERED, async (event: DomainEvent) => {
    try {
      await customerService.handleUserRegistered(event.payload as unknown as UserRegisteredPayload);
    } catch (error) {
      console.error('[customer-service] UserRegistered handler error:', error);
    }
  });

  await eventBus.subscribe([EventType.USER_REGISTERED]);

  app.listen(PORT, () => {
    console.log(`[customer-service] Listening on port ${PORT}`);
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
  console.error('[customer-service] Failed to start:', error);
  process.exit(1);
});
