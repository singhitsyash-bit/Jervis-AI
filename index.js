
import express from "express";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";

const app = express();
app.use(express.json());

app.get("/", (req, res) => {
  res.send("Jarvis MCP Server is running!");
});

function createJarvisServer() {
  const server = new McpServer({
    name: "jarvis-mcp-server",
    version: "1.1.0"
  });

  server.registerTool(
    "jarvis_status",
    {
      description: "Check whether Jarvis is running.",
      inputSchema: {}
    },
    async () => ({
      content: [{ type: "text", text: "Jarvis is online and ready!" }]
    })
  );

  server.registerTool(
    "jarvis_greet",
    {
      description: "Generate a greeting message.",
      inputSchema: {
        name: z.string().describe("Name of the person to greet")
      }
    },
    async ({ name }) => ({
      content: [{
        type: "text",
        text: `Hello ${name}, Jarvis is ready to assist you.`
      }]
    })
  );

  server.registerTool(
    "jarvis_ask_ai",
    {
      description: "Ask the OpenAI AI model a question and get an answer.",
      inputSchema: {
        prompt: z.string().min(1).max(10000).describe("Your question or instruction")
      }
    },
    async ({ prompt }) => {
      const apiKey = process.env.OPENAI_API_KEY;

      if (!apiKey) {
        return {
          isError: true,
          content: [{ type: "text", text: "OPENAI_API_KEY is missing in Render Environment." }]
        };
      }

      try {
        const response = await fetch("https://api.openai.com/v1/responses", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${apiKey}`
          },
          body: JSON.stringify({
            model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
            instructions: "You are Jarvis, a helpful AI assistant. Answer clearly and politely.",
            input: prompt
          })
        });

        const data = await response.json();

        if (!response.ok) {
          console.error("OpenAI API error:", response.status, data.error?.message);
          return {
            isError: true,
            content: [{
              type: "text",
              text: `OpenAI request failed (${response.status}). Check API access, billing and model settings.`
            }]
          };
        }

        const answer = (data.output || [])
          .filter(item => item.type === "message")
          .flatMap(item => item.content || [])
          .filter(item => item.type === "output_text")
          .map(item => item.text)
          .join("\n");

        return {
          content: [{
            type: "text",
            text: answer || "AI returned no text. Please try again."
          }]
        };
      } catch (error) {
        console.error("Jarvis AI error:", error.message);
        return {
          isError: true,
          content: [{ type: "text", text: "Unable to connect to OpenAI. Please try again later." }]
        };
      }
    }
  );

  return server;
}

app.post("/mcp", async (req, res) => {
  const server = createJarvisServer();

  try {
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined
    });

    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);

    res.on("close", () => {
      transport.close();
      server.close();
    });
  } catch (error) {
    console.error("MCP Error:", error);

    if (!res.headersSent) {
      res.status(500).json({ error: "Internal server error" });
    }
  }
});

app.get("/mcp", (req, res) => {
  res.status(405).send("Method not allowed");
});

const PORT = process.env.PORT || 10000;

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Jarvis MCP Server running on port ${PORT}`);
});
