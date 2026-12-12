process.env.NODE_ENV = "development";

void import("./_core/index.ts").catch((error: unknown) => {
  console.error("Failed to start the development server:", error);
  process.exitCode = 1;
});

export {};
