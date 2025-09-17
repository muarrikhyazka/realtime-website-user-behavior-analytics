import React, { useState, useEffect } from 'react';
import { useQuery } from 'react-query';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { analyticsApi } from '../services/api';

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8'];

const MetricCard = ({ title, value, change, color = 'blue' }) => (
  <div className="bg-white overflow-hidden shadow rounded-lg">
    <div className="p-5">
      <div className="flex items-center">
        <div className="flex-shrink-0">
          <div className={`w-8 h-8 rounded-md bg-${color}-500 flex items-center justify-center`}>
            <span className="text-white text-sm font-medium">
              {title.charAt(0)}
            </span>
          </div>
        </div>
        <div className="ml-5 w-0 flex-1">
          <dl>
            <dt className="text-sm font-medium text-gray-500 truncate">
              {title}
            </dt>
            <dd className="text-lg font-medium text-gray-900">
              {value}
            </dd>
          </dl>
        </div>
      </div>
      {change && (
        <div className="mt-3">
          <div className={`inline-flex items-baseline px-2.5 py-0.5 rounded-full text-sm font-medium ${
            change > 0 ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
          }`}>
            {change > 0 ? '+' : ''}{change}%
          </div>
        </div>
      )}
    </div>
  </div>
);

export default function Dashboard() {
  const [siteId, setSiteId] = useState('demo_site');
  const [timeRange, setTimeRange] = useState('24h');

  const { data: dashboardData, isLoading, error } = useQuery(
    ['dashboard', siteId, timeRange],
    () => analyticsApi.getDashboardData(siteId, timeRange),
    {
      refetchInterval: 30000,
    }
  );

  const formatTimeline = (timeline) => {
    return timeline?.map(item => ({
      ...item,
      time: new Date(item.timestamp).toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    })) || [];
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-indigo-500"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-md p-4">
        <div className="flex">
          <div className="ml-3">
            <h3 className="text-sm font-medium text-red-800">
              Error loading dashboard data
            </h3>
            <div className="mt-2 text-sm text-red-700">
              {error.response?.data?.error?.message || error.message}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const overview = dashboardData?.data?.overview || {};
  const timeline = formatTimeline(dashboardData?.data?.timeline);
  const topPages = dashboardData?.data?.top_pages || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-gray-900">Analytics Dashboard</h1>
        <div className="flex space-x-4">
          <select
            value={siteId}
            onChange={(e) => setSiteId(e.target.value)}
            className="block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm rounded-md"
          >
            <option value="demo_site">Demo Site</option>
            <option value="production_site">Production Site</option>
          </select>
          <select
            value={timeRange}
            onChange={(e) => setTimeRange(e.target.value)}
            className="block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm rounded-md"
          >
            <option value="5m">Last 5 minutes</option>
            <option value="1h">Last hour</option>
            <option value="24h">Last 24 hours</option>
            <option value="7d">Last 7 days</option>
          </select>
        </div>
      </div>

      {/* Metrics Cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          title="Active Users"
          value={overview.active_users?.toLocaleString() || '0'}
          color="blue"
        />
        <MetricCard
          title="Page Views"
          value={overview.page_views?.toLocaleString() || '0'}
          color="green"
        />
        <MetricCard
          title="Total Events"
          value={overview.total_events?.toLocaleString() || '0'}
          color="purple"
        />
        <MetricCard
          title="Avg Events/User"
          value={overview.avg_events_per_user?.toLocaleString() || '0'}
          color="yellow"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Timeline Chart */}
        <div className="bg-white overflow-hidden shadow rounded-lg">
          <div className="px-4 py-5 sm:p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">
              Activity Timeline
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={timeline}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="time" />
                <YAxis />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="unique_users"
                  stroke="#8884d8"
                  name="Unique Users"
                />
                <Line
                  type="monotone"
                  dataKey="events"
                  stroke="#82ca9d"
                  name="Events"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Top Pages Chart */}
        <div className="bg-white overflow-hidden shadow rounded-lg">
          <div className="px-4 py-5 sm:p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">
              Top Pages
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={topPages}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis
                  dataKey="url"
                  tick={{ fontSize: 12 }}
                  interval={0}
                  angle={-45}
                  textAnchor="end"
                  height={100}
                />
                <YAxis />
                <Tooltip />
                <Bar dataKey="page_views" fill="#8884d8" name="Page Views" />
                <Bar dataKey="unique_users" fill="#82ca9d" name="Unique Users" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Real-time Status */}
      <div className="bg-white overflow-hidden shadow rounded-lg">
        <div className="px-4 py-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-medium text-gray-900">
              Real-time Status
            </h3>
            <div className="flex items-center">
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
              <span className="ml-2 text-sm text-gray-500">Live</span>
            </div>
          </div>
          <div className="mt-4 text-sm text-gray-600">
            Last updated: {dashboardData?.data?.last_updated
              ? new Date(dashboardData.data.last_updated).toLocaleString()
              : 'N/A'
            }
          </div>
        </div>
      </div>

      {/* Top Pages Table */}
      <div className="bg-white shadow overflow-hidden sm:rounded-md">
        <div className="px-4 py-5 sm:px-6">
          <h3 className="text-lg leading-6 font-medium text-gray-900">
            Top Pages Details
          </h3>
        </div>
        <ul className="divide-y divide-gray-200">
          {topPages.slice(0, 10).map((page, index) => (
            <li key={index}>
              <div className="px-4 py-4 sm:px-6">
                <div className="flex items-center justify-between">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-indigo-600 truncate">
                      {page.url}
                    </p>
                  </div>
                  <div className="flex space-x-4 text-sm text-gray-500">
                    <span>{page.page_views} views</span>
                    <span>{page.unique_users} users</span>
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}