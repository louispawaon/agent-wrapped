import { toBlob } from "html-to-image";

import { prepareExport } from "./motion";

export type ShareResult = "shared" | "copied" | "downloaded";

async function renderCard(iframe: HTMLIFrameElement): Promise<Blob> {
  const doc = iframe.contentDocument;
  const body = doc?.body;
  if (doc === null || body === null || body === undefined) {
    throw new Error("The card is not ready yet.");
  }

  await doc.fonts.ready;
  const resume = prepareExport(iframe);

  try {
    const background = doc.defaultView?.getComputedStyle(body).backgroundColor ?? "#000000";
    const blob = await toBlob(body, {
      pixelRatio: 3,
      cacheBust: true,
      backgroundColor: background,
    });
    if (blob === null) {
      throw new Error("The card could not be rendered.");
    }
    return blob;
  } finally {
    resume();
  }
}

export async function prepareShareFile(
  iframe: HTMLIFrameElement,
  filename: string,
): Promise<File> {
  return new File([await renderCard(iframe)], filename, { type: "image/png" });
}

export async function exportCard(iframe: HTMLIFrameElement, filename: string): Promise<void> {
  downloadBlob(await renderCard(iframe), filename);
}

export async function shareCard(
  iframe: HTMLIFrameElement,
  filename: string,
  title: string,
  prepared?: File,
): Promise<ShareResult> {
  const file = prepared ?? (await prepareShareFile(iframe, filename));

  let canShare = true;
  if (typeof navigator.canShare === "function") {
    try {
      canShare = navigator.canShare({ files: [file] });
    } catch {
      canShare = false;
    }
  }

  if (canShare && typeof navigator.share === "function") {
    try {
      await navigator.share({ files: [file], title });
      return "shared";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        throw error;
      }
    }
  }

  if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write !== undefined) {
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": file })]);
      return "copied";
    } catch {
      // Fall through to the download fallback.
    }
  }

  downloadBlob(file, filename);
  return "downloaded";
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.rel = "noopener";
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
