# This is a mock Makefile that will be used to generate TLS certificates and start the backend and frontend.
# Will be replaced with a real Makefile in the future.

CERT_DIR  = backend/certs
CERT_KEY  = $(CERT_DIR)/key.pem
CERT_FILE = $(CERT_DIR)/cert.pem


all: certs
	@echo "Starting backend and frontend..."
	@cd backend && npm install --silent && npm run dev &
	@cd frontend && npm install --silent && npm run build && npm run serve

certs: $(CERT_FILE)

$(CERT_FILE):
	@mkdir -p $(CERT_DIR)
	@openssl req -x509 -newkey rsa:2048 -nodes \
		-keyout $(CERT_KEY) \
		-out    $(CERT_FILE) \
		-days 365 \
		-subj "/CN=localhost" \
		-addext "subjectAltName=IP:127.0.0.1,DNS:localhost" 2>/dev/null
	@echo "TLS certificates generated in $(CERT_DIR)/"

backend: certs
	@cd backend && npm install --silent && npm run dev

frontend:
	@cd frontend && npm install --silent && npm run build && npm run serve

clean:
	@rm -rf $(CERT_DIR)
	@echo "Certificates removed."

fclean: clean
	@rm -rf backend/node_modules frontend/node_modules
	@echo "node_modules removed."

re: fclean all

.PHONY: all certs backend frontend clean fclean re
