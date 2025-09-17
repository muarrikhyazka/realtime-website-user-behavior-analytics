const { Client } = require('@elastic/elasticsearch');

class ElasticsearchService {
  constructor() {
    this.client = new Client({
      node: process.env.ELASTICSEARCH_HOST || 'http://localhost:9200',
      requestTimeout: 30000,
      pingTimeout: 3000
    });

    this.isConnected = false;
  }

  async initialize() {
    try {
      await this.client.ping();
      console.log('Elasticsearch connection established');

      await this.createIndices();
      console.log('Elasticsearch indices created/verified');

      this.isConnected = true;
    } catch (error) {
      console.error('Failed to initialize Elasticsearch:', error);
      throw error;
    }
  }

  async createIndices() {
    const indices = [
      {
        index: process.env.ELASTICSEARCH_INDEX_EVENTS || 'user-events',
        body: {
          mappings: {
            properties: {
              event_id: { type: 'keyword' },
              event_name: { type: 'keyword' },
              site_id: { type: 'keyword' },
              user_id: { type: 'keyword' },
              session_id: { type: 'keyword' },
              timestamp: { type: 'date' },
              url: { type: 'text', analyzer: 'standard' },
              user_agent: { type: 'text' },
              screen_resolution: { type: 'keyword' },
              viewport_size: { type: 'keyword' },
              timezone: { type: 'keyword' },
              language: { type: 'keyword' },
              ip_address: { type: 'ip' },
              country: { type: 'keyword' },
              city: { type: 'keyword' },
              device_type: { type: 'keyword' },
              browser: { type: 'keyword' },
              os: { type: 'keyword' },
              properties: { type: 'object', enabled: true }
            }
          },
          settings: {
            number_of_shards: 1,
            number_of_replicas: 0
          }
        }
      },
      {
        index: process.env.ELASTICSEARCH_INDEX_SESSIONS || 'user-sessions',
        body: {
          mappings: {
            properties: {
              session_id: { type: 'keyword' },
              user_id: { type: 'keyword' },
              site_id: { type: 'keyword' },
              start_time: { type: 'date' },
              end_time: { type: 'date' },
              duration: { type: 'integer' },
              page_views: { type: 'integer' },
              events_count: { type: 'integer' },
              bounce: { type: 'boolean' },
              conversion: { type: 'boolean' },
              country: { type: 'keyword' },
              city: { type: 'keyword' },
              device_type: { type: 'keyword' },
              browser: { type: 'keyword' },
              os: { type: 'keyword' },
              traffic_source: { type: 'keyword' },
              landing_page: { type: 'text' },
              exit_page: { type: 'text' }
            }
          },
          settings: {
            number_of_shards: 1,
            number_of_replicas: 0
          }
        }
      },
      {
        index: process.env.ELASTICSEARCH_INDEX_AGGREGATES || 'user-aggregates',
        body: {
          mappings: {
            properties: {
              timestamp: { type: 'date' },
              site_id: { type: 'keyword' },
              metric_type: { type: 'keyword' },
              time_window: { type: 'keyword' },
              active_users: { type: 'integer' },
              page_views: { type: 'integer' },
              sessions: { type: 'integer' },
              bounce_rate: { type: 'float' },
              avg_session_duration: { type: 'float' },
              conversion_rate: { type: 'float' },
              top_pages: { type: 'object' },
              top_sources: { type: 'object' },
              device_breakdown: { type: 'object' },
              geo_breakdown: { type: 'object' }
            }
          },
          settings: {
            number_of_shards: 1,
            number_of_replicas: 0
          }
        }
      }
    ];

    for (const indexConfig of indices) {
      try {
        const { index, body } = indexConfig;
        const exists = await this.client.indices.exists({ index });

        if (!exists) {
          await this.client.indices.create({ index, body });
          console.log(`Index '${index}' created`);
        }
      } catch (error) {
        if (error.meta?.body?.error?.type !== 'resource_already_exists_exception') {
          throw error;
        }
      }
    }
  }

  async indexEvent(event) {
    if (!this.isConnected) {
      throw new Error('Elasticsearch not connected');
    }

    try {
      const response = await this.client.index({
        index: process.env.ELASTICSEARCH_INDEX_EVENTS || 'user-events',
        id: event.event_id,
        body: event
      });

      return response;
    } catch (error) {
      console.error('Failed to index event:', error);
      throw error;
    }
  }

  async indexEvents(events) {
    if (!this.isConnected) {
      throw new Error('Elasticsearch not connected');
    }

    try {
      const body = events.flatMap(event => [
        { index: { _index: process.env.ELASTICSEARCH_INDEX_EVENTS || 'user-events', _id: event.event_id } },
        event
      ]);

      const response = await this.client.bulk({
        body,
        refresh: true
      });

      if (response.errors) {
        console.error('Bulk indexing errors:', response.items.filter(item => item.index.error));
      }

      return response;
    } catch (error) {
      console.error('Failed to bulk index events:', error);
      throw error;
    }
  }

  async search(index, query, options = {}) {
    try {
      const response = await this.client.search({
        index,
        body: query,
        size: options.size || 100,
        from: options.from || 0,
        ...options
      });

      return response;
    } catch (error) {
      console.error('Search failed:', error);
      throw error;
    }
  }

  async getRealtimeMetrics(siteId, timeRange = '5m') {
    const query = {
      query: {
        bool: {
          must: [
            { term: { site_id: siteId } },
            {
              range: {
                timestamp: {
                  gte: `now-${timeRange}`
                }
              }
            }
          ]
        }
      },
      aggs: {
        active_users: {
          cardinality: {
            field: 'user_id'
          }
        },
        page_views: {
          filter: {
            term: { event_name: 'page_view' }
          }
        },
        events_over_time: {
          date_histogram: {
            field: 'timestamp',
            interval: '1m'
          },
          aggs: {
            unique_users: {
              cardinality: {
                field: 'user_id'
              }
            }
          }
        }
      }
    };

    return await this.search(process.env.ELASTICSEARCH_INDEX_EVENTS || 'user-events', query);
  }

  async getFunnelAnalysis(siteId, steps, timeRange = '24h') {
    const stepQueries = steps.map((step, index) => ({
      [`step_${index + 1}`]: {
        filter: {
          bool: {
            must: [
              { term: { site_id: siteId } },
              { term: { event_name: step.event } },
              step.properties ? { term: step.properties } : { match_all: {} },
              {
                range: {
                  timestamp: {
                    gte: `now-${timeRange}`
                  }
                }
              }
            ]
          }
        },
        aggs: {
          users: {
            cardinality: {
              field: 'user_id'
            }
          }
        }
      }
    }));

    const query = {
      size: 0,
      aggs: Object.assign({}, ...stepQueries)
    };

    return await this.search(process.env.ELASTICSEARCH_INDEX_EVENTS || 'user-events', query);
  }

  async getUserJourney(userId, siteId) {
    const query = {
      query: {
        bool: {
          must: [
            { term: { user_id: userId } },
            { term: { site_id: siteId } }
          ]
        }
      },
      sort: [
        { timestamp: { order: 'asc' } }
      ],
      size: 1000
    };

    return await this.search(process.env.ELASTICSEARCH_INDEX_EVENTS || 'user-events', query);
  }

  async getTopPages(siteId, timeRange = '24h', limit = 10) {
    const query = {
      query: {
        bool: {
          must: [
            { term: { site_id: siteId } },
            { term: { event_name: 'page_view' } },
            {
              range: {
                timestamp: {
                  gte: `now-${timeRange}`
                }
              }
            }
          ]
        }
      },
      aggs: {
        top_pages: {
          terms: {
            field: 'url.keyword',
            size: limit
          },
          aggs: {
            unique_users: {
              cardinality: {
                field: 'user_id'
              }
            }
          }
        }
      },
      size: 0
    };

    return await this.search(process.env.ELASTICSEARCH_INDEX_EVENTS || 'user-events', query);
  }

  async disconnect() {
    try {
      await this.client.close();
      this.isConnected = false;
      console.log('Elasticsearch connection closed');
    } catch (error) {
      console.error('Error disconnecting from Elasticsearch:', error);
    }
  }
}

let elasticsearchService = null;

const getElasticsearchService = () => {
  if (!elasticsearchService) {
    elasticsearchService = new ElasticsearchService();
  }
  return elasticsearchService;
};

const initializeElasticsearch = async () => {
  const es = getElasticsearchService();
  await es.initialize();
  return es;
};

module.exports = {
  ElasticsearchService,
  getElasticsearchService,
  initializeElasticsearch
};