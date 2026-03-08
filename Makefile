NAME = transcendence

COMPOSE = docker-compose

DIR_DB = backend/srcs/db
DIR_UPLOADS = backend/uploads/avatars
DIR_CERTS = backend/certs

all: setup up

setup:
	@mkdir -p $(DIR_DB)
	@chmod 777 $(DIR_DB)
	@mkdir -p $(DIR_UPLOADS)
	@chmod 777 $(DIR_UPLOADS)
	@mkdir -p $(DIR_CERTS)
	@chmod 777 $(DIR_CERTS)
	@if [ ! -f .env ]; then \
		cp .env.example .env; \
		echo "DIKKAT: .env dosyasi olusturuldu. Lutfen icerigindeki sifreleri ayarlayin!"; \
	fi
	@if [ ! -f $(DIR_CERTS)/cert.pem ]; then \
		echo "SSL sertifikalari uretiliyor..."; \
		openssl req -x509 -newkey rsa:2048 -nodes \
		-keyout $(DIR_CERTS)/key.pem -out $(DIR_CERTS)/cert.pem \
		-days 3650 \
		-subj "/C=TR/ST=Kocaeli/L=Gebze/O=ft_transcendence/CN=localhost"; \
	fi

up: setup
	$(COMPOSE) up --build -d

down:
	$(COMPOSE) down

clean: down
	docker system prune -f

fclean: clean
	docker system prune -a --volumes -f

re: fclean all

logs:
	$(COMPOSE) logs -f

sh-web:
	docker exec -it transcendence_app /bin/sh

.PHONY: all setup up down clean fclean re logs sh-web
