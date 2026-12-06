import { createApp } from './app.js';
import { serverEnv } from './config/env.js';

const app = createApp();

app.listen(serverEnv.PORT, () => {
  console.log(
    `VISTORA API listening on http://localhost:${serverEnv.PORT} (${serverEnv.NODE_ENV})`
  );
});
