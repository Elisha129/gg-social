// Forwards to local Supabase, adding DELAY ms per request (simulated server->DB RTT).
const http = require("http");
const DELAY = Number(process.env.DELAY ?? 40);
const PORT = Number(process.env.PORT ?? 54399);
let n = 0;
http.createServer((req, res) => {
  n++;
  setTimeout(() => {
    const up = http.request({ host: "127.0.0.1", port: 54321, method: req.method, path: req.url, headers: { ...req.headers, host: "127.0.0.1:54321" } }, (r) => {
      res.writeHead(r.statusCode, r.headers);
      r.pipe(res);
    });
    up.on("error", (e) => { res.writeHead(502); res.end(String(e)); });
    req.pipe(up);
  }, DELAY);
}).listen(PORT, () => console.log("delay proxy", PORT, DELAY));
process.on("SIGUSR2", () => { console.log("requests", n); n = 0; });
