import { Link2 } from "lucide-react";
import { cn } from "@/lib/utils";

/** Honest disclaimer: the prototype ledger is simulated, not chain-anchored. */
export function LedgerNote({ className }: { className?: string }) {
  return (
    <p
      className={cn(
        "flex items-start gap-2 font-mono text-[10px] leading-relaxed text-muted-foreground",
        className,
      )}
    >
      <Link2 className="mt-0.5 h-3 w-3 shrink-0 text-teal" />
      <span>
        Simulated ledger — hashes are generated in-app for this prototype. A production
        deployment anchors each entry to a permissioned blockchain so escalations cannot be
        edited or backdated.
      </span>
    </p>
  );
}
