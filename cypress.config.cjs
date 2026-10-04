const { defineConfig } = require('cypress');
const { io } = require('socket.io-client');
const fs = require('node:fs');
const path = require('node:path');

const apiUrl = 'http://127.0.0.1:3100';
let socketPeer;

function connectSocketPeer({ email, password, groupId = 2001, channelId = 2001 }) {
  return fetch(`${apiUrl}/api/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  }).then(async (response) => {
    if (!response.ok) throw new Error(`Socket peer login failed with status ${response.status}.`);
    const { user } = await response.json();
    socketPeer = io(apiUrl, { auth: { userId: user.id }, reconnection: false });
    await new Promise((resolve, reject) => {
      socketPeer.once('connect', resolve);
      socketPeer.once('connect_error', reject);
    });
    const joined = await new Promise((resolve) => socketPeer.emit('join-channel', { groupId, channelId }, resolve));
    if (!joined?.ok) throw new Error('Socket peer could not join the screenshot channel.');
  });
}

module.exports = defineConfig({
  video: false,
  screenshotOnRunFailure: true,
  screenshotsFolder: 'design/submission-screenshots',
  trashAssetsBeforeRuns: false,
  e2e: {
    baseUrl: 'http://127.0.0.1:4201',
    specPattern: 'cypress/e2e/**/*.cy.js',
    supportFile: false,
    defaultCommandTimeout: 10000,
    setupNodeEvents(on) {
      on('task', {
        async startTypingPeer(options) {
          await connectSocketPeer(options);
          socketPeer.emit('typing', { isTyping: true });
          return null;
        },
        async sendSocketPeerMessage({ content, ...options }) {
          await connectSocketPeer(options);
          socketPeer.emit('send-message', { type: 'text', content });
          return null;
        },
        stopSocketPeer() {
          socketPeer?.disconnect();
          socketPeer = null;
          return null;
        },
      });
      on('after:run', () => {
        const outputDirectory = path.join(__dirname, 'design', 'submission-screenshots');
        const specDirectory = path.join(outputDirectory, 'workflows.cy.js');
        if (!fs.existsSync(specDirectory)) return;
        for (const filename of fs.readdirSync(specDirectory)) {
          if (filename.endsWith('.png')) {
            fs.renameSync(path.join(specDirectory, filename), path.join(outputDirectory, filename));
          }
        }
        fs.rmSync(specDirectory, { recursive: true, force: true });
      });
    },
  },
});
