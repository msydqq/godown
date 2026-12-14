FROM node:24-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm ci

COPY . .
RUN npm run build

FROM node:24-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
# POSIX 时区 CST-8（北京时间 UTC+8），Alpine musl / Node / SQLite 原生支持，无需下载 tzdata
ENV TZ=CST-8
ENV DATABASE_PATH=/app/data/inventory.db

RUN mkdir -p /app/data/uploads

COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static

EXPOSE 3000

CMD ["node", "server.js"]
