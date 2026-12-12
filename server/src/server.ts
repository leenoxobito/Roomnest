import dns from 'node:dns';
dns.setServers(["8.8.8.8", "8.8.4.4"]);
import app from './app';
import connectDB from './config/db';
import config from './config/env';

connectDB().then(() =>
    { app.listen(config.port, () => {
        console.log(`Server running on port ${config.port}`);
    });
    }).catch((err: Error) => {
        console.error('Couldnt start server:', err.message);
        process.exit(1);
    });

