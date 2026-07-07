const { logStep, pause } = require('../lib/helpers');

async function runLogoutJourney(page) {
  logStep('logout', 'Logging out');
  await page.click('#btn-logout');
  await page.waitForURL('**/login');
  await page.waitForSelector('#page-login');
  await pause();
}

module.exports = { runLogoutJourney };
