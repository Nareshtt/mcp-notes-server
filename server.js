import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const NOTES_DIR = path.join(process.env.HOME || "~", "Documents", "voice-notes");

if (!fs.existsSync(NOTES_DIR)) {
  fs.mkdirSync(NOTES_DIR, { recursive: true });
}

const server = new Server(
  { name: "notes-mcp", version: "1.0.0" },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: "create_note",
        description: "Create a new markdown note with the given content and title",
        inputSchema: {
          type: "object",
          properties: {
            title: {
              type: "string",
              description: "Title of the note",
            },
            content: {
              type: "string",
              description: "Content of the note in markdown format",
            },
            tags: {
              type: "array",
              items: { type: "string" },
              description: "Optional tags to add to the note",
            },
          },
          required: ["title", "content"],
        },
      },
      {
        name: "list_notes",
        description: "List all notes in the voice-notes folder",
        inputSchema: {
          type: "object",
          properties: {},
        },
      },
      {
        name: "read_note",
        description: "Read the content of a specific note by title",
        inputSchema: {
          type: "object",
          properties: {
            title: {
              type: "string",
              description: "Title of the note to read",
            },
          },
          required: ["title"],
        },
      },
      {
        name: "delete_note",
        description: "Delete a note by title",
        inputSchema: {
          type: "object",
          properties: {
            title: {
              type: "string",
              description: "Title of the note to delete",
            },
          },
          required: ["title"],
        },
      },
    ],
  };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    if (name === "create_note") {
      const { title, content, tags = [] } = args;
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

      return {
        content: [
          {
            type: "text",
            text: `Note created successfully at: ${filepath}`,
          },
        ],
      };
    }

    if (name === "list_notes") {
      const files = fs.readdirSync(NOTES_DIR).filter((f) => f.endsWith(".md"));
      const notes = files.map((f) => {
        const content = fs.readFileSync(path.join(NOTES_DIR, f), "utf-8");
        const titleMatch = content.match(/title:\s*["'](.+?)["']/);
        return {
          filename: f,
          title: titleMatch ? titleMatch[1] : f,
        };
      });

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(notes, null, 2),
          },
        ],
      };
    }

    if (name === "read_note") {
      const { title } = args;
      const files = fs.readdirSync(NOTES_DIR);
      const matchingFile = files.find(
        (f) => f.includes(title.replace(/[^a-zA-Z0-9-_]/g, "_")) && f.endsWith(".md")
      );

      if (!matchingFile) {
        return {
          content: [
            {
              type: "text",
              text: `Note with title "${title}" not found`,
            },
          ],
          isError: true,
        };
      }

      const filepath = path.join(NOTES_DIR, matchingFile);
      const fileContent = fs.readFileSync(filepath, "utf-8");

      return {
        content: [
          {
            type: "text",
            text: fileContent,
          },
        ],
      };
    }

    if (name === "delete_note") {
      const { title } = args;
      const files = fs.readdirSync(NOTES_DIR);
      const matchingFile = files.find(
        (f) => f.includes(title.replace(/[^a-zA-Z0-9-_]/g, "_")) && f.endsWith(".md")
      );

      if (!matchingFile) {
        return {
          content: [
            {
              type: "text",
              text: `Note with title "${title}" not found`,
            },
          ],
          isError: true,
        };
      }

      const filepath = path.join(NOTES_DIR, matchingFile);
      fs.unlinkSync(filepath);

      return {
        content: [
          {
            type: "text",
            text: `Note "${title}" deleted successfully`,
          },
        ],
      };
    }

    return {
      content: [
        {
          type: "text",
          text: `Unknown tool: ${name}`,
        },
      ],
    };
  } catch (error) {
    return {
      content: [
        {
          type: "text",
          text: `Error: ${error.message}`,
        },
      ],
      isError: true,
    };
  }
});

const transport = new StdioServerTransport();
server.connect(transport);
