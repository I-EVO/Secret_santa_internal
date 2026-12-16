import { openDb } from './src/db.js';
import { createApp } from './src/app.js';

const { NODE_ENV, PORT = 3000, JOIN_CODE, APP_URL, RENDER_EXTERNAL_URL } = process.env;
let { ADMIN_PASSWORD } = process.env;

if (!ADMIN_PASSWORD) {
  if (NODE_ENV === 'production') {
    console.error('ADMIN_PASSWORD is not set. Add it under Environment in Render.');
    process.exit(1);
  }
  ADMIN_PASSWORD = 'northpole';
  console.log('Local run: the /admin password is "northpole".');
}

const db = await openDb();
createApp(db, { adminPassword: ADMIN_PASSWORD, joinCode: JOIN_CODE, appUrl: APP_URL || RENDER_EXTERNAL_URL })
  .listen(PORT, () => console.log(`Secret Santa is running on port ${PORT}`));
