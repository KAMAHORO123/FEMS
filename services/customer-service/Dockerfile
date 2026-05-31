FROM node:20-alpine AS builder
WORKDIR /app

COPY package.json ./
COPY packages/shared ./packages/shared
COPY services/customer-service ./services/customer-service

RUN npm install --workspace=@fems/shared --workspace=@fems/customer-service
RUN npm run build -w @fems/shared
RUN npm run prisma:generate -w @fems/customer-service
RUN npm run build -w @fems/customer-service

FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production

COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/shared ./packages/shared
COPY --from=builder /app/services/customer-service ./services/customer-service

WORKDIR /app/services/customer-service

EXPOSE 4002

CMD ["sh", "-c", "npx prisma migrate deploy && npx prisma db seed && node dist/index.js"]
