import mongoose from "mongoose";
import { app } from "./app.js";
import { env } from "./config.js";

async function startServer() {
  await mongoose.connect(env.MONGODB_URI, {
    serverSelectionTimeoutMS: 10_000,
  });

  const server = app.listen(env.PORT, () => {
    console.info(`SmartDesk API listening on port ${env.PORT}`);
  });

  const shutdown = () => {
    server.close(() => {
      void mongoose.disconnect().finally(() => process.exit(0));
    });
  };

  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}

startServer().catch((error: unknown) => {
  console.error("API startup failed:", error);
  process.exit(1);
});
