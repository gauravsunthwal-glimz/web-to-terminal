"use client";

import { useState } from "react";

interface TimelineEvent {
  timestamp?: string;
  event?: string;
  status?: string;
  description?: string;
  [key: string]: unknown;
}

type TimelineData = TimelineEvent[] | Record<string, unknown> | string;

export default function Home() {
  const [caseId, setCaseId] = useState("");
  const [loading, setLoading] = useState(false);
  const [timeline, setTimeline] = useState<TimelineData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rawOutput, setRawOutput] = useState<string>("");

  const handleShowTimeline = async () => {
    if (!caseId.trim()) {
      setError("Please enter a Case ID.");
      return;
    }

    setLoading(true);
    setError(null);
    setTimeline(null);
    setRawOutput("");

    try {
      const res = await fetch("/api/timeline", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ caseId: caseId.trim() }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Something went wrong.");
      } else {
        setTimeline(data.timeline);
        setRawOutput(data.raw || "");
      }
    } catch (err) {
      setError("Failed to connect to the server. " + String(err));
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") handleShowTimeline();
  };

  const renderTimeline = () => {
    if (!timeline) return null;

    if (Array.isArray(timeline)) {
      return (
        <div className="space-y-4 relative before:absolute before:inset-0 before:left-4 before:top-2 before:bottom-2 before:w-0.5 before:bg-linear-to-b before:from-indigo-500 before:to-transparent">
          {timeline.map((event, i) => (
            <div key={i} className="flex gap-4 items-start pl-0.5 animate-fadeIn">
              <div className="w-7 h-7 rounded-full bg-indigo-600 border-4 border-slate-900 shadow-glow shrink-0 z-10" />
              <div className="flex-1 bg-slate-800/40 border border-slate-700/50 rounded-xl p-4 transition-all hover:bg-slate-800/60 hover:border-indigo-500/30">
                {event.timestamp && (
                  <span className="text-xs font-mono text-slate-500 block mb-1">
                    {event.timestamp}
                  </span>
                )}
                {event.event && (
                  <h3 className="font-semibold text-slate-100 text-sm mb-1">
                    {event.event}
                  </h3>
                )}
                {event.status && (
                  <span className={`inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full mb-2 ${
                    event.status.toLowerCase().includes("done") || event.status.toLowerCase().includes("success") || event.status.toLowerCase().includes("completed")
                      ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                      : "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                  }`}>
                    {event.status}
                  </span>
                )}
                {event.description && (
                  <p className="text-slate-400 text-xs leading-5">
                    {event.description}
                  </p>
                )}
                {Object.entries(event)
                  .filter(([k]) => !["timestamp", "event", "status", "description"].includes(k))
                  .map(([k, v]) => (
                    <p key={k} className="text-xs text-slate-500 mt-1">
                      <span className="text-indigo-400 font-medium">{k}:</span> {String(v)}
                    </p>
                  ))}
              </div>
            </div>
          ))}
        </div>
      );
    }

    if (typeof timeline === "object") {
      return (
        <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 overflow-x-auto text-cyan-300 font-mono text-xs">
          <pre>{JSON.stringify(timeline, null, 2)}</pre>
        </div>
      );
    }

    return (
      <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-5 overflow-x-auto text-emerald-400 font-mono text-xs">
        <pre>{String(timeline)}</pre>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans relative overflow-hidden flex items-center justify-center p-4">
      {/* Glow Orbs */}
      <div className="absolute top-[-20%] left-[-10%] w-[500px] h-[500px] bg-indigo-500/10 rounded-full blur-[100px] pointer-events-none" />
      <div className="absolute bottom-[-20%] right-[-10%] w-[500px] h-[500px] bg-purple-500/10 rounded-full blur-[100px] pointer-events-none" />

      <div className="w-full max-w-2xl flex flex-col gap-6 z-10">
        {/* Header */}
        <div className="text-center">
          <span className="inline-flex items-center gap-1.5 bg-indigo-500/15 border border-indigo-500/30 text-indigo-400 text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full mb-3">
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-pulse" />
            AI Timeline Agent
          </span>
          <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight bg-linear-to-r from-slate-100 via-indigo-200 to-indigo-400 bg-clip-text text-transparent">
            Case Timeline Viewer
          </h1>
          <p className="max-w-md mx-auto text-slate-400 text-sm mt-2">
            Fetch case-specific timelines dynamically using Kiro CLI agent prompts.
          </p>
        </div>

        {/* Input Card */}
        <div className="bg-slate-900/50 backdrop-blur-xl border border-slate-800/80 rounded-2xl p-6 shadow-2xl">
          <label htmlFor="case-id" className="block text-xs font-semibold text-slate-400 uppercase tracking-wide mb-2">
            Case ID
          </label>
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <input
                id="case-id"
                type="text"
                placeholder="e.g., CASE-123456"
                className="w-full bg-slate-800/40 border border-slate-700/60 rounded-xl pl-4 pr-4 py-3 text-sm text-slate-200 placeholder-slate-500 outline-none transitionfocus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                value={caseId}
                onChange={(e) => setCaseId(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={loading}
              />
            </div>
            <button
              onClick={handleShowTimeline}
              disabled={loading}
              className="flex items-center justify-center gap-2 bg-linear-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 text-white font-semibold text-sm px-5 py-3 rounded-xl shadow-lg shadow-indigo-500/20 active:scale-95 transition-all disabled:opacity-70 disabled:pointer-events-none"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Fetching...</span>
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                    <circle cx="12" cy="12" r="10" />
                    <polyline points="12 6 12 12 16 14" />
                  </svg>
                  <span>Show Timeline</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Error Notification */}
        {error && (
          <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 flex gap-3 items-start animate-shake">
            <span className="text-lg">⚠️</span>
            <div>
              <p className="text-xs font-bold text-red-400">Error</p>
              <p className="text-xs text-red-300 font-mono">{error}</p>
            </div>
          </div>
        )}

        {/* Skeleton State */}
        {loading && (
          <div className="bg-slate-900/40 border border-slate-800/60 rounded-2xl p-5 animate-pulse">
            <div className="h-5 w-40 bg-slate-800 rounded-lg mb-6" />
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex gap-4">
                  <div className="w-6 h-6 rounded-full bg-slate-800 shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-1/4 bg-slate-800 rounded" />
                    <div className="h-5 w-3/4 bg-slate-800 rounded" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Timeline Results */}
        {timeline && !loading && (
          <div className="bg-slate-900/50 backdrop-blur-xl border border-slate-800/80 rounded-2xl p-5 shadow-2xl animate-fadeIn">
            <div className="flex items-center justify-between border-bottom border-slate-800 pb-4 mb-4">
              <div className="flex items-center gap-2">
                <span className="text-xl">📋</span>
                <h2 className="font-bold text-slate-200">
                  Timeline <span className="text-indigo-400 font-mono text-sm ml-1">{caseId}</span>
                </h2>
              </div>
              {Array.isArray(timeline) && (
                <span className="text-[10px] font-bold tracking-wider uppercase text-slate-400 bg-slate-800/60 px-2 py-0.5 rounded-full border border-slate-700/50">
                  {timeline.length} items
                </span>
              )}
            </div>
            {renderTimeline()}

            {rawOutput && (
              <details className="mt-4 border-t border-slate-800/60 pt-3">
                <summary className="text-[11px] font-semibold text-slate-500 cursor-pointer hover:text-slate-300">
                  View Prompt Output
                </summary>
                <pre className="text-[10px] font-mono text-emerald-300 bg-slate-950 p-3 rounded-xl mt-2 overflow-x-auto">
                  {rawOutput}
                </pre>
              </details>
            )}
          </div>
        )}

        {/* Empty placeholder */}
        {!timeline && !loading && !error && (
          <div className="text-center py-10">
            <span className="text-4xl">🔍</span>
            <p className="text-slate-200 font-semibold text-sm mt-3">No timeline loaded</p>
            <p className="text-slate-500 text-xs mt-1">Provide a Case ID above to begin your fetch query</p>
          </div>
        )}
      </div>
    </div>
  );
}
