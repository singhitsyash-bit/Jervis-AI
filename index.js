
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
    version: "1.0.0"
  });

  server.registerTool(
    "jarvis_status",
    {
      description: "Check whether the Jarvis assistant server is running.",
      inputSchema: {}
    },
    async () => ({
      content: [
        {
          type: "text",
          text: "Jarvis is online and ready!"
        }
      ]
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
      content: [
        {
          type: "text",
          text: `Hello ${name}, Jarvis is ready to assist you.`
        }
      ]
    })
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
      res.status(500).json({
        error: "Internal server error"
      });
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
