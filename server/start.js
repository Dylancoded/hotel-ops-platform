process.env.NODE_ENV = "production";

import("../dist/index.js").catch((error) => {
  console.error("Failed to start the production server:", error);
  process.exitCode = 1;
});
