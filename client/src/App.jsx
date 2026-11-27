import React, { useEffect, useState } from "react";
import { BrowserRouter, Routes, Route, Link, useParams } from "react-router-dom";
import {
  CheckCircle2,
  Circle,
  Copy,
  Check,
  Edit3,
  ExternalLink,
  Plus,
  Trash2,
  Sparkles,
  Plug,
  RefreshCw,
  ArrowLeft,
  Save,
  Users,
} from "lucide-react";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

function Navbar({ onOpenMcp }) {
  return (
    <nav className="bg-white border-b border-slate-200 sticky top-0 z-10">
      <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2.5 font-bold text-xl text-slate-900">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center">
            <Users className="w-4 h-4" />
          </div>
          <span>OnboardFlow</span>
          <span className="text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full">
            Zero-AI SaaS
          </span>
        </Link>

        <button
          onClick={onOpenMcp}
          className="flex items-center gap-2 text-sm font-medium bg-slate-900 hover:bg-slate-800 text-white px-3.5 py-2 rounded-lg transition cursor-pointer"
        >
          <Plug className="w-4 h-4 text-indigo-400" />
          Connect Claude MCP
        </button>
      </div>
    </nav>
  );
}

function McpModal({ open, onClose }) {
  const [copied, setCopied] = useState(false);
  if (!open) return null;

  const mcpUrl = `${API_URL}/mcp`;

  const copyUrl = () => {
    navigator.clipboard.writeText(mcpUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Plug className="w-5 h-5 text-indigo-600" />
            Connect OnboardFlow to Claude
          </h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 text-sm cursor-pointer">
            Close
          </button>
        </div>

        <p className="text-sm text-slate-600 mb-4">
          This app uses <strong>0 AI API keys</strong>. Your Claude subscription generates the onboarding workflow and pushes it here via MCP.
        </p>

        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
          Remote MCP Server URL
        </label>
        <div className="flex items-center gap-2 mb-4">
          <input
            readOnly
            value={mcpUrl}
            className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-sm font-mono text-slate-800"
          />
          <button
            onClick={copyUrl}
            className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-2 rounded-lg text-sm font-medium shrink-0 cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>

        <div className="bg-slate-50 rounded-xl p-4 text-xs text-slate-700 space-y-2 border border-slate-200">
          <p className="font-semibold text-slate-900">Quick Setup in Claude:</p>
          <p>1. Open Claude → <strong>Settings → Connectors → Add custom connector</strong>.</p>
          <p>2. Name it <strong>OnboardFlow</strong> and paste the MCP URL above.</p>
          <p>3. Ask Claude: <em>"Create an onboarding checklist for a Junior Frontend Developer with 5 tasks."</em></p>
        </div>
      </div>
    </div>
  );
}

function Dashboard({ onOpenMcp }) {
  const [portals, setPortals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingPortal, setEditingPortal] = useState(null);
  const [copiedSlug, setCopiedSlug] = useState(null);

  const fetchPortals = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/portals`);
      const data = await res.json();
      setPortals(data);
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchPortals();
  }, []);

  const copyShareLink = (slug) => {
    const link = `${window.location.origin}/p/${slug}`;
    navigator.clipboard.writeText(link);
    setCopiedSlug(slug);
    setTimeout(() => setCopiedSlug(null), 2000);
  };

  const handleDelete = async (slug) => {
    if (!confirm("Delete this onboarding portal?")) return;
    await fetch(`${API_URL}/api/portals/${slug}`, { method: "DELETE" });
    fetchPortals();
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    await fetch(`${API_URL}/api/portals/${editingPortal.slug}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editingPortal),
    });
    setEditingPortal(null);
    fetchPortals();
  };

  const addTaskToEdit = () => {
    setEditingPortal({
      ...editingPortal,
      tasks: [
        ...editingPortal.tasks,
        { title: "New onboarding task", description: "", category: "General", completed: false },
      ],
    });
  };

  const updateTaskInEdit = (idx, field, value) => {
    const updatedTasks = editingPortal.tasks.map((t, i) =>
      i === idx ? { ...t, [field]: value } : t
    );
    setEditingPortal({ ...editingPortal, tasks: updatedTasks });
  };

  const removeTaskInEdit = (idx) => {
    setEditingPortal({
      ...editingPortal,
      tasks: editingPortal.tasks.filter((_, i) => i !== idx),
    });
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Onboarding Portals</h1>
          <p className="text-sm text-slate-600 mt-1">
            Generated via Claude MCP • Edit workflows and share live tracking links with new hires.
          </p>
        </div>
        <button
          onClick={fetchPortals}
          className="inline-flex items-center gap-2 text-sm font-medium bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 px-3.5 py-2 rounded-lg transition self-start cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {/* Inline Editor View */}
      {editingPortal && (
        <form
          onSubmit={handleSaveEdit}
          className="bg-white border-2 border-indigo-500 rounded-2xl p-6 mb-8 shadow-sm space-y-5"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Edit3 className="w-5 h-5 text-indigo-600" />
              Editing Portal: {editingPortal.title}
            </h2>
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingPortal.isPublished}
                  onChange={(e) =>
                    setEditingPortal({ ...editingPortal, isPublished: e.target.checked })
                  }
                  className="rounded text-indigo-600"
                />
                Live / Published
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Portal Title</label>
              <input
                value={editingPortal.title}
                onChange={(e) => setEditingPortal({ ...editingPortal, title: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Role</label>
              <input
                value={editingPortal.roleName}
                onChange={(e) => setEditingPortal({ ...editingPortal, roleName: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Assignee Name</label>
              <input
                value={editingPortal.assigneeName}
                onChange={(e) =>
                  setEditingPortal({ ...editingPortal, assigneeName: e.target.value })
                }
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Welcome Note</label>
            <textarea
              rows={2}
              value={editingPortal.welcomeNote}
              onChange={(e) => setEditingPortal({ ...editingPortal, welcomeNote: e.target.value })}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
            />
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Checklist Tasks ({editingPortal.tasks.length})
              </label>
              <button
                type="button"
                onClick={addTaskToEdit}
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Task
              </button>
            </div>

            {editingPortal.tasks.map((task, idx) => (
              <div
                key={idx}
                className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 grid grid-cols-1 md:grid-cols-12 gap-3 items-start"
              >
                <div className="md:col-span-3">
                  <input
                    placeholder="Category (e.g. Day 1)"
                    value={task.category}
                    onChange={(e) => updateTaskInEdit(idx, "category", e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div className="md:col-span-4">
                  <input
                    placeholder="Task title"
                    value={task.title}
                    onChange={(e) => updateTaskInEdit(idx, "title", e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-medium"
                    required
                  />
                </div>
                <div className="md:col-span-4">
                  <input
                    placeholder="Instructions / details"
                    value={task.description}
                    onChange={(e) => updateTaskInEdit(idx, "description", e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div className="md:col-span-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => removeTaskInEdit(idx)}
                    className="text-slate-400 hover:text-red-600 p-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setEditingPortal(null)}
              className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg text-sm font-medium cursor-pointer"
            >
              <Save className="w-4 h-4" /> Save Changes
            </button>
          </div>
        </form>
      )}

      {/* Empty State */}
      {!loading && portals.length === 0 && (
        <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-12 text-center">
          <Sparkles className="w-10 h-10 text-indigo-500 mx-auto mb-3" />
          <h3 className="text-lg font-semibold text-slate-900">No onboarding portals yet</h3>
          <p className="text-sm text-slate-600 max-w-md mx-auto mt-1 mb-5">
            Connect OnboardFlow to Claude via MCP and ask Claude to create an onboarding checklist from any job description or SOP doc.
          </p>
          <button
            onClick={onOpenMcp}
            className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-lg text-sm font-medium cursor-pointer"
          >
            <Plug className="w-4 h-4" /> View MCP Connection Setup
          </button>
        </div>
      )}

      {/* Portal Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {portals.map((portal) => {
          const completedCount = portal.tasks.filter((t) => t.completed).length;
          const pct = portal.tasks.length
            ? Math.round((completedCount / portal.tasks.length) * 100)
            : 0;

          return (
            <div
              key={portal._id}
              className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-2.5 py-0.5 rounded-md">
                    {portal.roleName}
                  </span>
                  <span
                    className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                      portal.isPublished
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-amber-50 text-amber-700"
                    }`}
                  >
                    {portal.isPublished ? "● Live" : "Draft"}
                  </span>
                </div>

                <h3 className="text-lg font-bold text-slate-900">{portal.title}</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Assignee: <span className="font-medium text-slate-700">{portal.assigneeName}</span>
                </p>

                {/* Progress Bar */}
                <div className="mt-4">
                  <div className="flex justify-between text-xs font-medium text-slate-600 mb-1">
                    <span>Candidate Progress</span>
                    <span>
                      {completedCount}/{portal.tasks.length} ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-indigo-600 transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-4 mt-5 border-t border-slate-100 gap-2">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setEditingPortal(portal)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 px-3 py-1.5 rounded-lg cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    onClick={() => copyShareLink(portal.slug)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 px-3 py-1.5 rounded-lg cursor-pointer"
                  >
                    {copiedSlug === portal.slug ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {copiedSlug === portal.slug ? "Copied" : "Share Link"}
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <Link
                    to={`/p/${portal.slug}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700 px-2 py-1.5"
                  >
                    Open Live <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                  <button
                    onClick={() => handleDelete(portal.slug)}
                    className="text-slate-400 hover:text-red-600 p-1.5 cursor-pointer"
                    title="Delete Portal"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function PublicPortalView() {
  const { slug } = useParams();
  const [portal, setPortal] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API_URL}/api/portals/${slug}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        setPortal(data);
        setLoading(false);
      });
  }, [slug]);

  const toggleTask = async (taskId) => {
    const res = await fetch(`${API_URL}/api/portals/${slug}/tasks/${taskId}/toggle`, {
      method: "PATCH",
    });
    if (res.ok) {
      const updated = await res.json();
      setPortal(updated);
    }
  };

  if (loading) {
    return <div className="p-12 text-center text-slate-500">Loading onboarding portal...</div>;
  }

  if (!portal || !portal.isPublished) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <h2 className="text-xl font-bold text-slate-900">Portal Unavailable</h2>
        <p className="text-sm text-slate-600 mt-2">
          This onboarding portal is either in draft mode or does not exist.
        </p>
        <Link to="/" className="inline-block mt-4 text-sm font-medium text-indigo-600">
          ← Back to Dashboard
        </Link>
      </div>
    );
  }

  const completedCount = portal.tasks.filter((t) => t.completed).length;
  const pct = portal.tasks.length ? Math.round((completedCount / portal.tasks.length) * 100) : 0;

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 mb-6"
      >
        <ArrowLeft className="w-3.5 h-3.5" /> Manager Dashboard
      </Link>

      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm mb-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <span className="text-xs font-semibold uppercase tracking-wider bg-indigo-50 text-indigo-700 px-3 py-1 rounded-full">
            {portal.roleName}
          </span>
          <span className="text-xs text-slate-500">Assigned to: {portal.assigneeName}</span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{portal.title}</h1>
        {portal.welcomeNote && (
          <p className="text-sm text-slate-600 mt-3 leading-relaxed bg-slate-50 p-4 rounded-xl border border-slate-100">
            {portal.welcomeNote}
          </p>
        )}

        <div className="mt-6">
          <div className="flex justify-between text-sm font-semibold text-slate-700 mb-2">
            <span>Your Onboarding Progress</span>
            <span className="text-indigo-600">
              {completedCount} of {portal.tasks.length} completed ({pct}%)
            </span>
          </div>
          <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      </div>

      <div className="space-y-3">
        {portal.tasks.map((task) => (
          <div
            key={task._id}
            onClick={() => toggleTask(task._id)}
            className={`bg-white border rounded-xl p-4 flex items-start gap-3.5 cursor-pointer transition ${
              task.completed
                ? "border-emerald-200 bg-emerald-50/30"
                : "border-slate-200 hover:border-indigo-300"
            }`}
          >
            <button className="mt-0.5 shrink-0 text-indigo-600">
              {task.completed ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              ) : (
                <Circle className="w-5 h-5 text-slate-400" />
              )}
            </button>
            <div className="flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={`font-semibold text-sm ${
                    task.completed ? "line-through text-slate-400" : "text-slate-900"
                  }`}
                >
                  {task.title}
                </span>
                <span className="text-[11px] font-medium bg-slate-100 text-slate-600 px-2 py-0.5 rounded">
                  {task.category}
                </span>
              </div>
              {task.description && (
                <p
                  className={`text-xs mt-1 leading-relaxed ${
                    task.completed ? "text-slate-400" : "text-slate-600"
                  }`}
                >
                  {task.description}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function App() {
  const [mcpOpen, setMcpOpen] = useState(false);

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-slate-50 text-slate-900">
        <Navbar onOpenMcp={() => setMcpOpen(true)} />
        <McpModal open={mcpOpen} onClose={() => setMcpOpen(false)} />
        <Routes>
          <Route path="/" element={<Dashboard onOpenMcp={() => setMcpOpen(true)} />} />
          <Route path="/p/:slug" element={<PublicPortalView />} />
        </Routes>
      </div>
    </BrowserRouter>
  );
}