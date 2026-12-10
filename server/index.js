import './env.js';
import { createApp } from './app.js';
import { checkDatabaseConnection } from './db/index.js';
import { getJwtSecret } from './middleware/auth.js';

const port = Number(process.env.PORT) || 3001;

try {
  getJwtSecret();
  await checkDatabaseConnection();
} catch (err) {
  console.error('Server startup aborted:', err.message);
  process.exit(1);
}

const app = createApp();
app.listen(port, () => {
  console.log(`BuyNox server listening on http://localhost:${port}`);
});
