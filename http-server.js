import http from "http";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = 3001;
const NOTES_DIR = path.join(process.env.HOME || "~", "Documents", "voice-notes");

if (!fs.existsSync(NOTES_DIR)) {
  fs.mkdirSync(NOTES_DIR, { recursive: true });
}

const server = http.createServer((req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.method === "POST" && req.url === "/create-note") {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk.toString();
    });

    req.on("end", () => {
      try {
        const { title, content, tags = [] } = JSON.parse(body);
        const timestamp = new Date().toISOString();
        const filename = `${title.replace(/[^a-zA-Z0-9-_]/g, "_")}_${Date.now()}.md`;
        const filepath = path.join(NOTES_DIR, filename);

        let frontmatter = "---\n";
        frontmatter += `title: "${title}"\n`;
        frontmatter += `created: "${timestamp}"\n`;
        if (tags.length > 0) {
          frontmatter += `tags: [${tags.map((t) => `"${t}"`).join(", ")}]\n`;
        }
        frontmatter += "---\n\n";

        const fileContent = frontmatter + content;
        fs.writeFileSync(filepath, fileContent);

        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ success: true, filepath }));
      } catch (error) {
        res.writeHead(500, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: error.message }));
      }
    });
    return;
  }

  if (req.method === "GET" && req.url === "/notes") {
    try {
      const files = fs.readdirSync(NOTES_DIR).filter((f) => f.endsWith(".md"));
      const notes = files.map((f) => {
        const content = fs.readFileSync(path.join(NOTES_DIR, f), "utf-8");
        const titleMatch = content.match(/title:\s*["'](.+?)["']/);
        return {
          filename: f,
          title: titleMatch ? titleMatch[1] : f,
        };
      });

      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(notes));
    } catch (error) {
      res.writeHead(500, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: error.message }));
    }
    return;
  }

  res.writeHead(404);
  res.end(JSON.stringify({ error: "Not found" }));
});

server.listen(PORT, () => {
  console.log(`Notes HTTP server running on http://127.0.0.1:${PORT}`);
  console.log(`Notes saved to: ${NOTES_DIR}`);
});
