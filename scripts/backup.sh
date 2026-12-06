#!/bin/bash
set -euo pipefail

# Kambelleh PMS PostgreSQL Backup Script
# Usage: ./backup.sh [daily|weekly]

BACKUP_TYPE=${1:-daily}
DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="${BACKUP_DIR:-/home/telchar/backups/kambelleh}"
CONTAINER_NAME="${POSTGRES_CONTAINER:-kambelleh-pms-postgres-1}"
RETENTION_DAYS=30

mkdir -p "$BACKUP_DIR"

BACKUP_FILE="$BACKUP_DIR/kambelleh_${BACKUP_TYPE}_${DATE}.sql.gz"
echo "[$(date)] Starting $BACKUP_TYPE PostgreSQL backup from $CONTAINER_NAME..."

docker exec "$CONTAINER_NAME" pg_dump -U postgres -d kambelleh | gzip -9 > "$BACKUP_FILE"

SIZE=$(du -h "$BACKUP_FILE" | cut -f1)
echo "[$(date)] Backup created: $BACKUP_FILE ($SIZE)"

find "$BACKUP_DIR" -name "kambelleh_${BACKUP_TYPE}_*.sql.gz" -mtime +${RETENTION_DAYS} -delete
echo "[$(date)] Old backups cleaned up (retention: ${RETENTION_DAYS} days)"
