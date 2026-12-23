"use client";

import { RotateCwIcon, SparklesIcon, XIcon } from "lucide-react";

interface AiAnswerProps {
  status: "asking" | "done" | "error";
  answer?: string;
  count: number;
  onRetry: () => void;
  onDismiss: () => void;
}

export function AiAnswer({ status, answer, count, onRetry, onDismiss }: AiAnswerProps) {
  return (
    <div className="mt-4 flex items-start gap-3 rounded-lg border bg-card px-4 py-3" aria-live="polite">
      <SparklesIcon
        className={status === "asking" ? "mt-0.5 size-4 shrink-0 animate-pulse text-muted-foreground" : "mt-0.5 size-4 shrink-0 text-muted-foreground"}
      />
      <div className="min-w-0 flex-1 text-sm leading-relaxed">
        {status === "asking" && <p className="text-muted-foreground">Looking through your library…</p>}
        {status === "done" && (
          <p>
            {answer}
            {count > 0 && <span className="text-muted-foreground"> · {count} result{count === 1 ? "" : "s"}</span>}
          </p>
        )}
        {status === "error" && (
          <p className="text-muted-foreground">
            {answer}{" "}
            <button type="button" onClick={onRetry} className="inline-flex items-center gap-1 font-medium text-foreground underline-offset-4 hover:underline">
              <RotateCwIcon className="size-3" /> Try again
            </button>
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={onDismiss}
        className="-mr-1 rounded p-1 text-muted-foreground hover:text-foreground"
        aria-label="Show keyword results instead"
        title="Show keyword results instead"
      >
        <XIcon className="size-3.5" />
      </button>
    </div>
  );
}
