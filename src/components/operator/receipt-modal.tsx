"use client";

import { Printer, ReceiptText, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AnimatedOverlay } from "@/components/ui/animated-overlay";
import { Button } from "@/components/ui/button";
import { formatRupiah } from "@/lib/money";
import {
  getReceiptDataAction,
  type ReceiptModalData,
} from "@/server/actions/operator.actions";

interface ReceiptModalProps {
  receiptId: string | null;
  onClose: () => void;
}

export function ReceiptModal({ receiptId, onClose }: ReceiptModalProps) {
  const [paperWidth, setPaperWidth] = useState<"58mm" | "80mm">("80mm");
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<ReceiptModalData | null>(null);
  const paperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!receiptId) {
      setData(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setData(null);
    getReceiptDataAction(receiptId).then((res) => {
      if (cancelled) return;
      setLoading(false);
      if (!res.success) {
        toast.error(res.error);
        onClose();
        return;
      }
      setData(res.data);
    });
    return () => {
      cancelled = true;
    };
  }, [receiptId, onClose]);

  function handlePrint() {
    if (!paperRef.current) return;
    const html = paperRef.current.innerHTML;
    const widthMm = paperWidth === "58mm" ? "58mm" : "80mm";
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);

    const doc = iframe.contentDocument;
    if (!doc) {
      document.body.removeChild(iframe);
      return;
    }
    doc.open();
    doc.write(`<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>Struk PadDock</title>
<style>
  @page { size: ${widthMm} auto; margin: 3mm; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; line-height: 1.5; color: #090A0D; width: ${widthMm}; }
  .sec { border-bottom: 1px dashed #090A0D; padding: 6px 0; }
  .sec:first-child { padding-top: 0; }
  .center { text-align: center; }
  .title { font-size: 13px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; }
  .row { display: flex; justify-content: space-between; gap: 8px; }
  .bold { font-weight: 700; }
  .total { font-size: 12px; font-weight: 700; }
  .small { font-size: 10px; }
  .trunc { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .shrink0 { flex-shrink: 0; font-variant-numeric: tabular-nums; }
  .foot { padding-top: 8px; text-align: center; font-size: 10px; }
</style>
</head>
<body>${html}</body>
</html>`);
    doc.close();
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => {
      if (document.body.contains(iframe)) document.body.removeChild(iframe);
    }, 1000);
  }

  return (
    <AnimatedOverlay
      open={Boolean(receiptId)}
      onClose={onClose}
      ariaLabel="Struk Transaksi"
      variant="responsive"
      panelClassName="w-full sm:max-w-md max-h-[90dvh] flex flex-col bg-[#12141A] border-t sm:border border-[#262A36]"
    >
      {/* Header Dialog Standar PadDock */}
      <div className="px-5 sm:px-6 py-4 border-b border-[#1F232E] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <ReceiptText className="h-4 w-4 text-[#F5B800] shrink-0" aria-hidden="true" />
          <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6] truncate">
            Struk Transaksi
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="grid grid-cols-2 gap-1" role="group" aria-label="Lebar kertas thermal">
            {(["58mm", "80mm"] as const).map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setPaperWidth(w)}
                className={`h-8 px-2.5 border font-mono text-xs font-bold transition-colors cursor-pointer ${
                  paperWidth === w
                    ? "border-[#F5B800] bg-[#F5B800]/15 text-[#F5B800]"
                    : "border-[#262A36] bg-[#0E1015] text-[#9CA3AF] hover:bg-[#191C24] hover:border-[#3A4052] hover:text-[#F3F4F6]"
                }`}
              >
                {w}
              </button>
            ))}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Tutup dialog struk"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </div>

      {/* Body Preview Struk Thermal */}
      <div className="p-5 sm:p-6 overflow-y-auto flex-1 bg-[#0E1015]">
        {loading ? (
          <div className="mx-auto w-full max-w-[300px] h-72 bg-[#191C24] animate-pulse" />
        ) : data ? (
          <div
            ref={paperRef}
            className={`mx-auto w-full bg-[#FFFFFF] p-4 font-mono text-[11px] leading-relaxed text-[#090A0D] transition-all ${
              paperWidth === "58mm" ? "max-w-[236px]" : "max-w-[310px]"
            }`}
          >
            <div className="sec center border-b border-dashed border-[#090A0D] pb-2 text-center">
              <p className="title text-sm font-bold uppercase tracking-wider">{data.lounge.name}</p>
              <p>{data.lounge.address}</p>
              <p>Telp: {data.lounge.phone}</p>
            </div>

            <div className="sec border-b border-dashed border-[#090A0D] py-2 space-y-0.5">
              {data.kind === "COUNTER_SALE" && (
                <div className="row flex justify-between gap-2">
                  <span>Tipe</span>
                  <span className="bold font-bold">COUNTER SALE</span>
                </div>
              )}
              <div className="row flex justify-between gap-2">
                <span>{data.codeLabel}</span>
                <span className="bold font-bold">{data.codeValue}</span>
              </div>
              {data.unitLabel && (
                <div className="row flex justify-between gap-2">
                  <span>Unit</span>
                  <span>{data.unitLabel}</span>
                </div>
              )}
              {data.customerName && (
                <div className="row flex justify-between gap-2">
                  <span>Pelanggan</span>
                  <span className="trunc truncate">{data.customerName}</span>
                </div>
              )}
              <div className="row flex justify-between gap-2">
                <span>Waktu</span>
                <span className="shrink0 shrink-0 tabular-nums">{data.timeLabel}</span>
              </div>
            </div>

            <div className="sec border-b border-dashed border-[#090A0D] py-2 space-y-1">
              {data.lines.map((line, idx) => (
                <div key={idx} className="row flex justify-between gap-2">
                  <span className="trunc truncate">{line.label}</span>
                  <span className="shrink0 shrink-0 tabular-nums">{line.valueLabel}</span>
                </div>
              ))}
            </div>

            <div className="sec border-b border-dashed border-[#090A0D] py-2 space-y-1">
              <div className="row total flex justify-between text-xs font-bold">
                <span>TOTAL</span>
                <span className="shrink0 tabular-nums">{formatRupiah(data.totalAmount)}</span>
              </div>
              {data.payments.map((p, idx) => (
                <div key={idx} className="space-y-0.5">
                  <div className="row flex justify-between gap-2">
                    <span>Bayar ({p.method})</span>
                    <span className="shrink0 tabular-nums">{formatRupiah(p.amount)}</span>
                  </div>
                  {p.cashTendered != null && (
                    <div className="row small flex justify-between gap-2 text-[10px]">
                      <span>Tunai / Kembali</span>
                      <span className="shrink0 tabular-nums">
                        {formatRupiah(p.cashTendered)} / {formatRupiah(p.changeAmount ?? 0)}
                      </span>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <p className="foot pt-2 text-center text-[10px]">
              Terima kasih sudah bermain di PadDock!
            </p>
          </div>
        ) : null}
      </div>

      {/* Footer Dialog Standar PadDock */}
      <div className="px-5 sm:px-6 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[#1F232E] flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 shrink-0">
        <Button type="button" variant="secondary" className="w-full sm:w-auto" onClick={onClose}>
          Tutup
        </Button>
        <Button
          type="button"
          variant="primary"
          className="w-full sm:w-auto"
          disabled={loading || !data}
          onClick={handlePrint}
        >
          <Printer className="h-4 w-4" aria-hidden="true" />
          <span>Cetak Struk ({paperWidth})</span>
        </Button>
      </div>
    </AnimatedOverlay>
  );
}
