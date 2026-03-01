FROM nginx:alpine

RUN apk add --no-cache openssl

RUN mkdir -p /etc/nginx/ssl

RUN openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
    -keyout /etc/nginx/ssl/transcendence.key \
    -out /etc/nginx/ssl/transcendence.crt \
    -subj "/C=TR/ST=Kocaeli/L=Gebze/O=42Turkiye/OU=Ogrenci/CN=localhost"

COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 443