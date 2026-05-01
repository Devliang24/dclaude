PYTHON ?= python3
VENV ?= .venv
PIP = $(VENV)/bin/pip
PYTEST = $(VENV)/bin/pytest
UVICORN = $(VENV)/bin/uvicorn

.PHONY: backend-install backend-dev backend-test frontend-install frontend-dev frontend-build

backend-install:
	$(PYTHON) -m venv $(VENV)
	$(PIP) install --upgrade pip
	$(PIP) install -r backend/requirements.txt

backend-dev:
	cd backend && ../$(UVICORN) app.main:app --reload --port 8001

backend-test:
	cd backend && ../$(PYTEST)

frontend-install:
	cd frontend && npm install

frontend-dev:
	cd frontend && npm run dev

frontend-build:
	cd frontend && npm run build
