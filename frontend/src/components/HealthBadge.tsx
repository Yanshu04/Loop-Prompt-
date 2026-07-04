import { useEffect, useState, useCallback } from 'react';
import { Wifi, WifiOff, Loader2 } from 'lucide-react';

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";

interface HealthStatus {
  status: 'ok' | 'error' | 'loading';
  message: string;
}

export function HealthBadge() {
  const [health, setHealth] = useState<HealthStatus>({ status: 'loading', message: 'Checking...' });

  const checkHealth = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/health`);
      const data = await res.json();
      setHealth({ status: data.status, message: data.message });
    } catch {
      setHealth({ status: 'error', message: 'Backend unreachable' });
    }
  }, []);

  useEffect(() => {
    checkHealth();
    const interval = setInterval(checkHealth, 30000);
    return () => clearInterval(interval);
  }, [checkHealth]);

  if (health.status === 'loading') {
    return (
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground px-2.5 py-1 rounded-full border border-border bg-muted/30">
        <Loader2 className="w-3 h-3 animate-spin" />
        <span className="hidden sm:inline">Checking...</span>
      </div>
    );
  }

  const isOk = health.status === 'ok';
  return (
    <button
      onClick={checkHealth}
      title={health.message}
      className={`flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border transition-all duration-300 cursor-pointer ${
        isOk
          ? 'border-green-500/30 bg-green-500/10 text-green-400 hover:bg-green-500/20'
          : 'border-red-500/30 bg-red-500/10 text-red-400 hover:bg-red-500/20'
      }`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${isOk ? 'bg-green-400 animate-pulse' : 'bg-red-400'}`} />
      {isOk ? (
        <><Wifi className="w-3 h-3" /><span className="hidden sm:inline">Groq Online</span></>
      ) : (
        <><WifiOff className="w-3 h-3" /><span className="hidden sm:inline">Groq Offline</span></>
      )}
    </button>
  );
}
