class AnalyticsSDK {
  constructor(config = {}) {
    this.config = {
      apiEndpoint: config.apiEndpoint || 'http://localhost:3000/api/events',
      siteId: config.siteId || 'default',
      userId: config.userId || this.generateUserId(),
      sessionId: this.generateSessionId(),
      debug: config.debug || false,
      batchSize: config.batchSize || 10,
      flushInterval: config.flushInterval || 5000,
      autoTrack: config.autoTrack !== false,
      ...config
    };

    this.eventQueue = [];
    this.isInitialized = false;
    this.sessionStartTime = Date.now();
    this.lastActivityTime = Date.now();
    this.pageStartTime = Date.now();

    this.init();
  }

  init() {
    if (typeof window === 'undefined') {
      console.warn('Analytics SDK: Window object not available');
      return;
    }

    this.setupAutoTracking();
    this.startBatchProcessor();
    this.isInitialized = true;

    this.track('page_view', {
      url: window.location.href,
      title: document.title,
      referrer: document.referrer
    });

    if (this.config.debug) {
      console.log('Analytics SDK initialized', this.config);
    }
  }

  setupAutoTracking() {
    if (!this.config.autoTrack) return;

    this.trackClicks();
    this.trackScrolls();
    this.trackPageVisibility();
    this.trackPageUnload();
  }

  trackClicks() {
    document.addEventListener('click', (event) => {
      const element = event.target;
      const tagName = element.tagName.toLowerCase();

      if (tagName === 'a' || tagName === 'button' || element.onclick) {
        this.track('click', {
          element_type: tagName,
          element_id: element.id,
          element_class: element.className,
          element_text: element.textContent?.trim()?.substring(0, 100),
          x: event.clientX,
          y: event.clientY,
          url: tagName === 'a' ? element.href : null
        });
      }
    });
  }

  trackScrolls() {
    let maxScrollDepth = 0;
    let ticking = false;

    const updateScrollDepth = () => {
      const scrollDepth = Math.round(
        (window.scrollY / (document.documentElement.scrollHeight - window.innerHeight)) * 100
      );

      if (scrollDepth > maxScrollDepth) {
        maxScrollDepth = scrollDepth;

        if (maxScrollDepth % 25 === 0 && maxScrollDepth > 0) {
          this.track('scroll_depth', {
            depth: maxScrollDepth,
            max_depth: maxScrollDepth
          });
        }
      }
      ticking = false;
    };

    window.addEventListener('scroll', () => {
      this.lastActivityTime = Date.now();
      if (!ticking) {
        requestAnimationFrame(updateScrollDepth);
        ticking = true;
      }
    });
  }

  trackPageVisibility() {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.track('page_hidden', {
          time_on_page: Date.now() - this.pageStartTime
        });
      } else {
        this.track('page_visible', {});
        this.pageStartTime = Date.now();
      }
    });
  }

  trackPageUnload() {
    window.addEventListener('beforeunload', () => {
      this.track('page_unload', {
        time_on_page: Date.now() - this.pageStartTime,
        session_duration: Date.now() - this.sessionStartTime
      });
      this.flush();
    });
  }

  track(eventName, properties = {}) {
    if (!this.isInitialized && eventName !== 'page_view') {
      console.warn('Analytics SDK: Not initialized');
      return;
    }

    const event = {
      event_id: this.generateEventId(),
      event_name: eventName,
      site_id: this.config.siteId,
      user_id: this.config.userId,
      session_id: this.config.sessionId,
      timestamp: Date.now(),
      url: window.location.href,
      user_agent: navigator.userAgent,
      screen_resolution: `${window.screen.width}x${window.screen.height}`,
      viewport_size: `${window.innerWidth}x${window.innerHeight}`,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      language: navigator.language,
      properties: {
        ...properties,
        session_start_time: this.sessionStartTime,
        last_activity_time: this.lastActivityTime
      }
    };

    this.eventQueue.push(event);

    if (this.config.debug) {
      console.log('Event tracked:', event);
    }

    if (this.eventQueue.length >= this.config.batchSize) {
      this.flush();
    }
  }

  trackCustomEvent(eventName, properties = {}) {
    this.track(`custom_${eventName}`, properties);
  }

  trackFormSubmission(formElement, additionalData = {}) {
    const formData = new FormData(formElement);
    const fields = {};

    for (let [key, value] of formData.entries()) {
      fields[key] = typeof value === 'string' ? value.substring(0, 100) : '[file]';
    }

    this.track('form_submission', {
      form_id: formElement.id,
      form_class: formElement.className,
      form_action: formElement.action,
      form_method: formElement.method,
      field_count: Object.keys(fields).length,
      ...additionalData
    });
  }

  trackVideoEvent(videoElement, eventType, additionalData = {}) {
    this.track(`video_${eventType}`, {
      video_src: videoElement.src,
      video_duration: videoElement.duration,
      video_current_time: videoElement.currentTime,
      video_volume: videoElement.volume,
      ...additionalData
    });
  }

  flush() {
    if (this.eventQueue.length === 0) return;

    const events = [...this.eventQueue];
    this.eventQueue = [];

    this.sendEvents(events);
  }

  async sendEvents(events) {
    try {
      const response = await fetch(this.config.apiEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ events }),
        keepalive: true
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      if (this.config.debug) {
        console.log('Events sent successfully:', events.length);
      }
    } catch (error) {
      console.error('Failed to send events:', error);

      this.eventQueue.unshift(...events);
    }
  }

  startBatchProcessor() {
    setInterval(() => {
      if (this.eventQueue.length > 0) {
        this.flush();
      }
    }, this.config.flushInterval);
  }

  generateUserId() {
    let userId = localStorage.getItem('analytics_user_id');
    if (!userId) {
      userId = 'user_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
      localStorage.setItem('analytics_user_id', userId);
    }
    return userId;
  }

  generateSessionId() {
    return 'session_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }

  generateEventId() {
    return 'event_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }

  setUserId(userId) {
    this.config.userId = userId;
    localStorage.setItem('analytics_user_id', userId);
  }

  setSiteId(siteId) {
    this.config.siteId = siteId;
  }

  destroy() {
    this.flush();
    this.isInitialized = false;
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = AnalyticsSDK;
} else if (typeof window !== 'undefined') {
  window.AnalyticsSDK = AnalyticsSDK;
}