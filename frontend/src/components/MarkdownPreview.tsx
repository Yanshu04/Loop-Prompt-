import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Code, FileText } from 'lucide-react';

interface MarkdownPreviewProps {
  content: string;
}

export function MarkdownPreview({ content }: MarkdownPreviewProps) {
  const [mode, setMode] = useState<'preview' | 'raw'>('preview');

  return (
    <div className="flex flex-col border border-border rounded-xl bg-card overflow-hidden">
      {/* Toolbar */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-border bg-[#141414]">
        <span className="text-[10px] text-muted-foreground font-mono uppercase tracking-wider">
          Markdown Specification · Ready for AI Code Agents
        </span>
        <div className="flex items-center gap-1 bg-muted/40 rounded-md p-0.5 border border-border/60">
          <button
            onClick={() => setMode('preview')}
            className={`flex items-center gap-1 text-[10px] px-2.5 py-1 rounded transition-all duration-200 ${
              mode === 'preview'
                ? 'bg-accent/20 text-accent border border-accent/30'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <FileText className="w-2.5 h-2.5" />
            Preview
          </button>
          <button
            onClick={() => setMode('raw')}
            className={`flex items-center gap-1 text-[10px] px-2.5 py-1 rounded transition-all duration-200 ${
              mode === 'raw'
                ? 'bg-accent/20 text-accent border border-accent/30'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Code className="w-2.5 h-2.5" />
            Raw
          </button>
        </div>
      </div>

      {/* Content */}
      {mode === 'raw' ? (
        <textarea
          readOnly
          value={content}
          className="w-full min-h-[400px] bg-transparent text-foreground/90 p-4 border-0 focus:ring-0 focus:outline-none font-mono text-xs leading-relaxed resize-y custom-scrollbar"
        />
      ) : (
        <div className="prose-output p-5 overflow-y-auto max-h-[600px] custom-scrollbar">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>
            {content}
          </ReactMarkdown>
        </div>
      )}
    </div>
  );
}
