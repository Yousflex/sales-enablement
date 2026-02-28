import "../styles/globals.css";
import type { ReactNode } from "react";

export const metadata = {
  title: "Sales Enablement Slide Navigator",
  description: "Guided deal qualification and slide recommendations"
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-950 text-slate-100">
        <div className="mx-auto flex min-h-screen max-w-6xl flex-col px-4 py-6">
          <header className="mb-4 border-b border-slate-800 pb-3">
            <h1 className="text-xl font-semibold">
              Sales Enablement Slide Navigator
            </h1>
            <p className="text-sm text-slate-400">
              Qualify the deal on the left, see the Deal Brief on the right.
            </p>
          </header>
          <main className="flex-1">{children}</main>
        </div>
      </body>
    </html>
  );
}
