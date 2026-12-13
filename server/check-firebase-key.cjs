require("dotenv").config();

const { createPrivateKey } = require("node:crypto");

const projectId = process.env.FIREBASE_PROJECT_ID || "";
const clientEmail = process.env.FIREBASE_CLIENT_EMAIL || "";
const raw = process.env.FIREBASE_PRIVATE_KEY || "";

// Normalize the private key from .env
const key = raw
  .replace(/^["']|["']$/g, "")
  .replace(/\\n/g, "\n")
  .replace(/\r\n/g, "\n")
  .trim();

console.log("\n========== FIREBASE CHECK ==========");

console.log("Project ID:", projectId ? "PRESENT" : "MISSING");
console.log("Client Email:", clientEmail ? "PRESENT" : "MISSING");
console.log("Private Key:", raw ? "PRESENT" : "MISSING");

console.log("\n========== KEY FORMAT ==========");

console.log({
  keyLength: raw.length,
  hasBegin: key.startsWith("-----BEGIN PRIVATE KEY-----"),
  hasEnd: key.endsWith("-----END PRIVATE KEY-----"),
  containsLiteralSlashN: raw.includes("\\n"),
  containsActualNewline: raw.includes("\n"),
});

console.log("\n========== PRIVATE KEY VALIDATION ==========");

try {
  createPrivateKey(key);
  console.log("SUCCESS: PRIVATE KEY IS VALID");
} catch (error) {
  console.log("FAILED: PRIVATE KEY IS INVALID");
  console.log("Reason:", error.message);
}

console.log("\n====================================");
