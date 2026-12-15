import { app } from './app.js';
import env from './config/env.js';
import { startDailyBackupScheduler } from './services/backup.service.js';

startDailyBackupScheduler();
app.listen(env.port, () => {
  console.log(`Servidor NETTPLUS escuchando en http://localhost:${env.port}`);
});
