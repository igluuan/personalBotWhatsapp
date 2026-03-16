#!/bin/bash

set -e

echo "=== Deploy wa-assistant ==="

# Push to git
echo "Fazendo git push..."
git add -A
git commit -m "Deploy: $(date +'%Y-%m-%d %H:%M')" || echo "Nada para commit"
git push origin main

# SSH and deploy on VPS
echo "Executando deploy no servidor..."
ssh $VPS_HOST "
  cd /opt/wa-assistant
  git pull origin main
  npm ci
  npx prisma generate
  npx prisma migrate deploy
  docker compose down
  docker compose build
  docker compose up -d
"

echo "Deploy concluído com sucesso!"