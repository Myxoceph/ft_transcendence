.PHONY: all build install start stop restart status clean fclean re certs logs

ROOT          := $(shell pwd)
CERT_DIR      := $(ROOT)/backend/certs
CERT_KEY      := $(CERT_DIR)/key.pem
CERT_FILE     := $(CERT_DIR)/cert.pem
BACKEND_PORT  := 4000
FRONTEND_PORT := 8080
PIDFILE       := $(ROOT)/.services.pid
BACKEND_LOG   := $(ROOT)/.log_backend.txt
FRONTEND_LOG  := $(ROOT)/.log_frontend.txt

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
	@echo "$(BOLD)▶  [1/2] Backend bağımlılıkları...$(NC)"
	@cd $(ROOT)/backend && npm install --silent
	@echo "$(BOLD)▶  [2/2] Frontend bağımlılıkları...$(NC)"
	@cd $(ROOT)/frontend && npm install --silent
	@echo "$(GREEN)✓  Tüm bağımlılıklar kuruldu.$(NC)"

build:
	@echo ""
	@echo "$(BOLD)======================================"
	@echo "  ft_transcendence — Build"
	@echo "======================================$(NC)"
	@echo ""
	@echo "$(BOLD)▶  Frontend + Game derleniyor...$(NC)"
	@cd $(ROOT)/frontend && npx tsc
	@echo "$(GREEN)   ✓ Build OK$(NC)"
	@echo ""
	@echo "$(BOLD)$(GREEN)======================================"
	@echo "  Build tamamlandı!"
	@echo "======================================$(NC)"

start:
	@echo "$(BOLD)======================================"
	@echo "  ft_transcendence — Servisler Başlatılıyor"
	@echo "======================================$(NC)"
	@for port in $(BACKEND_PORT) $(FRONTEND_PORT); do \
		pid=$$(lsof -ti:$$port 2>/dev/null | head -1); \
		if [ -n "$$pid" ]; then \
			echo "$(YELLOW)⚠  Port $$port zaten kullanımda (PID $$pid) — önce 'make stop' çalıştır.$(NC)"; \
			exit 1; \
		fi; \
	done
	@echo ""
	@printf "▶  Backend   (port $(BACKEND_PORT)) ... "
	@node $(ROOT)/backend/srcs/server.js > $(BACKEND_LOG) 2>&1 & echo $$! > $(PIDFILE)
	@tries=0; while [ $$tries -lt 20 ]; do \
		lsof -ti:$(BACKEND_PORT) >/dev/null 2>&1 && break; \
		sleep 0.3; tries=$$((tries+1)); \
	done
	@if lsof -ti:$(BACKEND_PORT) >/dev/null 2>&1; then \
		echo "$(GREEN)✓$(NC) (PID $$(cat $(PIDFILE)))"; \
	else \
		echo "$(RED)✗ başlatılamadı$(NC)"; \
	fi
	@printf "▶  Frontend  (port $(FRONTEND_PORT)) ... "
	@npx http-server $(ROOT)/frontend/public -p $(FRONTEND_PORT) \
		--ssl --cert $(CERT_FILE) --key $(CERT_KEY) -c-1 --cors \
		> $(FRONTEND_LOG) 2>&1 & echo $$! >> $(PIDFILE)
	@tries=0; while [ $$tries -lt 20 ]; do \
		lsof -ti:$(FRONTEND_PORT) >/dev/null 2>&1 && break; \
		sleep 0.3; tries=$$((tries+1)); \
	done
	@if lsof -ti:$(FRONTEND_PORT) >/dev/null 2>&1; then \
		echo "$(GREEN)✓$(NC) (PID $$(tail -1 $(PIDFILE)))"; \
	else \
		echo "$(RED)✗ başlatılamadı$(NC)"; \
	fi
	@echo ""
	@IP=$$(ipconfig getifaddr en0 2>/dev/null || hostname -I 2>/dev/null | awk '{print $$1}' || echo "?"); \
	echo "$(BOLD)$(GREEN)  Hazır!$(NC)"; \
	echo "  Bu cihazda  : $(CYAN)https://localhost:$(FRONTEND_PORT)$(NC)"; \
	echo "  Ağdaki diğer: $(CYAN)https://$$IP:$(FRONTEND_PORT)$(NC)"; \
	echo ""; \
	echo "  Loglar:"; \
	echo "    backend  → .log_backend.txt"; \
	echo "    frontend → .log_frontend.txt"; \
	echo "$(BOLD)======================================$(NC)"

stop:
	@echo "$(BOLD)======================================"
	@echo "  ft_transcendence — Servisler Durduruluyor"
	@echo "======================================$(NC)"
	@killed=0; \
	if [ -f $(PIDFILE) ]; then \
		while IFS= read -r pid; do \
			if [ -n "$$pid" ] && kill -0 "$$pid" 2>/dev/null; then \
				pkill -P "$$pid" 2>/dev/null || true; \
				kill "$$pid" 2>/dev/null && echo "  $(GREEN)✓$(NC) PID $$pid durduruldu" && killed=$$((killed+1)); \
			fi; \
		done < $(PIDFILE); \
		rm -f $(PIDFILE); \
	fi; \
	for port in $(BACKEND_PORT) $(FRONTEND_PORT); do \
		tries=0; \
		while true; do \
			pid=$$(lsof -ti:$$port 2>/dev/null | head -1); \
			[ -z "$$pid" ] && break; \
			if [ $$tries -eq 0 ]; then \
				kill "$$pid" 2>/dev/null && echo "  $(GREEN)✓$(NC) Port $$port (PID $$pid) kapatıldı" && killed=$$((killed+1)); \
			else \
				kill -9 "$$pid" 2>/dev/null || true; \
			fi; \
			tries=$$((tries+1)); \
			[ $$tries -ge 15 ] && break; \
			sleep 0.3; \
		done; \
	done; \
	for pattern in "backend/srcs/server.js" "http-server.*frontend/public"; do \
		pkill -f "$$pattern" 2>/dev/null && echo "  $(GREEN)✓$(NC) '$$pattern' durduruldu" && killed=$$((killed+1)) || true; \
	done; \
	[ $$killed -eq 0 ] && echo "  $(YELLOW)Çalışan servis bulunamadı.$(NC)"; \
	echo "$(BOLD)======================================$(NC)"

restart: stop
	@sleep 1
	@$(MAKE) start

status:
	@echo "$(BOLD)======================================"
	@echo "  ft_transcendence — Servis Durumu"
	@echo "======================================$(NC)"
	@for pair in "Backend:$(BACKEND_PORT)" "Frontend:$(FRONTEND_PORT)"; do \
		label=$${pair%%:*}; \
		port=$${pair##*:}; \
		pid=$$(lsof -ti:$$port 2>/dev/null | head -1); \
		if [ -n "$$pid" ]; then \
			echo "  $(GREEN)●  $$label$(NC) — port $$port  (PID $$pid)"; \
		else \
			echo "  $(RED)○  $$label$(NC) — port $$port  (kapalı)"; \
		fi; \
	done
	@echo "$(BOLD)======================================$(NC)"

logs:
	@echo "$(BOLD)── Backend log ──────────────────────$(NC)"
	@tail -n 30 $(BACKEND_LOG) 2>/dev/null || echo "(log yok)"
	@echo "$(BOLD)── Frontend log ─────────────────────$(NC)"
	@tail -n 30 $(FRONTEND_LOG) 2>/dev/null || echo "(log yok)"

clean:
	@echo "$(YELLOW)▶  Build artifactları siliniyor...$(NC)"
	@rm -rf $(ROOT)/frontend/public/dist
	@echo "$(GREEN)✓  Temizlendi.$(NC)"

fclean: stop clean
	@echo "$(YELLOW)▶  TLS sertifikaları siliniyor...$(NC)"
	@rm -rf $(CERT_DIR)
	@echo "$(YELLOW)▶  node_modules siliniyor...$(NC)"
	@rm -rf $(ROOT)/backend/node_modules
	@rm -rf $(ROOT)/frontend/node_modules
	@echo "$(GREEN)✓  Tam temizlik tamamlandı.$(NC)"

re: stop clean certs build start
