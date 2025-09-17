#!/bin/bash

# Start all analytics services
echo "🚀 Starting Analytics Services..."

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
    echo "❌ Docker is not running. Please start Docker first."
    exit 1
fi

# Start infrastructure services
echo "📦 Starting infrastructure services (Kafka, Elasticsearch)..."
docker-compose up -d kafka elasticsearch kibana

# Wait for services to be ready
echo "⏳ Waiting for services to be ready..."
sleep 30

# Check Kafka health
echo "🔍 Checking Kafka health..."
docker-compose exec kafka kafka-topics --bootstrap-server localhost:9092 --list > /dev/null 2>&1
if [ $? -eq 0 ]; then
    echo "✅ Kafka is healthy"
else
    echo "❌ Kafka is not ready"
fi

# Check Elasticsearch health
echo "🔍 Checking Elasticsearch health..."
curl -s http://localhost:9200/_cluster/health | grep -q '"status":"green\|yellow"'
if [ $? -eq 0 ]; then
    echo "✅ Elasticsearch is healthy"
else
    echo "❌ Elasticsearch is not ready"
fi

# Start application services
echo "🔧 Starting application services..."
docker-compose up -d api-server dashboard

# Start Spark processing (optional, can be run separately)
echo "⚡ Starting Spark processing..."
docker-compose up -d spark-processor

echo "✅ All services started!"
echo ""
echo "📋 Service URLs:"
echo "   🌐 Dashboard: http://localhost:3001"
echo "   🔌 API: http://localhost:3000"
echo "   📊 Kibana: http://localhost:5601"
echo "   🔥 Spark UI: http://localhost:8080"
echo ""
echo "🔧 Management commands:"
echo "   Check status: docker-compose ps"
echo "   View logs: docker-compose logs -f [service_name]"
echo "   Stop all: docker-compose down"