import type { Metadata } from "next";
import { Cormorant_Garamond, Inter, Noto_Serif_SC } from "next/font/google";
import { Navbar } from "@/components/Navbar";
import { CatalogProvider } from "@/context/CatalogContext";
import { UserStateProvider } from "@/context/UserStateContext";
import { SITE_NAME, SITE_URL, USER_STATE_STORAGE_KEY } from "@/lib/constants";
import { loadIngredients } from "@/lib/db";
import { toIngredientSummary } from "@/lib/summary";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const notoSerifSc = Noto_Serif_SC({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-noto-serif-sc",
  display: "swap",
});

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
  display: "swap",
});

const DESCRIPTION =
  "独立、专业、可溯源的中文鸡尾酒配方库与居家调酒工具站。支持树状原料酒柜匹配、多版本配方对照、ml/oz 换算与行业风味标签筛选。";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Osake · 居家调酒志 & 中文鸡尾酒配方库",
    template: "%s · Osake 居家调酒志",
  },
  description: DESCRIPTION,
  openGraph: {
    type: "website",
    locale: "zh_CN",
    siteName: SITE_NAME,
    title: "Osake · 居家调酒志 & 中文鸡尾酒配方库",
    description: DESCRIPTION,
    url: "/",
  },
  twitter: { card: "summary_large_image" },
};

// Applies the saved ml/oz preference before first paint (see UserStateProvider).
const UNIT_BOOT_SCRIPT = `try{var s=JSON.parse(localStorage.getItem(${JSON.stringify(USER_STATE_STORAGE_KEY)})||"{}");if(s.unit==="oz")document.documentElement.dataset.unit="oz"}catch(e){}`;

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { ingredients } = await loadIngredients();
  return (
    <html
      lang="zh-CN"
      className={`${inter.variable} ${notoSerifSc.variable} ${cormorant.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: UNIT_BOOT_SCRIPT }} />
      </head>
      <body className="flex min-h-screen flex-col bg-canvas text-primary">
        <UserStateProvider>
          <CatalogProvider ingredients={ingredients.map(toIngredientSummary)}>
            <Navbar />
            <main className="flex-1 pb-20 md:pb-12">{children}</main>
            <footer className="hidden border-t border-subtle bg-surface/40 py-6 text-xs text-muted md:block">
              <div className="mx-auto flex max-w-7xl items-center justify-between px-6">
                <span>
                  <strong className="font-serif-en text-sm font-medium text-amber">
                    Osake
                  </strong>{" "}
                  · 居家调酒工具站与中文专业配方库 · 理性饮酒，切勿酒驾
                </span>
                <span>配方多源核验 · 本地免登录存储</span>
              </div>
            </footer>
          </CatalogProvider>
        </UserStateProvider>
      </body>
    </html>
  );
}
