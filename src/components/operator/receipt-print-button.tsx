"use client";

import { ArrowLeft, Printer } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";

export function ReceiptToolbar() {
  const [paperWidth, setPaperWidth] = useState<"58mm" | "80mm">("80mm");

  function handlePrint() {
    document.documentElement.setAttribute("data-receipt-width", paperWidth);
    window.print();
  }

  return (
    <div className="print:hidden flex flex-wrap items-center justify-between gap-3 border border-[#232835] bg-[#12141A] p-3">
      <Link
        href="/operator"
        className="inline-flex items-center gap-1.5 text-xs text-[#9CA3AF] hover:text-[#F5B800]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Kembali ke Session Board
      </Link>

      <div className="flex items-center gap-2">
        <div className="flex border border-[#232835]">
          {(["58mm", "80mm"] as const).map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => setPaperWidth(w)}
              className={`px-2.5 py-1 font-mono text-xs ${
                paperWidth === w
                  ? "bg-[#F5B800] font-bold text-[#090A0D]"
                  : "bg-[#0B0C10] text-[#9CA3AF]"
              }`}
            >
              {w}
            </button>
          ))}
        </div>
        <Button type="button" variant="primary" size="sm" onClick={handlePrint}>
          <Printer className="mr-1.5 h-3.5 w-3.5" />
          Cetak Struk ({paperWidth})
        </Button>
      </div>
    </div>
  );
}
