import dns from "node:dns";

dns.setServers(["8.8.8.8", "8.8.4.4"]);
import app from "./app";
import config from "./config/env";
import connectDB from "./config/db";

const PORT = Number(process.env.PORT) || config.port || 5000;

const startServer = async (): Promise<void> => {
  try {
    // Connect to MongoDB before accepting requests
    await connectDB();

    // Start Express server
    const server = app.listen(PORT, "0.0.0.0", () => {
      console.log(`RoomNest server running on port ${PORT}`);
    });

    // Graceful shutdown
    const shutdown = (signal: string): void => {
      console.log(`${signal} received. Closing server...`);

      server.close(() => {
        console.log("HTTP server closed.");
        process.exit(0);
      });
    };

    process.on("SIGTERM", () => shutdown("SIGTERM"));
    process.on("SIGINT", () => shutdown("SIGINT"));
  } catch (error) {
    console.error("Failed to start RoomNest server:", error);
    process.exit(1);
  }
};

void startServer();
