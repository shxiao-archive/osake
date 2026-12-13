import type { Metadata } from "next";
import { Cormorant_Garamond, Inter, Noto_Serif_SC } from "next/font/google";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { ScrollToTopButton } from "@/components/ScrollToTopButton";
import { CatalogProvider } from "@/context/CatalogContext";
import { UserStateProvider } from "@/context/UserStateContext";
import { SITE_NAME, SITE_URL, USER_STATE_STORAGE_KEY } from "@/lib/constants";
import { loadCocktails, loadIngredients } from "@/lib/db";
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
  const [{ ingredients }, { cocktails }] = await Promise.all([
    loadIngredients(),
    loadCocktails(),
  ]);
  return (
    <html
      lang="zh-CN"
      className={`${inter.variable} ${notoSerifSc.variable} ${cormorant.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: UNIT_BOOT_SCRIPT }} />
      </head>
      <body className="relative flex min-h-screen flex-col bg-canvas text-primary">
        <div aria-hidden className="speakeasy-backdrop" />
        <UserStateProvider>
          <CatalogProvider ingredients={ingredients.map(toIngredientSummary)}>
            <Navbar />
            <main className="flex-1">{children}</main>
            <Footer
              cocktailCount={cocktails.length}
              ingredientCount={ingredients.length}
            />
            <ScrollToTopButton />
          </CatalogProvider>
        </UserStateProvider>
      </body>
    </html>
  );
}
