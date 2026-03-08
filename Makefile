NAME = transcendence

COMPOSE = docker-compose

DIR_CERTS = backend/certs

DIR_DB = backend/srcs/db/transcendence*

all: setup up

setup:
	@if [ ! -f .env ]; then \
		echo "No .env file found"; \
		exit 1; \
	fi
	echo "Setting up directories and permissions..."
	@mkdir -p $(DIR_CERTS)
	@chmod 777 $(DIR_CERTS)
	echo "Directories created and permissions set."
	@if [ ! -f $(DIR_CERTS)/cert.pem ]; then \
		echo "Generating SSL certificates..."; \
		openssl req -x509 -newkey rsa:2048 -nodes \
		-keyout $(DIR_CERTS)/key.pem -out $(DIR_CERTS)/cert.pem \
		-days 365 \
		-subj "/C=TR/ST=Kocaeli/L=Gebze/O=ft_transcendence/CN=localhost"; \
		echo "SSL certificates generated."; \
	fi
	@chmod 644 $(DIR_CERTS)/key.pem
	@chmod 644 $(DIR_CERTS)/cert.pem

up:
	@echo "Starting services with Docker Compose..."
	@$(COMPOSE) up --build -d
	@echo "Services started."

down:
	@echo "Stopping services with Docker Compose..."
	@$(COMPOSE) down
	@echo "Services stopped."

clean: down
	@echo "Cleaning up Docker resources..."
	@docker system prune -f
	@echo "Docker resources cleaned up."

fclean: clean
	@echo "Removing all stopped containers, networks, images, and volumes..."
	@docker system prune -a --volumes -f
	@rm -rf $(DIR_CERTS) $(DIR_DB)
	@echo "Cleanup complete."

re: fclean all

logs:
	$(COMPOSE) logs -f

sh-web:
	docker exec -it transcendence_app /bin/sh

.PHONY: all setup up down clean fclean re logs sh-web
