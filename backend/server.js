const net = require("net");
const crypto = require("crypto");
const express = require("express");
const http = require("http");
const WebSocket = require("ws");
const connectDB = require("./db");
const MinuteBucket = require("./modal");

const TCP_PORT = 5000;
const WS_PORT = 4000;

const SECRET = crypto.createHash("sha256")
  .update("super_secret_passphrase")
  .digest();

let totalReceived = 0;
let totalValid = 0;

function decrypt(payload) {
  const [ivHex, encryptedHex] = payload.split(":");
  const iv = Buffer.from(ivHex, "hex");
  const encrypted = Buffer.from(encryptedHex, "hex");

  const decipher = crypto.createDecipheriv("aes-256-ctr", SECRET, iv);
  const decrypted = Buffer.concat([
    decipher.update(encrypted),
    decipher.final()
  ]);

  return decrypted.toString();
}

function sha256Hash(obj) {
  return crypto.createHash("sha256")
    .update(JSON.stringify(obj))
    .digest("hex");
}

function getMinuteBucket(date) {
  const d = new Date(date);
  d.setSeconds(0, 0);
  return d;
}

async function saveRecord(record) {
  const minute = getMinuteBucket(record.timestamp);

  await MinuteBucket.updateOne(
    { minute },
    { $push: { records: record } },
    { upsert: true }
  );
}

async function start() {
  await connectDB();

  // Express + WebSocket
  const app = express();
  const server = http.createServer(app);
  const wss = new WebSocket.Server({ server });

  function broadcast(data) {
    wss.clients.forEach(client => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(JSON.stringify(data));
        console.log("Sent record to frontend:", data.record.name);
      }
    });
  }

  wss.on("connection", (ws) => {
    console.log("Frontend connected via WebSocket");
    ws.on("close", () => console.log("Frontend disconnected"));
    ws.on("error", (err) => console.log("WebSocket error:", err.message));
  });

  server.listen(WS_PORT, () =>
    console.log("WebSocket running on 4000")
  );

  // TCP Server
  const tcpServer = net.createServer(socket => {
    console.log("Emitter connected");

    socket.on("data", (data) => {
      const batch = data.toString().split("|");

      for (const encryptedMsg of batch) {
        totalReceived++;

        try {
          const decrypted = decrypt(encryptedMsg);
          const obj = JSON.parse(decrypted);

          const { secret_key, ...original } = obj;
          const recalculated = sha256Hash(original);

          if (secret_key !== recalculated) continue;

          totalValid++;

          const record = {
            ...original,
            timestamp: new Date()
          };

          // Non-blocking save to MongoDB
          saveRecord(record).catch(err => console.error(err));

          // Broadcast to frontend
          broadcast({
            record,
            successRate: ((totalValid / totalReceived) * 100).toFixed(2)
          });

        } catch (err) {
          console.error("Error processing message:", err.message);
        }
      }
    });

  });

  tcpServer.listen(TCP_PORT, () =>
    console.log("TCP Listener running on 5000")
  );
}

start();