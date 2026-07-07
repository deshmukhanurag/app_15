const { logStep, pause, DEFAULT_PASSWORD } = require('../lib/helpers');

async function bypassNativeValidation(page) {
  await page.evaluate(() => {
    const email = document.getElementById('input-email');
    const password = document.getElementById('input-password');
    if (email) email.type = 'text';
    if (password) password.removeAttribute('minlength');
  });
}

async function runSignupJourney(page, { email, password = DEFAULT_PASSWORD }) {
  logStep('signup', 'Opening /signup');
  await page.goto('/signup');
  await page.waitForSelector('#page-signup');
  await pause();

  logStep('signup', 'Submitting invalid email (signup_failed / invalid_email)');
  await bypassNativeValidation(page);
  await page.fill('#input-email', 'not-an-email');
  await page.fill('#input-password', password);
  await page.click('#btn-submit-signup');
  await page.waitForSelector('#signup-error');
  await pause();

  logStep('signup', 'Submitting short password (signup_failed / password_too_short)');
  await bypassNativeValidation(page);
  await page.fill('#input-email', email);
  await page.fill('#input-password', 'short');
  await page.click('#btn-submit-signup');
  await page.waitForSelector('#signup-error');
  await pause();

  logStep('signup', `Creating account ${email} (user_signed_up)`);
  await page.fill('#input-email', email);
  await page.fill('#input-password', password);
  await page.click('#btn-submit-signup');
  await page.waitForURL('**/tasks');
  await page.waitForSelector('#page-tasks');
  await pause();

  return { email, password };
}

module.exports = { runSignupJourney };
