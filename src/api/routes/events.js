const express = require('express');
const Joi = require('joi');
const geoip = require('geoip-lite');
const UAParser = require('ua-parser-js');
const { v4: uuidv4 } = require('uuid');

const { getKafkaService } = require('../services/kafka');
const { getElasticsearchService } = require('../services/elasticsearch');

const router = express.Router();

const eventSchema = Joi.object({
  event_id: Joi.string().optional(),
  event_name: Joi.string().required(),
  site_id: Joi.string().required(),
  user_id: Joi.string().required(),
  session_id: Joi.string().required(),
  timestamp: Joi.number().optional(),
  url: Joi.string().uri().required(),
  user_agent: Joi.string().optional(),
  screen_resolution: Joi.string().optional(),
  viewport_size: Joi.string().optional(),
  timezone: Joi.string().optional(),
  language: Joi.string().optional(),
  properties: Joi.object().optional()
});

const batchEventSchema = Joi.object({
  events: Joi.array().items(eventSchema).min(1).max(100).required()
});

function enrichEvent(event, req) {
  const enrichedEvent = { ...event };

  enrichedEvent.event_id = event.event_id || uuidv4();
  enrichedEvent.timestamp = event.timestamp || Date.now();

  const ip = req.ip || req.connection.remoteAddress || req.headers['x-forwarded-for'];
  if (ip && ip !== '127.0.0.1' && ip !== '::1') {
    const geo = geoip.lookup(ip);
    if (geo) {
      enrichedEvent.country = geo.country;
      enrichedEvent.city = geo.city;
      enrichedEvent.ip_address = ip;
    }
  }

  const userAgent = event.user_agent || req.headers['user-agent'];
  if (userAgent) {
    const parser = new UAParser(userAgent);
    const result = parser.getResult();

    enrichedEvent.device_type = result.device.type || 'desktop';
    enrichedEvent.browser = result.browser.name;
    enrichedEvent.browser_version = result.browser.version;
    enrichedEvent.os = result.os.name;
    enrichedEvent.os_version = result.os.version;
    enrichedEvent.user_agent = userAgent;
  }

  enrichedEvent.server_timestamp = Date.now();

  return enrichedEvent;
}

router.post('/', async (req, res) => {
  try {
    const { error, value } = batchEventSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        error: {
          message: 'Invalid request data',
          details: error.details
        }
      });
    }

    const { events } = value;
    const enrichedEvents = events.map(event => enrichEvent(event, req));

    const kafkaService = getKafkaService();
    const elasticsearchService = getElasticsearchService();

    await Promise.all([
      kafkaService.publishEvents(enrichedEvents),
      elasticsearchService.indexEvents(enrichedEvents)
    ]);

    res.status(201).json({
      success: true,
      message: 'Events processed successfully',
      count: enrichedEvents.length,
      events: enrichedEvents.map(e => ({
        event_id: e.event_id,
        event_name: e.event_name,
        timestamp: e.timestamp
      }))
    });

  } catch (error) {
    console.error('Error processing events:', error);
    res.status(500).json({
      error: {
        message: 'Failed to process events',
        details: error.message
      }
    });
  }
});

router.post('/single', async (req, res) => {
  try {
    const { error, value } = eventSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        error: {
          message: 'Invalid event data',
          details: error.details
        }
      });
    }

    const enrichedEvent = enrichEvent(value, req);

    const kafkaService = getKafkaService();
    const elasticsearchService = getElasticsearchService();

    await Promise.all([
      kafkaService.publishEvent(enrichedEvent),
      elasticsearchService.indexEvent(enrichedEvent)
    ]);

    res.status(201).json({
      success: true,
      message: 'Event processed successfully',
      event: {
        event_id: enrichedEvent.event_id,
        event_name: enrichedEvent.event_name,
        timestamp: enrichedEvent.timestamp
      }
    });

  } catch (error) {
    console.error('Error processing event:', error);
    res.status(500).json({
      error: {
        message: 'Failed to process event',
        details: error.message
      }
    });
  }
});

router.get('/validate', (req, res) => {
  res.json({
    success: true,
    message: 'Events endpoint is available',
    endpoints: {
      'POST /': 'Submit batch of events',
      'POST /single': 'Submit single event',
      'GET /validate': 'Validate endpoint availability'
    },
    schema: {
      event: eventSchema.describe(),
      batch: batchEventSchema.describe()
    }
  });
});

module.exports = router;