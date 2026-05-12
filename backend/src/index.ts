import 'dotenv/config';
import app from './app.js';
import { bootstrap } from './db/bootstrap.js';

const PORT = Number(process.env.PORT) || 3001;

await bootstrap();
app.listen(PORT, () => {
  console.log(`Backend listening on http://localhost:${PORT}`);
});
