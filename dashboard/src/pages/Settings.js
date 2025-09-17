import React, { useState } from 'react';
import { useQuery } from 'react-query';
import { analyticsApi } from '../services/api';

export default function Settings() {
  const [testEvent, setTestEvent] = useState({
    event_name: 'page_view',
    site_id: 'demo_site',
    user_id: 'test_user_123',
    session_id: 'test_session_123',
    url: 'https://example.com/test',
    properties: {}
  });

  const [testResult, setTestResult] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { data: healthData, isLoading: healthLoading } = useQuery(
    'health',
    () => analyticsApi.getHealth(),
    {
      refetchInterval: 30000,
    }
  );

  const handleTestEvent = async () => {
    setIsSubmitting(true);
    try {
      const response = await analyticsApi.submitSingleEvent(testEvent);
      setTestResult({
        success: true,
        data: response.data
      });
    } catch (error) {
      setTestResult({
        success: false,
        error: error.response?.data?.error?.message || error.message
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const updateTestEvent = (field, value) => {
    setTestEvent(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const health = healthData?.data;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        <p className="mt-1 text-sm text-gray-500">
          System configuration and testing tools
        </p>
      </div>

      {/* System Health */}
      <div className="bg-white shadow rounded-lg p-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">
          System Health
        </h3>

        {healthLoading ? (
          <div className="flex justify-center py-4">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500"></div>
          </div>
        ) : health ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-gray-700">Overall Status</span>
              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                health.status === 'ok'
                  ? 'bg-green-100 text-green-800'
                  : 'bg-red-100 text-red-800'
              }`}>
                {health.status}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {Object.entries(health.services || {}).map(([service, serviceHealth]) => (
                <div key={service} className="border border-gray-200 rounded-lg p-4">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-sm font-medium text-gray-900 capitalize">
                      {service}
                    </h4>
                    <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                      serviceHealth.status === 'up'
                        ? 'bg-green-100 text-green-800'
                        : 'bg-red-100 text-red-800'
                    }`}>
                      {serviceHealth.status}
                    </span>
                  </div>

                  {service === 'api' && serviceHealth.uptime && (
                    <p className="text-xs text-gray-500">
                      Uptime: {Math.round(serviceHealth.uptime)}s
                    </p>
                  )}

                  <p className="text-xs text-gray-500">
                    Connected: {serviceHealth.connected ? 'Yes' : 'No'}
                  </p>
                </div>
              ))}
            </div>

            <div className="text-xs text-gray-500">
              Last updated: {new Date(health.timestamp).toLocaleString()}
            </div>
          </div>
        ) : (
          <div className="text-red-600">Failed to load health status</div>
        )}
      </div>

      {/* Event Testing */}
      <div className="bg-white shadow rounded-lg p-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">
          Test Event Submission
        </h3>

        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-gray-700">
                Event Name
              </label>
              <select
                value={testEvent.event_name}
                onChange={(e) => updateTestEvent('event_name', e.target.value)}
                className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm rounded-md"
              >
                <option value="page_view">page_view</option>
                <option value="click">click</option>
                <option value="scroll_depth">scroll_depth</option>
                <option value="custom_test">custom_test</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700">
                Site ID
              </label>
              <input
                type="text"
                value={testEvent.site_id}
                onChange={(e) => updateTestEvent('site_id', e.target.value)}
                className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700">
                User ID
              </label>
              <input
                type="text"
                value={testEvent.user_id}
                onChange={(e) => updateTestEvent('user_id', e.target.value)}
                className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700">
                Session ID
              </label>
              <input
                type="text"
                value={testEvent.session_id}
                onChange={(e) => updateTestEvent('session_id', e.target.value)}
                className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">
              URL
            </label>
            <input
              type="url"
              value={testEvent.url}
              onChange={(e) => updateTestEvent('url', e.target.value)}
              className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
            />
          </div>

          <div className="flex justify-between items-center">
            <button
              onClick={handleTestEvent}
              disabled={isSubmitting}
              className={`px-4 py-2 rounded-md text-sm font-medium ${
                isSubmitting
                  ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                  : 'bg-indigo-600 hover:bg-indigo-700 text-white'
              }`}
            >
              {isSubmitting ? 'Submitting...' : 'Submit Test Event'}
            </button>

            <button
              onClick={() => {
                updateTestEvent('user_id', `test_user_${Date.now()}`);
                updateTestEvent('session_id', `test_session_${Date.now()}`);
              }}
              className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Generate New IDs
            </button>
          </div>

          {/* Test Result */}
          {testResult && (
            <div className={`p-4 rounded-md ${
              testResult.success
                ? 'bg-green-50 border border-green-200'
                : 'bg-red-50 border border-red-200'
            }`}>
              <h4 className={`text-sm font-medium ${
                testResult.success ? 'text-green-800' : 'text-red-800'
              }`}>
                {testResult.success ? 'Event Submitted Successfully' : 'Event Submission Failed'}
              </h4>
              <pre className={`mt-2 text-xs ${
                testResult.success ? 'text-green-700' : 'text-red-700'
              } whitespace-pre-wrap`}>
                {JSON.stringify(testResult.success ? testResult.data : testResult.error, null, 2)}
              </pre>
            </div>
          )}
        </div>
      </div>

      {/* Configuration */}
      <div className="bg-white shadow rounded-lg p-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">
          Configuration
        </h3>

        <div className="space-y-4">
          <div>
            <h4 className="text-sm font-medium text-gray-700 mb-2">
              API Endpoint
            </h4>
            <code className="block w-full p-3 bg-gray-100 border border-gray-300 rounded-md text-sm">
              {process.env.REACT_APP_API_URL || 'http://localhost:3000/api'}
            </code>
          </div>

          <div>
            <h4 className="text-sm font-medium text-gray-700 mb-2">
              SDK Integration
            </h4>
            <div className="bg-gray-100 border border-gray-300 rounded-md p-3">
              <pre className="text-sm text-gray-800 whitespace-pre-wrap">
{`<!-- Add this to your website -->
<script src="/analytics-sdk.min.js"></script>
<script>
  const analytics = new AnalyticsSDK({
    apiEndpoint: '${process.env.REACT_APP_API_URL || 'http://localhost:3000/api'}/events',
    siteId: 'your_site_id',
    debug: false
  });
</script>`}
              </pre>
            </div>
          </div>

          <div>
            <h4 className="text-sm font-medium text-gray-700 mb-2">
              Environment
            </h4>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="text-sm">
                <span className="font-medium">Node Environment:</span> {process.env.NODE_ENV || 'development'}
              </div>
              <div className="text-sm">
                <span className="font-medium">Build Version:</span> {process.env.REACT_APP_VERSION || '1.0.0'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Documentation Links */}
      <div className="bg-blue-50 border border-blue-200 rounded-md p-4">
        <div className="flex">
          <div className="ml-3">
            <h3 className="text-sm font-medium text-blue-800">
              Documentation & Resources
            </h3>
            <div className="mt-2 text-sm text-blue-700">
              <ul className="list-disc list-inside space-y-1">
                <li>API Documentation: Check the /api/health endpoint for service status</li>
                <li>Event Schema: Use the validation endpoint at /api/events/validate</li>
                <li>Analytics Queries: Explore different time ranges and site IDs</li>
                <li>Funnel Setup: Create custom conversion funnels with multiple steps</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}