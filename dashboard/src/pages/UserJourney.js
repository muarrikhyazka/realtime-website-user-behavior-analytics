import React, { useState } from 'react';
import { useQuery } from 'react-query';
import { analyticsApi } from '../services/api';

export default function UserJourney() {
  const [userId, setUserId] = useState('');
  const [siteId, setSiteId] = useState('demo_site');

  const { data: journeyData, isLoading, error } = useQuery(
    ['userJourney', userId, siteId],
    () => analyticsApi.getUserJourney(userId, siteId),
    {
      enabled: !!userId && !!siteId,
    }
  );

  const journey = journeyData?.data?.data?.journey || [];

  const getEventIcon = (eventName) => {
    const icons = {
      page_view: '👁️',
      click: '👆',
      scroll_depth: '📜',
      form_submission: '📝',
      video_play: '▶️',
      video_pause: '⏸️',
      custom_purchase: '🛒',
      custom_signup: '📊',
    };
    return icons[eventName] || '📊';
  };

  const getEventColor = (eventName) => {
    const colors = {
      page_view: 'bg-blue-100 text-blue-800',
      click: 'bg-green-100 text-green-800',
      scroll_depth: 'bg-purple-100 text-purple-800',
      form_submission: 'bg-yellow-100 text-yellow-800',
      video_play: 'bg-red-100 text-red-800',
      video_pause: 'bg-red-100 text-red-800',
      custom_purchase: 'bg-indigo-100 text-indigo-800',
      custom_signup: 'bg-pink-100 text-pink-800',
    };
    return colors[eventName] || 'bg-gray-100 text-gray-800';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">User Journey</h1>
        <p className="mt-1 text-sm text-gray-500">
          Track individual user behavior patterns and event sequences
        </p>
      </div>

      {/* Search Form */}
      <div className="bg-white shadow rounded-lg p-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">
          Search User Journey
        </h3>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="block text-sm font-medium text-gray-700">
              User ID
            </label>
            <input
              type="text"
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              placeholder="Enter user ID to track their journey"
              className="mt-1 block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">
              Site ID
            </label>
            <select
              value={siteId}
              onChange={(e) => setSiteId(e.target.value)}
              className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm rounded-md"
            >
              <option value="demo_site">Demo Site</option>
              <option value="production_site">Production Site</option>
            </select>
          </div>
        </div>

        {!userId && (
          <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-md">
            <div className="flex">
              <div className="ml-3">
                <h3 className="text-sm font-medium text-blue-800">
                  How to find User IDs
                </h3>
                <div className="mt-2 text-sm text-blue-700">
                  <p>You can find user IDs in the Analytics page or by looking at recent events. User IDs typically look like "user_1234567890_abc123def"</p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Loading State */}
      {isLoading && (
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-indigo-500"></div>
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-md p-4">
          <div className="flex">
            <div className="ml-3">
              <h3 className="text-sm font-medium text-red-800">
                Error loading user journey
              </h3>
              <div className="mt-2 text-sm text-red-700">
                {error.response?.data?.error?.message || error.message}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Journey Results */}
      {journeyData && (
        <div className="bg-white shadow rounded-lg p-6">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-lg font-medium text-gray-900">
              Journey for User: {journeyData.data.data.user_id}
            </h3>
            <div className="text-sm text-gray-500">
              {journeyData.data.data.total_events} events
            </div>
          </div>

          {journey.length === 0 ? (
            <div className="text-center py-12">
              <div className="text-sm text-gray-500">
                No events found for this user
              </div>
            </div>
          ) : (
            <div className="flow-root">
              <ul className="-mb-8">
                {journey.map((event, eventIdx) => (
                  <li key={event.event_id || eventIdx}>
                    <div className="relative pb-8">
                      {eventIdx !== journey.length - 1 ? (
                        <span
                          className="absolute top-5 left-5 -ml-px h-full w-0.5 bg-gray-200"
                          aria-hidden="true"
                        />
                      ) : null}
                      <div className="relative flex items-start space-x-3">
                        <div className="relative">
                          <div className="h-10 w-10 rounded-full bg-gray-400 flex items-center justify-center ring-8 ring-white">
                            <span className="text-lg">
                              {getEventIcon(event.event_name)}
                            </span>
                          </div>
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center space-x-2">
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getEventColor(event.event_name)}`}>
                              {event.event_name}
                            </span>
                            <span className="text-sm text-gray-500">
                              {new Date(event.timestamp).toLocaleString()}
                            </span>
                          </div>

                          <div className="mt-2">
                            <p className="text-sm text-gray-600">
                              <strong>URL:</strong> {event.url}
                            </p>

                            {event.properties && Object.keys(event.properties).length > 0 && (
                              <div className="mt-2">
                                <p className="text-xs font-medium text-gray-700 mb-1">Properties:</p>
                                <div className="bg-gray-50 rounded-md p-2">
                                  <pre className="text-xs text-gray-600 whitespace-pre-wrap">
                                    {JSON.stringify(event.properties, null, 2)}
                                  </pre>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Journey Statistics */}
      {journey.length > 0 && (
        <div className="bg-white shadow rounded-lg p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">
            Journey Statistics
          </h3>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div className="text-center">
              <div className="text-2xl font-bold text-indigo-600">
                {journey.length}
              </div>
              <div className="text-sm text-gray-500">Total Events</div>
            </div>

            <div className="text-center">
              <div className="text-2xl font-bold text-green-600">
                {new Set(journey.map(e => e.url)).size}
              </div>
              <div className="text-sm text-gray-500">Unique Pages</div>
            </div>

            <div className="text-center">
              <div className="text-2xl font-bold text-purple-600">
                {journey.filter(e => e.event_name === 'page_view').length}
              </div>
              <div className="text-sm text-gray-500">Page Views</div>
            </div>

            <div className="text-center">
              <div className="text-2xl font-bold text-orange-600">
                {journey.filter(e => e.event_name === 'click').length}
              </div>
              <div className="text-sm text-gray-500">Clicks</div>
            </div>
          </div>

          {/* Event Type Breakdown */}
          <div className="mt-6">
            <h4 className="text-md font-medium text-gray-900 mb-3">
              Event Breakdown
            </h4>
            <div className="space-y-2">
              {Object.entries(
                journey.reduce((acc, event) => {
                  acc[event.event_name] = (acc[event.event_name] || 0) + 1;
                  return acc;
                }, {})
              ).map(([eventName, count]) => (
                <div key={eventName} className="flex justify-between items-center">
                  <div className="flex items-center space-x-2">
                    <span className="text-lg">{getEventIcon(eventName)}</span>
                    <span className="text-sm font-medium text-gray-900">
                      {eventName}
                    </span>
                  </div>
                  <span className="text-sm text-gray-500">{count} events</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}