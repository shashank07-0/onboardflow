import dns from "dns";
dns.setServers(["8.8.8.8", "1.1.1.1"]);


import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import mongoose from "mongoose";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";

dotenv.config();

const app = express();
app.use(cors({ origin: "*" }));
app.use(express.json());

// 1. MongoDB Connection
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log("✅ Connected to MongoDB"))
  .catch((err) => console.error("❌ MongoDB connection error:", err));

// 2. Mongoose Schema (Zero AI inside—pure state & workflow)
const TaskSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, default: "" },
  category: { type: String, default: "General" },
  completed: { type: Boolean, default: false },
});

const PortalSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true },
    title: { type: String, required: true },
    roleName: { type: String, required: true },
    assigneeName: { type: String, default: "New Hire" },
    welcomeNote: { type: String, default: "" },
    isPublished: { type: Boolean, default: true },
    tasks: [TaskSchema],
  },
  { timestamps: true }
);

const Portal = mongoose.model("Portal", PortalSchema);

function makeSlug(title) {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") +
    "-" +
    Math.random().toString(36).substring(2, 6)
  );
}

// 3. Helper to build a fresh MCP Server instance per request (Stateless Remote MCP)
function createMcpServer() {
  const server = new McpServer({
    name: "OnboardFlow",
    version: "1.0.0",
  });

  // Tool 1: Create a full onboarding portal from Claude
  server.tool(
    "create_onboarding_portal",
    "Create a live interactive onboarding portal and checklist for a new hire or client.",
    {
      title: z.string().describe("Portal title, e.g. 'Sales Representative Week 1 Onboarding'"),
      roleName: z.string().describe("Role or department, e.g. 'Account Executive'"),
      assigneeName: z.string().optional().describe("Name of the new hire, if mentioned"),
      welcomeNote: z.string().optional().describe("Short welcome message or summary"),
      tasks: z
        .array(
          z.object({
            title: z.string().describe("Actionable task title"),
            description: z.string().optional().describe("Instructions, links, or SOP details"),
            category: z.string().optional().describe("e.g. Day 1, Tools Setup, Compliance, Training"),
          })
        )
        .describe("List of structured onboarding tasks"),
    },
    async ({ title, roleName, assigneeName, welcomeNote, tasks }) => {
      const slug = makeSlug(title);
      const portal = await Portal.create({
        slug,
        title,
        roleName,
        assigneeName: assigneeName || "New Hire",
        welcomeNote: welcomeNote || `Welcome to the team! Complete the checklist below for ${roleName}.`,
        isPublished: true,
        tasks: tasks.map((t) => ({
          title: t.title,
          description: t.description || "",
          category: t.category || "General",
          completed: false,
        })),
      });

      const baseUrl = process.env.FRONTEND_URL || "http://localhost:5173";
      return {
        content: [
          {
            type: "text",
            text: `✅ Created live onboarding portal: "${portal.title}"\n- Role: ${portal.roleName}\n- Tasks created: ${portal.tasks.length}\n- Admin Dashboard: ${baseUrl}\n- Live Public Share Link: ${baseUrl}/p/${portal.slug}`,
          },
        ],
      };
    }
  );

  // Tool 2: Add a task to an existing portal
  server.tool(
    "add_onboarding_task",
    "Add an extra onboarding task or SOP step to an existing portal using its slug.",
    {
      slug: z.string().describe("The unique slug of the portal"),
      title: z.string().describe("Task title"),
      description: z.string().optional().describe("Detailed task instructions"),
      category: z.string().optional().describe("Category or day label"),
    },
    async ({ slug, title, description, category }) => {
      const portal = await Portal.findOne({ slug });
      if (!portal) {
        return {
          content: [{ type: "text", text: `❌ No portal found with slug "${slug}".` }],
        };
      }
      portal.tasks.push({
        title,
        description: description || "",
        category: category || "General",
        completed: false,
      });
      await portal.save();
      return {
        content: [
          {
            type: "text",
            text: `✅ Added task "${title}" to "${portal.title}" (Total tasks: ${portal.tasks.length}).`,
          },
        ],
      };
    }
  );

  // Tool 3: List all portals
  server.tool(
    "list_onboarding_portals",
    "List all existing onboarding portals, their slugs, and completion progress.",
    {},
    async () => {
      const portals = await Portal.find().sort({ createdAt: -1 });
      if (portals.length === 0) {
        return { content: [{ type: "text", text: "No onboarding portals exist yet." }] };
      }
      const summary = portals
        .map((p) => {
          const done = p.tasks.filter((t) => t.completed).length;
          return `• ${p.title} (slug: ${p.slug}) — ${done}/${p.tasks.length} tasks done`;
        })
        .join("\n");
      return { content: [{ type: "text", text: summary }] };
    }
  );

  return server;
}

// 4. Remote MCP Endpoint (Connects directly to Claude)
app.post("/mcp", async (req, res) => {
  try {
    const server = createMcpServer();
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
    });
    res.on("close", () => {
      transport.close();
      server.close();
    });
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (error) {
    console.error("MCP Error:", error);
    if (!res.headersSent) {
      res.status(500).json({ error: "MCP server error" });
    }
  }
});

// Handle GET/DELETE on /mcp cleanly for MCP spec compliance
app.get("/mcp", (req, res) => {
  res.status(405).json({ error: "Method not allowed. Use POST for stateless MCP." });
});
app.delete("/mcp", (req, res) => {
  res.status(405).json({ error: "Method not allowed." });
});

// 5. REST API for Admin Dashboard & Public Candidate View
app.get("/", (req, res) => {
  res.json({ status: "OnboardFlow API & MCP Server Running", mcpEndpoint: "/mcp" });
});

// Get all portals (Admin Dashboard)
app.get("/api/portals", async (req, res) => {
  const portals = await Portal.find().sort({ createdAt: -1 });
  res.json(portals);
});

// Get single portal by slug (Public View & Editor)
app.get("/api/portals/:slug", async (req, res) => {
  const portal = await Portal.findOne({ slug: req.params.slug });
  if (!portal) return res.status(404).json({ error: "Portal not found" });
  res.json(portal);
});

// Update portal details, tasks, or publish status (Admin Edit)
app.put("/api/portals/:slug", async (req, res) => {
  const updated = await Portal.findOneAndUpdate(
    { slug: req.params.slug },
    req.body,
    { new: true }
  );
  if (!updated) return res.status(404).json({ error: "Portal not found" });
  res.json(updated);
});

// Toggle task completion (Public Candidate Interaction)
app.patch("/api/portals/:slug/tasks/:taskId/toggle", async (req, res) => {
  const portal = await Portal.findOne({ slug: req.params.slug });
  if (!portal) return res.status(404).json({ error: "Portal not found" });

  const task = portal.tasks.id(req.params.taskId);
  if (!task) return res.status(404).json({ error: "Task not found" });

  task.completed = !task.completed;
  await portal.save();
  res.json(portal);
});

// Delete a portal
app.delete("/api/portals/:slug", async (req, res) => {
  await Portal.findOneAndDelete({ slug: req.params.slug });
  res.json({ success: true });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 OnboardFlow Server running on http://localhost:${PORT}`);
  console.log(`🔌 MCP Endpoint ready at http://localhost:${PORT}/mcp`);
});