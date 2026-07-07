const { logStep, pause, DEFAULT_PASSWORD } = require('../lib/helpers');

async function runLoginJourney(page, { email, password = DEFAULT_PASSWORD }) {
  logStep('login', 'Opening /login');
  await page.goto('/login');
  await page.waitForSelector('#page-login');
  await pause();

  logStep('login', 'Submitting wrong password (login_failed)');
  await page.fill('#input-email', email);
  await page.fill('#input-password', 'wrong-password');
  await page.click('#btn-submit-login');
  await page.waitForSelector('#login-error');
  await pause();

  logStep('login', `Logging in as ${email} (user_logged_in)`);
  await page.fill('#input-email', email);
  await page.fill('#input-password', password);
  await page.click('#btn-submit-login');
  await page.waitForURL('**/tasks');
  await page.waitForSelector('#page-tasks');
  await pause();

  return { email, password };
}

module.exports = { runLoginJourney };
