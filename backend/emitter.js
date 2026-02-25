const net = require("net");
const crypto = require("crypto");
const fs = require("fs");

const PORT = 5000;
const HOST = "localhost";

// Correctly read data.json
const data = JSON.parse(fs.readFileSync("./data.json", "utf8"));

const SECRET = crypto.createHash("sha256")
  .update("super_secret_passphrase")
  .digest();

function sha256Hash(obj) {
  return crypto.createHash("sha256")
    .update(JSON.stringify(obj))
    .digest("hex");
}

function encrypt(text) {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv("aes-256-ctr", SECRET, iv);
  const encrypted = Buffer.concat([
    cipher.update(text),
    cipher.final()
  ]);
  return iv.toString("hex") + ":" + encrypted.toString("hex");
}

function randomFrom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function generateBatch() {
  const count = Math.floor(Math.random() * (499 - 49 + 1)) + 49;
  const messages = [];

  for (let i = 0; i < count; i++) {
    const original = {
      name: randomFrom(data.names),
      cities: randomFrom(data.cities),
      //destination: randomFrom(data.destinations)
    };

    const secret_key = sha256Hash(original);
    const fullPayload = { ...original, secret_key };

    const encrypted = encrypt(JSON.stringify(fullPayload));
    messages.push(encrypted);
  }

  return messages.join("|");
}

const client = net.createConnection(PORT, HOST, () => {
  console.log("Connected to TCP listener");

  setInterval(() => {
    const batch = generateBatch();
    client.write(batch);
    console.log(`Batch sent with ${batch.split("|").length} messages`);
  }, 10000);
});

client.on("error", (err) => {
  console.error("Emitter error:", err.message);
});