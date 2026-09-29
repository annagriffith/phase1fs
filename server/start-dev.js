const { spawn } = require('child_process');
const path = require('path');
const crypto = require('crypto');

const node = process.execPath;
const angularCli = path.join(__dirname, '..', 'node_modules', '@angular', 'cli', 'bin', 'ng.js');
const apiEnvironment = { ...process.env };
if (!apiEnvironment.JWT_SECRET) {
  apiEnvironment.JWT_SECRET = crypto.randomBytes(32).toString('hex');
  console.log('[development] Using an ephemeral JWT secret; sessions end when the API restarts.');
}
const children = [
  spawn(node, [path.join(__dirname, 'server.js')], { stdio: 'inherit', env: apiEnvironment }),
  spawn(node, [angularCli, 'serve'], { stdio: 'inherit' }),
];

function stopChildren() {
  for (const child of children) {
    if (!child.killed) {
      child.kill();
    }
  }
}

process.on('SIGINT', () => {
  stopChildren();
  process.exit(0);
});

process.on('SIGTERM', () => {
  stopChildren();
  process.exit(0);
});

for (const child of children) {
  child.on('exit', (code) => {
    if (code && code !== 0) {
      stopChildren();
      process.exitCode = code;
    }
  });
}
