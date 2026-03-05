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

RUN mkdir -p certs && openssl req -x509 -newkey rsa:2048 -nodes \
    -keyout certs/key.pem -out certs/cert.pem \
    -days 3650 \
    -subj "/C=TR/ST=Kocaeli/L=Gebze/O=ft_transcendence/CN=localhost"

EXPOSE 4000

CMD ["sh", "-c", "node srcs/db/migrate.js && npm run start"]
