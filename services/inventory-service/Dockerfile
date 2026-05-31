FROM node:20-alpine AS builder
WORKDIR /app

COPY package.json ./
COPY packages/shared ./packages/shared
COPY services/inventory-service ./services/inventory-service

RUN npm install --workspace=@fems/shared --workspace=@fems/inventory-service
RUN npm run build -w @fems/shared
RUN npm run prisma:generate -w @fems/inventory-service
RUN npm run build -w @fems/inventory-service

FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production

COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/shared ./packages/shared
COPY --from=builder /app/services/inventory-service ./services/inventory-service

WORKDIR /app/services/inventory-service

EXPOSE 4003

CMD ["sh", "-c", "npx prisma migrate deploy && npx prisma db seed && node dist/index.js"]
