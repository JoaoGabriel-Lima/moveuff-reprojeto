import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "@/styles/globals.css";
import "@/styles/moveuff.css";
import "./legacy.css";
import { Providers } from "@/providers/nextuiProvider";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  axes: ["opsz"],
});

export const metadata: Metadata = {
  title: "MoveUFF",
  description: "Site oficial do projeto MoveUFF",
};

const applyPreferences = `try {
  var p = JSON.parse(localStorage.getItem("moveuff-prefs") || "{}");
  var root = document.documentElement;
  var match = function (q) { return window.matchMedia(q).matches; };
  if (p.theme === "dark" || (p.theme === "system" && match("(prefers-color-scheme: dark)"))) root.classList.add("dark");
  if (p.contrast === "more" || ((p.contrast || "system") === "system" && match("(prefers-contrast: more)"))) root.dataset.contrast = "more";
  if (p.textSize === "large" || p.textSize === "larger") root.dataset.textSize = p.textSize;
  if (p.density) root.dataset.density = p.density;
} catch (e) {}`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-br"
      translate="no"
      className={`${inter.variable} antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: applyPreferences }} />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
