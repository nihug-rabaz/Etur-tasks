import { ExternalLink, FileText } from "lucide-react";
import { BAHAD1_CHECKLIST_FOLDER } from "@/modules/agam/lib/bahad1-checklist";

/** The fixed "צ׳ק ליסט לבה״ד 1" folder: reference documents every candidate needs before Bahad 1. */
export function Bahad1ChecklistFolderList() {
  return (
    <div className="space-y-2">
      <p className="text-xs text-text-muted">{BAHAD1_CHECKLIST_FOLDER.hint}</p>
      <ul className="space-y-1.5">
        {BAHAD1_CHECKLIST_FOLDER.documents.map((document) => (
          <li key={document.href}>
            <a
              href={document.href}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-3 rounded-2xl bg-surface-2/60 px-3 py-2.5 transition hover:bg-surface-2"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-1 text-rose-600 dark:text-rose-300">
                <FileText size={16} />
              </span>
              <span className="min-w-0 flex-1 truncate text-sm font-bold text-text-primary">{document.name}</span>
              <ExternalLink size={14} className="shrink-0 text-text-muted" />
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
