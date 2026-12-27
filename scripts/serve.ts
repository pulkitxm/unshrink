import { join, normalize } from "node:path";

const root = join(import.meta.dir, "..");
const server = Bun.serve({
  port: Number(process.env.PORT ?? 4173),
  hostname: "0.0.0.0",
  async fetch(request) {
    const path = normalize(new URL(request.url).pathname);
    const file = Bun.file(join(root, path.endsWith("/") ? `${path}index.html` : path));
    return (await file.exists())
      ? new Response(file, { headers: { "cache-control": "no-store" } })
      : new Response("Not found", { status: 404 });
  },
});
console.log(`http://localhost:${server.port}/demo/`);
