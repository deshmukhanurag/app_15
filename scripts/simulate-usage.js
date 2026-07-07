#!/usr/bin/env node

const { chromium } = require('@playwright/test');
const { parseArgs, logStep, pause, uniqueEmail } = require('./lib/helpers');
const { ensureServer } = require('./lib/server');
const { runSignupJourney } = require('./journeys/signup');
const { runLoginJourney } = require('./journeys/login');
const { runTasksJourney } = require('./journeys/tasks');
const { runLogoutJourney } = require('./journeys/logout');

async function runSingleJourney(browser, baseUrl, runIndex) {
  const email = uniqueEmail(runIndex);
  const context = await browser.newContext({ baseURL: baseUrl });
  context.setDefaultTimeout(15_000);
  context.setDefaultNavigationTimeout(15_000);
  const page = await context.newPage();

  try {
    console.log(`\n=== Run ${runIndex + 1}: ${email} ===\n`);

    const credentials = await runSignupJourney(page, { email });
    await runTasksJourney(page);
    await runLogoutJourney(page);
    await runLoginJourney(page, credentials);

    logStep('complete', `Run ${runIndex + 1} finished for ${email}`);
  } finally {
    await context.close();
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  let serverProcess = null;

  console.log('Novus usage simulator');
  console.log(`  base URL: ${args.baseUrl}`);
  console.log(`  runs: ${args.runs}`);
  console.log(`  headed: ${args.headed}`);

  try {
    serverProcess = await ensureServer(args.baseUrl, { skipServerStart: args.skipServerStart });

    const browser = await chromium.launch({
      headless: !args.headed,
      timeout: 60_000,
    });

    try {
      for (let i = 0; i < args.runs; i++) {
        await runSingleJourney(browser, args.baseUrl, i);
        if (i < args.runs - 1) {
          logStep('runner', 'Pausing before next run');
          await pause(2000);
        }
      }
    } finally {
      await browser.close();
    }

    console.log('\nAll runs completed. Check your app for recorded data.');
  } catch (err) {
    console.error('\nSimulator failed:', err.message);
    process.exitCode = 1;
  } finally {
    if (serverProcess) {
      console.log('Stopping started server process...');
      serverProcess.kill();
    }
  }
}

main();
