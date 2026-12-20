// PDF preview: HTML template -> Chromium print -> PDF buffer.
// Previews are rendered CLEAN (no watermark) — we let people download and use
// the letter themselves; we sell the certified mailing and proof of delivery.
// One shared browser instance; pages are cheap, launches are not.
import type { Browser } from "playwright";
import type { PreviewRequest } from "@noticefox/shared";
import { renderDemandInvoiceHtml } from "./template.js";

let browser: Browser | null = null;

async function getBrowser(): Promise<Browser> {
  if (browser && browser.isConnected()) return browser;
  let chromium: (typeof import("playwright"))["chromium"];
  try {
    ({ chromium } = await import("playwright"));
  } catch {
    throw new Error(
      "Preview rendering needs Playwright. Run: pnpm install && npx playwright install chromium"
    );
  }
  browser = await chromium.launch({
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
    ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
  });
  return browser;
}

export async function renderHtmlToPdf(html: string): Promise<Buffer> {
  const b = await getBrowser();
  const page = await b.newPage();
  try {
    await page.setContent(html, { waitUntil: "load" });
    return await page.pdf({ format: "Letter", printBackground: true });
  } finally {
    await page.close();
  }
}

export async function renderPreviewPdf(req: PreviewRequest): Promise<Buffer> {
  const html = renderDemandInvoiceHtml(req, { watermark: false });
  const b = await getBrowser();
  const page = await b.newPage();
  try {
    await page.setContent(html, { waitUntil: "load" });
    return await page.pdf({ format: "Letter", printBackground: true });
  } finally {
    await page.close();
  }
}

export async function closePreviewBrowser(): Promise<void> {
  if (browser) { await browser.close(); browser = null; }
}
