NAME = transcendence

COMPOSE = docker-compose

DIR_DB = backend/srcs/db
DIR_UPLOADS = backend/uploads/avatars

all: setup up

setup:
	@mkdir -p $(DIR_DB)
	@mkdir -p $(DIR_UPLOADS)
	@if [ ! -f .env ]; then \
		cp .env.example .env; \
		echo "DIKKAT: .env dosyasi olusturuldu. Lutfen icerigindeki sifreleri ayarlayin!"; \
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

sh-nginx:
	docker exec -it transcendence_nginx /bin/sh

.PHONY: all setup up down clean fclean re logs sh-web sh-nginx