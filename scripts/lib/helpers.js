const DEFAULT_PASSWORD = 'password123';

function parseArgs(argv) {
  const args = {
    baseUrl: process.env.BASE_URL || 'http://localhost:3005',
    runs: 1,
    headed: false,
    skipServerStart: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--base-url' && argv[i + 1]) {
      args.baseUrl = argv[++i];
    } else if (arg === '--runs' && argv[i + 1]) {
      args.runs = Math.max(1, parseInt(argv[++i], 10) || 1);
    } else if (arg === '--headed') {
      args.headed = true;
    } else if (arg === '--skip-server-start') {
      args.skipServerStart = true;
    }
  }

  return args;
}

function logStep(journey, action) {
  console.log(`[${journey}] ${action}`);
}

function pause(ms = 1500) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function uniqueEmail(runIndex) {
  const stamp = Date.now();
  return `novus+${stamp}+run${runIndex}@example.com`;
}

function futureDueDate(daysFromNow = 7) {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  return d.toISOString().slice(0, 10);
}

module.exports = {
  DEFAULT_PASSWORD,
  parseArgs,
  logStep,
  pause,
  uniqueEmail,
  futureDueDate,
};
