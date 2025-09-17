# Realtime Website User Behavior Analytics

A comprehensive real-time analytics system for tracking and analyzing website user behavior with sub-5-second latency from event to dashboard.

## 🎯 Features

- **Real-time Event Tracking**: JavaScript SDK for comprehensive user behavior tracking
- **Scalable Data Pipeline**: Kafka + Spark Structured Streaming for real-time processing
- **Rich Analytics**: Dashboard with funnels, user journeys, and real-time metrics
- **Multi-website Support**: Track multiple domains from a single system
- **Global Access**: Cloudflare tunnel integration for secure remote access

## 🏗️ Architecture

```
[ Website + SDK ] → [ Kafka ] → [ Spark Processing ] → [ Elasticsearch ] → [ Dashboard ]
                                      ↓
                              [ Data Lake / Warehouse ]
```

## 🚀 Quick Start

### Prerequisites
- Docker & Docker Compose
- Node.js 18+ (for local development)
- Python 3.8+ with PySpark (for Spark processing)

### 1. Clone and Setup
```bash
git clone <repository-url>
cd realtime-website-user-behavior-analytics
cp .env.example .env
# Edit .env with your configuration
```

### 2. Start Services
```bash
# Start all services using Docker
./scripts/start-services.sh

# Or manually with docker-compose
docker-compose up -d
```

### 3. Access Dashboard
- **Dashboard**: http://localhost:3001
- **API**: http://localhost:3000
- **Kibana**: http://localhost:5601

## 📊 SDK Integration

Add the tracking SDK to your website:

```html
<script src="analytics-sdk.min.js"></script>
<script>
  const analytics = new AnalyticsSDK({
    apiEndpoint: 'http://localhost:3000/api/events',
    siteId: 'your_site_id',
    debug: false
  });
</script>
```

### Custom Event Tracking
```javascript
// Track custom events
analytics.trackCustomEvent('purchase', {
  product_id: 'item_123',
  price: 29.99,
  currency: 'USD'
});

// Track form submissions
analytics.trackFormSubmission(formElement, {
  form_type: 'contact'
});

// Track video interactions
analytics.trackVideoEvent(videoElement, 'play');
```

## 🔧 Configuration

### Environment Variables
Key configuration options in `.env`:

```bash
# API Configuration
PORT=3000
NODE_ENV=production

# Kafka
KAFKA_BROKERS=localhost:9092
KAFKA_TOPIC_EVENTS=user-events

# Elasticsearch
ELASTICSEARCH_HOST=localhost:9200

# Cloudflare Tunnel
CLOUDFLARE_TUNNEL_HOSTNAME=your-domain.com
```

## 🌐 Cloudflare Tunnel Setup

For secure global access to your mini PC:

```bash
# Run the setup script
./scripts/setup-cloudflare-tunnel.sh

# Follow the prompts to configure your domain
# Your dashboard will be available at https://analytics.yourdomain.com
```

## 📈 Analytics Features

### Real-time Dashboard
- Active users count
- Page views and events timeline
- Top pages and traffic sources
- Device and geographic breakdown

### Funnel Analysis
Create conversion funnels to track user drop-offs:
```json
{
  "steps": [
    {"event": "page_view", "properties": {"url": "/landing"}},
    {"event": "click", "properties": {"element_type": "button"}},
    {"event": "custom_purchase"}
  ]
}
```

### User Journey Tracking
Follow individual users through their entire session:
- Event timeline with timestamps
- Page flow visualization
- Interaction patterns

## 🔍 API Endpoints

### Event Collection
```bash
# Submit single event
POST /api/events/single

# Submit batch events
POST /api/events
```

### Analytics Queries
```bash
# Real-time metrics
GET /api/analytics/realtime/{siteId}

# Dashboard data
GET /api/analytics/dashboard/{siteId}

# Funnel analysis
POST /api/analytics/funnel/{siteId}

# User journey
GET /api/analytics/user-journey/{userId}
```

## 🏃‍♂️ Development

### Local Development
```bash
# Install dependencies
npm install
cd dashboard && npm install

# Start development servers
npm run dev              # API server
cd dashboard && npm start # React dashboard

# Build for production
npm run build:tracker    # Build tracking SDK
npm run build:dashboard  # Build React dashboard
```

### Spark Processing
```bash
# Install Python dependencies
pip install -r src/spark/requirements.txt

# Submit Spark job
./src/spark/submit.sh

# Or run directly
python src/spark/streaming_processor.py
```

## 📊 Data Storage

### Elasticsearch Indices
- `user-events`: Raw and enriched events
- `user-sessions`: Sessionized user data
- `user-aggregates`: Pre-computed metrics

### Event Schema
```json
{
  "event_id": "event_123456789_abc",
  "event_name": "page_view",
  "site_id": "your_site",
  "user_id": "user_123456789_def",
  "session_id": "session_123456789_ghi",
  "timestamp": 1234567890123,
  "url": "https://example.com/page",
  "country": "US",
  "device_type": "desktop",
  "browser": "Chrome",
  "properties": {}
}
```

## 🚨 Monitoring & Alerting

### Health Checks
```bash
# Check service health
curl http://localhost:3000/api/health

# Check individual services
curl http://localhost:3000/api/health/kafka
curl http://localhost:3000/api/health/elasticsearch
```

### Logs
```bash
# View all service logs
docker-compose logs -f

# View specific service logs
docker-compose logs -f api-server
docker-compose logs -f spark-processor
```

## 🔐 Security

- HTTPS-only data transfer
- User data pseudonymization
- CORS protection
- Input validation and sanitization

## 📝 Testing

### SDK Testing
Use the example HTML file:
```bash
# Serve the example page
cd src/tracker
python -m http.server 8080
# Visit http://localhost:8080/usage-example.html
```

### API Testing
```bash
# Test event submission
curl -X POST http://localhost:3000/api/events/single \
  -H "Content-Type: application/json" \
  -d '{
    "event_name": "test_event",
    "site_id": "test_site",
    "user_id": "test_user",
    "session_id": "test_session",
    "url": "https://example.com/test"
  }'
```

## 🛠️ Troubleshooting

### Common Issues

1. **Kafka Connection Issues**
   ```bash
   # Check Kafka logs
   docker-compose logs kafka

   # Verify topics exist
   docker-compose exec kafka kafka-topics --list --bootstrap-server localhost:9092
   ```

2. **Elasticsearch Memory Issues**
   ```bash
   # Increase heap size in docker-compose.yml
   ES_JAVA_OPTS: "-Xms2g -Xmx2g"
   ```

3. **Spark Processing Errors**
   ```bash
   # Check Spark logs
   docker-compose logs spark-processor

   # Verify packages are available
   # Check src/spark/submit.sh for required dependencies
   ```

## 📈 Performance Tuning

### Kafka
- Adjust partition count based on expected load
- Configure retention policies
- Tune batch sizes for throughput

### Elasticsearch
- Configure appropriate shard counts
- Set up index lifecycle management
- Monitor cluster health

### Spark
- Adjust executor memory and cores
- Configure checkpointing intervals
- Tune batch intervals for latency vs. throughput

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📜 License

MIT License - see LICENSE file for details

## 📞 Support

For issues and questions:
1. Check the troubleshooting section
2. Review logs for error messages
3. Check service health endpoints
4. Create an issue in the repository