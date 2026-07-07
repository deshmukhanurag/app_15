const https = require('https');

const PENDO_HOST = 'data.pendo-dev.pendo-dev.com';
const PENDO_PATH = '/data/track';
const PENDO_INTEGRATION_KEY = '524cb308-367b-4a7a-9ee5-d0527635804c';

function pendoTrack(event, visitorId, properties) {
  const payload = JSON.stringify({
    type: 'track',
    event: event,
    visitorId: String(visitorId),
    accountId: 'system',
    timestamp: Date.now(),
    properties: properties || {},
  });

  const options = {
    hostname: PENDO_HOST,
    port: 443,
    path: PENDO_PATH,
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-pendo-integration-key': PENDO_INTEGRATION_KEY,
      'Content-Length': Buffer.byteLength(payload),
    },
  };

  try {
    const req = https.request(options, (res) => {
      res.resume(); // drain response
    });
    req.on('error', (err) => {
      console.error('[Pendo] track error:', err.message);
    });
    req.write(payload);
    req.end();
  } catch (err) {
    console.error('[Pendo] track error:', err.message);
  }
}

module.exports = { pendoTrack };
