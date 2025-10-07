# Ubuntu Server Deployment Guide

## Prerequisites
Ensure your Ubuntu mini PC home server has:
- Docker and Docker Compose installed
- Git installed
- At least 4GB RAM available
- Ports 3000, 3001, 5601, 8080, 9200 available

## Deployment Steps

### 1. Clone Repository on Ubuntu Server
```bash
git clone <your-repository-url>
cd realtime-website-user-behavior-analytics
```

### 2. Configure Environment
```bash
# Copy the example environment file
cp .env.example .env.local

# Edit .env.local with your production settings
nano .env.local
```

**Important Settings to Update:**
- `NODE_ENV=production`
- `KAFKA_BROKERS=kafka:29092` (for Docker internal networking)
- `ELASTICSEARCH_HOST=elasticsearch:9200` (for Docker internal networking)
- Update `CLOUDFLARE_TUNNEL_HOSTNAME` if using Cloudflare Tunnel
- Set a secure `JWT_SECRET`

### 3. Start Services
```bash
# Start all services with Docker Compose
docker-compose up -d

# Wait for all services to be healthy (may take 2-3 minutes)
docker-compose ps
```

### 4. Verify Deployment
Check that all services are running:
```bash
# Check service health
curl http://localhost:3000/api/health

# View logs
docker-compose logs -f
```

### 5. Access Services
- **Dashboard**: http://your-server-ip:3001
- **API**: http://your-server-ip:3000
- **Kibana**: http://your-server-ip:5601
- **Spark UI**: http://your-server-ip:8080

## Optional: Cloudflare Tunnel Setup
For secure external access without port forwarding:

```bash
# Run the setup script
./scripts/setup-cloudflare-tunnel.sh

# Follow prompts to configure your domain
```

## System Requirements
- **CPU**: 2+ cores recommended
- **RAM**: 4GB minimum, 8GB recommended
- **Storage**: 20GB+ for Docker images and data
- **Network**: Stable internet connection

## Data Persistence
Docker volumes are used for data persistence:
- `kafka-data`: Kafka event logs
- `elasticsearch-data`: Analytics data
- `spark-data`: Spark checkpoints

## Backup
To backup your data:
```bash
# Backup volumes
docker run --rm -v realtime-website-user-behavior-analytics_elasticsearch-data:/data -v $(pwd):/backup ubuntu tar czf /backup/elasticsearch-backup.tar.gz /data
```

## Troubleshooting

### Services Won't Start
```bash
# Check logs
docker-compose logs

# Restart specific service
docker-compose restart <service-name>
```

### Elasticsearch Memory Issues
If Elasticsearch fails to start, increase heap size in `docker-compose.yml`:
```yaml
ES_JAVA_OPTS: "-Xms2g -Xmx2g"
```

### Port Conflicts
If ports are already in use, edit `docker-compose.yml` and change the host ports:
```yaml
ports:
  - "3002:3000"  # Change 3001 to 3002
```

## Updating the Application
```bash
# Pull latest changes
git pull origin main

# Rebuild and restart services
docker-compose down
docker-compose up -d --build
```

## Monitoring
```bash
# View real-time logs
docker-compose logs -f

# Check resource usage
docker stats

# Check service health
curl http://localhost:3000/api/health
```

## Stopping Services
```bash
# Stop all services
docker-compose down

# Stop and remove volumes (WARNING: deletes all data)
docker-compose down -v
```
