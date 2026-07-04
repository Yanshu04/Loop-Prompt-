import { ChevronDown, Cpu, RefreshCw } from 'lucide-react';
import { useModels } from '../hooks/useModels';
import type { OllamaModel } from '../hooks/useModels';

interface ModelSelectorProps {
  selectedModel: string;
  onModelChange: (model: string) => void;
}

function formatSize(bytes?: number): string {
  if (!bytes) return '';
  const gb = bytes / 1024 / 1024 / 1024;
  if (gb >= 1) return ` · ${gb.toFixed(1)}GB`;
  const mb = bytes / 1024 / 1024;
  return ` · ${mb.toFixed(0)}MB`;
}

export function ModelSelector({ selectedModel, onModelChange }: ModelSelectorProps) {
  const { models, loading, refetch } = useModels();

  return (
    <div className="flex items-center gap-2">
      <Cpu className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
      <div className="relative">
        <select
          value={selectedModel}
          onChange={(e) => onModelChange(e.target.value)}
          disabled={loading || models.length === 0}
          className="appearance-none bg-muted/40 border border-border text-foreground text-xs pl-2.5 pr-7 py-1.5 rounded-lg focus:outline-none focus:border-accent/50 focus:ring-1 focus:ring-accent/20 transition-all duration-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed min-w-[140px]"
        >
          {loading && <option value="">Loading models…</option>}
          {!loading && models.length === 0 && <option value="">No models found</option>}
          {models.map((m: OllamaModel) => (
            <option key={m.name} value={m.name}>
              {m.name}{formatSize(m.size)}
            </option>
          ))}
        </select>
        <ChevronDown className="w-3 h-3 text-muted-foreground absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
      </div>
      <button
        onClick={refetch}
        title="Refresh model list"
        className="text-muted-foreground hover:text-foreground transition-colors duration-200"
      >
        <RefreshCw className="w-3 h-3" />
      </button>
    </div>
  );
}
