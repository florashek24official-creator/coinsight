"use client";

import { useState, useSyncExternalStore } from "react";
import { HelpCircle, X } from "lucide-react";

interface ContextualHelpProps {
  storageKey: string;
  title: string;
  description: string;
}

const emptySubscribe = () => () => {};

export function ContextualHelp({
  storageKey,
  title,
  description,
}: ContextualHelpProps) {
  const [locallyDismissed, setLocallyDismissed] = useState(false);
  const storedDismissed = useSyncExternalStore(
    emptySubscribe,
    () => {
      try {
        return window.localStorage.getItem(`coinsight:help:${storageKey}`) === "dismissed";
      } catch {
        return false;
      }
    },
    () => true
  );

  const dismissed = locallyDismissed || storedDismissed;

  const handleDismiss = () => {
    setLocallyDismissed(true);
    try {
      window.localStorage.setItem(`coinsight:help:${storageKey}`, "dismissed");
    } catch {
      // Ignore storage errors
    }
  };

  if (dismissed) return null;

  return (
    <div
      role="note"
      className="flex items-start justify-between gap-3 rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 text-xs"
    >
      <div className="flex items-start gap-2.5">
        <HelpCircle className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
        <p className="leading-relaxed text-muted-foreground">
          <strong className="font-semibold text-foreground">{title}: </strong>
          {description}
        </p>
      </div>
      <button
        type="button"
        onClick={handleDismiss}
        aria-label={`Dismiss ${title} tip`}
        className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
      >
        <X className="size-3.5" />
      </button>
    </div>
  );
}
