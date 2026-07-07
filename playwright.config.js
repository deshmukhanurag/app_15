/** @type {import('@playwright/test').PlaywrightTestConfig} */
module.exports = {
  use: {
    baseURL: process.env.BASE_URL || 'http://localhost:3005',
  },
  webServer: {
    command: 'npm start',
    url: process.env.BASE_URL || 'http://localhost:3005',
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
};
