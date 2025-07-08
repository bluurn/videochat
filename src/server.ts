import express from 'express';
import http from 'http';
import path from 'path';
import { WebSocketServer, WebSocket } from 'ws';
import livereload from 'livereload';
import connectLivereload from 'connect-livereload';

const liveReloadServer = livereload.createServer();
const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server });

const clients = new Set<WebSocket>();

liveReloadServer.watch(path.join(__dirname, '..', 'public'));

app.use(connectLivereload());
app.use(express.static(path.join(__dirname, '..', 'public')));
wss.on('connection', (ws: WebSocket) => {
  clients.add(ws);
  console.log("🧩 Client connected");

  ws.on('message', (data) => {
    console.log("📡 Broadcasting:", data.toString());
    for (const client of clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(data); // ✅ send to all, including sender
      }
    }
  });

  ws.on('close', () => {
    console.log("❌ Client disconnected");
    clients.delete(ws);
  });
});

const PORT = 3000;
server.listen(PORT, () => {
  console.log(`🚀 Server running at http://localhost:${PORT}`);
});
