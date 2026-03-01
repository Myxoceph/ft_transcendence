FROM node:20-alpine AS frontend-builder

WORKDIR /app/frontend

COPY frontend/package*.json ./
RUN npm install

COPY frontend/ .
RUN npm run build 


FROM node:20-alpine

RUN mkdir -p /app/backend && chown -R node:node /app/backend

WORKDIR /app/backend

COPY --chown=node:node backend/package*.json ./

USER node

RUN npm install

COPY --chown=node:node backend/ .

COPY --chown=node:node --from=frontend-builder /app/frontend/dist ./public

RUN chmod +x start.sh

EXPOSE 4000

CMD ["./start.sh"]