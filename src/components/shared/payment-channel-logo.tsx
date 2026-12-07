import type { CorePaymentChannel } from "@/server/services/midtrans.service";

interface PaymentChannelLogoProps {
  channel: CorePaymentChannel;
  className?: string;
}

const LOGO_SRC: Record<CorePaymentChannel, { src: string; alt: string }> = {
  QRIS: { src: "/images/payments/qris.svg", alt: "Logo QRIS" },
  BCA_VA: { src: "/images/payments/bca.svg", alt: "Logo Bank BCA" },
  BNI_VA: { src: "/images/payments/bni.svg", alt: "Logo Bank BNI" },
  BRI_VA: { src: "/images/payments/bri.svg", alt: "Logo Bank BRI" },
};

/**
 * Menampilkan aset logo resmi (SVG) QRIS, BCA, BNI, dan BRI pada bingkai tajam 0px.
 */
export function PaymentChannelLogo({ channel, className = "" }: PaymentChannelLogoProps) {
  const meta = LOGO_SRC[channel];
  return (
    <span
      className={`inline-flex h-9 w-16 shrink-0 items-center justify-center bg-white border border-[#262A36] px-2 py-1.5 select-none ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={meta.src} alt={meta.alt} className="h-full w-full object-contain" />
    </span>
  );
}
