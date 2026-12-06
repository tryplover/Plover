// Starts the real Plover Focus Sync Hub for the Rust e2e tests.
// usage: node start-hub.mjs <server.mjs> <port|0> <stateFile>
// (server.mjs's own `import.meta.url === file://argv[1]` check doesn't match
// Windows paths, so we import it and call createSyncHub directly.)
import { pathToFileURL } from "node:url";

const [serverPath, port, stateFile] = process.argv.slice(2);
const { createSyncHub } = await import(pathToFileURL(serverPath).href);
const hub = createSyncHub({
  host: "127.0.0.1",
  port: Number(port),
  stateFile,
  token: process.env.PLOVER_SYNC_TOKEN ?? "",
});
const { port: actual } = await hub.start();
console.log(`READY ${actual}`);
