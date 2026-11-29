const serverless = require('serverless-http');
const { app } = require('../../api/index');

const apiHandler = serverless(app);

const FUNCTION_PREFIX = '/.netlify/functions/api';

function getApiPath(event) {
  const rawUrl = event.rawUrl || event.rawURL;
  let requestPath = event.path || '/';

  if (rawUrl) {
    try {
      requestPath = new URL(rawUrl).pathname;
    } catch (error) {
      console.warn('Could not parse Netlify request URL; using event path.');
    }
  }

  if (requestPath.startsWith(FUNCTION_PREFIX)) {
    requestPath = requestPath.slice(FUNCTION_PREFIX.length) || '/';
  }

  if (requestPath === '/') return '/api';
  if (requestPath === '/api' || requestPath.startsWith('/api/')) return requestPath;
  return `/api${requestPath.startsWith('/') ? requestPath : `/${requestPath}`}`;
}

exports.handler = (event, context) =>
  apiHandler({ ...event, path: getApiPath(event) }, context);
