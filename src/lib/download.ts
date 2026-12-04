/**
 * Cross-runtime file download helper supporting both Web browsers and compiled Tauri Desktop.
 */

type TauriInternals = {
  invoke: <T = unknown>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
};

export interface DownloadResult {
  filename: string;
  savedPath?: string;
}

function getTauriInternals(): TauriInternals | null {
  if (typeof window === "undefined") return null;
  const candidate = (window as unknown as { __TAURI_INTERNALS__?: TauriInternals })
    .__TAURI_INTERNALS__;
  if (candidate && typeof candidate.invoke === "function") {
    return candidate;
  }
  return null;
}

export function isTauriDesktop(): boolean {
  return getTauriInternals() !== null;
}

function parseFilenameFromDisposition(header: string | null, fallback: string): string {
  if (!header) return fallback;
  const utf8Match = header.match(/filename\*=UTF-8''([^;]+)/i);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].trim().replace(/^["']|["']$/g, ""));
    } catch {
      return utf8Match[1].trim().replace(/^["']|["']$/g, "");
    }
  }
  const plainMatch = header.match(/filename=([^;]+)/i);
  if (plainMatch?.[1]) {
    const cleaned = plainMatch[1].trim().replace(/^["']|["']$/g, "");
    if (cleaned) return cleaned;
  }
  return fallback;
}

function triggerBrowserBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/**
 * Download a file from a local backend API URL.
 * - In Tauri Desktop: downloads via Rust into the user's Downloads folder and optionally opens it.
 * - In Web Browser: fetches as a Blob and triggers a browser file download without popup blockers.
 */
export async function downloadFromApi(
  url: string,
  fallbackFilename: string,
  options?: { openAfterSave?: boolean }
): Promise<DownloadResult> {
  const openAfterSave = options?.openAfterSave ?? false;
  const tauri = getTauriInternals();

  if (tauri) {
    try {
      const savedPath = await tauri.invoke<string>("download_url_to_downloads", {
        url,
        fallbackFilename,
        openAfterSave,
      });
      const filename = savedPath.split(/[\\/]/).pop() || fallbackFilename;
      return { filename, savedPath };
    } catch (err: unknown) {
      if (err instanceof Error) throw err;
      throw new Error(typeof err === "string" ? err : "Desktop download failed.");
    }
  }

  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) {
    const errText = await res.text();
    let msg = errText;
    try {
      const parsed = JSON.parse(errText);
      if (parsed?.detail) msg = String(parsed.detail);
    } catch {
      // keep raw text
    }
    throw new Error(msg || `Download failed with HTTP ${res.status}`);
  }

  const filename = parseFilenameFromDisposition(
    res.headers.get("content-disposition"),
    fallbackFilename
  );
  const blob = await res.blob();
  triggerBrowserBlobDownload(blob, filename);
  return { filename };
}

/**
 * Save an in-memory Blob (JSON, offline CSV, etc.) to disk.
 * - In Tauri Desktop: writes to the user's Downloads folder via Rust IPC.
 * - In Web Browser: triggers a Blob download via anchor element.
 */
export async function saveBlobFile(
  blob: Blob,
  filename: string,
  options?: { openAfterSave?: boolean }
): Promise<DownloadResult> {
  const openAfterSave = options?.openAfterSave ?? false;
  const tauri = getTauriInternals();

  if (tauri) {
    try {
      const buffer = await blob.arrayBuffer();
      const data = Array.from(new Uint8Array(buffer));
      const savedPath = await tauri.invoke<string>("save_exported_file", {
        filename,
        data,
        openAfterSave,
      });
      const savedName = savedPath.split(/[\\/]/).pop() || filename;
      return { filename: savedName, savedPath };
    } catch (err: unknown) {
      if (err instanceof Error) throw err;
      throw new Error(typeof err === "string" ? err : "Desktop file save failed.");
    }
  }

  triggerBrowserBlobDownload(blob, filename);
  return { filename };
}
