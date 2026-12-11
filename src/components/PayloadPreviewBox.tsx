"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronUp, Code2, Lock } from "lucide-react";

interface PayloadPreviewBoxProps {
  title: string;
  endpoint: string;
  payload: Record<string, unknown> | null;
}

export function PayloadPreviewBox({
  title,
  endpoint,
  payload,
}: PayloadPreviewBoxProps) {
  const [expanded, setExpanded] = useState(false);
  if (!payload) return null;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 text-xs shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-emerald-900">
          <Lock className="h-4 w-4 text-emerald-700" />
          <span className="font-semibold">
            Data terkirim dalam keadaan teracak aman
          </span>
        </div>
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
        >
          <Code2 className="h-3.5 w-3.5" />
          <span>Detail Teknis</span>
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {expanded && (
        <div className="mt-3 rounded-xl bg-slate-950 p-3.5 text-slate-100">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="font-semibold text-amber-300">{title}</span>
            <span className="rounded bg-emerald-900 px-2 py-0.5 font-mono text-[10px] text-emerald-200">
              POST {endpoint}
            </span>
          </div>
          <p className="mb-2 text-[11px] text-slate-400">
            Data dienkripsi AES-256-GCM + RSA-OAEP 2048-bit di perangkat Anda
            sebelum dikirim ke server:
          </p>
          <pre className="max-h-48 max-w-full overflow-auto whitespace-pre-wrap [overflow-wrap:anywhere] break-all font-mono text-[11px] leading-relaxed text-emerald-300">
            {JSON.stringify(payload, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}
