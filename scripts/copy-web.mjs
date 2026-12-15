import { mkdir, copyFile } from "node:fs/promises";

const files = [
  "index.html",
  "app.js",
  "style.css",
  "manifest.webmanifest",
  "service-worker.js"
];

await mkdir("www", { recursive: true });

for (const file of files) {
  await copyFile(file, `www/${file}`);
}

console.log("Web files copied successfully.");
