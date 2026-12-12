import http from "node:http";

const port = 4000;

const server = http.createServer((request, response) => {
  if (request.url === "/health/ready") {
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify({ status: "ready", checks: { postgres: "up", redis: "up" } }));
    return;
  }

  response.writeHead(404, { "content-type": "application/json" });
  response.end(JSON.stringify({ error: { code: "ERR_NOT_FOUND" } }));
});

server.listen(port, "127.0.0.1", () => {
  process.stdout.write(`stub API listening on http://127.0.0.1:${port}\n`);
});
