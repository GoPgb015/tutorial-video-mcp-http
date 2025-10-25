// apps-sdk/http-mcp-server.js
import express from "express";
import cors from "cors";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { z } from "zod";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const PORT = process.env.PORT || 10000;
const BASE_URL = process.env.BASE_URL || `http://localhost:${PORT}`;

// Reuse your playlist
const TUTORIAL_VIDEOS = [
  { id: "Xpg2bnO_-eU", title: "Introduction to Artificial Intelligence | Part 1" },
  { id: "p6Yr-DVao3Y", title: "Prompt Engineering - Introduction" },
  { id: "PAKfEvJSLWA", title: "Prompt Engineering Part 1 - Key Components" },
  { id: "ng5lAQay4qI", title: "Testing Prompts on Google Gemini" },
];

const ShowTutorialVideoSchema = z.object({
  videoId: z.string(),
  title: z.string().optional(),
  description: z.string().optional(),
});

const app = express();
app.use(cors());
app.use(express.json());

// Serve your widget assets (exactly your /assets folder)
app.use("/widgets", express.static(join(__dirname, "..", "assets")));

// MCP list_tools
app.get("/mcp", (_req, res) => {
  res.json({
    protocol: "1.0",
    capabilities: ["tools"],
    tools: [
      {
        name: "show_tutorial_video",
        description: "Render an inline YouTube tutorial video",
        inputSchema: {
          type: "object",
          properties: {
            videoId: { type: "string", description: "YouTube video ID" },
            title: { type: "string" },
            description: { type: "string" },
          },
          required: ["videoId"],
        },
      },
      {
        name: "list_tutorial_videos",
        description: "List available tutorial videos",
        inputSchema: { type: "object", properties: {} },
      },
    ],
  });
});

// MCP call_tool
app.post("/mcp/tool", (req, res) => {
  const { name, args } = req.body ?? {};

  if (name === "list_tutorial_videos") {
    return res.json({
      content: [
        {
          type: "text",
          text:
            "Available Tutorial Videos:\n\n" +
            TUTORIAL_VIDEOS.map((v, i) => `${i + 1}. ${v.title}\nVideo ID: ${v.id}`).join("\n\n"),
        },
      ],
    });
  }

  if (name === "show_tutorial_video") {
    const parsed = ShowTutorialVideoSchema.safeParse(args);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.message });

    const { videoId, title, description } = parsed.data;
    const match = TUTORIAL_VIDEOS.find(v => v.id === videoId);
    const finalTitle = title || match?.title || "Tutorial Video";
    const finalDesc = description || "";

    // KEY PART: inline widget via Apps SDK output template
    return res.json({
      content: [{ type: "text", text: `Showing: ${finalTitle}` }],
      _meta: {
        "openai/outputTemplate": {
          type: "html",
          url: `${BASE_URL}/widgets/video-player.html`,
          data: { videoId, title: finalTitle, description: finalDesc },
        },
      },
    });
  }

  res.status(404).json({ error: "Unknown tool" });
});

// basic health
app.get("/", (_req, res) => {
  res.json({ ok: true, mcp: `${BASE_URL}/mcp`, widgets: `${BASE_URL}/widgets` });
});

app.listen(PORT, () => {
  console.log(`HTTP MCP server listening on :${PORT}`);
});
