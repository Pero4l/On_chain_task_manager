const fs = require("fs");
const path = require("path");

const infoPath = path.join(__dirname, "TaskManager.json");
if (!fs.existsSync(infoPath)) {
  console.error("TaskManager.json not found in config directory!");
  process.exit(1);
}

const info = JSON.parse(fs.readFileSync(infoPath, "utf8"));

const envContent = `NEXT_PUBLIC_CONTRACT_ADDRESS=${info.address}
NEXT_PUBLIC_CONTRACT_ABI='${JSON.stringify(info.abi)}'
`;

fs.writeFileSync(path.join(__dirname, "../.env.local"), envContent);
console.log("Generated .env.local successfully at frontend/.env.local!");
