.PHONY: all build install start stop restart status clean fclean re certs logs

ROOT          := $(shell pwd)
CERT_DIR      := $(ROOT)/backend/certs
CERT_KEY      := $(CERT_DIR)/key.pem
CERT_FILE     := $(CERT_DIR)/cert.pem
BACKEND_PORT  := 4000
FRONTEND_PORT := 8080
PIDFILE       := $(ROOT)/.services.pid

RED    := \033[0;31m
GREEN  := \033[0;32m
YELLOW := \033[1;33m
CYAN   := \033[0;36m
BOLD   := \033[1m
NC     := \033[0m

all: certs build start

certs: $(CERT_FILE)

$(CERT_FILE):
	@mkdir -p $(CERT_DIR)
	@openssl req -x509 -newkey rsa:2048 -nodes \
		-keyout $(CERT_KEY) \
		-out    $(CERT_FILE) \
		-days 365 \
		-subj "/CN=localhost" \
		-addext "subjectAltName=IP:127.0.0.1,DNS:localhost" 2>/dev/null
	@echo "$(GREEN)✓  TLS sertifikaları oluşturuldu → $(CERT_DIR)/$(NC)"

install:
	@echo "$(BOLD)▶  [1/3] Backend bağımlılıkları...$(NC)"
	@cd $(ROOT)/backend && npm install --silent
	@echo "$(BOLD)▶  [2/3] Frontend bağımlılıkları...$(NC)"
	@cd $(ROOT)/frontend && npm install --silent
	@echo "$(BOLD)▶  [3/3] Babylon.js bağımlılıkları...$(NC)"
	@cd $(ROOT)/babylonjs-game && npm install --silent
	@echo "$(GREEN)✓  Tüm bağımlılıklar kuruldu.$(NC)"

build:
	@echo ""
	@echo "$(BOLD)======================================"
	@echo "  ft_transcendence — Build"
	@echo "======================================$(NC)"
	@echo ""
	@echo "$(BOLD)▶  [1/3] Babylon.js oyunu derleniyor...$(NC)"
	@cd $(ROOT)/babylonjs-game && npx tsc
	@echo "$(GREEN)   ✓ Game build OK$(NC)"
	@echo ""
	@echo "$(BOLD)▶  [2/3] Game dist → frontend/public/game-dist/ kopyalanıyor...$(NC)"
	@rm -rf $(ROOT)/frontend/public/game-dist
	@cp -r $(ROOT)/babylonjs-game/dist $(ROOT)/frontend/public/game-dist
	@echo "$(GREEN)   ✓ Kopyalama tamamlandı$(NC)"
	@echo ""
	@echo "$(BOLD)▶  [3/3] Frontend UI derleniyor...$(NC)"
	@cd $(ROOT)/frontend && npx tsc
	@echo "$(GREEN)   ✓ Frontend build OK$(NC)"
	@echo ""
	@echo "$(BOLD)$(GREEN)======================================"
	@echo "  Build tamamlandı!"
	@echo "======================================$(NC)"

start:
	@bash $(ROOT)/services.sh start

stop:
	@bash $(ROOT)/services.sh stop

restart:
	@bash $(ROOT)/services.sh restart

status:
	@bash $(ROOT)/services.sh status

logs:
	@echo "$(BOLD)── Backend log ──────────────────────$(NC)"
	@tail -n 30 $(ROOT)/.log_backend.txt 2>/dev/null || echo "(log yok)"

clean:
	@echo "$(YELLOW)▶  Build artifactları siliniyor...$(NC)"
	@rm -rf $(ROOT)/babylonjs-game/dist
	@rm -rf $(ROOT)/frontend/public/game-dist
	@rm -rf $(ROOT)/frontend/dist
	@echo "$(GREEN)✓  Temizlendi.$(NC)"

fclean: stop clean
	@echo "$(YELLOW)▶  TLS sertifikaları siliniyor...$(NC)"
	@rm -rf $(CERT_DIR)
	@echo "$(YELLOW)▶  node_modules siliniyor...$(NC)"
	@rm -rf $(ROOT)/backend/node_modules
	@rm -rf $(ROOT)/frontend/node_modules
	@rm -rf $(ROOT)/babylonjs-game/node_modules
	@echo "$(GREEN)✓  Tam temizlik tamamlandı.$(NC)"

re: stop clean certs build start
