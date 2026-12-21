// Run the preview in an independent demo directory.
process.env.PORT = "4173";
process.env.DEMO_DIR = "backend/data/preview";
process.env.STORE_MODE = "demo";
await import("./server.js");
