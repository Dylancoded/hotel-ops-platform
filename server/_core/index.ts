import "dotenv/config";
import express from "express";
import { createServer } from "http";
import net from "net";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";
import { verifyDatabaseConnection } from "../db";

function isPortAvailable(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const server = net.createServer();
    server.listen(port, () => {
      server.close(() => resolve(true));
    });
    server.on("error", () => resolve(false));
  });
}

async function findAvailablePort(startPort: number = 3000): Promise<number> {
  for (let port = startPort; port < startPort + 20; port++) {
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`No available port found starting from ${startPort}`);
}

async function startServer() {
  if (process.env.NODE_ENV === "production" && !process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is required in production. Configure a MySQL database before starting the server.");
  }
  if (process.env.DATABASE_URL) {
    await verifyDatabaseConnection();
    console.log("[Database] Connection verified");
  }

  const app = express();
  const server = createServer(app);
  app.use(express.json({ limit: "50mb" }));
  app.get("/api/health", async (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (!process.env.DATABASE_URL && process.env.NODE_ENV !== "production") {
      res.status(200).json({ status: "ok", database: "not_configured", mode: "preview" });
      return;
    }
    try {
      await verifyDatabaseConnection();
      res.status(200).json({ status: "ok", database: "connected" });
    } catch (error) {
      console.error("[Health] Database readiness check failed:", error);
      res.status(503).json({ status: "error", database: "unavailable" });
    }
  });
  // tRPC API
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );
  // development mode uses Vite, production mode uses static files
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const configuredPort = process.env.PORT ? Number(process.env.PORT) : undefined;
  if (configuredPort !== undefined && (!Number.isInteger(configuredPort) || configuredPort < 1 || configuredPort > 65535)) {
    throw new Error("PORT must be a valid TCP port number.");
  }
  const port = configuredPort ?? await findAvailablePort(3000);

  server.listen(port, () => {
    console.log(`Server running on http://localhost:${port}/`);
  });
}

startServer().catch((error: unknown) => {
  console.error("Failed to start the server:", error);
  process.exitCode = 1;
});
