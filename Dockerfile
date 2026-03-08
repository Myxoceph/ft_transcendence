FROM node:20-alpine AS frontend-builder

WORKDIR /app/frontend

COPY frontend/package*.json ./

RUN npm install

COPY frontend/ .

RUN npm run build

FROM node:20-alpine

RUN apk add --no-cache openssl

RUN mkdir -p /app/backend /app/frontend && chown -R node:node /app

WORKDIR /app/backend

COPY --chown=node:node backend/package*.json ./

USER node

RUN npm install

COPY --chown=node:node backend/ .

COPY --chown=node:node --from=frontend-builder /app/frontend/public /app/frontend/public

EXPOSE 4000

CMD ["sh", "-c", "node srcs/db/migrate.js && npm run start"]
