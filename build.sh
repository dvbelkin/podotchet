#!/bin/sh

# РЅР° СЃРµСЂРІРµСЂРµ
cd /home/tahradm/sand
docker compose down
docker compose build --no-cache
docker compose up -d
docker compose logs --tail=200 duble-all
