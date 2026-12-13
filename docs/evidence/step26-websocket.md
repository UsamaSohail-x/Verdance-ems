# WebSocket checks

13 December 2026. Tested locally in an isolated development copy.

- Five focused tests passed using npm.cmd run test:socket. Two independent Socket.IO clients negotiated WebSocket transport and received identical data. A simulated persistence failure withheld the batch. The remaining checks covered origin and credential rejection, account revocation, token expiry and reconnection after forced transport loss.
- A separate integration run used a disposable MongoDB 8.0.17 replica set, an Express HTTP server, two test accounts registered through the API and two instances of the frontend connection module. Both clients received the same sample timestamp and all 18 readings matched the committed MongoDB batch.
- Targeted ESLint and the frontend production build passed.

Both clients ran on one machine using Node.js. These checks do not establish separate-computer operation, browser acceptance or deployment success. The earlier application suite was not rerun.
