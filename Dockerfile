# Multi-stage Dockerfile for Project 40 E-Commerce & AIOps Platform
FROM node:24-alpine AS builder
WORKDIR /app
COPY package.json ./
RUN npm ci --omit=dev --ignore-scripts || true
COPY src ./src
COPY public ./public

FROM node:24-alpine
WORKDIR /app
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
COPY --from=builder /app /app
USER appuser
EXPOSE 3000 4000
HEALTHCHECK --interval=15s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://localhost:3000/api/shop/health || exit 1
CMD ["node", "src/server.js"]
