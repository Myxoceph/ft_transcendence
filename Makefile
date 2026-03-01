NAME = transcendence

COMPOSE = docker-compose

all: up

up:
	$(COMPOSE) up --build -d

down:
	$(COMPOSE) down

clean: down
	docker system prune -f

fclean: clean
	docker system prune -a --volumes -f

re: fclean all

.PHONY: all up down clean fclean re