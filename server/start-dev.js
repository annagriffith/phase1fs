const { spawn } = require('child_process');
const path = require('path');

const node = process.execPath;
const angularCli = path.join(__dirname, '..', 'node_modules', '@angular', 'cli', 'bin', 'ng.js');
const children = [
  spawn(node, [path.join(__dirname, 'server.js')], { stdio: 'inherit', env: process.env }),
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
