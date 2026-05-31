FROM node:20-alpine AS builder
WORKDIR /app

COPY package.json tsconfig.base.json ./
COPY packages/shared ./packages/shared
COPY services/order-billing-service ./services/order-billing-service

RUN npm install
RUN npm run build -w @fems/shared
RUN npm run prisma:generate -w @fems/order-billing-service
RUN npm run build -w @fems/order-billing-service

FROM node:20-alpine
WORKDIR /app

ENV NODE_ENV=production

COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/shared ./packages/shared
COPY --from=builder /app/services/order-billing-service ./services/order-billing-service

WORKDIR /app/services/order-billing-service
RUN mkdir -p invoices

EXPOSE 4004

CMD ["sh", "-c", "npx prisma migrate deploy && node dist/index.js"]
