import React, { useState } from 'react';
import { useQuery } from 'react-query';
import { analyticsApi } from '../services/api';

const defaultSteps = [
  { event: 'page_view', properties: {} },
  { event: 'click', properties: {} },
  { event: 'custom_purchase', properties: {} }
];

export default function Funnel() {
  const [siteId, setSiteId] = useState('demo_site');
  const [timeRange, setTimeRange] = useState('24h');
  const [steps, setSteps] = useState(defaultSteps);

  const { data: funnelData, isLoading, error, refetch } = useQuery(
    ['funnel', siteId, timeRange, steps],
    () => analyticsApi.getFunnelAnalysis(siteId, steps, timeRange),
    {
      enabled: steps.length >= 2,
      refetchInterval: 60000,
    }
  );

  const addStep = () => {
    setSteps([...steps, { event: '', properties: {} }]);
  };

  const removeStep = (index) => {
    if (steps.length > 2) {
      setSteps(steps.filter((_, i) => i !== index));
    }
  };

  const updateStep = (index, field, value) => {
    const updatedSteps = [...steps];
    if (field === 'event') {
      updatedSteps[index].event = value;
    } else if (field.startsWith('property_')) {
      const propertyKey = field.replace('property_', '');
      updatedSteps[index].properties[propertyKey] = value;
    }
    setSteps(updatedSteps);
  };

  const funnel = funnelData?.data?.data?.funnel || [];

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-indigo-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-gray-900">Funnel Analysis</h1>
        <button
          onClick={() => refetch()}
          className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-md text-sm font-medium"
        >
          Refresh Analysis
        </button>
      </div>

      {/* Configuration */}
      <div className="bg-white shadow rounded-lg p-6">
        <h3 className="text-lg font-medium text-gray-900 mb-4">
          Funnel Configuration
        </h3>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 mb-6">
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

          <div>
            <label className="block text-sm font-medium text-gray-700">
              Time Range
            </label>
            <select
              value={timeRange}
              onChange={(e) => setTimeRange(e.target.value)}
              className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm rounded-md"
            >
              <option value="1h">Last hour</option>
              <option value="24h">Last 24 hours</option>
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
            </select>
          </div>
        </div>

        {/* Steps Configuration */}
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h4 className="text-md font-medium text-gray-900">Funnel Steps</h4>
            <button
              onClick={addStep}
              className="bg-green-600 hover:bg-green-700 text-white px-3 py-1 rounded-md text-sm font-medium"
            >
              Add Step
            </button>
          </div>

          {steps.map((step, index) => (
            <div key={index} className="flex items-center space-x-4 p-4 border border-gray-200 rounded-md">
              <div className="flex-shrink-0 w-8 h-8 bg-indigo-500 text-white rounded-full flex items-center justify-center text-sm font-medium">
                {index + 1}
              </div>

              <div className="flex-1">
                <input
                  type="text"
                  value={step.event}
                  onChange={(e) => updateStep(index, 'event', e.target.value)}
                  placeholder="Event name (e.g., page_view, click, custom_purchase)"
                  className="block w-full border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                />
              </div>

              {steps.length > 2 && (
                <button
                  onClick={() => removeStep(index)}
                  className="text-red-600 hover:text-red-800 text-sm font-medium"
                >
                  Remove
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Error Display */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-md p-4">
          <div className="flex">
            <div className="ml-3">
              <h3 className="text-sm font-medium text-red-800">
                Error analyzing funnel
              </h3>
              <div className="mt-2 text-sm text-red-700">
                {error.response?.data?.error?.message || error.message}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Funnel Visualization */}
      {funnel.length > 0 && (
        <div className="bg-white shadow rounded-lg p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-6">
            Funnel Results
          </h3>

          <div className="space-y-4">
            {funnel.map((step, index) => {
              const isFirst = index === 0;
              const width = isFirst ? 100 : step.conversion_rate;

              return (
                <div key={index} className="relative">
                  <div className="flex items-center space-x-4">
                    <div className="flex-shrink-0 w-8 h-8 bg-indigo-500 text-white rounded-full flex items-center justify-center text-sm font-medium">
                      {step.step}
                    </div>

                    <div className="flex-1">
                      <div className="flex justify-between items-center mb-2">
                        <h4 className="text-sm font-medium text-gray-900">
                          {step.event}
                        </h4>
                        <div className="text-sm text-gray-500">
                          {step.users.toLocaleString()} users ({step.conversion_rate}%)
                        </div>
                      </div>

                      <div className="w-full bg-gray-200 rounded-full h-8 relative overflow-hidden">
                        <div
                          className="bg-indigo-600 h-8 rounded-full transition-all duration-500 flex items-center justify-center"
                          style={{ width: `${width}%` }}
                        >
                          <span className="text-white text-xs font-medium">
                            {step.users.toLocaleString()}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Drop-off indicator */}
                  {index < funnel.length - 1 && (
                    <div className="ml-4 mt-2 flex items-center text-sm text-gray-500">
                      <span className="text-red-600">
                        ↓ {((funnel[index].users - funnel[index + 1].users) / funnel[index].users * 100).toFixed(1)}% drop-off
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Summary */}
          <div className="mt-8 pt-6 border-t border-gray-200">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="text-center">
                <div className="text-2xl font-bold text-indigo-600">
                  {funnel[0]?.users?.toLocaleString() || '0'}
                </div>
                <div className="text-sm text-gray-500">Started Funnel</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600">
                  {funnel[funnel.length - 1]?.users?.toLocaleString() || '0'}
                </div>
                <div className="text-sm text-gray-500">Completed Funnel</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-purple-600">
                  {funnelData?.data?.data?.total_conversion_rate?.toFixed(1) || '0'}%
                </div>
                <div className="text-sm text-gray-500">Overall Conversion</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Example Configuration */}
      <div className="bg-blue-50 border border-blue-200 rounded-md p-4">
        <div className="flex">
          <div className="ml-3">
            <h3 className="text-sm font-medium text-blue-800">
              Example Funnel Configuration
            </h3>
            <div className="mt-2 text-sm text-blue-700">
              <p>Try these common funnel steps:</p>
              <ul className="mt-1 list-disc list-inside space-y-1">
                <li>Step 1: page_view (Landing page visit)</li>
                <li>Step 2: click (Call-to-action click)</li>
                <li>Step 3: custom_signup (User registration)</li>
                <li>Step 4: custom_purchase (Purchase completion)</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}