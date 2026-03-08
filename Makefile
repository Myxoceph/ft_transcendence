NAME = transcendence

COMPOSE = docker-compose

DIR_CERTS = backend/certs

DIR_DB = backend/srcs/db/transcendence*

all: setup up

setup:
	@if [ ! -f .env ]; then \
		@printf "No .env file found\n"; \
		exit 1; \
	fi
	@printf "Setting up directories and permissions...\n"
	@mkdir -p $(DIR_CERTS)
	@chmod 777 $(DIR_CERTS)
	@printf "Directories created and permissions set.\n"
	@if [ ! -f $(DIR_CERTS)/cert.pem ]; then \
		@printf "Generating SSL certificates...\n"; \
		openssl req -x509 -newkey rsa:2048 -nodes \
		-keyout $(DIR_CERTS)/key.pem -out $(DIR_CERTS)/cert.pem \
		-days 365 \
		-subj "/C=TR/ST=Kocaeli/L=Gebze/O=ft_transcendence/CN=localhost"; \
		@printf "SSL certificates generated.\n"; \
	fi
	@chmod 644 $(DIR_CERTS)/key.pem
	@chmod 644 $(DIR_CERTS)/cert.pem

up:
	@printf "Starting services with Docker Compose...\n"
	@$(COMPOSE) up --build -d
	@printf "Services started.\n"

down:
	@printf "Stopping services with Docker Compose...\n"
	@$(COMPOSE) down
	@printf "Services stopped.\n"

clean: down
	@printf "Cleaning up Docker resources...\n"
	@docker system prune -f
	@printf "Docker resources cleaned up.\n"

fclean: clean
	@printf "Removing all stopped containers, networks, images, and volumes...\n"
	@docker system prune -a --volumes -f
	@rm -rf $(DIR_CERTS) $(DIR_DB)
	@printf "Cleanup complete.\n"

re: fclean all

logs:
	$(COMPOSE) logs -f

sh-web:
	docker exec -it transcendence_app /bin/sh

.PHONY: all setup up down clean fclean re logs sh-web
