"use client";

import jsQR from "jsqr";
import { ArrowLeft, Camera, CheckCircle2, ImageUp, QrCode, Search, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AnimatedOverlay } from "@/components/ui/animated-overlay";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatRupiah } from "@/lib/money";
import { lookupCheckInBookingAction } from "@/server/actions/operator.actions";

interface QrScannerModalProps {
  open: boolean;
  onClose: () => void;
  onDetected: (code: string) => void;
}

interface BookingPreview {
  code: string;
  status: string;
  customerName: string;
  customerPhone: string | null;
  unitCode: string;
  unitName: string;
  zoneName: string;
  consoleType: string;
  dateLabel: string;
  startLabel: string;
  endLabel: string;
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  balanceMinutesUsed: number;
}

const STATUS_META: Record<
  string,
  { label: string; variant: "available" | "in-session" | "warning" | "critical" | "neutral" }
> = {
  CONFIRMED: { label: "Siap Check-In", variant: "available" },
  ACTIVE: { label: "Sedang Main", variant: "in-session" },
  PENDING_PAYMENT: { label: "Menunggu Bayar", variant: "warning" },
  COMPLETED: { label: "Sudah Selesai", variant: "neutral" },
  CANCELLED: { label: "Dibatalkan", variant: "critical" },
  NO_SHOW: { label: "No-Show", variant: "critical" },
  EXPIRED: { label: "Kedaluwarsa", variant: "neutral" },
};

export function QrScannerModal({ open, onClose, onDetected }: QrScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lookingUpRef = useRef(false);

  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [manualCode, setManualCode] = useState("");
  const [lookingUp, setLookingUp] = useState(false);
  const [preview, setPreview] = useState<BookingPreview | null>(null);

  const handleLookupCode = useCallback(async (rawCode: string) => {
    const code = rawCode.trim().toUpperCase();
    if (!code || lookingUpRef.current) return;
    lookingUpRef.current = true;
    setLookingUp(true);
    try {
      const res = await lookupCheckInBookingAction({ bookingIdOrCode: code });
      if (!res.success) {
        toast.error(res.error);
        return;
      }
      setPreview(res.data);
      setManualCode("");
    } finally {
      lookingUpRef.current = false;
      setLookingUp(false);
    }
  }, []);

  useEffect(() => {
    if (!open) {
      setCameraReady(false);
      setCameraError(null);
      setPreview(null);
      setManualCode("");
      return;
    }

    // Hentikan kamera saat sedang di tahap preview konfirmasi
    if (preview) {
      setCameraReady(false);
      return;
    }

    let cancelled = false;
    let stream: MediaStream | null = null;
    let scanTimer: number | null = null;

    async function startCamera() {
      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        setCameraError("Kamera tidak tersedia. Unggah gambar QR atau ketik kode di bawah.");
        return;
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment", width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          await video.play();
          setCameraReady(true);
        }

        // Throttle ke ~4.5 fps + downscale maks 480px agar main thread tidak lag saat kasir mengetik kode
        scanTimer = window.setInterval(() => {
          if (cancelled || !videoRef.current || !canvasRef.current || lookingUpRef.current) return;
          const v = videoRef.current;
          const c = canvasRef.current;
          if (v.readyState >= 2 && v.videoWidth > 0 && v.videoHeight > 0) {
            const scale = Math.min(1, 480 / v.videoWidth);
            c.width = Math.round(v.videoWidth * scale);
            c.height = Math.round(v.videoHeight * scale);
            const ctx = c.getContext("2d", { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(v, 0, 0, c.width, c.height);
              const img = ctx.getImageData(0, 0, c.width, c.height);
              const decoded = jsQR(img.data, img.width, img.height, {
                inversionAttempts: "dontInvert",
              });
              const raw = decoded?.data?.trim();
              if (raw) {
                if (scanTimer !== null) window.clearInterval(scanTimer);
                void handleLookupCode(raw);
              }
            }
          }
        }, 220);
      } catch {
        if (!cancelled) {
          setCameraError(
            "Izin kamera ditolak atau tidak ada kamera. Unggah screenshot QR atau ketik kode PADD-XXXX.",
          );
        }
      }
    }

    void startCamera();

    return () => {
      cancelled = true;
      if (scanTimer !== null) window.clearInterval(scanTimer);
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [open, preview, handleLookupCode]);

  function handleQrImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(imageData.data, imageData.width, imageData.height);
        if (decoded?.data?.trim()) {
          void handleLookupCode(decoded.data);
        } else {
          toast.error("QR Code tidak terdeteksi pada gambar tersebut.");
        }
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      toast.error("Gagal membaca file gambar QR.");
    };
    img.src = url;
  }

  function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    void handleLookupCode(manualCode);
  }

  function handleConfirmCheckIn() {
    if (!preview || preview.status !== "CONFIRMED") return;
    onDetected(preview.code);
    onClose();
  }

  const previewMeta = preview
    ? (STATUS_META[preview.status] ?? { label: preview.status, variant: "neutral" as const })
    : null;
  const isBalanceOnly = preview ? preview.balanceMinutesUsed > 0 && preview.totalAmount === 0 : false;

  return (
    <AnimatedOverlay
      open={open}
      onClose={onClose}
      ariaLabel={preview ? "Konfirmasi Check-In Booking" : "Scan Digital Pass QR"}
      variant="responsive"
      panelClassName="w-full sm:max-w-md flex flex-col bg-[#12141A] border-t sm:border border-[#262A36]"
    >
      <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#262A36]">
        <div className="flex items-center gap-2">
          <QrCode className="h-4 w-4 text-[#F5B800]" aria-hidden="true" />
          <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
            {preview ? "Konfirmasi Check-In" : "Check-In / Scan QR"}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup dialog check-in"
          className="h-8 w-8 flex items-center justify-center text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#191C24] transition-colors cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {preview && previewMeta ? (
        <div className="p-5 space-y-4">
          <div className="bg-[#0E1015] border border-[#262A36] divide-y divide-[#1F232E]">
            <div className="px-4 py-3 flex items-center justify-between gap-2">
              <span className="font-mono text-sm font-bold text-[#F5B800]">{preview.code}</span>
              <Badge variant={previewMeta.variant}>{previewMeta.label}</Badge>
            </div>

            <dl className="px-4 py-3.5 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[#9CA3AF]">Pelanggan</dt>
                <dd className="text-right font-semibold text-[#F3F4F6]">
                  {preview.customerName}
                  {preview.customerPhone && (
                    <span className="block font-mono text-[11px] font-normal text-[#9CA3AF]">
                      {preview.customerPhone}
                    </span>
                  )}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[#9CA3AF]">Unit &amp; Zona</dt>
                <dd className="text-right font-semibold text-[#F3F4F6]">
                  {preview.unitCode} · {preview.zoneName}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[#9CA3AF]">Jadwal Main</dt>
                <dd className="text-right font-mono text-[#F3F4F6] tabular-nums">
                  {preview.dateLabel}, {preview.startLabel} - {preview.endLabel} WIB
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[#9CA3AF]">Pembayaran</dt>
                <dd className="text-right font-mono font-bold tabular-nums">
                  {isBalanceOnly ? (
                    <span className="text-[#38B764]">
                      Saldo {preview.balanceMinutesUsed} mnt (Lunas)
                    </span>
                  ) : preview.remainingAmount === 0 && preview.totalAmount > 0 ? (
                    <span className="text-[#38B764]">
                      {formatRupiah(preview.totalAmount)} (Lunas)
                    </span>
                  ) : (
                    <span className="text-[#F5B800]">
                      Sisa {formatRupiah(preview.remainingAmount)}
                    </span>
                  )}
                </dd>
              </div>
            </dl>
          </div>

          {preview.status !== "CONFIRMED" && (
            <p className="text-xs text-[#F43F5E] bg-[#F43F5E]/10 border border-[#F43F5E]/30 px-3.5 py-2.5">
              Booking berstatus <strong>{previewMeta.label}</strong> sehingga tidak dapat di-check-in.
            </p>
          )}

          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2 pt-1">
            <Button
              type="button"
              variant="secondary"
              className="w-full sm:w-auto"
              onClick={() => setPreview(null)}
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Scan Ulang</span>
            </Button>
            <Button
              type="button"
              variant="primary"
              className="w-full sm:flex-1"
              disabled={preview.status !== "CONFIRMED"}
              onClick={handleConfirmCheckIn}
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>Konfirmasi Check-In</span>
            </Button>
          </div>
        </div>
      ) : (
        <div className="p-5 space-y-4">
          <div className="relative aspect-[4/3] w-full bg-[#090A0D] border border-[#262A36] overflow-hidden flex items-center justify-center">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`h-full w-full object-cover ${cameraReady ? "opacity-100" : "opacity-0"}`}
            />
            <canvas ref={canvasRef} className="hidden" aria-hidden="true" />
            {cameraReady && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="h-44 w-44 border-2 border-[#F5B800]" />
              </div>
            )}
            {!cameraReady && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center">
                <Camera className="h-7 w-7 text-[#6B7280]" aria-hidden="true" />
                <p className="text-xs text-[#9CA3AF]">
                  {cameraError ?? "Mengaktifkan kamera perangkat..."}
                </p>
              </div>
            )}
          </div>

          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleQrImageUpload}
              className="hidden"
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="w-full"
              disabled={lookingUp}
              onClick={() => fileInputRef.current?.click()}
            >
              <ImageUp className="h-4 w-4 text-[#F5B800]" aria-hidden="true" />
              <span>Unggah Gambar / Screenshot QR</span>
            </Button>
          </div>

          <div className="flex items-center gap-3 pt-1">
            <span className="h-px flex-1 bg-[#262A36]" aria-hidden="true" />
            <span className="font-display text-[11px] font-semibold uppercase tracking-[0.06em] text-[#9CA3AF] whitespace-nowrap">
              Atau Ketik Kode Booking
            </span>
            <span className="h-px flex-1 bg-[#262A36]" aria-hidden="true" />
          </div>

          <form onSubmit={handleManualSubmit} className="flex items-center gap-2">
            <Input
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value.toUpperCase())}
              placeholder="PADD-XXXX"
              className="flex-1 min-w-0 font-mono uppercase"
            />
            <Button
              type="submit"
              variant="primary"
              disabled={lookingUp || !manualCode.trim()}
              className="shrink-0 whitespace-nowrap"
            >
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lookingUp ? "Mencari..." : "Cari"}</span>
            </Button>
          </form>
        </div>
      )}
    </AnimatedOverlay>
  );
}
