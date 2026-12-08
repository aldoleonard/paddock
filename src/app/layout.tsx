import type { Metadata } from "next";
import { Chakra_Petch, Inter, JetBrains_Mono } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";

const chakraPetch = Chakra_Petch({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-chakra-petch",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
});

export const metadata: Metadata = {
  title: {
    default: "PadDock | Console Gaming Lounge",
    template: "%s | PadDock",
  },
  description:
    "Booking unit konsol PS4/PS5/VIP real-time, live floor plan, session billing, open-tab F&B, dan mini-turnamen lounge.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${chakraPetch.variable} ${inter.variable} ${jetbrainsMono.variable} dark`}
    >
      <body className="min-h-screen bg-[#090A0D] text-[#F3F4F6] font-sans antialiased">
        {children}
        <Toaster
          theme="dark"
          position="bottom-right"
          toastOptions={{
            unstyled: true,
            classNames: {
              toast:
                "w-full sm:w-[360px] flex items-center gap-3 px-4 py-3 rounded-none bg-[#12141A] border border-[#262A36] border-l-2 border-l-[#F5B800] text-[#F3F4F6] text-xs font-sans shadow-2xl ring-1 ring-[#090A0D]/80",
              title: "font-sans text-xs font-semibold text-[#F3F4F6] leading-snug",
              description: "text-xs text-[#9CA3AF] mt-0.5 leading-relaxed",
              success: "border-l-[#38B764] [&_[data-icon]]:text-[#38B764]",
              error: "border-l-[#F43F5E] [&_[data-icon]]:text-[#F43F5E]",
              warning: "border-l-[#F5B800] [&_[data-icon]]:text-[#F5B800]",
              info: "border-l-[#8B5CF6] [&_[data-icon]]:text-[#A78BFA]",
              icon: "shrink-0",
              closeButton:
                "rounded-none bg-[#191C24] border border-[#262A36] text-[#9CA3AF] hover:text-[#F3F4F6]",
            },
          }}
        />
      </body>
    </html>
  );
}
