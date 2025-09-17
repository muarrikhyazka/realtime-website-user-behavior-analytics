const { Kafka } = require('kafkajs');

class KafkaService {
  constructor() {
    this.kafka = new Kafka({
      clientId: 'analytics-api',
      brokers: (process.env.KAFKA_BROKERS || 'localhost:9092').split(',')
    });

    this.producer = this.kafka.producer({
      allowAutoTopicCreation: true,
      transactionTimeout: 30000
    });

    this.consumer = this.kafka.consumer({
      groupId: process.env.KAFKA_GROUP_ID || 'analytics-processor'
    });

    this.isProducerConnected = false;
    this.isConsumerConnected = false;
  }

  async initialize() {
    try {
      await this.producer.connect();
      this.isProducerConnected = true;
      console.log('Kafka Producer connected');

      await this.createTopics();
      console.log('Kafka topics created/verified');

    } catch (error) {
      console.error('Failed to initialize Kafka:', error);
      throw error;
    }
  }

  async createTopics() {
    const admin = this.kafka.admin();
    await admin.connect();

    const topics = [
      {
        topic: process.env.KAFKA_TOPIC_EVENTS || 'user-events',
        numPartitions: 3,
        replicationFactor: 1
      },
      {
        topic: process.env.KAFKA_TOPIC_PROCESSED || 'processed-events',
        numPartitions: 3,
        replicationFactor: 1
      }
    ];

    await admin.createTopics({
      topics,
      waitForLeaders: true
    });

    await admin.disconnect();
  }

  async publishEvent(event) {
    if (!this.isProducerConnected) {
      throw new Error('Kafka producer not connected');
    }

    try {
      const message = {
        partition: this.getPartition(event.user_id),
        key: event.user_id,
        value: JSON.stringify(event),
        timestamp: event.timestamp?.toString()
      };

      await this.producer.send({
        topic: process.env.KAFKA_TOPIC_EVENTS || 'user-events',
        messages: [message]
      });

      return true;
    } catch (error) {
      console.error('Failed to publish event to Kafka:', error);
      throw error;
    }
  }

  async publishEvents(events) {
    if (!this.isProducerConnected) {
      throw new Error('Kafka producer not connected');
    }

    try {
      const messages = events.map(event => ({
        partition: this.getPartition(event.user_id),
        key: event.user_id,
        value: JSON.stringify(event),
        timestamp: event.timestamp?.toString()
      }));

      await this.producer.send({
        topic: process.env.KAFKA_TOPIC_EVENTS || 'user-events',
        messages
      });

      return true;
    } catch (error) {
      console.error('Failed to publish events to Kafka:', error);
      throw error;
    }
  }

  getPartition(userId) {
    const hash = this.simpleHash(userId);
    return hash % 3;
  }

  simpleHash(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash);
  }

  async startConsumer(topics, onMessage) {
    try {
      await this.consumer.connect();
      await this.consumer.subscribe({ topics });

      await this.consumer.run({
        eachMessage: async ({ topic, partition, message }) => {
          try {
            const event = JSON.parse(message.value.toString());
            await onMessage(event, { topic, partition, offset: message.offset });
          } catch (error) {
            console.error('Error processing message:', error);
          }
        }
      });

      this.isConsumerConnected = true;
      console.log('Kafka Consumer started');
    } catch (error) {
      console.error('Failed to start Kafka consumer:', error);
      throw error;
    }
  }

  async disconnect() {
    try {
      if (this.isProducerConnected) {
        await this.producer.disconnect();
        this.isProducerConnected = false;
      }

      if (this.isConsumerConnected) {
        await this.consumer.disconnect();
        this.isConsumerConnected = false;
      }

      console.log('Kafka connections closed');
    } catch (error) {
      console.error('Error disconnecting from Kafka:', error);
    }
  }

  async getTopicMetadata(topic) {
    const admin = this.kafka.admin();
    await admin.connect();

    try {
      const metadata = await admin.fetchTopicMetadata({ topics: [topic] });
      return metadata;
    } finally {
      await admin.disconnect();
    }
  }
}

let kafkaService = null;

const getKafkaService = () => {
  if (!kafkaService) {
    kafkaService = new KafkaService();
  }
  return kafkaService;
};

const initializeKafka = async () => {
  const kafka = getKafkaService();
  await kafka.initialize();
  return kafka;
};

module.exports = {
  KafkaService,
  getKafkaService,
  initializeKafka
};