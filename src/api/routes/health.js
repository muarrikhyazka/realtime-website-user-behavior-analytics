const express = require('express');
const { getKafkaService } = require('../services/kafka');
const { getElasticsearchService } = require('../services/elasticsearch');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const kafkaService = getKafkaService();
    const elasticsearchService = getElasticsearchService();

    const health = {
      status: 'ok',
      timestamp: new Date().toISOString(),
      version: '1.0.0',
      services: {
        api: {
          status: 'up',
          uptime: process.uptime()
        },
        kafka: {
          status: kafkaService.isProducerConnected ? 'up' : 'down',
          connected: kafkaService.isProducerConnected
        },
        elasticsearch: {
          status: elasticsearchService.isConnected ? 'up' : 'down',
          connected: elasticsearchService.isConnected
        }
      }
    };

    const allServicesUp = Object.values(health.services).every(service => service.status === 'up');
    if (!allServicesUp) {
      health.status = 'degraded';
      res.status(503);
    }

    res.json(health);

  } catch (error) {
    console.error('Health check failed:', error);
    res.status(500).json({
      status: 'error',
      timestamp: new Date().toISOString(),
      error: error.message
    });
  }
});

router.get('/kafka', async (req, res) => {
  try {
    const kafkaService = getKafkaService();

    const topicMetadata = await kafkaService.getTopicMetadata(
      process.env.KAFKA_TOPIC_EVENTS || 'user-events'
    );

    res.json({
      status: 'ok',
      kafka: {
        producer_connected: kafkaService.isProducerConnected,
        consumer_connected: kafkaService.isConsumerConnected,
        topics: topicMetadata
      }
    });

  } catch (error) {
    console.error('Kafka health check failed:', error);
    res.status(500).json({
      status: 'error',
      error: error.message
    });
  }
});

router.get('/elasticsearch', async (req, res) => {
  try {
    const elasticsearchService = getElasticsearchService();

    const ping = await elasticsearchService.client.ping();
    const clusterHealth = await elasticsearchService.client.cluster.health();

    res.json({
      status: 'ok',
      elasticsearch: {
        connected: elasticsearchService.isConnected,
        cluster_status: clusterHealth.status,
        number_of_nodes: clusterHealth.number_of_nodes,
        ping: ping
      }
    });

  } catch (error) {
    console.error('Elasticsearch health check failed:', error);
    res.status(500).json({
      status: 'error',
      error: error.message
    });
  }
});

module.exports = router;