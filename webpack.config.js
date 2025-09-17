const path = require('path');

module.exports = {
  entry: './src/tracker/analytics-sdk.js',
  output: {
    filename: 'analytics-sdk.min.js',
    path: path.resolve(__dirname, 'dist'),
    library: 'AnalyticsSDK',
    libraryTarget: 'umd',
    libraryExport: 'default'
  },
  module: {
    rules: [
      {
        test: /\.js$/,
        exclude: /node_modules/,
        use: {
          loader: 'babel-loader',
          options: {
            presets: ['@babel/preset-env']
          }
        }
      }
    ]
  },
  mode: 'production',
  optimization: {
    minimize: true
  }
};