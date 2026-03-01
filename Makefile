NAME = transcendence

COMPOSE = docker-compose

all: up

up:
	$(COMPOSE) up --build -d

down:
	$(COMPOSE) down

.PHONY: all up down