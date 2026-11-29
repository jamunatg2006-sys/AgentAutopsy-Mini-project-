.PHONY: dev-api dev-web test lint seed benchmark

dev-api:
	uvicorn backend.app.main:app --reload --port 8000

dev-web:
	cd frontend && npm run dev

test:
	python -m pytest -v
	cd frontend && npm test

lint:
	python -m ruff check backend tests
	cd frontend && npm run lint && npm run build

seed:
	python -m backend.scripts.seed_db

benchmark:
	python -m backend.app.evaluation.benchmark
