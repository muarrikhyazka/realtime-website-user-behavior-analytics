const express = require('express');
const Joi = require('joi');
const { getElasticsearchService } = require('../services/elasticsearch');

const router = express.Router();

const querySchema = Joi.object({
  site_id: Joi.string().required(),
  time_range: Joi.string().valid('5m', '15m', '1h', '6h', '24h', '7d', '30d').default('24h'),
  limit: Joi.number().integer().min(1).max(100).default(10)
});

router.get('/realtime/:siteId', async (req, res) => {
  try {
    const { siteId } = req.params;
    const { time_range = '5m' } = req.query;

    const elasticsearchService = getElasticsearchService();
    const metrics = await elasticsearchService.getRealtimeMetrics(siteId, time_range);

    const activeUsers = metrics.aggregations.active_users.value;
    const pageViews = metrics.aggregations.page_views.doc_count;
    const eventsOverTime = metrics.aggregations.events_over_time.buckets.map(bucket => ({
      timestamp: bucket.key,
      unique_users: bucket.unique_users.value,
      events: bucket.doc_count
    }));

    res.json({
      success: true,
      data: {
        site_id: siteId,
        time_range,
        metrics: {
          active_users: activeUsers,
          page_views: pageViews,
          total_events: metrics.hits.total.value
        },
        timeline: eventsOverTime
      }
    });

  } catch (error) {
    console.error('Error fetching realtime analytics:', error);
    res.status(500).json({
      error: {
        message: 'Failed to fetch realtime analytics',
        details: error.message
      }
    });
  }
});

router.get('/top-pages/:siteId', async (req, res) => {
  try {
    const { siteId } = req.params;
    const { time_range = '24h', limit = 10 } = req.query;

    const elasticsearchService = getElasticsearchService();
    const result = await elasticsearchService.getTopPages(siteId, time_range, parseInt(limit));

    const topPages = result.aggregations.top_pages.buckets.map(bucket => ({
      url: bucket.key,
      page_views: bucket.doc_count,
      unique_users: bucket.unique_users.value
    }));

    res.json({
      success: true,
      data: {
        site_id: siteId,
        time_range,
        top_pages: topPages
      }
    });

  } catch (error) {
    console.error('Error fetching top pages:', error);
    res.status(500).json({
      error: {
        message: 'Failed to fetch top pages',
        details: error.message
      }
    });
  }
});

router.post('/funnel/:siteId', async (req, res) => {
  try {
    const { siteId } = req.params;
    const { time_range = '24h' } = req.query;
    const { steps } = req.body;

    if (!steps || !Array.isArray(steps) || steps.length < 2) {
      return res.status(400).json({
        error: {
          message: 'Invalid funnel steps. Provide at least 2 steps.',
          example: {
            steps: [
              { event: 'page_view', properties: { url: '/landing' } },
              { event: 'click', properties: { element_type: 'button' } },
              { event: 'custom_purchase' }
            ]
          }
        }
      });
    }

    const elasticsearchService = getElasticsearchService();
    const result = await elasticsearchService.getFunnelAnalysis(siteId, steps, time_range);

    const funnelData = steps.map((step, index) => {
      const stepKey = `step_${index + 1}`;
      const stepResult = result.aggregations[stepKey];
      return {
        step: index + 1,
        event: step.event,
        properties: step.properties || {},
        users: stepResult ? stepResult.users.value : 0
      };
    });

    const conversionRates = funnelData.map((step, index) => {
      if (index === 0) return { ...step, conversion_rate: 100 };
      const previousStep = funnelData[0];
      const conversionRate = previousStep.users > 0
        ? ((step.users / previousStep.users) * 100).toFixed(2)
        : 0;
      return { ...step, conversion_rate: parseFloat(conversionRate) };
    });

    res.json({
      success: true,
      data: {
        site_id: siteId,
        time_range,
        funnel: conversionRates,
        total_conversion_rate: conversionRates.length > 1
          ? conversionRates[conversionRates.length - 1].conversion_rate
          : 0
      }
    });

  } catch (error) {
    console.error('Error analyzing funnel:', error);
    res.status(500).json({
      error: {
        message: 'Failed to analyze funnel',
        details: error.message
      }
    });
  }
});

router.get('/user-journey/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const { site_id } = req.query;

    if (!site_id) {
      return res.status(400).json({
        error: {
          message: 'site_id query parameter is required'
        }
      });
    }

    const elasticsearchService = getElasticsearchService();
    const result = await elasticsearchService.getUserJourney(userId, site_id);

    const journey = result.hits.hits.map(hit => {
      const event = hit._source;
      return {
        event_id: event.event_id,
        event_name: event.event_name,
        timestamp: event.timestamp,
        url: event.url,
        properties: event.properties || {}
      };
    });

    res.json({
      success: true,
      data: {
        user_id: userId,
        site_id,
        total_events: journey.length,
        journey
      }
    });

  } catch (error) {
    console.error('Error fetching user journey:', error);
    res.status(500).json({
      error: {
        message: 'Failed to fetch user journey',
        details: error.message
      }
    });
  }
});

router.get('/dashboard/:siteId', async (req, res) => {
  try {
    const { siteId } = req.params;
    const { time_range = '24h' } = req.query;

    const elasticsearchService = getElasticsearchService();

    const [realtimeMetrics, topPages] = await Promise.all([
      elasticsearchService.getRealtimeMetrics(siteId, time_range),
      elasticsearchService.getTopPages(siteId, time_range, 5)
    ]);

    const activeUsers = realtimeMetrics.aggregations.active_users.value;
    const pageViews = realtimeMetrics.aggregations.page_views.doc_count;
    const totalEvents = realtimeMetrics.hits.total.value;

    const eventsOverTime = realtimeMetrics.aggregations.events_over_time.buckets.map(bucket => ({
      timestamp: bucket.key,
      unique_users: bucket.unique_users.value,
      events: bucket.doc_count
    }));

    const pages = topPages.aggregations.top_pages.buckets.map(bucket => ({
      url: bucket.key,
      page_views: bucket.doc_count,
      unique_users: bucket.unique_users.value
    }));

    res.json({
      success: true,
      data: {
        site_id: siteId,
        time_range,
        overview: {
          active_users: activeUsers,
          page_views: pageViews,
          total_events: totalEvents,
          avg_events_per_user: activeUsers > 0 ? Math.round(totalEvents / activeUsers) : 0
        },
        timeline: eventsOverTime,
        top_pages: pages,
        last_updated: new Date().toISOString()
      }
    });

  } catch (error) {
    console.error('Error fetching dashboard data:', error);
    res.status(500).json({
      error: {
        message: 'Failed to fetch dashboard data',
        details: error.message
      }
    });
  }
});

router.get('/search', async (req, res) => {
  try {
    const { site_id, event_name, time_range = '24h', limit = 10, offset = 0 } = req.query;

    if (!site_id) {
      return res.status(400).json({
        error: {
          message: 'site_id query parameter is required'
        }
      });
    }

    const elasticsearchService = getElasticsearchService();

    const query = {
      query: {
        bool: {
          must: [
            { term: { site_id } },
            {
              range: {
                timestamp: {
                  gte: `now-${time_range}`
                }
              }
            }
          ]
        }
      },
      sort: [
        { timestamp: { order: 'desc' } }
      ]
    };

    if (event_name) {
      query.query.bool.must.push({ term: { event_name } });
    }

    const result = await elasticsearchService.search(
      process.env.ELASTICSEARCH_INDEX_EVENTS || 'user-events',
      query,
      { size: parseInt(limit), from: parseInt(offset) }
    );

    const events = result.hits.hits.map(hit => hit._source);

    res.json({
      success: true,
      data: {
        total: result.hits.total.value,
        events,
        pagination: {
          limit: parseInt(limit),
          offset: parseInt(offset),
          has_more: result.hits.total.value > (parseInt(offset) + parseInt(limit))
        }
      }
    });

  } catch (error) {
    console.error('Error searching events:', error);
    res.status(500).json({
      error: {
        message: 'Failed to search events',
        details: error.message
      }
    });
  }
});

module.exports = router;