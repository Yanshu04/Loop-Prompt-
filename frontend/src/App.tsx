import React, { useState, useEffect } from 'react';
import { 
  Copy, 
  Check, 
  Sparkles, 
  History, 
  AlertTriangle, 
  Loader2, 
  FileText, 
  Wrench, 
  Trash2
} from 'lucide-react';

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

const API_BASE = "http://localhost:8001";

export default function App() {
  const [rawPrompt, setRawPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState("");
  
  // Classification states
  const [classification, setClassification] = useState<Classification | null>(null);
  const [selectedType, setSelectedType] = useState<"build_spec" | "test_fix_loop" | null>(null);
  
  // Final output
  const [output, setOutput] = useState("");
  const [copied, setCopied] = useState(false);
  
  // History states
  const [historyList, setHistoryList] = useState<HistoryItem[]>([]);
  const [selectedHistoryId, setSelectedHistoryId] = useState<number | null>(null);
  
  // Fetch history list
  const fetchHistory = async () => {
    try {
      const res = await fetch(`${API_BASE}/history`);
      if (res.ok) {
        const data = await res.json();
        setHistoryList(data);
      }
    } catch (err) {
      console.error("Error fetching history:", err);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  // Handle initial submission - Classifies the prompt
  const handleClassify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawPrompt.trim() || loading) return;

    setLoading(true);
    setClassification(null);
    setSelectedType(null);
    setOutput("");
    setSelectedHistoryId(null);
    setLoadingStep("Analyzing prompt type with local Ollama...");

    try {
      const res = await fetch(`${API_BASE}/classify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ raw_prompt: rawPrompt })
      });

      if (!res.ok) {
        throw new Error(await res.text() || "Classification failed");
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
    }
  };

  // Handle generation using selected/detected type
  const handleGenerate = async () => {
    if (!rawPrompt.trim() || !selectedType || loading) return;

    setLoading(true);
    setLoadingStep("Extracting slots and structuring data (this might take up to 60s)...");
    setOutput("");

    try {
      const res = await fetch(`${API_BASE}/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          raw_prompt: rawPrompt,
          type: selectedType
        })
      });

      if (!res.ok) {
        throw new Error(await res.text() || "Generation failed");
      }

      const data = await res.json();
      setOutput(data.output);

      // Save to history
      setLoadingStep("Saving generated prompt to history...");
      await fetch(`${API_BASE}/history`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          raw_prompt: rawPrompt,
          generated_output: data.output,
          prompt_type: selectedType
        })
      });

      await fetchHistory();
    } catch (err: any) {
      alert(`Generation error: ${err.message}`);
    } finally {
      setLoading(false);
      setLoadingStep("");
    }
  };

  // Load history item into UI
  const handleLoadHistoryItem = async (id: number) => {
    try {
      setLoading(true);
      setLoadingStep("Loading historical record...");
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

  // Copy to clipboard helper
  const copyToClipboard = () => {
    navigator.clipboard.writeText(output);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Format date helper
  const formatDate = (dateStr: string) => {
    try {
      const date = new Date(dateStr + "Z"); // SQLite dates are UTC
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

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col md:flex-row">
      
      {/* SIDEBAR: History List */}
      <aside className="w-full md:w-80 border-b md:border-b-0 md:border-r border-border bg-[#0A0A0A] flex flex-col h-[300px] md:h-screen sticky top-0 shrink-0">
        <div className="p-4 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-2 text-foreground font-semibold">
            <History className="w-4 h-4 text-accent" />
            <span>Prompt History</span>
          </div>
          <span className="text-xs bg-muted text-muted-foreground px-2 py-0.5 rounded-full border border-border">
            {historyList.length} total
          </span>
        </div>
        
        <div className="flex-1 overflow-y-auto p-2 space-y-1.5 custom-scrollbar">
          {historyList.length === 0 ? (
            <div className="text-center py-8 text-xs text-muted-foreground">
              No generations recorded yet
            </div>
          ) : (
            historyList.map((item) => (
              <button
                key={item.id}
                onClick={() => handleLoadHistoryItem(item.id)}
                className={`w-full text-left p-3 rounded-lg border transition-all duration-200 group flex flex-col gap-1.5 ${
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
                    {item.prompt_type === 'build_spec' ? 'Build Spec' : 'Test-Fix-Loop'}
                  </span>
                  <span className="text-[10px] text-muted-foreground group-hover:text-foreground">
                    {formatDate(item.timestamp)}
                  </span>
                </div>
                <p className="text-xs text-foreground/80 line-clamp-2 break-words">
                  {item.raw_prompt}
                </p>
              </button>
            ))
          )}
        </div>
      </aside>

      {/* MAIN CONTAINER */}
      <main className="flex-1 flex flex-col min-h-0 bg-background overflow-y-auto">
        <div className="max-w-4xl w-full mx-auto p-6 md:p-10 space-y-8">
          
          {/* HEADER */}
          <header className="flex justify-between items-start border-b border-border pb-6">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="bg-accent/10 border border-accent/30 text-accent text-xs px-2.5 py-1 rounded-full uppercase tracking-wider font-mono">
                  Local AI Agent Companion
                </span>
              </div>
              <h1 className="text-3xl font-extrabold text-foreground tracking-tight m-0 select-none">
                Loop Prompt Generator
              </h1>
              <p className="text-sm text-muted-foreground mt-2">
                Translate rough, chaotic specifications into bulletproof, structured prompts for AI coding agents.
              </p>
            </div>
            { (rawPrompt || classification || output) && (
              <button 
                onClick={handleReset}
                className="text-xs flex items-center gap-1.5 border border-border hover:border-red-500/40 hover:bg-red-500/5 text-muted-foreground hover:text-red-400 px-3 py-1.5 rounded transition-all duration-200"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Start Fresh</span>
              </button>
            )}
          </header>

          {/* INPUT FORM */}
          <section className="space-y-4">
            <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
              <span className="w-1.5 h-6 bg-accent rounded-full"></span>
              <span>Describe Your Project or Testing Goal</span>
            </h2>
            <form onSubmit={handleClassify} className="space-y-4">
              <div className="relative group border border-border rounded-xl bg-card overflow-hidden transition-all duration-300 focus-within:border-accent/40 focus-within:shadow-[0_0_15px_rgba(200,241,53,0.05)]">
                <textarea
                  value={rawPrompt}
                  onChange={(e) => setRawPrompt(e.target.value)}
                  placeholder="Paste your raw, messy idea here... (e.g. 'I want to build a Python script that scrapes crypto prices and displays them on a dashboard' OR 'I have a React app that fails to load on port 3000, please verify and debug it')"
                  className="w-full min-h-[160px] bg-transparent text-foreground placeholder-muted-foreground/60 p-4 border-0 focus:ring-0 focus:outline-none resize-y text-sm leading-relaxed"
                  disabled={loading}
                />
                <div className="flex items-center justify-between p-3 border-t border-border bg-[#141414]">
                  <span className="text-xs text-muted-foreground">
                    {rawPrompt.length} characters
                  </span>
                  <button
                    type="submit"
                    disabled={loading || !rawPrompt.trim()}
                    className="bg-accent text-accent-foreground hover:bg-accent-hover disabled:bg-muted disabled:text-muted-foreground font-medium text-xs px-4 py-2 rounded-lg flex items-center gap-1.5 transition-all duration-200"
                  >
                    {loading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    <span>Analyze & Classify</span>
                  </button>
                </div>
              </div>
            </form>
          </section>

          {/* CLASSIFICATION & TYPE DETECTOR */}
          {classification && (
            <section className="bg-card border border-border rounded-xl p-5 space-y-4 animate-fadeIn">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/60 pb-4">
                <div>
                  <h3 className="text-sm font-semibold text-foreground uppercase tracking-wider font-mono">
                    Analysis results
                  </h3>
                  <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                    {classification.reasoning}
                  </p>
                </div>
                
                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right">
                    <span className="text-[10px] uppercase text-muted-foreground block font-mono">
                      Confidence
                    </span>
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
                    {classification.type === "build_spec" && "Detected: Build Spec"}
                    {classification.type === "test_fix_loop" && "Detected: Test-Fix-Loop"}
                    {classification.type === "ambiguous" && "Detected: Ambiguous"}
                  </span>
                </div>
              </div>

              {/* Toggle/Manual Selector */}
              <div className="space-y-2">
                <span className="text-xs font-medium text-foreground block">
                  Select Output Template:
                </span>
                
                {classification.type === "ambiguous" && (
                  <div className="bg-yellow-500/5 border border-yellow-500/20 rounded-lg p-3 flex gap-2.5 items-start text-yellow-500/90 text-xs mb-3">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <p className="leading-relaxed">
                      The classification confidence was low. Please manually select the template that best fits your prompt before generating.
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
                      <span className="text-xs font-semibold block text-foreground">
                        Build Spec Template
                      </span>
                      <span className="text-[11px] text-muted-foreground mt-0.5 block leading-relaxed">
                        Best for creating new features, projects, or applications from scratch. Sets up folder layouts and sequential phases.
                      </span>
                    </div>
                  </button>

                  <button
                    onClick={() => setSelectedType("test_fix_loop")}
                    className={`p-4 rounded-lg border text-left transition-all duration-200 flex items-start gap-3 ${
                      selectedType === "test_fix_loop"
                        ? "border-accent bg-accent/5 ring-1 ring-accent"
                        : "border-border hover:border-border/80 bg-background/50 hover:bg-muted/10"
                    }`}
                  >
                    <Wrench className={`w-5 h-5 mt-0.5 shrink-0 ${selectedType === "test_fix_loop" ? "text-accent" : "text-muted-foreground"}`} />
                    <div>
                      <span className="text-xs font-semibold block text-foreground">
                        Test-Fix-Loop Template
                      </span>
                      <span className="text-[11px] text-muted-foreground mt-0.5 block leading-relaxed">
                        Best for testing existing projects, checking code correctness, debugging errors, and establishing a validation protocol.
                      </span>
                    </div>
                  </button>
                </div>
              </div>

              {/* Generate Trigger */}
              <div className="flex justify-end pt-2">
                <button
                  onClick={handleGenerate}
                  disabled={loading || !selectedType}
                  className="bg-foreground text-background hover:bg-foreground/90 disabled:bg-muted disabled:text-muted-foreground font-semibold text-xs px-5 py-2.5 rounded-lg flex items-center gap-1.5 transition-all duration-200"
                >
                  {loading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  <span>Generate Loop Prompt</span>
                </button>
              </div>
            </section>
          )}

          {/* ACTIVE LOADING STEP */}
          {loading && loadingStep && (
            <div className="flex items-center gap-3 bg-muted/40 border border-border p-4 rounded-xl animate-pulse">
              <Loader2 className="w-4 h-4 text-accent animate-spin shrink-0" />
              <span className="text-xs text-foreground/80 font-mono">
                {loadingStep}
              </span>
            </div>
          )}

          {/* GENERATED PROMPT OUTPUT */}
          {output && (
            <section className="space-y-4 animate-fadeIn">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
                  <span className="w-1.5 h-6 bg-accent rounded-full"></span>
                  <span>Generated Loop Engineering Prompt</span>
                </h2>
                
                <button
                  onClick={copyToClipboard}
                  className="bg-accent/10 hover:bg-accent/20 border border-accent/30 text-accent text-xs px-3.5 py-1.5 rounded-lg flex items-center gap-1.5 transition-all duration-200"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-accent" />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy to Clipboard</span>
                    </>
                  )}
                </button>
              </div>

              <div className="relative border border-border rounded-xl bg-card overflow-hidden">
                <div className="flex items-center justify-between px-4 py-2 border-b border-border bg-[#141414] text-[10px] text-muted-foreground font-mono">
                  <span>MARKDOWN SPECIFICATION</span>
                  <span>READY FOR AI CODE AGENTS</span>
                </div>
                <textarea
                  readOnly
                  value={output}
                  className="w-full min-h-[350px] bg-transparent text-foreground/90 p-4 border-0 focus:ring-0 focus:outline-none font-mono text-xs leading-relaxed resize-y custom-scrollbar"
                />
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
