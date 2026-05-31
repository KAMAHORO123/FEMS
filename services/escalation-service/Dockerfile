FROM node:20-alpine AS builder
WORKDIR /app

COPY package.json ./
COPY packages/shared ./packages/shared
COPY services/escalation-service ./services/escalation-service

RUN npm install --workspace=@fems/shared --workspace=@fems/escalation-service
RUN npm run build -w @fems/shared
RUN npm run prisma:generate -w @fems/escalation-service
RUN npm run build -w @fems/escalation-service

FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production

COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/shared ./packages/shared
COPY --from=builder /app/services/escalation-service ./services/escalation-service

WORKDIR /app/services/escalation-service

EXPOSE 4009

CMD ["sh", "-c", "npx prisma migrate deploy && npx prisma db seed && node dist/index.js"]
