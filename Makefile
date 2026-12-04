.Entry: 

compose-up:
	docker compose --env-file ./infra/.env -f ./infra/docker-compose.yml up -d

compose-down:
	docker compose --env-file ./infra/.env -f ./infra/docker-compose.yml down