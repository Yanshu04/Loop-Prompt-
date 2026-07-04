import React, { useState, useEffect, useCallback } from 'react';
import {
  Copy,
  Check,
  Sparkles,
  History,
  AlertTriangle,
  Loader2,
  FileText,
  Wrench,
  Trash2,
  Download,
  Search,
  X,
} from 'lucide-react';
import { HealthBadge } from './components/HealthBadge';
import { ModelSelector } from './components/ModelSelector';
import { MarkdownPreview } from './components/MarkdownPreview';
import { useModels } from './hooks/useModels';

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";

const fetchWithTimeout = async (url: string, options: any = {}, timeoutMs = 20000) => {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal
    });
    clearTimeout(id);
    return response;
  } catch (error: any) {
    clearTimeout(id);
    if (error.name === 'AbortError') {
      throw new Error(`Request timed out after ${timeoutMs / 1000}s`);
    }
    throw error;
  }
};

interface HistoryItem {
  id: number;
  raw_prompt: string;
  generated_output: string;
  prompt_type: string;
  timestamp: string;
}

interface Classification {
  type: "build_spec" | "test_fix_loop" | "ambiguous";
  confidence: number;
  reasoning: string;
}

export default function App() {
  const [rawPrompt, setRawPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState("");
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Model selection
  const { models } = useModels();
  const [selectedModel, setSelectedModel] = useState("");

  // Auto-select first available model
  useEffect(() => {
    if (models.length > 0 && !selectedModel) {
      setSelectedModel(models[0].name);
    }
  }, [models, selectedModel]);

  // Classification states
  const [classification, setClassification] = useState<Classification | null>(null);
  const [selectedType, setSelectedType] = useState<"build_spec" | "test_fix_loop" | null>(null);

  // Final output
  const [output, setOutput] = useState("");
  const [copied, setCopied] = useState(false);

  // History states
  const [historyList, setHistoryList] = useState<HistoryItem[]>([]);
  const [selectedHistoryId, setSelectedHistoryId] = useState<number | null>(null);
  const [historySearch, setHistorySearch] = useState("");
  const [deletingId, setDeletingId] = useState<number | null>(null);

  // Fetch history list
  const fetchHistory = useCallback(async (query?: string) => {
    try {
      const url = query && query.trim()
        ? `${API_BASE}/history?q=${encodeURIComponent(query.trim())}`
        : `${API_BASE}/history`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setHistoryList(data);
      }
    } catch (err) {
      console.error("Error fetching history:", err);
    }
  }, []);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  // Debounced history search
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchHistory(historySearch);
    }, 300);
    return () => clearTimeout(timer);
  }, [historySearch, fetchHistory]);

  // Handle initial submission — classifies the prompt
  const handleClassify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawPrompt.trim() || loading) return;

    setLoading(true);
    setClassification(null);
    setSelectedType(null);
    setOutput("");
    setSelectedHistoryId(null);
    setLoadingStep("Analyzing prompt type with Groq API…");
    setToastMessage(null);

    try {
      let res = await fetchWithTimeout(`${API_BASE}/classify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ raw_prompt: rawPrompt, model: selectedModel || undefined })
      });

      if (res.status === 429) {
        setToastMessage("High demand — retrying...");
        await new Promise(resolve => setTimeout(resolve, 2000));
        res = await fetchWithTimeout(`${API_BASE}/classify`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ raw_prompt: rawPrompt, model: selectedModel || undefined })
        });
      }

      if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: "Classification failed" }));
        throw new Error(err.detail || "Classification failed");
      }

      const data: Classification = await res.json();
      setClassification(data);
      if (data.type !== "ambiguous") {
        setSelectedType(data.type);
      }
    } catch (err: any) {
      alert(`Classification error: ${err.message}`);
    } finally {
      setLoading(false);
      setLoadingStep("");
      setToastMessage(null);
    }
  };

  // Handle generation using selected/detected type
  const handleGenerate = async () => {
    if (!rawPrompt.trim() || !selectedType || loading) return;

    setLoading(true);
    setLoadingStep("Extracting slots and structuring data… (this may take up to 60s)");
    setOutput("");
    setToastMessage(null);

    try {
      let res = await fetchWithTimeout(`${API_BASE}/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          raw_prompt: rawPrompt,
          type: selectedType,
          model: selectedModel || undefined
        })
      }, 30000);

      if (res.status === 429) {
        setToastMessage("High demand — retrying...");
        await new Promise(resolve => setTimeout(resolve, 2000));
        res = await fetchWithTimeout(`${API_BASE}/generate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            raw_prompt: rawPrompt,
            type: selectedType,
            model: selectedModel || undefined
          })
        }, 30000);
      }

      if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: "Generation failed" }));
        throw new Error(err.detail || "Generation failed");
      }

      const data = await res.json();
      setOutput(data.output);

      // Save to history
      setLoadingStep("Saving to history…");
      await fetchWithTimeout(`${API_BASE}/history`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          raw_prompt: rawPrompt,
          generated_output: data.output,
          prompt_type: selectedType
        })
      });

      await fetchHistory(historySearch);
    } catch (err: any) {
      alert(`Generation error: ${err.message}`);
    } finally {
      setLoading(false);
      setLoadingStep("");
      setToastMessage(null);
    }
  };

  // Load history item into UI
  const handleLoadHistoryItem = async (id: number) => {
    try {
      setLoading(true);
      setLoadingStep("Loading historical record…");
      const res = await fetch(`${API_BASE}/history/${id}`);
      if (res.ok) {
        const item: HistoryItem = await res.json();
        setRawPrompt(item.raw_prompt);
        setOutput(item.generated_output);
        setSelectedType(item.prompt_type as any);
        setClassification({
          type: item.prompt_type as any,
          confidence: 100,
          reasoning: "Loaded from local SQLite history."
        });
        setSelectedHistoryId(item.id);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
      setLoadingStep("");
    }
  };

  // Delete history item
  const handleDeleteHistoryItem = async (e: React.MouseEvent, id: number) => {
    e.stopPropagation();
    setDeletingId(id);
    try {
      const res = await fetch(`${API_BASE}/history/${id}`, { method: "DELETE" });
      if (res.ok) {
        if (selectedHistoryId === id) {
          setSelectedHistoryId(null);
        }
        await fetchHistory(historySearch);
      }
    } catch (err) {
      console.error("Delete failed:", err);
    } finally {
      setDeletingId(null);
    }
  };

  // Copy to clipboard
  const copyToClipboard = () => {
    navigator.clipboard.writeText(output);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Export to .md file
  const exportMarkdown = () => {
    const blob = new Blob([output], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const fileName = classification?.type === 'build_spec' ? 'build-spec' : 'test-fix-loop';
    a.download = `${fileName}-${Date.now()}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Format date helper
  const formatDate = (dateStr: string) => {
    try {
      const date = new Date(dateStr + "Z");
      return date.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return dateStr;
    }
  };

  const handleReset = () => {
    setRawPrompt("");
    setClassification(null);
    setSelectedType(null);
    setOutput("");
    setSelectedHistoryId(null);
  };

  const charCount = rawPrompt.length;
  const charWarning = charCount > 0 && charCount < 50;
  const charGood = charCount >= 50;

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col md:flex-row">

      {/* ── SIDEBAR: History ─────────────────────────── */}
      <aside className="w-full md:w-80 border-b md:border-b-0 md:border-r border-border bg-[#0A0C10] flex flex-col h-[300px] md:h-screen sticky top-0 shrink-0">
        <div className="p-4 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-2 text-foreground font-semibold text-sm">
            <History className="w-4 h-4 text-accent" />
            <span>Prompt History</span>
          </div>
          <span className="text-xs bg-muted text-muted-foreground px-2 py-0.5 rounded-full border border-border">
            {historyList.length}
          </span>
        </div>

        {/* Search */}
        <div className="px-3 pt-2 pb-1">
          <div className="relative">
            <Search className="w-3 h-3 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={historySearch}
              onChange={(e) => setHistorySearch(e.target.value)}
              placeholder="Search history…"
              className="w-full bg-muted/30 border border-border text-foreground placeholder-muted-foreground text-xs pl-7 pr-7 py-1.5 rounded-lg focus:outline-none focus:border-accent/40 transition-all"
            />
            {historySearch && (
              <button onClick={() => setHistorySearch("")} className="absolute right-2 top-1/2 -translate-y-1/2">
                <X className="w-3 h-3 text-muted-foreground hover:text-foreground" />
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1.5 custom-scrollbar">
          {historyList.length === 0 ? (
            <div className="text-center py-8 text-xs text-muted-foreground">
              {historySearch ? "No results found" : "No generations recorded yet"}
            </div>
          ) : (
            historyList.map((item) => (
              <div
                key={item.id}
                onClick={() => handleLoadHistoryItem(item.id)}
                className={`w-full text-left p-3 rounded-lg border transition-all duration-200 group flex flex-col gap-1.5 cursor-pointer ${
                  selectedHistoryId === item.id
                    ? "border-accent/40 bg-accent/5"
                    : "border-border/60 hover:border-border hover:bg-muted/40"
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <span className={`text-[10px] uppercase font-mono tracking-wider px-1.5 py-0.5 rounded ${
                    item.prompt_type === 'build_spec'
                      ? 'bg-accent/10 text-accent border border-accent/20'
                      : 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                  }`}>
                    {item.prompt_type === 'build_spec' ? 'Build Spec' : 'Test-Fix'}
                  </span>
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] text-muted-foreground">{formatDate(item.timestamp)}</span>
                    <button
                      onClick={(e) => handleDeleteHistoryItem(e, item.id)}
                      disabled={deletingId === item.id}
                      className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-red-400 transition-all ml-1"
                      title="Delete"
                    >
                      {deletingId === item.id
                        ? <Loader2 className="w-3 h-3 animate-spin" />
                        : <Trash2 className="w-3 h-3" />
                      }
                    </button>
                  </div>
                </div>
                <p className="text-xs text-foreground/80 line-clamp-2 break-words text-left">
                  {item.raw_prompt}
                </p>
              </div>
            ))
          )}
        </div>
      </aside>

      {/* ── MAIN CONTENT ──────────────────────────────── */}
      <main className="flex-1 flex flex-col min-h-0 bg-background overflow-y-auto">
        <div className="max-w-4xl w-full mx-auto p-6 md:p-10 space-y-8">

          {/* HEADER */}
          <header className="flex justify-between items-start border-b border-border pb-6">
            <div>
              <div className="flex items-center gap-2 mb-2 flex-wrap">
                <span className="bg-accent/10 border border-accent/30 text-accent text-xs px-2.5 py-1 rounded-full uppercase tracking-wider font-mono">
                  Local AI Agent Companion
                </span>
                <HealthBadge />
              </div>
              <h1 className="text-3xl font-extrabold text-foreground tracking-tight m-0 select-none">
                Loop Prompt Generator
              </h1>
              <p className="text-sm text-muted-foreground mt-2">
                Translate rough, chaotic ideas into bulletproof, structured prompts for AI coding agents.
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap justify-end">
              {(rawPrompt || classification || output) && (
                <button
                  onClick={handleReset}
                  className="text-xs flex items-center gap-1.5 border border-border hover:border-red-500/40 hover:bg-red-500/5 text-muted-foreground hover:text-red-400 px-3 py-1.5 rounded transition-all duration-200"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Start Fresh</span>
                </button>
              )}
            </div>
          </header>

          {/* MODEL SELECTOR BAR */}
          <div className="flex items-center gap-3 bg-card border border-border rounded-xl px-4 py-3">
            <span className="text-xs text-muted-foreground shrink-0">Active Model:</span>
            <ModelSelector selectedModel={selectedModel} onModelChange={setSelectedModel} />
            <span className="text-xs text-muted-foreground ml-auto hidden md:block">
              Larger models produce better, more detailed output
            </span>
          </div>

          {/* INPUT FORM */}
          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
              <span className="w-1.5 h-6 bg-accent rounded-full" />
              <span>Describe Your Project or Testing Goal</span>
            </h2>
            <form onSubmit={handleClassify} className="space-y-3">
              <div className="relative group border border-border rounded-xl bg-card overflow-hidden transition-all duration-300 focus-within:border-accent/40 focus-within:shadow-[0_0_20px_rgba(79,140,255,0.05)]">
                <textarea
                  value={rawPrompt}
                  onChange={(e) => setRawPrompt(e.target.value)}
                  placeholder={`Paste your raw idea here…\n\nExamples:\n• "Build a Python script that scrapes crypto prices and plots them on a dashboard"\n• "My React app fails to load on port 3000, debug and fix the startup errors"`}
                  className="w-full min-h-[180px] bg-transparent text-foreground placeholder-muted-foreground/50 p-4 border-0 focus:ring-0 focus:outline-none resize-y text-sm leading-relaxed"
                  disabled={loading}
                  maxLength={8000}
                />
                <div className="flex items-center justify-between p-3 border-t border-border bg-[#141414]">
                  <span className={`text-xs font-mono transition-colors ${
                    charWarning ? 'text-yellow-400' : charGood ? 'text-green-400/60' : 'text-muted-foreground'
                  }`}>
                    {charWarning && '⚠ '}
                    {charCount} / 8000
                    {charWarning && ' — add more detail for better output'}
                  </span>
                  <button
                    type="submit"
                    disabled={loading || !rawPrompt.trim()}
                    className="bg-accent text-white hover:bg-accent-hover disabled:bg-muted disabled:text-muted-foreground font-semibold text-xs px-5 py-2 rounded-lg flex items-center gap-1.5 transition-all duration-200"
                  >
                    {loading && !loadingStep.includes("Extracting") ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    <span>Analyze &amp; Classify</span>
                  </button>
                </div>
              </div>
            </form>
          </section>

          {/* CLASSIFICATION RESULT */}
          {classification && (
            <section className="bg-card border border-border rounded-xl p-5 space-y-4 animate-fadeIn">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/60 pb-4">
                <div>
                  <h3 className="text-xs font-semibold text-foreground uppercase tracking-wider font-mono">
                    Analysis Results
                  </h3>
                  <p className="text-xs text-muted-foreground mt-1 leading-relaxed max-w-lg">
                    {classification.reasoning}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right">
                    <span className="text-[10px] uppercase text-muted-foreground block font-mono">Confidence</span>
                    <span className={`text-sm font-bold font-mono ${
                      classification.confidence >= 75 ? 'text-accent' : 'text-yellow-400'
                    }`}>
                      {classification.confidence}%
                    </span>
                  </div>
                  <span className={`text-xs font-mono font-bold uppercase px-3 py-1.5 rounded-lg border ${
                    classification.type === "build_spec"
                      ? "bg-accent/10 border-accent/20 text-accent"
                      : classification.type === "test_fix_loop"
                      ? "bg-blue-500/10 border-blue-500/20 text-blue-400"
                      : "bg-yellow-500/10 border-yellow-500/20 text-yellow-400"
                  }`}>
                    {classification.type === "build_spec" && "Build Spec"}
                    {classification.type === "test_fix_loop" && "Test-Fix-Loop"}
                    {classification.type === "ambiguous" && "Ambiguous"}
                  </span>
                </div>
              </div>

              {/* Template Selector */}
              <div className="space-y-2">
                <span className="text-xs font-medium text-foreground block">Select Output Template:</span>

                {classification.type === "ambiguous" && (
                  <div className="bg-yellow-500/5 border border-yellow-500/20 rounded-lg p-3 flex gap-2.5 items-start text-yellow-500/90 text-xs mb-3">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <p className="leading-relaxed">
                      Low confidence classification. Please manually select the template that best fits your prompt.
                    </p>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <button
                    onClick={() => setSelectedType("build_spec")}
                    className={`p-4 rounded-lg border text-left transition-all duration-200 flex items-start gap-3 ${
                      selectedType === "build_spec"
                        ? "border-accent bg-accent/5 ring-1 ring-accent"
                        : "border-border hover:border-border/80 bg-background/50 hover:bg-muted/10"
                    }`}
                  >
                    <FileText className={`w-5 h-5 mt-0.5 shrink-0 ${selectedType === "build_spec" ? "text-accent" : "text-muted-foreground"}`} />
                    <div>
                      <span className="text-xs font-semibold block text-foreground">Build Spec</span>
                      <span className="text-[11px] text-muted-foreground mt-0.5 block leading-relaxed">
                        New features, projects, or apps from scratch. Phases, constraints, security, testing strategy.
                      </span>
                    </div>
                  </button>

                  <button
                    onClick={() => setSelectedType("test_fix_loop")}
                    className={`p-4 rounded-lg border text-left transition-all duration-200 flex items-start gap-3 ${
                      selectedType === "test_fix_loop"
                        ? "border-blue-500 bg-blue-500/5 ring-1 ring-blue-500"
                        : "border-border hover:border-border/80 bg-background/50 hover:bg-muted/10"
                    }`}
                  >
                    <Wrench className={`w-5 h-5 mt-0.5 shrink-0 ${selectedType === "test_fix_loop" ? "text-blue-400" : "text-muted-foreground"}`} />
                    <div>
                      <span className="text-xs font-semibold block text-foreground">Test-Fix-Loop</span>
                      <span className="text-[11px] text-muted-foreground mt-0.5 block leading-relaxed">
                        Existing codebases — testing, debugging, verification, and fix protocol.
                      </span>
                    </div>
                  </button>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  onClick={handleGenerate}
                  disabled={loading || !selectedType}
                  className="bg-foreground text-background hover:bg-foreground/90 disabled:bg-muted disabled:text-muted-foreground font-semibold text-xs px-6 py-2.5 rounded-lg flex items-center gap-2 transition-all duration-200"
                >
                  {loading && loadingStep.includes("Extracting") ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  <span>Generate Loop Prompt</span>
                </button>
              </div>
            </section>
          )}

          {/* LOADING INDICATOR */}
          {loading && loadingStep && (
            <div className="flex items-center gap-3 bg-accent/5 border border-accent/20 p-4 rounded-xl animate-fadeIn">
              <Loader2 className="w-4 h-4 text-accent animate-spin shrink-0" />
              <span className="text-xs text-foreground/80 font-mono">{loadingStep}</span>
            </div>
          )}

          {/* GENERATED OUTPUT */}
          {output && (
            <section className="space-y-4 animate-fadeIn">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
                  <span className="w-1.5 h-6 bg-accent rounded-full" />
                  <span>Generated Loop Prompt</span>
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    onClick={exportMarkdown}
                    className="bg-muted/60 hover:bg-muted border border-border text-muted-foreground hover:text-foreground text-xs px-3.5 py-1.5 rounded-lg flex items-center gap-1.5 transition-all duration-200"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export .md</span>
                  </button>
                  <button
                    onClick={copyToClipboard}
                    className="bg-accent/10 hover:bg-accent/20 border border-accent/30 text-accent text-xs px-3.5 py-1.5 rounded-lg flex items-center gap-1.5 transition-all duration-200"
                  >
                    {copied ? (
                      <><Check className="w-3.5 h-3.5" /><span>Copied!</span></>
                    ) : (
                      <><Copy className="w-3.5 h-3.5" /><span>Copy</span></>
                    )}
                  </button>
                </div>
              </div>

              <MarkdownPreview content={output} />
            </section>
          )}

        </div>
      </main>

      {/* TOAST NOTIFICATION */}
      {toastMessage && (
        <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2.5 bg-yellow-500/10 border border-yellow-500/30 text-yellow-400 px-4 py-3 rounded-lg shadow-xl animate-fadeIn max-w-sm">
          <Loader2 className="w-4 h-4 animate-spin shrink-0 text-yellow-400" />
          <span className="text-xs font-semibold">{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
