"use client";

import jsQR from "jsqr";
import { Camera, ImageUp, QrCode, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AnimatedOverlay } from "@/components/ui/animated-overlay";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface QrScannerModalProps {
  open: boolean;
  onClose: () => void;
  onDetected: (code: string) => void;
}

export function QrScannerModal({ open, onClose, onDetected }: QrScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [manualCode, setManualCode] = useState("");

  useEffect(() => {
    if (!open) {
      setCameraReady(false);
      setCameraError(null);
      return;
    }

    let cancelled = false;
    let stream: MediaStream | null = null;
    let rafId = 0;

    async function startCamera() {
      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        setCameraError("Kamera tidak tersedia. Unggah gambar QR atau ketik kode di bawah.");
        return;
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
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

        const tick = () => {
          if (cancelled || !videoRef.current || !canvasRef.current) return;
          const v = videoRef.current;
          const c = canvasRef.current;
          if (v.readyState >= 2 && v.videoWidth > 0 && v.videoHeight > 0) {
            c.width = v.videoWidth;
            c.height = v.videoHeight;
            const ctx = c.getContext("2d", { willReadFrequently: true });
            if (ctx) {
              ctx.drawImage(v, 0, 0, c.width, c.height);
              const img = ctx.getImageData(0, 0, c.width, c.height);
              const decoded = jsQR(img.data, img.width, img.height, {
                inversionAttempts: "dontInvert",
              });
              const raw = decoded?.data?.trim();
              if (raw) {
                onDetected(raw.toUpperCase());
                onClose();
                return;
              }
            }
          }
          rafId = window.requestAnimationFrame(tick);
        };
        rafId = window.requestAnimationFrame(tick);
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
      window.cancelAnimationFrame(rafId);
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [open, onDetected, onClose]);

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
          onDetected(decoded.data.trim().toUpperCase());
          onClose();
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
    const trimmed = manualCode.trim().toUpperCase();
    if (!trimmed) return;
    onDetected(trimmed);
    setManualCode("");
    onClose();
  }

  return (
    <AnimatedOverlay
      open={open}
      onClose={onClose}
      ariaLabel="Scan Digital Pass QR"
      variant="responsive"
      panelClassName="w-full sm:max-w-md flex flex-col bg-[#12141A] border-t sm:border border-[#262A36]"
    >
      <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#262A36]">
        <div className="flex items-center gap-2">
          <QrCode className="h-4 w-4 text-[#F5B800]" aria-hidden="true" />
          <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#F3F4F6]">
            Scan Digital Pass QR
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup scanner QR"
          className="h-8 w-8 flex items-center justify-center text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#191C24] transition-colors cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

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

        {/* Unggah Gambar QR (berfungsi nyata untuk tes tanpa webcam atau QR dari WhatsApp) */}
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
            onClick={() => fileInputRef.current?.click()}
          >
            <ImageUp className="h-4 w-4 text-[#F5B800]" aria-hidden="true" />
            <span>Unggah Gambar / Screenshot QR</span>
          </Button>
        </div>

        <div className="flex items-center gap-3 pt-1">
          <span className="h-px flex-1 bg-[#262A36]" aria-hidden="true" />
          <span className="font-display text-[11px] font-semibold uppercase tracking-[0.06em] text-[#9CA3AF] whitespace-nowrap">
            Atau Scan USB / Ketik Kode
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
            disabled={!manualCode.trim()}
            className="shrink-0 whitespace-nowrap"
          >
            Check-In
          </Button>
        </form>
      </div>
    </AnimatedOverlay>
  );
}
