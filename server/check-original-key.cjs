const fs = require("node:fs");
const { createPrivateKey } = require("node:crypto");

try {
  const credentials = JSON.parse(
    fs.readFileSync("./serviceAccountKey.json", "utf8"),
  );

  console.log("Project ID:", Boolean(credentials.project_id));
  console.log("Client email:", Boolean(credentials.client_email));

  createPrivateKey(credentials.private_key);

  console.log("ORIGINAL JSON PRIVATE KEY: VALID");
} catch (error) {
  console.log("ORIGINAL JSON PRIVATE KEY: INVALID");
  console.log(error.message);
}
