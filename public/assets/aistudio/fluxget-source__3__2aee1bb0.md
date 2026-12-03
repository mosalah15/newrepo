# FluxGet — Full Source Code (Tauri v2)

> Whole project as one Markdown file for Google AI Studio. Every file below is under a heading `### \`path/to/file\`` followed by its full content in a code block.
> **Architecture: Tauri v2 (Rust backend + React/Vite frontend) + Chrome MV3 extension "FluxGet Companion". No Electron.**
> Not included (binary/non-code): `src-tauri/icons`, `browser-extension/icons/*.png`, `public/assets/*`, `bun.lock`.

## Rules for the AI when editing this project
1. Keep the Tauri v2 architecture. Do NOT re-introduce Electron. (`window.electronRealm` is only a legacy *name* of the bridge object filled by `src/bridge/tauriAdapter.ts` with Tauri `invoke` calls — keep it.)
2. The product name is **FluxGet**. Do not introduce any other/old product names anywhere (code, comments, strings, file names, storage keys).
3. When you change something, return the **complete updated file(s)** under the same `### \`path\`` headings, and list what you changed. Do not return partial snippets or "...rest unchanged".
4. Local bridge between extension and app: `ws://127.0.0.1:10007/download` and HTTP `http://127.0.0.1:10007/{status,extract,prefetch,download}` (Rust, axum, in `src-tauri/src/lib.rs`).
5. Video sites use bundled `yt-dlp.exe` + `ffmpeg.exe` + `deno.exe` (Deno is required by yt-dlp for YouTube). See `src-tauri/src/downloader.rs`.
6. Rust code cannot be compiled inside AI Studio; keep Rust edits small, idiomatic and double-check types/borrows.
7. SECURITY — keep these: (a) the local bridge rejects browser web pages (Origin allow-list: extension / app UI / no-Origin local clients) and wrong Host headers; (b) cookies and proxy credentials are never put on the yt-dlp command line, only in a private temp config file deleted afterwards; (c) stale temp files are purged. Do not weaken them.
8. Release = ONLY the custom branded installer (`src-tauri/installer`, UI = `InstallerApp.tsx`) + the browser-extension zip. Never build or upload an NSIS/MSI installer.

## Recent changes already applied
- **Video platforms (extension v2.1.0):** on YouTube, Dailymotion, Facebook, Instagram, TikTok, X/Twitter, Vimeo, Twitch, Reddit, Rumble, Streamable, Bilibili the quality list now comes ONLY from yt-dlp (no more fake ads/preview/chunk "downloads"); sniffed streams are just a fallback, and ads/previews/tiny files are filtered out. If yt-dlp fails, the reason is shown (private video / login needed / app not running).
- **Facebook/Instagram/etc.:** relaxed video detection (MediaSource videos, aria-hidden layers, overlays), a fallback that picks the largest visible video on reel/watch pages, and feed videos resolve their own permalink (reel/video/status link) so each feed video downloads correctly. Tracking params (fbclid, mibextid...) are stripped from page URLs.
- Rust `is_video_page_url`, `AddUrlModal.tsx` and `App.tsx` recognise the same platform list.
- YouTube + speed: detached `/extract`, new `/prefetch`, `--js-runtimes deno:<bundled>`, per-URL lock, 60 s timeout, `--load-info-json` reuse (`YTDLP_REUSE_INFO`), no forced User-Agent/Referer/Origin/Cookie for YouTube.
- CI: `.github/workflows/build-windows.yml` runs `tauri build --no-bundle` (no NSIS), rebuilds the installer fresh with the current UI, and uploads only `FluxGet-Setup-v<ver>-win64.exe` + `FluxGet-Browser-Extension.zip`.
- **Security hardening:** bridge guard middleware (Origin + Host check, blocks websites and DNS-rebinding); cookies / proxy credentials passed to yt-dlp through a temp `--config-locations` file instead of the command line (automatic fallback to the old behaviour if the file cannot be written); stale `fluxget_ytinfo_*` / `fluxget_ytcfg_*` temp files are purged.
- Legacy `electron/` folder and old product naming removed (shared types: `src/types/app.ts`, IndexedDB: `fluxget_realm_local_v1`).

- **Facebook (extension v2.2.0):** new resolver in `background.js` (`resolveFacebookStreams`): fetches the video id's embed/watch page inside the browser session, takes the HD/SD *progressive* links (video + audio in one file => audio always present) of the ACTIVE video only, real caption title (og:title cleaned, never plain "Facebook") and real size (HEAD / Range probe). Order: Facebook resolver -> yt-dlp -> filtered sniffed fallback (active video only, DASH video-only/audio-only streams dropped). `content.js` resolves the permalink of the playing video on `/watch/` feeds. YouTube and TikTok code paths are untouched.
- **Other sites (reference-downloader rules):** sniffer only keeps HTTP 200/206 responses, ignores image/font/script/ping requests, ad servers (`DCLK-AdSvr`) and ad/preview URLs, names like manifest/favicon/.wasm/.json/.dict, MPEG-TS/F4F segments, files under 500 KB and small WMV/ASF; real size from Content-Range; file name from `Content-Disposition`.
- **Mini windows:** (1) progress popup disappearing: when the active-task list was momentarily empty the popup hid itself through `popup_hide`, which was treated as a user dismissal (`progress_popup_desired=false`); later updates (`popup_sync`) only refreshed the content and `popup_ready` refused to show it, so it stayed hidden while downloads continued. Now an automatic hide (`hidePopupDialog("progress", true)`) sets `progress_auto_hidden`, and `popup_sync` shows the popup again as soon as active tasks reappear; a real user close still keeps it hidden until the next `popup_open`. (2) Minimize button added to the START and COMPLETE mini windows (collapse to a 44 px header bar docked bottom-right via `popup_resize(..., dock=true)`, click again to restore and center).

## File index
- `package.json`- `tsconfig.json`- `vite.config.ts`- `index.html`- `server.ts`- `src-tauri/Cargo.toml`- `src-tauri/build.rs`- `src-tauri/capabilities/default.json`- `src-tauri/installer/Cargo.toml`- `src-tauri/installer/build.rs`- `src-tauri/installer/capabilities/default.json`- `src-tauri/installer/src/main.rs`- `src-tauri/installer/tauri.conf.json`- `src-tauri/src/downloader.rs`- `src-tauri/src/lib.rs`- `src-tauri/src/main.rs`- `src-tauri/src/state.rs`- `src-tauri/tauri.conf.json`- `browser-extension/background.js`- `browser-extension/content.js`- `browser-extension/manifest.json`- `browser-extension/pageHook.js`- `browser-extension/popup.html`- `browser-extension/popup.js`- `.github/workflows/build-windows.yml`- `src/App.tsx`- `src/bridge/tauriAdapter.ts`- `src/components/AddUrlModal.tsx`- `src/components/BrowsersModal.tsx`- `src/components/DeleteTaskModal.tsx`- `src/components/DuplicateFileModal.tsx`- `src/components/ElectronRealmView.tsx`- `src/components/ExclusionsView.tsx`- `src/components/IdmDialogs.tsx`- `src/components/InfoHint.tsx`- `src/components/InstallerApp.tsx`- `src/components/NetworksModal.tsx`- `src/components/PropertiesModal.tsx`- `src/components/SchedulerView.tsx`- `src/components/SettingsModal.tsx`- `src/components/StandalonePopupApp.tsx`- `src/components/TorrentFileTree.tsx`- `src/components/UpdateModal.tsx`- `src/components/fluent/BrandMark.tsx`- `src/components/fluent/FluentNav.tsx`- `src/components/fluent/FluentTransfers.tsx`- `src/components/fluent/MotrixNav.tsx`- `src/components/fluent/MotrixTasks.tsx`- `src/db/realmDatabase.ts`- `src/engine/downloadEngine.ts`- `src/i18n/translations.ts`- `src/index.css`- `src/main.tsx`- `src/types/app.ts`- `src/utils/formatters.ts`- `src/utils/sound.ts`- `src/utils/torrentParser.ts`- `src/utils/updater.ts`- `.env.example`- `.gitignore`- `README.md`- `metadata.json`- `public/favicon.svg`
---

### `package.json`

```json
{
  "name": "react-example",
  "private": true,
  "version": "0.0.0",
  "type": "module",
  "scripts": {
    "dev": "tsx server.ts",
    "start": "NODE_ENV=production tsx server.ts",
    "build": "vite build",
    "preview": "vite preview",
    "clean": "rm -rf dist server.js",
    "lint": "tsc --noEmit"
  },
  "dependencies": {
    "@google/genai": "^2.4.0",
    "@tailwindcss/vite": "^4.3.3",
    "@tauri-apps/api": "^2.13.0",
    "@tauri-apps/cli": "^2.13.0",
    "@types/ws": "^8.18.2",
    "@vitejs/plugin-react": "^6.1.1",
    "dotenv": "^17.2.3",
    "express": "^4.21.2",
    "lucide-react": "^0.546.0",
    "motion": "^12.23.24",
    "react": "^19.0.1",
    "react-dom": "^19.0.1",
    "vite": "^8.3.0",
    "ws": "^8.23.1"
  },
  "devDependencies": {
    "@types/node": "^22.14.0",
    "@types/react": "^19.3.0",
    "@types/react-dom": "^19.3.0",
    "autoprefixer": "^10.4.21",
    "esbuild": "^0.28.0",
    "tailwindcss": "^4.3.3",
    "tsx": "^4.21.0",
    "typescript": "^7.0.2",
    "@types/express": "^4.17.21"
  }
}
```

### `tsconfig.json`

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "experimentalDecorators": true,
    "useDefineForClassFields": false,
    "module": "ESNext",
    "types": ["vite/client"],
    "lib": [
      "ES2022",
      "DOM",
      "DOM.Iterable"
    ],
    "skipLibCheck": true,
    "moduleResolution": "bundler",
    "isolatedModules": true,
    "moduleDetection": "force",
    "allowJs": true,
    "jsx": "react-jsx",
    "paths": {
      "@/*": [
        "./*"
      ]
    },
    "allowImportingTsExtensions": true,
    "noEmit": true
  },
  "exclude": ["dist"]
}
```

### `vite.config.ts`

```typescript
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
```

### `index.html`

```html
<!doctype html>
<html lang="ar" dir="rtl">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <link rel="icon" type="image/svg+xml" href="./favicon.svg" />
    <title>FluxGet — مدير التنزيلات الذكي</title>
    <meta name="description" content="FluxGet — Next-Gen Multi-Segment Download Manager powered by Tauri v2 & Rust with Dynamic HTTP Segmentation, HLS Merger, Local WebSocket Bridge, and Windows Glass UI." />
    <meta property="og:title" content="FluxGet — مدير التنزيلات الذكي" />
    <meta property="og:description" content="FluxGet — Next-Gen Multi-Segment Download Manager powered by Tauri v2 & Rust with Dynamic HTTP Segmentation, HLS Merger, Local WebSocket Bridge, and Windows Glass UI." />
    <meta property="og:type" content="website" />
    <meta name="twitter:card" content="summary_large_image" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
  </head>
  <body class="antialiased selection:bg-[#5b5bd6] selection:text-white">
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

### `server.ts`

```typescript
import express from "express";
import http from "http";
import https from "https";
import net from "net";
import os from "os";
import dns from "dns/promises";
import fs from "fs/promises";
import path from "path";
import { WebSocketServer, WebSocket } from "ws";
import { createServer as createViteServer } from "vite";

const PORT = 3000;
const LOCAL_BRIDGE_PORT = 10007;
const CHROME_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

function buildUpstreamHeaders(opts: {
  referer?: unknown;
  cookiesJson?: unknown;
  headersJson?: unknown;
}): Record<string, string> {
  const headers: Record<string, string> = {
    "User-Agent": CHROME_UA,
  };
  if (typeof opts.referer === "string" && /^https?:\/\//i.test(opts.referer)) {
    headers["Referer"] = opts.referer;
  }
  if (typeof opts.cookiesJson === "string" && opts.cookiesJson.trim()) {
    headers["Cookie"] = opts.cookiesJson.trim();
  }
  if (typeof opts.headersJson === "string" && opts.headersJson.trim()) {
    try {
      const parsed = JSON.parse(opts.headersJson);
      if (parsed && typeof parsed === "object") {
        for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
          if (typeof v === "string" && !["host", "content-length", "range"].includes(k.toLowerCase())) {
            headers[k] = v;
          }
        }
      }
    } catch {
      // ignore invalid headersJson
    }
  }
  return headers;
}

function isPrivateOrBlockedIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split(".").map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const norm = ip.toLowerCase();
    if (norm === "::1" || norm === "::") return true;
    if (norm.startsWith("fc") || norm.startsWith("fd")) return true;
    if (norm.startsWith("fe80")) return true;
    if (norm.startsWith("::ffff:")) {
      return isPrivateOrBlockedIp(norm.replace("::ffff:", ""));
    }
    return false;
  }
  return true;
}

async function validateSafeHttpUrl(rawUrl: string): Promise<URL> {
  if (typeof rawUrl !== "string" || rawUrl.length > 2048) {
    throw new Error("Invalid URL format");
  }
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only HTTP and HTTPS protocols are allowed");
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    throw new Error("Local or internal hosts are blocked");
  }
  if (net.isIP(host)) {
    if (isPrivateOrBlockedIp(host)) {
      throw new Error("Private network IP addresses are blocked");
    }
  } else {
    const records = await dns.lookup(host, { all: true });
    if (!records.length || records.some((r) => isPrivateOrBlockedIp(r.address))) {
      throw new Error("Resolved host IP is restricted");
    }
  }
  return parsed;
}

async function safeFetch(
  initialUrl: URL,
  init: RequestInit,
  maxRedirects = 3
): Promise<{ response: Response; finalUrl: URL }> {
  let currentUrl = initialUrl;
  for (let hop = 0; hop <= maxRedirects; hop++) {
    const response = await fetch(currentUrl.toString(), {
      ...init,
      redirect: "manual",
    });
    if (
      (response.status === 301 ||
        response.status === 302 ||
        response.status === 303 ||
        response.status === 307 ||
        response.status === 308) &&
      hop < maxRedirects
    ) {
      const loc = response.headers.get("location");
      if (!loc) return { response, finalUrl: currentUrl };
      const nextRaw = new URL(loc, currentUrl.toString()).toString();
      currentUrl = await validateSafeHttpUrl(nextRaw);
      continue;
    }
    return { response, finalUrl: currentUrl };
  }
  throw new Error("Too many redirects");
}

type NetworkInterfaceType = "wifi" | "ethernet" | "usb" | "other";

interface ActiveNetworkInterface {
  id: string;
  name: string;
  address: string;
  netmask: string;
  family: "IPv4" | "IPv6";
  mac: string;
  type: NetworkInterfaceType;
  cidr: string | null;
}

function classifyInterfaceType(name: string): NetworkInterfaceType {
  const lower = name.toLowerCase();
  if (/(?:rndis|usb|tether|ncm|ecm|mobile|wwan|rmnet|iphone|android|modem)/.test(lower)) {
    return "usb";
  }
  if (/(?:wi-?fi|wlan|wireless|airport|802\.11|^wl)/.test(lower)) {
    return "wifi";
  }
  if (/(?:eth|ethernet|^en\d|enp|eno|ens|lan|realtek|intel|igb|nic|local area)/.test(lower)) {
    return "ethernet";
  }
  return "other";
}

function getActiveNetworkInterfaces(): ActiveNetworkInterface[] {
  const raw = os.networkInterfaces();
  const list: ActiveNetworkInterface[] = [];
  const seen = new Set<string>();

  for (const [name, addrs] of Object.entries(raw)) {
    if (!addrs) continue;
    for (const addr of addrs) {
      if (addr.internal) continue;
      const familyStr = String(addr.family);
      const family: "IPv4" | "IPv6" = familyStr === "4" || familyStr === "IPv4" ? "IPv4" : "IPv6";
      // Skip link-local addresses (169.254.x.x / fe80::) which cannot reach the internet
      if (family === "IPv4" && addr.address.startsWith("169.254.")) continue;
      if (family === "IPv6" && addr.address.toLowerCase().startsWith("fe80")) continue;

      const dedupeKey = `${name}:${addr.address}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      list.push({
        id: dedupeKey,
        name,
        address: addr.address,
        netmask: addr.netmask,
        family,
        mac: addr.mac || "00:00:00:00:00:00",
        type: classifyInterfaceType(name),
        cidr: addr.cidr ?? null,
      });
    }
  }

  const typeOrder: Record<NetworkInterfaceType, number> = {
    wifi: 0,
    usb: 1,
    ethernet: 2,
    other: 3,
  };
  list.sort((a, b) => {
    if (a.family !== b.family) return a.family === "IPv4" ? -1 : 1;
    if (typeOrder[a.type] !== typeOrder[b.type]) return typeOrder[a.type] - typeOrder[b.type];
    return a.name.localeCompare(b.name);
  });
  return list;
}

async function resolveSafeIpForFamily(
  rawUrl: string,
  family: 4 | 6
): Promise<{ parsed: URL; resolvedIp: string }> {
  const parsed = await validateSafeHttpUrl(rawUrl);
  const host = parsed.hostname.toLowerCase();
  if (net.isIP(host)) {
    const hostFamily = net.isIPv4(host) ? 4 : 6;
    if (hostFamily !== family) {
      throw new Error(`Destination IP family (IPv${hostFamily}) does not match selected adapter (IPv${family})`);
    }
    return { parsed, resolvedIp: host };
  }
  const records = await dns.lookup(host, { family, all: true });
  if (!records.length || records.some((r) => isPrivateOrBlockedIp(r.address))) {
    throw new Error("Resolved host IP is restricted or incompatible with adapter IP family");
  }
  return { parsed, resolvedIp: records[0].address };
}

async function fetchRangeViaLocalAddress(
  initialUrl: string,
  headers: Record<string, string>,
  localAddress: string,
  maxRedirects = 3,
  timeoutMs = 15000
): Promise<{ status: number; body: Buffer }> {
  const localFamily = net.isIPv4(localAddress) ? 4 : net.isIPv6(localAddress) ? 6 : 0;
  if (localFamily === 0) {
    throw new Error("Invalid localAddress IP");
  }

  let currentUrl = initialUrl;
  for (let hop = 0; hop <= maxRedirects; hop++) {
    const { parsed, resolvedIp } = await resolveSafeIpForFamily(currentUrl, localFamily);
    const isHttps = parsed.protocol === "https:";
    const transport = isHttps ? https : http;

    const result = await new Promise<{
      status: number;
      location?: string;
      body: Buffer;
    }>((resolve, reject) => {
      const req = transport.request(
        {
          protocol: parsed.protocol,
          hostname: parsed.hostname,
          port: parsed.port ? Number(parsed.port) : isHttps ? 443 : 80,
          path: `${parsed.pathname}${parsed.search}`,
          method: "GET",
          headers,
          localAddress,
          family: localFamily,
          lookup: (_host, opts, cb) => {
            if (opts && typeof opts === "object" && opts.all) {
              cb(null, [{ address: resolvedIp, family: localFamily }]);
            } else {
              cb(null, resolvedIp, localFamily);
            }
          },
          timeout: timeoutMs,
        },
        (upstreamRes) => {
          const status = upstreamRes.statusCode || 0;
          const locHeader = upstreamRes.headers.location;
          if (
            (status === 301 || status === 302 || status === 303 || status === 307 || status === 308) &&
            locHeader
          ) {
            upstreamRes.resume();
            resolve({ status, location: locHeader, body: Buffer.alloc(0) });
            return;
          }

          const chunks: Buffer[] = [];
          let totalLen = 0;
          const maxBytes = 8 * 1024 * 1024 + 4096;

          upstreamRes.on("data", (chunk: Buffer) => {
            totalLen += chunk.length;
            if (totalLen > maxBytes) {
              req.destroy(new Error("Upstream chunk exceeded 8MB safety limit"));
              return;
            }
            chunks.push(chunk);
          });
          upstreamRes.on("end", () => {
            resolve({ status, body: Buffer.concat(chunks) });
          });
          upstreamRes.on("error", reject);
        }
      );

      req.on("timeout", () => {
        req.destroy(new Error("Upstream request timed out"));
      });
      req.on("error", reject);
      req.end();
    });

    if (result.location && hop < maxRedirects) {
      currentUrl = new URL(result.location, parsed.toString()).toString();
      continue;
    }

    return { status: result.status, body: result.body };
  }
  throw new Error("Too many redirects");
}

const ALLOWED_KIT_FILES: Record<string, string> = {
  "browser-extension/manifest.json": "browser-extension/manifest.json",
  "browser-extension/background.js": "browser-extension/background.js",
  "browser-extension/content.js": "browser-extension/content.js",
  "browser-extension/popup.html": "browser-extension/popup.html",
  "browser-extension/popup.js": "browser-extension/popup.js",
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "256kb" }));

  const server = http.createServer(app);

  // Connected UI clients via /ws/download
  const uiSockets = new Set<WebSocket>();
  const uiWss = new WebSocketServer({ noServer: true });

  server.on("upgrade", (req, socket, head) => {
    const pathname = req.url?.split("?")[0];
    if (pathname === "/ws/download") {
      uiWss.handleUpgrade(req, socket, head, (ws) => {
        uiWss.emit("connection", ws, req);
      });
    } else {
      socket.destroy();
    }
  });

  const handleIncomingDownloadMessage = (raw: string, sourceTag: string) => {
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed.url !== "string") return;
      const envelope = JSON.stringify({
        type: "incoming-download",
        source: sourceTag,
        receivedAt: Date.now(),
        payload: {
          url: parsed.url,
          filename: typeof parsed.filename === "string" ? parsed.filename : undefined,
          referer: typeof parsed.referer === "string" ? parsed.referer : undefined,
          mimeType: typeof parsed.mimeType === "string" ? parsed.mimeType : undefined,
          fileSize: typeof parsed.fileSize === "number" ? parsed.fileSize : undefined,
          cookies: typeof parsed.cookies === "string" ? parsed.cookies : undefined,
          headers: parsed.headers && typeof parsed.headers === "object" ? parsed.headers : undefined,
        },
      });
      for (const client of uiSockets) {
        if (client.readyState === WebSocket.OPEN) {
          client.send(envelope);
        }
      }
    } catch {
      // Ignore malformed payloads
    }
  };

  uiWss.on("connection", (ws) => {
    uiSockets.add(ws);
    ws.send(
      JSON.stringify({
        type: "bridge-status",
        localPort10007Active,
        endpoint: "ws://127.0.0.1:10007/download",
      })
    );
    ws.on("message", (data) => {
      handleIncomingDownloadMessage(data.toString("utf-8"), "web-extension-sim");
    });
    ws.on("close", () => {
      uiSockets.delete(ws);
    });
  });

  // Attempt to bind the local HTTP+WebSocket bridge endpoint http/ws://127.0.0.1:10007
  let localPort10007Active = false;
  try {
    const bridgeHttpServer = http.createServer(async (req, res) => {
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type");
      if (req.method === "OPTIONS") {
        res.writeHead(204);
        res.end();
        return;
      }

      const reqUrl = new URL(req.url || "/", `http://127.0.0.1:${LOCAL_BRIDGE_PORT}`);
      if (req.method === "GET" && reqUrl.pathname === "/status") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            ok: true,
            connected: true,
            interceptionPaused: false,
          })
        );
        return;
      }

      if (req.method === "POST" && reqUrl.pathname === "/download") {
        const chunks: Buffer[] = [];
        let len = 0;
        req.on("data", (c: Buffer) => {
          len += c.length;
          if (len <= 256 * 1024) chunks.push(c);
        });
        req.on("end", () => {
          const raw = Buffer.concat(chunks).toString("utf-8");
          handleIncomingDownloadMessage(raw, "127.0.0.1:10007");
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ ok: true }));
        });
        return;
      }

      res.writeHead(404);
      res.end("Not found");
    });

    const bridgeWss = new WebSocketServer({
      server: bridgeHttpServer,
      path: "/download",
    });
    bridgeWss.on("connection", (ws) => {
      ws.on("message", (data) => {
        handleIncomingDownloadMessage(data.toString("utf-8"), "127.0.0.1:10007");
      });
    });
    bridgeHttpServer.on("error", () => {
      localPort10007Active = false;
    });
    bridgeHttpServer.listen(LOCAL_BRIDGE_PORT, "127.0.0.1", () => {
      localPort10007Active = true;
    });
  } catch {
    localPort10007Active = false;
  }

  // Probe remote URL metadata safely (HEAD with Range fallback)
  app.post("/api/probe", async (req, res) => {
    const isHashOrGenericName = (name: string) => {
      const clean = (name || "").trim();
      if (!clean) return true;
      const low = clean.toLowerCase();
      if (["download", "download.bin", "file.bin", "blob", "index.html"].includes(low)) return true;
      const hasExt = /\.[a-z0-9]{1,8}$/i.test(clean);
      if (!hasExt && (/^[a-f0-9-]{20,}$/i.test(clean) || /^[a-z0-9_-]{24,}$/i.test(clean))) {
        return true;
      }
      return false;
    };

    const parseDisp = (disp: string) => {
      if (!disp) return "";
      const star = disp.match(/filename\*\s*=\s*(?:UTF-8''|utf-8'')?["']?([^"';\r\n]+)["']?/i);
      if (star?.[1]) {
        try {
          return decodeURIComponent(star[1].trim()).split(/[\\/]/).pop() || "";
        } catch {
          return star[1].trim().split(/[\\/]/).pop() || "";
        }
      }
      const plain = disp.match(/filename\s*=\s*["']?([^"';\r\n]+)["']?/i);
      if (plain?.[1]) {
        const raw = plain[1].trim();
        try {
          return (raw.includes("%") ? decodeURIComponent(raw) : raw).split(/[\\/]/).pop() || "";
        } catch {
          return raw.split(/[\\/]/).pop() || "";
        }
      }
      return "";
    };

    const extFromMime = (ct: string) => {
      const low = (ct || "").split(";")[0].trim().toLowerCase();
      const map: Record<string, string> = {
        "application/zip": "zip",
        "application/x-zip-compressed": "zip",
        "application/x-7z-compressed": "7z",
        "application/x-rar-compressed": "rar",
        "application/vnd.rar": "rar",
        "application/gzip": "gz",
        "application/pdf": "pdf",
        "application/x-msdownload": "exe",
        "application/vnd.microsoft.portable-executable": "exe",
        "application/x-msi": "msi",
        "application/x-bittorrent": "torrent",
        "video/mp4": "mp4",
        "video/webm": "webm",
        "video/x-matroska": "mkv",
        "audio/mpeg": "mp3",
        "audio/mp4": "m4a",
      };
      return map[low] || "";
    };

    const deriveFileName = (disp: string, u: URL, ct: string) => {
      const fromDisp = parseDisp(disp);
      if (fromDisp && !isHashOrGenericName(fromDisp)) return fromDisp;

      for (const k of ["rscd", "response-content-disposition", "content-disposition"]) {
        const v = u.searchParams.get(k);
        if (v) {
          const parsed = parseDisp(v);
          if (parsed && !isHashOrGenericName(parsed)) return parsed;
        }
      }
      for (const k of ["filename", "file", "name", "download"]) {
        const v = u.searchParams.get(k);
        if (v && !isHashOrGenericName(v) && !/^https?:/i.test(v)) {
          return v.split(/[\\/]/).pop() || v;
        }
      }

      const segRaw = u.pathname.split("/").filter(Boolean).pop() || "download.bin";
      let urlFileName = segRaw;
      try {
        urlFileName = decodeURIComponent(segRaw);
      } catch {
        urlFileName = segRaw;
      }

      if (!/\.[a-z0-9]{1,8}$/i.test(urlFileName)) {
        const ext = extFromMime(ct);
        if (ext) {
          return isHashOrGenericName(urlFileName)
            ? `download_${urlFileName.slice(0, 8)}.${ext}`
            : `${urlFileName}.${ext}`;
        }
      }
      return urlFileName;
    };

    try {
      const { url, referer, cookiesJson, headersJson } = req.body ?? {};
      const safeUrl = await validateSafeHttpUrl(url);
      const headers = buildUpstreamHeaders({ referer, cookiesJson, headersJson });

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);

      let { response, finalUrl } = await safeFetch(safeUrl, {
        method: "HEAD",
        headers,
        signal: controller.signal,
      });

      const headDisp = response.headers.get("content-disposition") || "";
      const headSeg = finalUrl.pathname.split("/").filter(Boolean).pop() || "";
      const needsRangeFallback =
        response.status === 405 ||
        response.status === 501 ||
        response.status === 403 ||
        (!headDisp && isHashOrGenericName(headSeg));

      if (needsRangeFallback) {
        try {
          const rangeAttempt = await safeFetch(finalUrl, {
            method: "GET",
            headers: { ...headers, Range: "bytes=0-0" },
            signal: controller.signal,
          });
          if (rangeAttempt.response.status === 206 || rangeAttempt.response.ok) {
            response = rangeAttempt.response;
            finalUrl = rangeAttempt.finalUrl;
          }
        } catch {
          // keep HEAD response
        }
      }
      clearTimeout(timeout);

      const contentLengthHeader =
        response.headers.get("content-range")?.split("/")?.[1] ||
        response.headers.get("content-length");
      const totalBytes = contentLengthHeader ? parseInt(contentLengthHeader, 10) : 0;
      const acceptRanges =
        (response.headers.get("accept-ranges") || "").toLowerCase().includes("bytes") ||
        response.status === 206;
      const contentType = response.headers.get("content-type") || "application/octet-stream";

      const disposition = response.headers.get("content-disposition") || "";
      const fileName = deriveFileName(disposition, finalUrl, contentType);

      res.json({
        ok: response.ok || response.status === 206,
        status: response.status,
        totalBytes: Number.isFinite(totalBytes) ? totalBytes : 0,
        acceptRanges,
        contentType,
        fileName,
      });
    } catch (error) {
      res.status(400).json({
        ok: false,
        status: 0,
        error: error instanceof Error ? error.message : "Probe failed",
      });
    }
  });

  // Enumerate real OS network interfaces for multi-WAN download bonding
  app.get("/api/network-interfaces", (_req, res) => {
    try {
      res.json({ interfaces: getActiveNetworkInterfaces() });
    } catch {
      res.status(500).json({ interfaces: [] });
    }
  });

  // Stream a byte range safely for real Dynamic Segmentation downloads (supports localAddress binding)
  app.post("/api/stream-range", async (req, res) => {
    try {
      const { url, start, end, referer, cookiesJson, headersJson, localAddress } = req.body ?? {};
      const safeUrl = await validateSafeHttpUrl(url);
      const rangeStart = Number.isFinite(Number(start)) ? Math.max(0, Number(start)) : 0;
      const rangeEnd = Number.isFinite(Number(end)) ? Math.max(rangeStart, Number(end)) : rangeStart + 262143;

      if (rangeEnd - rangeStart > 8 * 1024 * 1024) {
        res.status(400).json({ error: "Chunk size exceeds 8MB limit" });
        return;
      }

      const headers: Record<string, string> = {
        ...buildUpstreamHeaders({ referer, cookiesJson, headersJson }),
        Range: `bytes=${rangeStart}-${rangeEnd}`,
      };

      const boundIp = typeof localAddress === "string" ? localAddress.trim() : "";
      if (boundIp) {
        const activeIfaces = getActiveNetworkInterfaces();
        if (!activeIfaces.some((iface) => iface.address === boundIp)) {
          res.status(400).json({ error: `Network interface ${boundIp} is unavailable or disconnected` });
          return;
        }
        const { status, body } = await fetchRangeViaLocalAddress(safeUrl.toString(), headers, boundIp);
        if ((status < 200 || status >= 300) && status !== 206) {
          res.status(status || 502).json({ error: `Upstream HTTP ${status}` });
          return;
        }
        res.setHeader("Content-Type", "application/octet-stream");
        res.setHeader("X-Upstream-Status", String(status));
        res.setHeader("X-Local-Address", boundIp);
        res.send(body);
        return;
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      const { response } = await safeFetch(safeUrl, {
        method: "GET",
        headers,
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (!response.ok && response.status !== 206) {
        res.status(response.status).json({ error: `Upstream HTTP ${response.status}` });
        return;
      }

      const arrayBuf = await response.arrayBuffer();
      res.setHeader("Content-Type", "application/octet-stream");
      res.setHeader("X-Upstream-Status", String(response.status));
      res.send(Buffer.from(arrayBuf));
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : "Range fetch failed",
      });
    }
  });

  // Stream a full segment or non-range resource safely (up to 40MB per request)
  app.post("/api/stream-full", async (req, res) => {
    try {
      const { url, referer, cookiesJson, headersJson } = req.body ?? {};
      const safeUrl = await validateSafeHttpUrl(url);
      const headers = buildUpstreamHeaders({ referer, cookiesJson, headersJson });

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 30000);
      const { response } = await safeFetch(safeUrl, {
        method: "GET",
        headers,
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (!response.ok && response.status !== 206) {
        res.status(response.status).json({ error: `Upstream HTTP ${response.status}` });
        return;
      }

      const lenHeader = parseInt(response.headers.get("content-length") || "0", 10);
      if (Number.isFinite(lenHeader) && lenHeader > 80 * 1024 * 1024) {
        res.status(400).json({ error: "File exceeds 80MB web preview limit" });
        return;
      }

      const arrayBuf = await response.arrayBuffer();
      if (arrayBuf.byteLength > 80 * 1024 * 1024) {
        res.status(400).json({ error: "File exceeds 80MB web preview limit" });
        return;
      }
      res.setHeader("Content-Type", "application/octet-stream");
      res.setHeader("X-Upstream-Status", String(response.status));
      res.send(Buffer.from(arrayBuf));
    } catch (error) {
      res.status(400).json({
        error: error instanceof Error ? error.message : "Stream fetch failed",
      });
    }
  });

  // Resolve an HLS .m3u8 manifest (master or media playlist) into segment URLs
  app.post("/api/hls-manifest", async (req, res) => {
    try {
      const { url, referer, cookiesJson, headersJson } = req.body ?? {};
      let playlistUrl = await validateSafeHttpUrl(url);
      const headers = buildUpstreamHeaders({ referer, cookiesJson, headersJson });

      const fetchText = async (target: URL) => {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 12000);
        const { response, finalUrl } = await safeFetch(target, {
          method: "GET",
          headers,
          signal: controller.signal,
        });
        clearTimeout(timeout);
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        return { text: await response.text(), finalUrl };
      };

      let { text, finalUrl } = await fetchText(playlistUrl);
      if (text.includes("#EXT-X-STREAM-INF")) {
        const lines = text.split(/\r?\n/).map((l) => l.trim());
        let bestBw = -1;
        let bestUri = "";
        for (let i = 0; i < lines.length; i++) {
          if (!lines[i].startsWith("#EXT-X-STREAM-INF:")) continue;
          const bwMatch = lines[i].match(/BANDWIDTH=(\d+)/i);
          const bw = bwMatch ? parseInt(bwMatch[1], 10) : 0;
          for (let j = i + 1; j < lines.length; j++) {
            if (lines[j] && !lines[j].startsWith("#")) {
              if (bw >= bestBw) {
                bestBw = bw;
                bestUri = lines[j];
              }
              break;
            }
          }
        }
        if (bestUri) {
          playlistUrl = await validateSafeHttpUrl(new URL(bestUri, finalUrl.toString()).toString());
          const sub = await fetchText(playlistUrl);
          text = sub.text;
          finalUrl = sub.finalUrl;
        }
      }

      const segments: string[] = [];
      let initSegment: string | undefined;
      for (const rawLine of text.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line) continue;
        if (line.startsWith("#EXT-X-MAP:")) {
          const uriMatch = line.match(/URI="([^"]+)"/i);
          if (uriMatch?.[1]) {
            initSegment = new URL(uriMatch[1], finalUrl.toString()).toString();
          }
          continue;
        }
        if (line.startsWith("#")) continue;
        try {
          segments.push(new URL(line, finalUrl.toString()).toString());
        } catch {
          // ignore malformed segment URL
        }
      }

      res.json({
        ok: segments.length > 0,
        finalUrl: finalUrl.toString(),
        initSegment,
        segments,
      });
    } catch (error) {
      res.status(400).json({
        ok: false,
        segments: [],
        error: error instanceof Error ? error.message : "Failed to parse HLS playlist",
      });
    }
  });

  // Safely extract video/audio/HLS streams from a public webpage or YouTube oEmbed
  app.post("/api/media-extract", async (req, res) => {
    try {
      const { url } = req.body ?? {};
      const safeUrl = await validateSafeHttpUrl(url);
      const hostname = safeUrl.hostname.toLowerCase();

      // If YouTube URL, fetch official public oEmbed metadata cleanly
      if (hostname.includes("youtube.com") || hostname === "youtu.be") {
        const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(safeUrl.toString())}&format=json`;
        const oeRes = await fetch(oembedUrl, { method: "GET", redirect: "manual" });
        const oeData = oeRes.ok ? ((await oeRes.json()) as { title?: string; author_name?: string }) : {};
        res.json({
          ok: true,
          platform: "youtube",
          requiresDesktopExtractor: true,
          title: oeData.title || "YouTube Video",
          author: oeData.author_name || "",
          streams: [],
        });
        return;
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      const { response, finalUrl } = await safeFetch(safeUrl, {
        method: "GET",
        headers: { "User-Agent": "FluxGet/1.5.0" },
        signal: controller.signal,
      });
      clearTimeout(timeout);

      const contentType = (response.headers.get("content-type") || "").toLowerCase();
      if (contentType.startsWith("video/") || contentType.startsWith("audio/") || contentType.includes("mpegurl")) {
        res.json({
          ok: true,
          platform: "direct",
          requiresDesktopExtractor: false,
          title: finalUrl.pathname.split("/").pop() || "direct_media",
          streams: [
            {
              url: finalUrl.toString(),
              format: contentType.includes("mpegurl") ? "ts" : contentType.startsWith("audio/") ? "m4a" : "mp4",
              quality: "Source",
              mimeType: contentType.split(";")[0],
            },
          ],
        });
        return;
      }

      const text = (await response.text()).slice(0, 512 * 1024);
      const titleMatch = text.match(/<title[^>]*>([^<]{1,120})<\/title>/i);
      const foundUrls = new Set<string>();
      const regex = /https?:\/\/[^\s"'<>\\]+?\.(?:mp4|webm|m3u8|mpd|mp3|m4a)(?:\?[^\s"'<>\\]*)?/gi;
      let m: RegExpExecArray | null;
      while ((m = regex.exec(text)) !== null && foundUrls.size < 12) {
        foundUrls.add(m[0]);
      }

      const ogVideoMatch = text.match(/<meta[^>]+property=["']og:video(?::url)?["'][^>]+content=["']([^"']+)["']/i);
      if (ogVideoMatch?.[1] && /^https?:\/\//i.test(ogVideoMatch[1])) {
        foundUrls.add(ogVideoMatch[1]);
      }

      const streams = Array.from(foundUrls).map((streamUrl) => {
        const lower = streamUrl.toLowerCase();
        const isHlsStream = lower.includes(".m3u8");
        const isAudio = lower.includes(".m4a") || lower.includes(".mp3");
        const format = isHlsStream ? "ts" : lower.includes(".webm") ? "webm" : isAudio ? "m4a" : "mp4";
        return {
          url: streamUrl,
          format,
          quality: lower.includes("2160") || lower.includes("4k")
            ? "2160p"
            : lower.includes("1080")
            ? "1080p"
            : lower.includes("720")
            ? "720p"
            : lower.includes("480")
            ? "480p"
            : isAudio
            ? "Audio"
            : "Auto",
          mimeType: isHlsStream ? "application/x-mpegURL" : isAudio ? "audio/mp4" : "video/mp4",
        };
      });

      res.json({
        ok: true,
        platform: "webpage",
        requiresDesktopExtractor: streams.length === 0,
        title: titleMatch?.[1]?.trim() || finalUrl.hostname,
        streams,
      });
    } catch (error) {
      res.status(400).json({
        ok: false,
        error: error instanceof Error ? error.message : "Media extraction failed",
      });
    }
  });

  // Expose read-only Manifest V3 browser-extension source files safely
  app.get("/api/kit-files", async (_req, res) => {
    try {
      const rootDir = process.cwd();
      const files: Record<string, string> = {};
      for (const [key, relPath] of Object.entries(ALLOWED_KIT_FILES)) {
        const resolved = path.resolve(rootDir, relPath);
        if (!resolved.startsWith(rootDir + path.sep)) continue;
        files[key] = await fs.readFile(resolved, "utf-8");
      }
      res.json({ files });
    } catch {
      res.status(500).json({ error: "Failed to load browser extension kit files" });
    }
  });

  // Serve Vite in development or static dist/ in production
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`FluxGet server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
```

### `src-tauri/Cargo.toml`

```toml
[package]
name = "fluxget"
version = "2.0.0"
description = "FluxGet Smart Download Manager powered by Tauri, Rust, FFmpeg, yt-dlp, and aria2c"
authors = ["FluxGet"]
edition = "2021"

[lib]
name = "fluxget_lib"
crate-type = ["staticlib", "cdylib", "rlib"]

[build-dependencies]
tauri-build = { version = "2", features = [] }

[dependencies]
tauri = { version = "2", features = ["tray-icon", "image-png"] }
tauri-plugin-single-instance = "2"
tauri-plugin-notification = "2"
tokio = { version = "1", features = ["full"] }
axum = { version = "0.7", features = ["ws"] }
reqwest = { version = "0.12", default-features = false, features = ["rustls-tls", "stream", "socks"] }
futures-util = "0.3"
serde = { version = "1", features = ["derive"] }
serde_json = "1"
sha2 = "0.10"
hex = "0.4"
base64 = "0.22"
url = "2.5"
rfd = "0.15"
arboard = "3.4"
if-addrs = "0.13"
regex = "1"

[target.'cfg(any(target_os = "windows", target_os = "macos"))'.dependencies]
window-vibrancy = "0.8"

[profile.release]
panic = "abort"
codegen-units = 1
lto = true
opt-level = "s"
strip = true
```

### `src-tauri/build.rs`

```rust
fn main() {
    tauri_build::build();
}
```

### `src-tauri/capabilities/default.json`

```json
{
  "$schema": "../gen/schemas/desktop-schema.json",
  "identifier": "default",
  "description": "Default capabilities for FluxGet main and popup windows",
  "windows": ["main", "popup-start", "popup-complete", "popup-progress"],
  "permissions": [
    "core:default",
    "core:window:default",
    "core:window:allow-minimize",
    "core:window:allow-toggle-maximize",
    "core:window:allow-maximize",
    "core:window:allow-unmaximize",
    "core:window:allow-is-maximized",
    "core:window:allow-hide",
    "core:window:allow-show",
    "core:window:allow-close",
    "core:window:allow-set-focus",
    "core:window:allow-start-dragging",
    "core:event:default",
    "core:app:default",
    "core:path:default",
    "core:tray:default",
    "core:menu:default",
    "notification:default"
  ]
}
```

### `src-tauri/installer/Cargo.toml`

```toml
[package]
name = "fluxget-setup"
version = "2.0.0"
description = "FluxGet Smart Installer & Updater"
authors = ["FluxGet"]
edition = "2021"

[build-dependencies]
tauri-build = { version = "2", features = [] }

[dependencies]
tauri = { version = "2", features = [] }
serde = { version = "1", features = ["derive"] }
serde_json = "1"
rfd = "0.15"
zip = { version = "2", default-features = false, features = ["deflate"] }

[target.'cfg(any(target_os = "windows", target_os = "macos"))'.dependencies]
window-vibrancy = "0.8"

[profile.release]
panic = "abort"
codegen-units = 1
lto = true
opt-level = "s"
strip = true
```

### `src-tauri/installer/build.rs`

```rust
fn main() {
    tauri_build::build();
}
```

### `src-tauri/installer/capabilities/default.json`

```json
{
  "$schema": "../gen/schemas/desktop-schema.json",
  "identifier": "default",
  "description": "Default capabilities for FluxGet Setup",
  "windows": ["main"],
  "permissions": [
    "core:default",
    "core:window:default",
    "core:window:allow-minimize",
    "core:window:allow-close",
    "core:window:allow-start-dragging",
    "core:event:default",
    "core:app:default"
  ]
}
```

### `src-tauri/installer/src/main.rs`

```rust
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde::Serialize;
use serde_json::json;
use std::env;
use std::fs::{self, File};
use std::io::{self, Read, Seek, SeekFrom, Write};
use std::path::{Path, PathBuf};
use std::process::Command;
use tauri::{AppHandle, Emitter, Manager, WebviewWindow};

#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;

#[cfg(target_os = "windows")]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

const SETUP_VERSION: &str = env!("CARGO_PKG_VERSION");
const SFX_MAGIC: &[u8; 8] = b"FXGTPKG1";
const UNINSTALL_REG_KEY: &str =
    r"HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\FluxGet";
const UNINSTALL_REG_KEY_HKLM: &str =
    r"HKLM\Software\Microsoft\Windows\CurrentVersion\Uninstall\FluxGet";

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct InstallerInspectInfo {
    mode: String,
    new_version: String,
    existing_version: Option<String>,
    install_dir: String,
    running_pid_count: usize,
    has_payload: bool,
}

fn hidden_cmd(program: &str) -> Command {
    let mut cmd = Command::new(program);
    #[cfg(target_os = "windows")]
    {
        cmd.creation_flags(CREATE_NO_WINDOW);
    }
    cmd
}

fn apply_installer_vibrancy(window: &WebviewWindow, dark: bool) {
    #[cfg(target_os = "windows")]
    {
        if window_vibrancy::apply_mica(window, Some(dark)).is_err() {
            let tint = if dark {
                Some((18, 20, 32, 178))
            } else {
                Some((245, 247, 255, 192))
            };
            let _ = window_vibrancy::apply_acrylic(window, tint);
        }
    }
    #[cfg(target_os = "macos")]
    {
        let _ = window_vibrancy::apply_vibrancy(
            window,
            window_vibrancy::NSVisualEffectMaterial::HudWindow,
            None,
            None,
        );
    }
    #[cfg(all(not(target_os = "windows"), not(target_os = "macos")))]
    {
        let _ = (window, dark);
    }
}

/// Reads the trailing `[zip_len: u64 LE][FXGTPKG1: 8 bytes]` SFX footer if present.
/// Returns `Some((zip_start_offset, zip_len))`.
fn read_sfx_footer(exe_path: &Path) -> Option<(u64, u64)> {
    let mut file = File::open(exe_path).ok()?;
    let total_len = file.metadata().ok()?.len();
    if total_len < 16 {
        return None;
    }
    file.seek(SeekFrom::End(-16)).ok()?;
    let mut footer = [0u8; 16];
    file.read_exact(&mut footer).ok()?;
    if &footer[8..16] != SFX_MAGIC {
        return None;
    }
    let len_bytes: [u8; 8] = footer[0..8].try_into().ok()?;
    let zip_len = u64::from_le_bytes(len_bytes);
    if zip_len == 0 || zip_len + 16 > total_len {
        return None;
    }
    let zip_start = total_len - 16 - zip_len;
    Some((zip_start, zip_len))
}

#[cfg(target_os = "windows")]
fn query_reg_sz(key: &str, value_name: &str) -> Option<String> {
    let out = if value_name.is_empty() {
        hidden_cmd("reg.exe").args(["query", key, "/ve"]).output().ok()?
    } else {
        hidden_cmd("reg.exe")
            .args(["query", key, "/v", value_name])
            .output()
            .ok()?
    };
    if !out.status.success() {
        return None;
    }
    let stdout = String::from_utf8_lossy(&out.stdout);
    for line in stdout.lines() {
        let trimmed = line.trim();
        let matches_name =
            value_name.is_empty() || trimmed.to_ascii_lowercase().contains(&value_name.to_ascii_lowercase());
        if matches_name {
            if let Some(pos) = trimmed.find("REG_SZ") {
                let val = trimmed[pos + "REG_SZ".len()..].trim();
                if !val.is_empty() {
                    return Some(val.to_string());
                }
            }
        }
    }
    None
}

#[cfg(not(target_os = "windows"))]
fn query_reg_sz(_key: &str, _value_name: &str) -> Option<String> {
    None
}

fn default_install_dir() -> PathBuf {
    if let Ok(local) = env::var("LOCALAPPDATA") {
        if !local.trim().is_empty() {
            return PathBuf::from(local).join("FluxGet");
        }
    }
    env::temp_dir().join("FluxGet")
}

fn detect_existing_installation() -> (Option<String>, PathBuf, bool) {
    let mut reg_dir: Option<PathBuf> = None;
    let mut reg_ver: Option<String> = None;

    for key in [UNINSTALL_REG_KEY, UNINSTALL_REG_KEY_HKLM] {
        if let Some(loc) = query_reg_sz(key, "InstallLocation") {
            let p = PathBuf::from(loc.trim().trim_matches('"'));
            if p.join("FluxGet.exe").exists() {
                reg_dir = Some(p);
                reg_ver = query_reg_sz(key, "DisplayVersion");
                break;
            }
        }
    }

    if let Some(dir) = reg_dir {
        return (reg_ver, dir, true);
    }

    let candidate_default = default_install_dir();
    if candidate_default.join("FluxGet.exe").exists() {
        return (None, candidate_default, true);
    }

    if let Ok(pf) = env::var("ProgramFiles") {
        let pf_dir = PathBuf::from(pf).join("FluxGet");
        if pf_dir.join("FluxGet.exe").exists() {
            return (None, pf_dir, true);
        }
    }

    (None, candidate_default, false)
}

fn count_running_fluxget() -> usize {
    #[cfg(target_os = "windows")]
    {
        if let Ok(out) = hidden_cmd("tasklist.exe")
            .args(["/FI", "IMAGENAME eq FluxGet.exe", "/NH"])
            .output()
        {
            let text = String::from_utf8_lossy(&out.stdout);
            return text
                .lines()
                .filter(|line| line.to_ascii_lowercase().contains("fluxget.exe"))
                .count();
        }
    }
    0
}

fn kill_running_fluxget() {
    #[cfg(target_os = "windows")]
    {
        for exe in ["FluxGet.exe", "yt-dlp.exe", "ffmpeg.exe", "deno.exe", "aria2c.exe"] {
            let _ = hidden_cmd("taskkill.exe")
                .args(["/IM", exe, "/F", "/T"])
                .output();
        }
    }
}

fn emit_progress(app: &AppHandle, pct: u32, step: &str, detail: &str) {
    let _ = app.emit(
        "installer:progress",
        json!({
            "pct": pct,
            "step": step,
            "detail": detail,
        }),
    );
}

#[tauri::command]
fn installer_set_theme(app: AppHandle, dark: bool) -> bool {
    if let Some(win) = app.get_webview_window("main") {
        apply_installer_vibrancy(&win, dark);
        return true;
    }
    false
}

#[tauri::command]
fn installer_inspect() -> InstallerInspectInfo {
    let args: Vec<String> = env::args().collect();
    let uninstall_flag = args.iter().any(|a| a.eq_ignore_ascii_case("--uninstall"));
    let explicit_dir = args
        .iter()
        .find_map(|a| a.strip_prefix("--dir="))
        .map(|s| PathBuf::from(s.trim().trim_matches('"')));

    let exe_path = env::current_exe().unwrap_or_default();
    let has_payload = read_sfx_footer(&exe_path).is_some();
    let is_uninstaller_name = exe_path
        .file_name()
        .and_then(|n| n.to_str())
        .map(|s| s.to_ascii_lowercase().contains("uninstaller"))
        .unwrap_or(false);

    let (existing_version, detected_dir, exists_on_disk) = detect_existing_installation();
    let install_dir = explicit_dir.unwrap_or_else(|| {
        if (uninstall_flag || is_uninstaller_name) && !has_payload {
            exe_path
                .parent()
                .map(|p| p.to_path_buf())
                .unwrap_or(detected_dir)
        } else {
            detected_dir
        }
    });

    let mode = if uninstall_flag || (is_uninstaller_name && !has_payload) {
        "uninstall".to_string()
    } else if exists_on_disk {
        "update".to_string()
    } else {
        "install".to_string()
    };

    InstallerInspectInfo {
        mode,
        new_version: SETUP_VERSION.to_string(),
        existing_version,
        install_dir: install_dir.to_string_lossy().to_string(),
        running_pid_count: count_running_fluxget(),
        has_payload,
    }
}

#[tauri::command]
async fn installer_select_dir() -> Result<Option<String>, String> {
    let picked = tauri::async_runtime::spawn_blocking(|| {
        rfd::FileDialog::new()
            .set_title("Select FluxGet Install Location")
            .pick_folder()
            .map(|p| p.to_string_lossy().to_string())
    })
    .await
    .map_err(|e| e.to_string())?;
    Ok(picked)
}

fn create_windows_shortcut(lnk_path: &Path, target_exe: &Path, work_dir: &Path) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        if let Some(parent) = lnk_path.parent() {
            let _ = fs::create_dir_all(parent);
        }
        let esc = |p: &Path| p.to_string_lossy().replace('\'', "''");
        let ps_script = format!(
            "$ws = New-Object -ComObject WScript.Shell; \
             $s = $ws.CreateShortcut('{}'); \
             $s.TargetPath = '{}'; \
             $s.WorkingDirectory = '{}'; \
             $s.IconLocation = '{},0'; \
             $s.Description = 'FluxGet Smart Download Manager'; \
             $s.Save()",
            esc(lnk_path),
            esc(target_exe),
            esc(work_dir),
            esc(target_exe),
        );
        let out = hidden_cmd("powershell.exe")
            .args(["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-Command", &ps_script])
            .output()
            .map_err(|e| format!("Failed to invoke PowerShell: {e}"))?;
        if !out.status.success() {
            return Err(format!(
                "Shortcut error: {}",
                String::from_utf8_lossy(&out.stderr)
            ));
        }
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (lnk_path, target_exe, work_dir);
    }
    Ok(())
}

fn write_uninstall_registry(install_dir: &Path) {
    #[cfg(target_os = "windows")]
    {
        let exe_str = install_dir.join("FluxGet.exe").to_string_lossy().to_string();
        let uninst_exe = install_dir
            .join("FluxGet-Uninstaller.exe")
            .to_string_lossy()
            .to_string();
        let uninst_cmd = format!("\"{}\" --uninstall", uninst_exe);
        let dir_str = install_dir.to_string_lossy().to_string();

        let sz_entries: [(&str, &str); 7] = [
            ("DisplayName", "FluxGet"),
            ("DisplayVersion", SETUP_VERSION),
            ("Publisher", "FluxGet"),
            ("InstallLocation", &dir_str),
            ("DisplayIcon", &exe_str),
            ("UninstallString", &uninst_cmd),
            ("URLInfoAbout", "https://github.com/mosalah15/FluxGet"),
        ];

        for (name, val) in sz_entries {
            let _ = hidden_cmd("reg.exe")
                .args(["add", UNINSTALL_REG_KEY, "/v", name, "/t", "REG_SZ", "/d", val, "/f"])
                .output();
        }
        for dword_name in ["NoModify", "NoRepair"] {
            let _ = hidden_cmd("reg.exe")
                .args([
                    "add",
                    UNINSTALL_REG_KEY,
                    "/v",
                    dword_name,
                    "/t",
                    "REG_DWORD",
                    "/d",
                    "1",
                    "/f",
                ])
                .output();
        }

        // Register FluxGet as magnet: URL protocol & .torrent handler
        let icon_val = format!("\"{}\",0", exe_str);
        let cmd_val = format!("\"{}\" \"%1\"", exe_str);
        let proto_entries: [(&str, Option<&str>, &str); 17] = [
            (r"HKCU\Software\Classes\FluxGet.Magnet", None, "URL:Magnet Protocol"),
            (r"HKCU\Software\Classes\FluxGet.Magnet", Some("URL Protocol"), ""),
            (r"HKCU\Software\Classes\FluxGet.Magnet\DefaultIcon", None, &icon_val),
            (r"HKCU\Software\Classes\FluxGet.Magnet\shell\open\command", None, &cmd_val),
            (r"HKCU\Software\Classes\FluxGet.Torrent", None, "BitTorrent Metadata File"),
            (r"HKCU\Software\Classes\FluxGet.Torrent\DefaultIcon", None, &icon_val),
            (r"HKCU\Software\Classes\FluxGet.Torrent\shell\open\command", None, &cmd_val),
            (r"HKCU\Software\FluxGet\Capabilities", Some("ApplicationName"), "FluxGet"),
            (
                r"HKCU\Software\FluxGet\Capabilities",
                Some("ApplicationDescription"),
                "FluxGet Smart Download Manager",
            ),
            (r"HKCU\Software\FluxGet\Capabilities\URLAssociations", Some("magnet"), "FluxGet.Magnet"),
            (r"HKCU\Software\FluxGet\Capabilities\FileAssociations", Some(".torrent"), "FluxGet.Torrent"),
            (r"HKCU\Software\RegisteredApplications", Some("FluxGet"), r"Software\FluxGet\Capabilities"),
            (r"HKCU\Software\Classes\magnet", None, "URL:Magnet Protocol"),
            (r"HKCU\Software\Classes\magnet", Some("URL Protocol"), ""),
            (r"HKCU\Software\Classes\magnet\DefaultIcon", None, &icon_val),
            (r"HKCU\Software\Classes\magnet\shell\open\command", None, &cmd_val),
            (r"HKCU\Software\Classes\.torrent", None, "FluxGet.Torrent"),
        ];
        for (key, val_name, data) in proto_entries {
            match val_name {
                Some(vn) => {
                    let _ = hidden_cmd("reg.exe")
                        .args(["add", key, "/v", vn, "/t", "REG_SZ", "/d", data, "/f"])
                        .output();
                }
                None => {
                    let _ = hidden_cmd("reg.exe")
                        .args(["add", key, "/ve", "/t", "REG_SZ", "/d", data, "/f"])
                        .output();
                }
            }
        }
        let _ = hidden_cmd("reg.exe")
            .args([
                "delete",
                r"HKCU\Software\Microsoft\Windows\Shell\Associations\UrlAssociations\magnet\UserChoice",
                "/f",
            ])
            .output();
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = install_dir;
    }
}

#[tauri::command]
async fn installer_run(
    app: AppHandle,
    install_dir: String,
    create_desktop_shortcut: bool,
    create_start_menu_shortcut: bool,
) -> Result<bool, String> {
    let target_dir = PathBuf::from(install_dir.trim());
    if target_dir.as_os_str().is_empty() {
        return Err("Install directory cannot be empty".to_string());
    }

    let app_clone = app.clone();
    tauri::async_runtime::spawn_blocking(move || -> Result<bool, String> {
        emit_progress(&app_clone, 10, "stopping", "FluxGet.exe");
        kill_running_fluxget();
        std::thread::sleep(std::time::Duration::from_millis(450));

        let exe_path = env::current_exe().map_err(|e| format!("current_exe failed: {e}"))?;
        let (zip_start, zip_len) = read_sfx_footer(&exe_path).ok_or_else(|| {
            "Embedded FluxGet package payload was not found inside this setup executable."
                .to_string()
        })?;

        fs::create_dir_all(&target_dir)
            .map_err(|e| format!("Failed to create target directory: {e}"))?;

        emit_progress(&app_clone, 20, "extracting", "FluxGet package...");
        let temp_zip = env::temp_dir().join(format!("fluxget-setup-{}.zip", std::process::id()));

        {
            let mut src = File::open(&exe_path).map_err(|e| e.to_string())?;
            src.seek(SeekFrom::Start(zip_start))
                .map_err(|e| e.to_string())?;
            let mut tmp = File::create(&temp_zip).map_err(|e| e.to_string())?;
            let mut remaining = zip_len;
            let mut buf = vec![0u8; 262_144];
            while remaining > 0 {
                let to_read = (remaining as usize).min(buf.len());
                let n = src.read(&mut buf[..to_read]).map_err(|e| e.to_string())?;
                if n == 0 {
                    break;
                }
                tmp.write_all(&buf[..n]).map_err(|e| e.to_string())?;
                remaining -= n as u64;
            }
            tmp.flush().map_err(|e| e.to_string())?;
        }

        let extract_res: Result<(), String> = (|| {
            let zip_file = File::open(&temp_zip).map_err(|e| e.to_string())?;
            let mut archive =
                zip::ZipArchive::new(zip_file).map_err(|e| format!("Invalid package ZIP: {e}"))?;
            let total = archive.len().max(1);

            for i in 0..archive.len() {
                let mut entry = archive.by_index(i).map_err(|e| e.to_string())?;
                let Some(rel) = entry.enclosed_name().map(|p| p.to_path_buf()) else {
                    continue;
                };
                let out_path = target_dir.join(&rel);
                if entry.is_dir() {
                    fs::create_dir_all(&out_path).map_err(|e| e.to_string())?;
                } else {
                    if let Some(parent) = out_path.parent() {
                        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
                    }
                    let mut out_file = File::create(&out_path).map_err(|e| {
                        format!("Failed writing {}: {e}", rel.display())
                    })?;
                    io::copy(&mut entry, &mut out_file).map_err(|e| e.to_string())?;
                }

                if i % 3 == 0 || i + 1 == total {
                    let pct = 24 + ((i + 1) * 54 / total) as u32;
                    let name_str = rel.to_string_lossy().to_string();
                    emit_progress(&app_clone, pct, "extracting", &name_str);
                }
            }
            Ok(())
        })();

        let _ = fs::remove_file(&temp_zip);
        extract_res?;

        emit_progress(&app_clone, 82, "uninstaller", "FluxGet-Uninstaller.exe");
        let uninst_dest = target_dir.join("FluxGet-Uninstaller.exe");
        if exe_path != uninst_dest {
            let mut src = File::open(&exe_path).map_err(|e| e.to_string())?;
            let mut dst = File::create(&uninst_dest).map_err(|e| e.to_string())?;
            let mut remaining = zip_start;
            let mut buf = vec![0u8; 262_144];
            while remaining > 0 {
                let to_read = (remaining as usize).min(buf.len());
                let n = src.read(&mut buf[..to_read]).map_err(|e| e.to_string())?;
                if n == 0 {
                    break;
                }
                dst.write_all(&buf[..n]).map_err(|e| e.to_string())?;
                remaining -= n as u64;
            }
            dst.flush().map_err(|e| e.to_string())?;
        }

        emit_progress(&app_clone, 90, "shortcuts", "FluxGet.lnk");
        let main_exe = target_dir.join("FluxGet.exe");
        if create_start_menu_shortcut {
            if let Ok(appdata) = env::var("APPDATA") {
                let start_lnk = PathBuf::from(appdata)
                    .join("Microsoft")
                    .join("Windows")
                    .join("Start Menu")
                    .join("Programs")
                    .join("FluxGet.lnk");
                let _ = create_windows_shortcut(&start_lnk, &main_exe, &target_dir);
            }
        }
        if create_desktop_shortcut {
            if let Ok(profile) = env::var("USERPROFILE") {
                let desktop_lnk = PathBuf::from(profile)
                    .join("Desktop")
                    .join("FluxGet.lnk");
                let _ = create_windows_shortcut(&desktop_lnk, &main_exe, &target_dir);
            }
        }

        emit_progress(&app_clone, 96, "registry", "Windows Apps & Features");
        write_uninstall_registry(&target_dir);

        emit_progress(&app_clone, 100, "done", "");
        Ok(true)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
async fn installer_uninstall(
    app: AppHandle,
    install_dir: String,
    remove_user_data: bool,
) -> Result<bool, String> {
    let target_dir = PathBuf::from(install_dir.trim());
    let app_clone = app.clone();

    tauri::async_runtime::spawn_blocking(move || -> Result<bool, String> {
        emit_progress(&app_clone, 18, "stopping", "FluxGet.exe");
        kill_running_fluxget();
        std::thread::sleep(std::time::Duration::from_millis(450));

        emit_progress(&app_clone, 48, "cleaning", "Shortcuts & binaries...");
        if let Ok(profile) = env::var("USERPROFILE") {
            let _ = fs::remove_file(
                PathBuf::from(profile)
                    .join("Desktop")
                    .join("FluxGet.lnk"),
            );
        }
        if let Ok(appdata) = env::var("APPDATA") {
            let _ = fs::remove_file(
                PathBuf::from(&appdata)
                    .join("Microsoft")
                    .join("Windows")
                    .join("Start Menu")
                    .join("Programs")
                    .join("FluxGet.lnk"),
            );
            if remove_user_data {
                let _ = fs::remove_dir_all(PathBuf::from(&appdata).join("com.fluxget.app"));
                let _ = fs::remove_dir_all(PathBuf::from(&appdata).join("FluxGet"));
            }
        }
        if remove_user_data {
            if let Ok(local) = env::var("LOCALAPPDATA") {
                let _ = fs::remove_dir_all(PathBuf::from(local).join("com.fluxget.app"));
            }
        }

        emit_progress(&app_clone, 76, "cleaning", &target_dir.to_string_lossy());
        let self_exe = env::current_exe().ok();
        if target_dir.exists() {
            if let Ok(entries) = fs::read_dir(&target_dir) {
                for entry in entries.flatten() {
                    let p = entry.path();
                    if self_exe.as_ref().map(|s| s == &p).unwrap_or(false) {
                        continue;
                    }
                    if p.is_dir() {
                        let _ = fs::remove_dir_all(&p);
                    } else {
                        let _ = fs::remove_file(&p);
                    }
                }
            }
        }

        #[cfg(target_os = "windows")]
        {
            emit_progress(&app_clone, 90, "registry", UNINSTALL_REG_KEY);
            let _ = hidden_cmd("reg.exe")
                .args(["delete", UNINSTALL_REG_KEY, "/f"])
                .output();
            for key in [
                r"HKCU\Software\FluxGet",
                r"HKCU\Software\Classes\FluxGet.Magnet",
                r"HKCU\Software\Classes\FluxGet.Torrent",
            ] {
                let _ = hidden_cmd("reg.exe").args(["delete", key, "/f"]).output();
            }
            let _ = hidden_cmd("reg.exe")
                .args(["delete", r"HKCU\Software\RegisteredApplications", "/v", "FluxGet", "/f"])
                .output();
            if query_reg_sz(r"HKCU\Software\Classes\magnet\shell\open\command", "")
                .map(|v| v.to_ascii_lowercase().contains("fluxget"))
                .unwrap_or(false)
            {
                let _ = hidden_cmd("reg.exe")
                    .args(["delete", r"HKCU\Software\Classes\magnet", "/f"])
                    .output();
            }

            // Schedule cleanup of the running uninstaller binary & empty install folder on exit
            if target_dir.exists() {
                let dir_escaped = target_dir.to_string_lossy().replace('"', "");
                let cmd_line = format!(
                    "ping 127.0.0.1 -n 3 > NUL & rmdir /S /Q \"{}\"",
                    dir_escaped
                );
                let _ = hidden_cmd("cmd.exe")
                    .current_dir(env::temp_dir())
                    .args(["/C", &cmd_line])
                    .spawn();
            }
        }

        emit_progress(&app_clone, 100, "done", "");
        Ok(true)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
fn installer_launch_app(install_dir: String) -> Result<bool, String> {
    let exe = PathBuf::from(install_dir.trim()).join("FluxGet.exe");
    if !exe.exists() {
        return Err(format!("FluxGet.exe not found at {}", exe.display()));
    }
    Command::new(&exe)
        .current_dir(exe.parent().unwrap_or_else(|| Path::new(".")))
        .spawn()
        .map_err(|e| format!("Failed to launch FluxGet: {e}"))?;
    Ok(true)
}

#[tauri::command]
fn installer_quit(app: AppHandle) {
    app.exit(0);
}

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            if let Some(win) = app.get_webview_window("main") {
                apply_installer_vibrancy(&win, true);
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            installer_inspect,
            installer_set_theme,
            installer_select_dir,
            installer_run,
            installer_uninstall,
            installer_launch_app,
            installer_quit,
        ])
        .run(tauri::generate_context!())
        .expect("error while running FluxGet Setup");
}
```

### `src-tauri/installer/tauri.conf.json`

```json
{
  "$schema": "https://schema.tauri.app/config/2",
  "productName": "FluxGet Setup",
  "version": "2.0.0",
  "identifier": "com.fluxget.setup",
  "build": {
    "beforeBuildCommand": "",
    "frontendDist": "../../dist"
  },
  "app": {
    "windows": [
      {
        "label": "main",
        "title": "FluxGet Setup",
        "url": "index.html?installer=1",
        "width": 560,
        "height": 470,
        "decorations": false,
        "transparent": true,
        "shadow": true,
        "resizable": false,
        "center": true
      }
    ],
    "security": {
      "csp": null
    }
  },
  "bundle": {
    "active": false,
    "icon": [
      "icons/32x32.png",
      "icons/128x128.png",
      "icons/128x128@2x.png",
      "icons/icon.ico"
    ]
  }
}
```

### `src-tauri/src/downloader.rs`

```rust
use crate::state::{
    get_active_network_interfaces, get_proxy_url, hide_tokio_cmd_window, kill_process_tree,
    resolve_bundled_binary, resolve_safe_target, AppState, DownloadCtrl, ExtractCacheEntry,
    MetaFlushSnapshot, ProxyConfig, SegmentProgress, TorrentCtrl,
};
use base64::Engine;
use futures_util::StreamExt;
use regex::Regex;
use reqwest::header::{
    HeaderMap, HeaderName, HeaderValue, ACCEPT_RANGES, CONTENT_DISPOSITION, CONTENT_LENGTH,
    CONTENT_RANGE, CONTENT_TYPE, COOKIE, LOCATION, RANGE, REFERER, USER_AGENT,
};
use reqwest::{Client, Method};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::collections::{HashMap, HashSet};
use std::net::IpAddr;
use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::sync::atomic::{AtomicU32, AtomicU64, AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager};
use tokio::io::{AsyncBufReadExt, BufReader};
use tokio::process::Command;
use tokio::sync::watch;

const CHROME_UA: &str = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProbeResult {
    pub ok: bool,
    pub status: u16,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub final_url: Option<String>,
    pub total_bytes: u64,
    pub accept_ranges: bool,
    pub content_type: String,
    pub file_name: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StartNativeDownloadParams {
    pub task_id: String,
    pub url: String,
    pub file_name: String,
    pub save_path: String,
    pub temp_dir: String,
    pub connections: usize,
    pub bandwidth_limit_kbps: u64,
    pub global_bandwidth_limit_kbps: u64,
    pub total_bytes: Option<u64>,
    pub referer: Option<String>,
    pub cookies_json: Option<String>,
    pub headers_json: Option<String>,
    pub format_id: Option<String>,
    pub is_audio_only: Option<bool>,
    pub is_hls: Option<bool>,
    pub convert_to_mp4: Option<bool>,
    pub segments: Option<Vec<SegmentProgress>>,
    pub bound_interface_ips: Option<Vec<String>>,
    pub allow_overwrite: Option<bool>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateDownloadParams {
    pub task_id: Option<String>,
    pub bandwidth_limit_kbps: Option<u64>,
    pub global_bandwidth_limit_kbps: Option<u64>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StartTorrentParams {
    pub task_id: String,
    pub source_uri: String,
    pub save_dir: String,
    pub parent_dir: Option<String>,
    pub torrent_name: Option<String>,
    pub torrent_base64: Option<String>,
    pub bandwidth_limit_kbps: Option<u64>,
    pub selected_file_indexes: Option<Vec<usize>>,
}

fn build_headers(
    referer: Option<&str>,
    cookies_json: Option<&str>,
    headers_json: Option<&str>,
) -> HeaderMap {
    let mut map = HeaderMap::new();
    map.insert(USER_AGENT, HeaderValue::from_static(CHROME_UA));
    if let Some(r) = referer {
        if r.starts_with("http") {
            if let Ok(val) = HeaderValue::from_str(r) {
                map.insert(REFERER, val);
            }
        }
    }
    if let Some(c) = cookies_json {
        let trimmed = c.trim();
        if !trimmed.is_empty() {
            if let Ok(val) = HeaderValue::from_str(trimmed) {
                map.insert(COOKIE, val);
            }
        }
    }
    if let Some(raw_json) = headers_json {
        if let Ok(parsed) = serde_json::from_str::<HashMap<String, Value>>(raw_json) {
            for (k, v) in parsed {
                let low = k.to_lowercase();
                if low == "host" || low == "content-length" {
                    continue;
                }
                if let Some(s) = v.as_str() {
                    if let (Ok(hn), Ok(hv)) = (
                        HeaderName::from_bytes(k.as_bytes()),
                        HeaderValue::from_str(s),
                    ) {
                        map.insert(hn, hv);
                    }
                }
            }
        }
    }
    map
}

fn build_http_client(
    proxy_cfg: &ProxyConfig,
    bound_ip: Option<IpAddr>,
    resolved_override: Option<(&str, std::net::SocketAddr)>,
) -> Result<Client, String> {
    let mut builder = Client::builder()
        .redirect(reqwest::redirect::Policy::none())
        .connect_timeout(Duration::from_secs(15))
        .tcp_nodelay(true)
        .tcp_keepalive(Some(Duration::from_secs(30)))
        .pool_max_idle_per_host(32);
    if let Some(ip) = bound_ip {
        builder = builder.local_address(ip);
    }
    let proxy_url = get_proxy_url(proxy_cfg);
    if let Some(ref p_url) = proxy_url {
        let proxy = reqwest::Proxy::all(p_url).map_err(|e| format!("Invalid proxy: {}", e))?;
        builder = builder.proxy(proxy);
    } else if let Some((host, addr)) = resolved_override {
        builder = builder.resolve(host, addr);
    }
    builder
        .build()
        .map_err(|e| format!("Failed to construct HTTP client: {}", e))
}

fn is_redirect_status(status: u16) -> bool {
    matches!(status, 301 | 302 | 303 | 307 | 308)
}

fn percent_decode_utf8(s: &str) -> String {
    let bytes = s.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            if let Ok(hex_str) = std::str::from_utf8(&bytes[i + 1..i + 3]) {
                if let Ok(val) = u8::from_str_radix(hex_str, 16) {
                    out.push(val);
                    i += 3;
                    continue;
                }
            }
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).to_string()
}

fn sanitize_leaf_filename(raw: &str) -> String {
    let leaf = raw
        .trim()
        .trim_matches(|c| c == '"' || c == '\'')
        .rsplit(['/', '\\'])
        .next()
        .unwrap_or("")
        .trim();
    leaf.replace(['<', '>', ':', '"', '/', '\\', '|', '?', '*'], "_")
}

fn is_hash_or_generic_filename(name: &str) -> bool {
    let clean = name.trim();
    if clean.is_empty() {
        return true;
    }
    let low = clean.to_lowercase();
    if matches!(
        low.as_str(),
        "download" | "download.bin" | "file.bin" | "blob" | "index.html"
    ) {
        return true;
    }
    let has_ext = Regex::new(r"\.[a-z0-9]{1,8}$")
        .map(|r| r.is_match(clean))
        .unwrap_or(false);
    if !has_ext {
        if let Ok(re_hex) = Regex::new(r"^[a-fA-F0-9-]{20,}$") {
            if re_hex.is_match(clean) {
                return true;
            }
        }
        if let Ok(re_tok) = Regex::new(r"^[a-zA-Z0-9_-]{24,}$") {
            if re_tok.is_match(clean) {
                return true;
            }
        }
    }
    false
}

fn parse_content_disposition_filename(disp: &str) -> Option<String> {
    if let Ok(re_star) = Regex::new(r#"(?i)filename\*\s*=\s*(?:utf-8'')?["']?([^"';\r\n]+)"#) {
        if let Some(caps) = re_star.captures(disp) {
            if let Some(m) = caps.get(1) {
                let decoded = percent_decode_utf8(m.as_str().trim());
                let clean = sanitize_leaf_filename(&decoded);
                if !clean.is_empty() {
                    return Some(clean);
                }
            }
        }
    }
    if let Ok(re_plain) = Regex::new(r#"(?i)filename\s*=\s*["']?([^"';\r\n]+)"#) {
        if let Some(caps) = re_plain.captures(disp) {
            if let Some(m) = caps.get(1) {
                let raw = m.as_str().trim();
                let decoded = if raw.contains('%') {
                    percent_decode_utf8(raw)
                } else {
                    raw.to_string()
                };
                let clean = sanitize_leaf_filename(&decoded);
                if !clean.is_empty() {
                    return Some(clean);
                }
            }
        }
    }
    None
}

fn extension_from_content_type(ct: &str) -> Option<&'static str> {
    let base = ct.split(';').next().unwrap_or("").trim().to_lowercase();
    match base.as_str() {
        "application/zip" | "application/x-zip-compressed" => Some("zip"),
        "application/x-7z-compressed" => Some("7z"),
        "application/x-rar-compressed" | "application/vnd.rar" => Some("rar"),
        "application/gzip" | "application/x-gzip" => Some("gz"),
        "application/pdf" => Some("pdf"),
        "application/x-msdownload" | "application/vnd.microsoft.portable-executable" => Some("exe"),
        "application/x-msi" => Some("msi"),
        "application/x-bittorrent" => Some("torrent"),
        "video/mp4" => Some("mp4"),
        "video/webm" => Some("webm"),
        "video/x-matroska" => Some("mkv"),
        "audio/mpeg" => Some("mp3"),
        "audio/mp4" => Some("m4a"),
        "image/png" => Some("png"),
        "image/jpeg" => Some("jpg"),
        _ => None,
    }
}

fn extract_filename(headers: &HeaderMap, parsed: &url::Url, content_type: &str) -> String {
    if let Some(disp) = headers
        .get(CONTENT_DISPOSITION)
        .and_then(|v| v.to_str().ok())
    {
        if let Some(name) = parse_content_disposition_filename(disp) {
            if !is_hash_or_generic_filename(&name) {
                return name;
            }
        }
    }

    for (k, v) in parsed.query_pairs() {
        let lk = k.to_lowercase();
        if matches!(
            lk.as_str(),
            "rscd" | "response-content-disposition" | "content-disposition"
        ) {
            if let Some(name) = parse_content_disposition_filename(&v) {
                if !is_hash_or_generic_filename(&name) {
                    return name;
                }
            }
        } else if matches!(lk.as_str(), "filename" | "file" | "name" | "download")
            && !v.starts_with("http")
        {
            let clean = sanitize_leaf_filename(&v);
            if !clean.is_empty() && !is_hash_or_generic_filename(&clean) {
                return clean;
            }
        }
    }

    let fallback_raw = parsed
        .path_segments()
        .and_then(|segs| segs.filter(|s| !s.is_empty()).last())
        .unwrap_or("download.bin");
    let decoded = sanitize_leaf_filename(&percent_decode_utf8(fallback_raw));

    let has_ext = Regex::new(r"\.[a-z0-9]{1,8}$")
        .map(|r| r.is_match(&decoded))
        .unwrap_or(false);
    if !has_ext {
        if let Some(ext) = extension_from_content_type(content_type) {
            if is_hash_or_generic_filename(&decoded) {
                let prefix: String = decoded.chars().take(8).collect();
                return format!("download_{}.{}", prefix, ext);
            }
            return format!("{}.{}", decoded, ext);
        }
    }

    if decoded.is_empty() {
        "download.bin".to_string()
    } else {
        decoded
    }
}

pub async fn probe_url_internal(
    state: &Arc<AppState>,
    raw_url: &str,
    referer: Option<&str>,
    cookies_json: Option<&str>,
    headers_json: Option<&str>,
) -> Result<ProbeResult, String> {
    let proxy_cfg = state
        .proxy_config
        .lock()
        .map(|g| g.clone())
        .unwrap_or_default();
    let headers = build_headers(referer, cookies_json, headers_json);
    let mut current_url = raw_url.to_string();

    for hop in 0..=6 {
        let (parsed, addr) = resolve_safe_target(&current_url, None).await?;
        let host = parsed.host_str().unwrap_or("");
        let client = build_http_client(&proxy_cfg, None, Some((host, addr)))?;

        let resp = tokio::time::timeout(
            Duration::from_secs(15),
            client
                .request(Method::HEAD, parsed.clone())
                .headers(headers.clone())
                .send(),
        )
        .await
        .map_err(|_| "Probe timed out".to_string())?
        .map_err(|e| e.to_string())?;

        let mut status = resp.status().as_u16();
        let mut resp_headers = resp.headers().clone();

        if is_redirect_status(status) && hop < 6 {
            if let Some(loc) = resp_headers.get(LOCATION).and_then(|v| v.to_str().ok()) {
                if let Ok(next) = parsed.join(loc) {
                    current_url = next.to_string();
                    continue;
                }
            }
        }

        let head_has_ranges = resp_headers
            .get(ACCEPT_RANGES)
            .and_then(|v| v.to_str().ok())
            .map(|s| s.to_lowercase().contains("bytes"))
            .unwrap_or(false);
        let head_len = resp_headers.get(CONTENT_LENGTH).is_some();
        let head_ct = resp_headers
            .get(CONTENT_TYPE)
            .and_then(|v| v.to_str().ok())
            .unwrap_or("application/octet-stream");
        let head_has_disp = resp_headers.get(CONTENT_DISPOSITION).is_some();
        let head_candidate_name = extract_filename(&resp_headers, &parsed, head_ct);

        if matches!(status, 405 | 501 | 403 | 400)
            || ((200..300).contains(&status)
                && (!head_has_ranges
                    || !head_len
                    || (!head_has_disp && is_hash_or_generic_filename(&head_candidate_name))))
        {
            let mut range_headers = headers.clone();
            range_headers.insert(RANGE, HeaderValue::from_static("bytes=0-0"));
            if let Ok(Ok(r_resp)) = tokio::time::timeout(
                Duration::from_secs(12),
                client
                    .request(Method::GET, parsed.clone())
                    .headers(range_headers)
                    .send(),
            )
            .await
            {
                let r_status = r_resp.status().as_u16();
                let r_headers = r_resp.headers().clone();
                if is_redirect_status(r_status) && hop < 6 {
                    if let Some(loc) = r_headers.get(LOCATION).and_then(|v| v.to_str().ok()) {
                        if let Ok(next) = parsed.join(loc) {
                            current_url = next.to_string();
                            continue;
                        }
                    }
                }
                if r_status == 206 || (200..300).contains(&r_status) {
                    status = r_status;
                    resp_headers = r_headers;
                }
            }
        }

        let content_range = resp_headers
            .get(CONTENT_RANGE)
            .and_then(|v| v.to_str().ok())
            .unwrap_or("");
        let total_from_range = content_range
            .rsplit('/')
            .next()
            .and_then(|s| s.trim().parse::<u64>().ok());
        let total_from_len = resp_headers
            .get(CONTENT_LENGTH)
            .and_then(|v| v.to_str().ok())
            .and_then(|s| s.trim().parse::<u64>().ok());
        let total_bytes = total_from_range.or(total_from_len).unwrap_or(0);

        let accept_ranges = status == 206
            || resp_headers
                .get(ACCEPT_RANGES)
                .and_then(|v| v.to_str().ok())
                .map(|s| s.to_lowercase().contains("bytes"))
                .unwrap_or(false);

        let content_type = resp_headers
            .get(CONTENT_TYPE)
            .and_then(|v| v.to_str().ok())
            .unwrap_or("application/octet-stream")
            .to_string();

        let file_name = extract_filename(&resp_headers, &parsed, &content_type);

        return Ok(ProbeResult {
            ok: (200..300).contains(&status) || status == 206,
            status,
            final_url: Some(parsed.to_string()),
            total_bytes,
            accept_ranges,
            content_type,
            file_name,
            error: None,
        });
    }

    Err("Too many redirects".to_string())
}

pub fn is_video_page_url(raw_url: &str) -> bool {
    let re = Regex::new(
        r"(?i)(?:youtube\.com/(?:watch|shorts|playlist)|youtu\.be/|vimeo\.com/(?:.*/)?\d+|dailymotion\.com/(?:embed/)?video|dai\.ly/|twitch\.tv/|tiktok\.com/|facebook\.com/.*(?:video|reel|watch)|fb\.watch/|instagram\.com/(?:reel|reels|p|tv)/|(?:x|twitter)\.com/.*/status|reddit\.com/r/.*/comments|streamable\.com/|rumble\.com/|bilibili\.com/video)",
    );
    re.map(|r| r.is_match(raw_url)).unwrap_or(false)
}

// ---------------------------------------------------------------------------
// yt-dlp speed helpers
// ---------------------------------------------------------------------------

/// Set to false to disable re-using the extraction result when downloading.
const YTDLP_REUSE_INFO: bool = true;

/// yt-dlp needs an external JS runtime (Deno) to solve YouTube's JS challenges.
/// Without it yt-dlp falls back to a slow deprecated path and may miss formats.
fn ytdlp_js_runtime_args(app: &AppHandle) -> Vec<String> {
    let deno = resolve_bundled_binary(app, "deno");
    if deno.exists() {
        vec![
            "--js-runtimes".to_string(),
            format!("deno:{}", deno.to_string_lossy()),
        ]
    } else {
        Vec::new()
    }
}

fn ytdlp_info_cache_path(url: &str) -> PathBuf {
    use std::hash::{Hash, Hasher};
    let mut h = std::collections::hash_map::DefaultHasher::new();
    url.hash(&mut h);
    std::env::temp_dir().join(format!("fluxget_ytinfo_{:016x}.json", h.finish()))
}

fn fresh_ytdlp_info_path(url: &str, max_age_secs: u64) -> Option<PathBuf> {
    let p = ytdlp_info_cache_path(url);
    let meta = std::fs::metadata(&p).ok()?;
    let age = meta.modified().ok()?.elapsed().ok()?;
    if age.as_secs() <= max_age_secs {
        Some(p)
    } else {
        None
    }
}

/// Deletes a temp file that holds secrets when it goes out of scope (every exit path).
struct TempSecretFile(Option<PathBuf>);
impl Drop for TempSecretFile {
    fn drop(&mut self) {
        if let Some(p) = self.0.take() {
            let _ = std::fs::remove_file(p);
        }
    }
}

/// Quote a value for a yt-dlp config file line (shlex rules inside double quotes).
fn escape_ytdlp_config_value(v: &str) -> String {
    v.replace('\\', "\\\\")
        .replace('"', "\\\"")
        .replace('\r', "")
        .replace('\n', "")
}

/// Remove leftover temp files (old extraction results / secret config files).
fn purge_stale_ytdlp_temp_files() {
    if let Ok(rd) = std::fs::read_dir(std::env::temp_dir()) {
        for entry in rd.flatten() {
            let name = entry.file_name().to_string_lossy().to_string();
            let limit_secs: u64 = if name.starts_with("fluxget_ytinfo_") && name.ends_with(".json") {
                900
            } else if name.starts_with("fluxget_ytcfg_") && name.ends_with(".conf") {
                3600
            } else {
                continue;
            };
            let stale = entry
                .metadata()
                .ok()
                .and_then(|m| m.modified().ok())
                .and_then(|t| t.elapsed().ok())
                .map(|age| age.as_secs() > limit_secs)
                .unwrap_or(false);
            if stale {
                let _ = std::fs::remove_file(entry.path());
            }
        }
    }
}

pub async fn run_ytdlp_extract(
    app: &AppHandle,
    state: &Arc<AppState>,
    target_url: &str,
) -> Result<Value, String> {
    let lower = target_url.to_lowercase();
    if !lower.starts_with("http://") && !lower.starts_with("https://") {
        return Err("Only HTTP/HTTPS URLs are allowed".to_string());
    }

    purge_stale_ytdlp_temp_files();

    // One extraction per URL at a time (prefetch + real request share the result).
    static EXTRACT_LOCKS: std::sync::OnceLock<
        Mutex<HashMap<String, Arc<tokio::sync::Mutex<()>>>>,
    > = std::sync::OnceLock::new();
    let url_lock = {
        let map = EXTRACT_LOCKS.get_or_init(|| Mutex::new(HashMap::new()));
        let mut guard = map.lock().unwrap_or_else(|e| e.into_inner());
        guard
            .entry(target_url.to_string())
            .or_insert_with(|| Arc::new(tokio::sync::Mutex::new(())))
            .clone()
    };
    let _url_guard = url_lock.lock().await;

    if let Ok(cache) = state.extract_cache.lock() {
        if let Some(entry) = cache.get(target_url) {
            if entry.saved_at.elapsed() < Duration::from_secs(300) {
                return Ok(entry.data.clone());
            }
        }
    }

    let ytdlp_bin = resolve_bundled_binary(app, "yt-dlp");
    let ffmpeg_bin = resolve_bundled_binary(app, "ffmpeg");
    let looks_like_playlist = lower.contains("list=") || lower.contains("/playlist");

    let mut args: Vec<String> = if looks_like_playlist {
        vec![
            "--dump-single-json".into(),
            "--flat-playlist".into(),
            "--no-warnings".into(),
        ]
    } else {
        vec![
            "--dump-single-json".into(),
            "--no-warnings".into(),
            "--no-playlist".into(),
        ]
    };

    args.extend(ytdlp_js_runtime_args(app));

    if !looks_like_playlist && ffmpeg_bin.exists() {
        if let Some(dir) = ffmpeg_bin.parent() {
            args.push("--ffmpeg-location".into());
            args.push(dir.to_string_lossy().to_string());
        }
    }

    if let Ok(cfg) = state.proxy_config.lock() {
        if let Some(proxy_url) = get_proxy_url(&cfg) {
            args.push("--proxy".into());
            args.push(proxy_url);
        }
    }
    args.push(target_url.to_string());

    let mut cmd = Command::new(&ytdlp_bin);
    cmd.args(&args)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    hide_tokio_cmd_window(&mut cmd);

    let output = tokio::time::timeout(Duration::from_secs(60), cmd.output())
        .await
        .map_err(|_| "yt-dlp timed out".to_string())?
        .map_err(|e| format!("yt-dlp failed: {}", e))?;

    if !output.status.success() {
        let err_msg = String::from_utf8_lossy(&output.stderr).trim().to_string();
        return Err(if err_msg.is_empty() {
            "yt-dlp extraction failed".to_string()
        } else {
            err_msg
        });
    }

    let parsed: Value = serde_json::from_slice(&output.stdout)
        .map_err(|_| "Failed to parse yt-dlp metadata".to_string())?;

    // Keep the raw extraction so the download can skip a second (slow) extraction.
    if YTDLP_REUSE_INFO && !looks_like_playlist {
        let _ = std::fs::write(ytdlp_info_cache_path(target_url), &output.stdout);
    }

    let out = if parsed.get("_type").and_then(|v| v.as_str()) == Some("playlist")
        && parsed.get("entries").and_then(|v| v.as_array()).is_some()
    {
        let entries: Vec<Value> = parsed["entries"]
            .as_array()
            .unwrap()
            .iter()
            .take(60)
            .filter_map(|e| {
                let id = e.get("id").and_then(|v| v.as_str()).unwrap_or("");
                let raw_u = e.get("url").and_then(|v| v.as_str()).unwrap_or("");
                let web_u = e.get("webpage_url").and_then(|v| v.as_str()).unwrap_or("");
                let url_val = if raw_u.starts_with("http") {
                    raw_u.to_string()
                } else if !web_u.is_empty() {
                    web_u.to_string()
                } else if !id.is_empty() {
                    format!("https://www.youtube.com/watch?v={}", id)
                } else {
                    String::new()
                };
                if url_val.is_empty() {
                    return None;
                }
                let title = e
                    .get("title")
                    .and_then(|v| v.as_str())
                    .unwrap_or(if id.is_empty() { "Video" } else { id });
                Some(json!({
                    "id": id,
                    "title": title,
                    "url": url_val,
                    "duration": e.get("duration").and_then(|v| v.as_f64()),
                }))
            })
            .collect();

        json!({
            "isPlaylist": true,
            "title": parsed.get("title").and_then(|v| v.as_str()).unwrap_or("Playlist"),
            "entries": entries,
        })
    } else {
        let mut norm: Vec<Value> = parsed
            .get("formats")
            .and_then(|v| v.as_array())
            .map(|arr| {
                arr.iter()
                    .filter_map(|f| {
                        let f_url = f.get("url").and_then(|v| v.as_str());
                        let f_id = f.get("format_id").and_then(|v| v.as_str());
                        if f_url.is_none() && f_id.is_none() {
                            return None;
                        }
                        let ext = f
                            .get("ext")
                            .and_then(|v| v.as_str())
                            .unwrap_or("mp4")
                            .to_lowercase();
                        if ext == "mhtml" {
                            return None;
                        }
                        let has_video = f
                            .get("vcodec")
                            .and_then(|v| v.as_str())
                            .map(|s| s != "none")
                            .unwrap_or(false);
                        let has_audio = f
                            .get("acodec")
                            .and_then(|v| v.as_str())
                            .map(|s| s != "none")
                            .unwrap_or(false);
                        let filesize = f
                            .get("filesize")
                            .or_else(|| f.get("filesize_approx"))
                            .and_then(|v| v.as_u64())
                            .unwrap_or(0);
                        let height = f.get("height").and_then(|v| v.as_u64()).unwrap_or(0);
                        let proto = f.get("protocol").and_then(|v| v.as_str()).unwrap_or("");
                        let is_hls = ext == "m3u8"
                            || proto.contains("m3u8")
                            || f_url.unwrap_or("").contains(".m3u8");
                        Some(json!({
                            "format_id": f_id.unwrap_or(""),
                            "ext": ext,
                            "height": height,
                            "filesize": filesize,
                            "url": f_url.unwrap_or(target_url),
                            "hasVideo": has_video,
                            "hasAudio": has_audio,
                            "isAudioOnly": !has_video && has_audio,
                            "isHls": is_hls,
                            "tbr": f.get("tbr").and_then(|v| v.as_f64()).unwrap_or(0.0),
                        }))
                    })
                    .collect()
            })
            .unwrap_or_default();

        norm.sort_by(|a, b| {
            let ao = a["isAudioOnly"].as_bool().unwrap_or(false);
            let bo = b["isAudioOnly"].as_bool().unwrap_or(false);
            if ao != bo {
                return if ao {
                    std::cmp::Ordering::Greater
                } else {
                    std::cmp::Ordering::Less
                };
            }
            let ah = a["height"].as_u64().unwrap_or(0);
            let bh = b["height"].as_u64().unwrap_or(0);
            if ah != bh {
                return bh.cmp(&ah);
            }
            let aa = a["hasAudio"].as_bool().unwrap_or(false);
            let ba = b["hasAudio"].as_bool().unwrap_or(false);
            if aa != ba {
                return if aa {
                    std::cmp::Ordering::Less
                } else {
                    std::cmp::Ordering::Greater
                };
            }
            b["filesize"]
                .as_u64()
                .unwrap_or(0)
                .cmp(&a["filesize"].as_u64().unwrap_or(0))
        });

        let mut deduped = Vec::new();
        let mut seen = HashSet::new();
        for f in norm {
            let key = if f["isAudioOnly"].as_bool().unwrap_or(false) {
                format!("audio:{}", f["ext"].as_str().unwrap_or(""))
            } else {
                format!(
                    "{}p:{}:{}",
                    f["height"].as_u64().unwrap_or(0),
                    f["ext"].as_str().unwrap_or(""),
                    f["hasAudio"].as_bool().unwrap_or(false)
                )
            };
            if seen.insert(key) {
                deduped.push(f);
                if deduped.len() >= 12 {
                    break;
                }
            }
        }

        let mut out_obj = parsed.clone();
        if let Some(map) = out_obj.as_object_mut() {
            map.insert("isPlaylist".into(), json!(false));
            map.insert(
                "title".into(),
                json!(parsed.get("title").and_then(|v| v.as_str()).unwrap_or("Video")),
            );
            map.insert("formats".into(), json!(deduped));
        }
        out_obj
    };

    if let Ok(mut cache) = state.extract_cache.lock() {
        cache.insert(
            target_url.to_string(),
            ExtractCacheEntry {
                saved_at: Instant::now(),
                data: out.clone(),
            },
        );
    }
    Ok(out)
}

fn write_all_at(file: &std::fs::File, data: &[u8], offset: u64) -> std::io::Result<()> {
    let mut written = 0;
    while written < data.len() {
        #[cfg(windows)]
        let n = {
            use std::os::windows::fs::FileExt;
            file.seek_write(&data[written..], offset + written as u64)?
        };
        #[cfg(unix)]
        let n = {
            use std::os::unix::fs::FileExt;
            file.write_at(&data[written..], offset + written as u64)?
        };
        if n == 0 {
            return Err(std::io::Error::new(
                std::io::ErrorKind::WriteZero,
                "Failed to write bytes to disk",
            ));
        }
        written += n;
    }
    Ok(())
}

pub fn compute_file_sha256(path: &Path) -> Result<String, String> {
    use std::io::Read;
    let mut file = std::fs::File::open(path).map_err(|e| e.to_string())?;
    let mut hasher = Sha256::new();
    let mut buf = [0u8; 65536];
    loop {
        let n = file.read(&mut buf).map_err(|e| e.to_string())?;
        if n == 0 {
            break;
        }
        hasher.update(&buf[..n]);
    }
    Ok(hex::encode(hasher.finalize()))
}

fn parse_unit_mult(unit: &str) -> f64 {
    match unit.to_lowercase().as_str() {
        "gib" => 1024_f64.powi(3),
        "mib" => 1024_f64.powi(2),
        "kib" => 1024_f64,
        _ => 1.0,
    }
}

pub fn unique_non_colliding_path(path: &Path) -> PathBuf {
    if !path.exists() {
        return path.to_path_buf();
    }
    let parent = path.parent().unwrap_or_else(|| Path::new(""));
    let stem = path
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("download");
    let ext = path.extension().and_then(|s| s.to_str());
    for i in 1..1000 {
        let candidate_name = match ext {
            Some(e) if !e.is_empty() => format!("{} ({}).{}", stem, i, e),
            _ => format!("{} ({})", stem, i),
        };
        let cand = parent.join(candidate_name);
        if !cand.exists() {
            return cand;
        }
    }
    let ts = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    let fallback_name = match ext {
        Some(e) if !e.is_empty() => format!("{}_{}.{}", stem, ts, e),
        _ => format!("{}_{}", stem, ts),
    };
    parent.join(fallback_name)
}

async fn run_native_ytdlp_download(
    app: AppHandle,
    state: Arc<AppState>,
    ctrl: Arc<DownloadCtrl>,
    mut cancel_rx: watch::Receiver<bool>,
    params: StartNativeDownloadParams,
) {
    let ytdlp_bin = resolve_bundled_binary(&app, "yt-dlp");
    let ffmpeg_bin = resolve_bundled_binary(&app, "ffmpeg");
    let mut resolved_save = PathBuf::from(&params.save_path);
    if !params.allow_overwrite.unwrap_or(false) && resolved_save.exists() {
        resolved_save = unique_non_colliding_path(&resolved_save);
    }
    if let Some(parent) = resolved_save.parent() {
        let _ = std::fs::create_dir_all(parent);
    }

    let base_no_ext = match resolved_save.extension() {
        Some(_) => resolved_save.with_extension(""),
        None => resolved_save.clone(),
    };
    let out_template = format!("{}.%(ext)s", base_no_ext.to_string_lossy());
    let url_lower = params.url.to_lowercase();
    let is_youtube = url_lower.contains("youtube.com") || url_lower.contains("youtu.be");
    // Secrets (cookies, proxy credentials) are NOT put on the command line (other local
    // processes can read it); they go through a private temp config file, see below.
    let mut secret_args: Vec<(&str, String)> = Vec::new();

    let format_selector = if let Some(ref fid) = params.format_id {
        if params.is_audio_only.unwrap_or(false) {
            fid.clone()
        } else {
            format!("{}+bestaudio[ext=m4a]/{}+bestaudio/{}", fid, fid, fid)
        }
    } else if params.is_hls.unwrap_or(false) {
        "best".to_string()
    } else {
        "bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best".to_string()
    };

    let mut args = vec![
        "--newline".into(),
        "--no-playlist".into(),
        "--continue".into(),
        "--no-warnings".into(),
        "-N".into(),
        "8".into(),
        "-f".into(),
        format_selector,
        "-o".into(),
        out_template,
    ];

    if params.allow_overwrite.unwrap_or(false) {
        args.push("--force-overwrites".into());
    }

    if !params.is_audio_only.unwrap_or(false)
        && (params.convert_to_mp4.unwrap_or(false)
            || params.format_id.is_some()
            || is_video_page_url(&params.url))
    {
        args.push("--merge-output-format".into());
        args.push("mp4".into());
    }
    if ffmpeg_bin.exists() {
        if let Some(dir) = ffmpeg_bin.parent() {
            args.push("--ffmpeg-location".into());
            args.push(dir.to_string_lossy().to_string());
        }
    }
    // For YouTube let yt-dlp use its own per-client headers (a forced UA / browser cookies
    // can cause 403s or missing formats).
    if !is_youtube {
        args.push("--user-agent".into());
        args.push("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36".into());
    }
    if let Some(ref_url) = params.referer.as_ref().filter(|_| !is_youtube) {
        let trimmed_ref = ref_url.trim();
        if !trimmed_ref.is_empty() {
            args.push("--referer".into());
            args.push(trimmed_ref.to_string());
            if let Ok(u) = url::Url::parse(trimmed_ref) {
                if let Some(host) = u.host_str() {
                    let origin = format!("{}://{}", u.scheme(), host);
                    args.push("--add-header".into());
                    args.push(format!("Origin:{}", origin));
                }
            }
        }
    }
    if let Some(raw_cookies) = params.cookies_json.as_ref().filter(|_| !is_youtube) {
        let trimmed_c = raw_cookies.trim();
        if !trimmed_c.is_empty() {
            let cookie_header = if trimmed_c.starts_with('{') {
                serde_json::from_str::<HashMap<String, String>>(trimmed_c)
                    .map(|map| {
                        map.into_iter()
                            .map(|(k, v)| format!("{}={}", k, v))
                            .collect::<Vec<_>>()
                            .join("; ")
                    })
                    .unwrap_or_else(|_| trimmed_c.to_string())
            } else {
                trimmed_c.to_string()
            };
            if !cookie_header.is_empty() {
                secret_args.push(("--add-header", format!("Cookie:{}", cookie_header)));
            }
        }
    }
    if let Ok(cfg) = state.proxy_config.lock() {
        if let Some(proxy_url) = get_proxy_url(&cfg) {
            if proxy_url.contains('@') {
                // proxy with user:password
                secret_args.push(("--proxy", proxy_url));
            } else {
                args.push("--proxy".into());
                args.push(proxy_url);
            }
        }
    }
    let task_cap = ctrl.bandwidth_limit_kbps.load(Ordering::Relaxed);
    let global_cap = state.global_bandwidth_limit_kbps.load(Ordering::Relaxed);
    let eff_cap = match (task_cap > 0, global_cap > 0) {
        (true, true) => task_cap.min(global_cap),
        _ => task_cap.max(global_cap),
    };
    if eff_cap > 0 {
        args.push("--limit-rate".into());
        args.push(format!("{}K", eff_cap));
    }
    args.extend(ytdlp_js_runtime_args(&app));
    // Re-use the extraction done a moment ago (skips the slow second extraction).
    // yt-dlp itself falls back to re-extracting from the page URL if the saved info fails.
    let reuse_info = if YTDLP_REUSE_INFO && is_video_page_url(&params.url) {
        fresh_ytdlp_info_path(&params.url, 900)
    } else {
        None
    };
    match reuse_info {
        Some(info_path) => {
            args.push("--load-info-json".into());
            args.push(info_path.to_string_lossy().to_string());
        }
        None => args.push(params.url.clone()),
    }

    // Write the secrets to a temp config file that is deleted when this function ends.
    // If that is impossible, fall back to the old behaviour so the download never breaks.
    let mut _secret_cfg_guard = TempSecretFile(None);
    if !secret_args.is_empty() {
        let safe_task: String = params
            .task_id
            .chars()
            .filter(|c| c.is_ascii_alphanumeric() || *c == '-' || *c == '_')
            .collect();
        let cfg_path = std::env::temp_dir().join(format!("fluxget_ytcfg_{}.conf", safe_task));
        let body = secret_args
            .iter()
            .map(|(flag, value)| format!("{} \"{}\"", flag, escape_ytdlp_config_value(value)))
            .collect::<Vec<_>>()
            .join("\n");
        if std::fs::write(&cfg_path, body).is_ok() {
            args.push("--config-locations".into());
            args.push(cfg_path.to_string_lossy().to_string());
            _secret_cfg_guard = TempSecretFile(Some(cfg_path));
        } else {
            for (flag, value) in secret_args.iter() {
                args.push((*flag).to_string());
                args.push(value.clone());
            }
        }
    }

    let mut cmd = Command::new(&ytdlp_bin);
    cmd.args(&args)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    hide_tokio_cmd_window(&mut cmd);

    let mut child = match cmd.spawn() {
        Ok(c) => c,
        Err(e) => {
            if let Ok(mut g) = state.active_downloads.lock() {
                g.remove(&params.task_id);
            }
            let _ = app.emit(
                "download:progress",
                json!({ "taskId": params.task_id, "error": e.to_string() }),
            );
            return;
        }
    };

    if let Some(pid) = child.id() {
        ctrl.child_pid.store(pid, Ordering::Relaxed);
    }

    let stdout = child.stdout.take();
    let stderr = child.stderr.take();
    let detected_file = Arc::new(Mutex::new(resolved_save.clone()));
    let last_total = Arc::new(AtomicU64::new(params.total_bytes.unwrap_or(0)));
    let last_dl = Arc::new(AtomicU64::new(0));

    let det_clone = detected_file.clone();
    let app_clone = app.clone();
    let tid_clone = params.task_id.clone();
    let lt_clone = last_total.clone();
    let ld_clone = last_dl.clone();

    let stdout_task = tokio::spawn(async move {
        let Some(out) = stdout else { return };
        let mut lines = BufReader::new(out).lines();
        let re_dest = Regex::new(r"(?i)^\[download\] Destination:\s*(.+)$").ok();
        let re_merge = Regex::new(r#"(?i)^\[Merger\] Merging formats into "([^"]+)""#).ok();
        let re_already = Regex::new(r"(?i)^\[download\]\s+(.+?)\s+has already been downloaded").ok();
        let re_prog = Regex::new(
            r"(?i)\[download\]\s+([\d.]+)%\s+of\s+~?([\d.]+)(B|KiB|MiB|GiB)(?:\s+at\s+([\d.]+)(B|KiB|MiB|GiB)/s)?(?:\s+ETA\s+(\d+):(\d+))?",
        )
        .ok();

        while let Ok(Some(line)) = lines.next_line().await {
            if let Some(c) = re_dest.as_ref().and_then(|r| r.captures(&line)) {
                if let Some(m) = c.get(1) {
                    if let Ok(mut g) = det_clone.lock() {
                        *g = PathBuf::from(m.as_str().trim());
                    }
                }
            }
            if let Some(c) = re_merge.as_ref().and_then(|r| r.captures(&line)) {
                if let Some(m) = c.get(1) {
                    if let Ok(mut g) = det_clone.lock() {
                        *g = PathBuf::from(m.as_str().trim());
                    }
                }
            }
            if let Some(c) = re_already.as_ref().and_then(|r| r.captures(&line)) {
                if let Some(m) = c.get(1) {
                    if let Ok(mut g) = det_clone.lock() {
                        *g = PathBuf::from(m.as_str().trim());
                    }
                }
            }
            if let Some(c) = re_prog.as_ref().and_then(|r| r.captures(&line)) {
                let pct = c.get(1).and_then(|m| m.as_str().parse::<f64>().ok()).unwrap_or(0.0).clamp(0.0, 100.0);
                let tot_val = c.get(2).and_then(|m| m.as_str().parse::<f64>().ok()).unwrap_or(0.0);
                let tot_unit = c.get(3).map(|m| m.as_str()).unwrap_or("B");
                let total = (tot_val * parse_unit_mult(tot_unit)).round() as u64;
                let downloaded = ((total as f64) * pct / 100.0).round() as u64;
                let speed = match (c.get(4), c.get(5)) {
                    (Some(sv), Some(su)) => {
                        (sv.as_str().parse::<f64>().unwrap_or(0.0) * parse_unit_mult(su.as_str())).round() as u64
                    }
                    _ => 0,
                };
                let eta = match (c.get(6), c.get(7)) {
                    (Some(mm), Some(ss)) => {
                        mm.as_str().parse::<u64>().unwrap_or(0) * 60
                            + ss.as_str().parse::<u64>().unwrap_or(0)
                    }
                    _ => 0,
                };
                lt_clone.store(total, Ordering::Relaxed);
                ld_clone.store(downloaded, Ordering::Relaxed);
                let _ = app_clone.emit(
                    "download:progress",
                    json!({
                        "taskId": tid_clone,
                        "downloadedBytes": downloaded,
                        "totalBytes": total,
                        "speedBps": speed,
                        "etaSeconds": eta,
                    }),
                );
            }
        }
    });

    let stderr_task = tokio::spawn(async move {
        let Some(err) = stderr else {
            return String::new();
        };
        let mut lines = BufReader::new(err).lines();
        let mut last = String::new();
        while let Ok(Some(l)) = lines.next_line().await {
            if !l.trim().is_empty() {
                last = l;
            }
        }
        last
    });

    let status_res = tokio::select! {
        st = child.wait() => st,
        _ = cancel_rx.changed() => {
            if let Some(pid) = child.id() {
                kill_process_tree(pid);
            }
            let _ = child.kill().await;
            let _ = stdout_task.await;
            let _ = stderr_task.await;
            if let Ok(mut g) = state.active_downloads.lock() {
                g.remove(&params.task_id);
            }
            return;
        }
    };

    let _ = stdout_task.await;
    let err_tail = stderr_task.await.unwrap_or_default();

    if let Ok(mut g) = state.active_downloads.lock() {
        g.remove(&params.task_id);
    }

    if ctrl.paused.load(Ordering::Relaxed) || ctrl.cancelled.load(Ordering::Relaxed) {
        return;
    }

    match status_res {
        Ok(st) if st.success() => {
            let mut final_path = detected_file
                .lock()
                .map(|g| g.clone())
                .unwrap_or(resolved_save);
            if !final_path.exists() {
                for ext in ["mp4", "mkv", "webm", "m4a", "mp3", "ts"] {
                    let cand = base_no_ext.with_extension(ext);
                    if cand.exists() {
                        final_path = cand;
                        break;
                    }
                }
            }
            let mut final_size = last_total
                .load(Ordering::Relaxed)
                .max(last_dl.load(Ordering::Relaxed));
            let mut sha256: Option<String> = None;
            if final_path.exists() {
                if let Ok(meta) = std::fs::metadata(&final_path) {
                    final_size = meta.len();
                }
                let fp = final_path.clone();
                sha256 = tokio::task::spawn_blocking(move || compute_file_sha256(&fp).ok())
                    .await
                    .ok()
                    .flatten();
            }
            let _ = app.emit(
                "download:progress",
                json!({
                    "taskId": params.task_id,
                    "done": true,
                    "savePath": final_path.to_string_lossy(),
                    "fileName": final_path.file_name().map(|s| s.to_string_lossy().to_string()).unwrap_or(params.file_name),
                    "downloadedBytes": final_size,
                    "totalBytes": final_size,
                    "sha256": sha256,
                }),
            );
        }
        Ok(st) => {
            let msg = if err_tail.is_empty() {
                format!("yt-dlp exited with code {}", st.code().unwrap_or(-1))
            } else {
                err_tail
            };
            let _ = app.emit(
                "download:progress",
                json!({ "taskId": params.task_id, "error": msg }),
            );
        }
        Err(e) => {
            let _ = app.emit(
                "download:progress",
                json!({ "taskId": params.task_id, "error": e.to_string() }),
            );
        }
    }
}

struct StreamRangeOutcome {
    status: u16,
}

const WRITE_BUF_CAP: usize = 512 * 1024;

async fn flush_write_buf(
    file: &Arc<std::fs::File>,
    pending: &mut Vec<u8>,
    pending_offset: &mut u64,
    on_disk_bytes: &(impl Fn(u64) + Send + Sync),
) -> Result<(), (Option<u16>, String)> {
    if pending.is_empty() {
        return Ok(());
    }
    let chunk = std::mem::replace(pending, Vec::with_capacity(WRITE_BUF_CAP));
    let len = chunk.len() as u64;
    let offset = *pending_offset;
    *pending_offset += len;
    let f_clone = file.clone();
    tokio::task::spawn_blocking(move || write_all_at(&f_clone, &chunk, offset))
        .await
        .map_err(|e| (None, e.to_string()))?
        .map_err(|e| (None, e.to_string()))?;
    on_disk_bytes(len);
    Ok(())
}

async fn stream_url_range_to_file(
    ctrl: &Arc<DownloadCtrl>,
    state: &Arc<AppState>,
    cancel_rx: &mut watch::Receiver<bool>,
    raw_url: &str,
    start: u64,
    end: Option<u64>,
    headers: &HeaderMap,
    bound_ip: Option<IpAddr>,
    file: Arc<std::fs::File>,
    on_net_bytes: impl Fn(u64) + Send + Sync,
    on_disk_bytes: impl Fn(u64) + Send + Sync,
) -> Result<StreamRangeOutcome, (Option<u16>, String)> {
    let proxy_cfg = state
        .proxy_config
        .lock()
        .map(|g| g.clone())
        .unwrap_or_default();
    let mut req_headers = headers.clone();
    let is_range_request = end.is_some() || start > 0;
    if let Some(e) = end {
        if let Ok(v) = HeaderValue::from_str(&format!("bytes={}-{}", start, e)) {
            req_headers.insert(RANGE, v);
        }
    } else if start > 0 {
        if let Ok(v) = HeaderValue::from_str(&format!("bytes={}-", start)) {
            req_headers.insert(RANGE, v);
        }
    }

    let mut current_url = raw_url.to_string();
    let need_v4 = bound_ip.map(|ip| ip.is_ipv4());

    for hop in 0..=6 {
        if ctrl.paused.load(Ordering::Relaxed) || ctrl.cancelled.load(Ordering::Relaxed) {
            return Ok(StreamRangeOutcome { status: 0 });
        }
        let (parsed, addr) = resolve_safe_target(&current_url, need_v4)
            .await
            .map_err(|e| (None, e))?;
        let host = parsed.host_str().unwrap_or("");
        let client =
            build_http_client(&proxy_cfg, bound_ip, Some((host, addr))).map_err(|e| (None, e))?;

        let send_fut = client
            .request(Method::GET, parsed.clone())
            .headers(req_headers.clone())
            .send();

        let resp = tokio::select! {
            r = tokio::time::timeout(Duration::from_secs(20), send_fut) => {
                match r {
                    Ok(Ok(res)) => res,
                    Ok(Err(e)) => return Err((None, e.to_string())),
                    Err(_) => return Err((None, "Connection timed out".to_string())),
                }
            }
            _ = cancel_rx.changed() => {
                return Ok(StreamRangeOutcome { status: 0 });
            }
        };

        let status = resp.status().as_u16();
        if is_redirect_status(status) && hop < 6 {
            if let Some(loc) = resp.headers().get(LOCATION).and_then(|v| v.to_str().ok()) {
                if let Ok(next) = parsed.join(loc) {
                    current_url = next.to_string();
                    continue;
                }
            }
        }

        if status == 410 {
            return Ok(StreamRangeOutcome { status: 410 });
        }
        if is_range_request && start > 0 && status == 200 {
            return Err((
                None,
                "Server ignored Range resume (HTTP 200) — refresh URL in Properties".to_string(),
            ));
        }
        if !((200..300).contains(&status) || status == 206) {
            return Err((Some(status), format!("HTTP {}", status)));
        }

        let mut pending: Vec<u8> = Vec::with_capacity(WRITE_BUF_CAP);
        let mut pending_offset: u64 = start;
        let mut stream = resp.bytes_stream();

        loop {
            if ctrl.paused.load(Ordering::Relaxed) || ctrl.cancelled.load(Ordering::Relaxed) {
                if !ctrl.cancelled.load(Ordering::Relaxed) {
                    let _ = flush_write_buf(&file, &mut pending, &mut pending_offset, &on_disk_bytes).await;
                }
                return Ok(StreamRangeOutcome { status: 0 });
            }
            let next_chunk = tokio::select! {
                c = tokio::time::timeout(Duration::from_secs(30), stream.next()) => c,
                _ = cancel_rx.changed() => {
                    if !ctrl.cancelled.load(Ordering::Relaxed) {
                        let _ = flush_write_buf(&file, &mut pending, &mut pending_offset, &on_disk_bytes).await;
                    }
                    return Ok(StreamRangeOutcome { status: 0 });
                }
            };

            match next_chunk {
                Ok(Some(Ok(bytes))) => {
                    if ctrl.paused.load(Ordering::Relaxed) || ctrl.cancelled.load(Ordering::Relaxed)
                    {
                        if !ctrl.cancelled.load(Ordering::Relaxed) {
                            let _ = flush_write_buf(&file, &mut pending, &mut pending_offset, &on_disk_bytes).await;
                        }
                        return Ok(StreamRangeOutcome { status: 0 });
                    }
                    let len = bytes.len() as u64;
                    on_net_bytes(len);
                    pending.extend_from_slice(&bytes);

                    if pending.len() >= WRITE_BUF_CAP {
                        flush_write_buf(&file, &mut pending, &mut pending_offset, &on_disk_bytes).await?;
                    }

                    let g_kbps = state.global_bandwidth_limit_kbps.load(Ordering::Relaxed);
                    let t_kbps = ctrl.bandwidth_limit_kbps.load(Ordering::Relaxed);
                    if g_kbps > 0 || t_kbps > 0 {
                        let wait = ctrl.reserve_bandwidth_delay(len, g_kbps);
                        if wait > Duration::from_millis(12) {
                            tokio::select! {
                                _ = tokio::time::sleep(wait) => {},
                                _ = cancel_rx.changed() => {
                                    if !ctrl.cancelled.load(Ordering::Relaxed) {
                                        let _ = flush_write_buf(&file, &mut pending, &mut pending_offset, &on_disk_bytes).await;
                                    }
                                    return Ok(StreamRangeOutcome { status: 0 });
                                }
                            }
                        }
                    }
                }
                Ok(Some(Err(e))) => {
                    if !ctrl.cancelled.load(Ordering::Relaxed) {
                        let _ = flush_write_buf(&file, &mut pending, &mut pending_offset, &on_disk_bytes).await;
                    }
                    if ctrl.paused.load(Ordering::Relaxed) || ctrl.cancelled.load(Ordering::Relaxed)
                    {
                        return Ok(StreamRangeOutcome { status: 0 });
                    }
                    return Err((None, e.to_string()));
                }
                Ok(None) => {
                    flush_write_buf(&file, &mut pending, &mut pending_offset, &on_disk_bytes).await?;
                    return Ok(StreamRangeOutcome { status });
                }
                Err(_) => {
                    if !ctrl.cancelled.load(Ordering::Relaxed) {
                        let _ = flush_write_buf(&file, &mut pending, &mut pending_offset, &on_disk_bytes).await;
                    }
                    return Err((None, "Stream timed out".to_string()));
                }
            }
        }
    }

    Err((None, "Too many redirects".to_string()))
}

pub fn start_native_download_cmd(
    app: AppHandle,
    state: Arc<AppState>,
    params: StartNativeDownloadParams,
) -> Value {
    if let Ok(g) = state.active_downloads.lock() {
        if g.contains_key(&params.task_id) {
            return json!({ "ok": true, "alreadyRunning": true });
        }
    }

    state
        .global_bandwidth_limit_kbps
        .store(params.global_bandwidth_limit_kbps, Ordering::Relaxed);

    let (ctrl, cancel_rx) = DownloadCtrl::new(params.bandwidth_limit_kbps);
    let ctrl = Arc::new(ctrl);

    if let Ok(mut g) = state.active_downloads.lock() {
        g.insert(params.task_id.clone(), ctrl.clone());
    }

    if params.format_id.is_some()
        || params.is_hls.unwrap_or(false)
        || is_video_page_url(&params.url)
    {
        let app_c = app.clone();
        let state_c = state.clone();
        let ctrl_c = ctrl.clone();
        tauri::async_runtime::spawn(async move {
            run_native_ytdlp_download(app_c, state_c, ctrl_c, cancel_rx, params).await;
        });
        return json!({ "ok": true, "engine": "yt-dlp" });
    }

    tauri::async_runtime::spawn(async move {
        let task_id = params.task_id.clone();
        let safe_temp_dir = PathBuf::from(if params.temp_dir.trim().is_empty() {
            std::env::temp_dir().to_string_lossy().to_string()
        } else {
            params.temp_dir.clone()
        });
        let safe_id: String = task_id
            .chars()
            .map(|c| {
                if c.is_ascii_alphanumeric() || c == '_' || c == '-' {
                    c
                } else {
                    '_'
                }
            })
            .collect();
        let temp_file_path = safe_temp_dir.join(format!("{}.part", safe_id));
        let meta_file_path = safe_temp_dir.join(format!("{}.part.meta.json", safe_id));

        let probe = match probe_url_internal(
            &state,
            &params.url,
            params.referer.as_deref(),
            params.cookies_json.as_deref(),
            params.headers_json.as_deref(),
        )
        .await
        {
            Ok(p) => p,
            Err(err) => {
                if let Ok(mut g) = state.active_downloads.lock() {
                    g.remove(&task_id);
                }
                let _ = app.emit(
                    "download:progress",
                    json!({ "taskId": task_id, "error": err }),
                );
                return;
            }
        };

        if probe.status == 410 {
            if let Ok(mut g) = state.active_downloads.lock() {
                g.remove(&task_id);
            }
            let _ = app.emit(
                "download:progress",
                json!({ "taskId": task_id, "errorCode": 410, "error": "HTTP 410 Gone" }),
            );
            return;
        }
        if !probe.ok {
            if let Ok(mut g) = state.active_downloads.lock() {
                g.remove(&task_id);
            }
            let _ = app.emit(
                "download:progress",
                json!({ "taskId": task_id, "error": format!("HTTP {}", probe.status) }),
            );
            return;
        }

        let target_url = probe.final_url.unwrap_or_else(|| params.url.clone());
        let total_bytes = if probe.total_bytes > 0 {
            probe.total_bytes
        } else {
            params.total_bytes.unwrap_or(0)
        };
        let accept_ranges = probe.accept_ranges && total_bytes > 0;
        let final_save_path = PathBuf::from(&params.save_path);
        if let Some(p) = final_save_path.parent() {
            let _ = std::fs::create_dir_all(p);
        }
        let _ = std::fs::create_dir_all(&safe_temp_dir);

        let part_exists = temp_file_path.exists();
        let disk_meta: Option<Value> = if part_exists && meta_file_path.exists() {
            std::fs::read_to_string(&meta_file_path)
                .ok()
                .and_then(|s| serde_json::from_str(&s).ok())
        } else {
            None
        };

        let std_file = match std::fs::OpenOptions::new()
            .read(true)
            .write(true)
            .create(true)
            .open(&temp_file_path)
        {
            Ok(f) => {
                if accept_ranges && !part_exists && total_bytes > 0 {
                    let _ = f.set_len(total_bytes);
                }
                Arc::new(f)
            }
            Err(e) => {
                if let Ok(mut g) = state.active_downloads.lock() {
                    g.remove(&task_id);
                }
                let _ = app.emit(
                    "download:progress",
                    json!({ "taskId": task_id, "error": e.to_string() }),
                );
                return;
            }
        };

        let headers = build_headers(
            params.referer.as_deref(),
            params.cookies_json.as_deref(),
            params.headers_json.as_deref(),
        );
        let active_ifaces: Vec<IpAddr> = params
            .bound_interface_ips
            .unwrap_or_default()
            .into_iter()
            .filter_map(|s| s.trim().parse::<IpAddr>().ok())
            .collect();

        let mut effective_conns = if accept_ranges {
            params.connections.clamp(1, 32)
        } else {
            1
        };

        let is_valid_segs = |segs: &[SegmentProgress]| -> bool {
            !segs.is_empty()
                && total_bytes > 0
                && segs
                    .iter()
                    .map(|x| x.end_byte.saturating_sub(x.start_byte) + 1)
                    .sum::<u64>()
                    == total_bytes
        };

        let meta_segs: Option<Vec<SegmentProgress>> = disk_meta
            .as_ref()
            .and_then(|m| m.get("segments"))
            .and_then(|v| serde_json::from_value(v.clone()).ok())
            .filter(|s: &Vec<SegmentProgress>| is_valid_segs(s));
        let param_segs: Option<Vec<SegmentProgress>> = params
            .segments
            .clone()
            .filter(|s| is_valid_segs(s));

        let segments: Vec<SegmentProgress> = if accept_ranges {
            let meta_dl = meta_segs
                .as_ref()
                .map(|v| v.iter().map(|s| s.downloaded_bytes).sum::<u64>())
                .unwrap_or(0);
            let param_dl = param_segs
                .as_ref()
                .map(|v| v.iter().map(|s| s.downloaded_bytes).sum::<u64>())
                .unwrap_or(0);

            if part_exists && (meta_dl > 0 || param_dl > 0) {
                let chosen = if meta_dl >= param_dl {
                    meta_segs.unwrap_or_else(|| param_segs.unwrap())
                } else {
                    param_segs.unwrap()
                };
                effective_conns = chosen.len();
                chosen
                    .into_iter()
                    .map(|mut s| {
                        let len = s.end_byte.saturating_sub(s.start_byte) + 1;
                        s.state = if s.downloaded_bytes >= len {
                            "done".into()
                        } else {
                            "idle".into()
                        };
                        s
                    })
                    .collect()
            } else {
                let chunk = total_bytes / (effective_conns as u64);
                (0..effective_conns)
                    .map(|i| {
                        let start = (i as u64) * chunk;
                        let end = if i == effective_conns - 1 {
                            total_bytes.saturating_sub(1)
                        } else {
                            ((i + 1) as u64) * chunk - 1
                        };
                        SegmentProgress {
                            index: i,
                            start_byte: start,
                            end_byte: end,
                            downloaded_bytes: 0,
                            state: "idle".into(),
                            interface_ip: None,
                            interface_name: None,
                        }
                    })
                    .collect()
            }
        } else {
            let disk_tot: u64 = disk_meta
                .as_ref()
                .and_then(|m| m.get("segments"))
                .and_then(|v| serde_json::from_value::<Vec<SegmentProgress>>(v.clone()).ok())
                .map(|v| v.iter().map(|s| s.downloaded_bytes).sum())
                .unwrap_or(0);
            let param_tot: u64 = params
                .segments
                .as_ref()
                .map(|v| v.iter().map(|s| s.downloaded_bytes).sum())
                .unwrap_or(0);
            if part_exists && disk_tot.max(param_tot) > 0 {
                if let Ok(mut g) = state.active_downloads.lock() {
                    g.remove(&task_id);
                }
                let _ = app.emit(
                    "download:progress",
                    json!({
                        "taskId": task_id,
                        "error": "Server does not support Range resume for this URL"
                    }),
                );
                return;
            }
            vec![SegmentProgress {
                index: 0,
                start_byte: 0,
                end_byte: total_bytes.saturating_sub(1),
                downloaded_bytes: 0,
                state: "active".into(),
                interface_ip: None,
                interface_name: None,
            }]
        };

        let mut iface_meta_map: HashMap<String, (String, String)> = HashMap::new();
        for info in get_active_network_interfaces() {
            iface_meta_map.insert(info.address, (info.name, info.iface_type));
        }

        let mut init_iface_totals: HashMap<String, (u64, u64)> = HashMap::new();
        for ip in &active_ifaces {
            init_iface_totals.insert(ip.to_string(), (0, 0));
        }
        for s in &segments {
            if let Some(ref ip) = s.interface_ip {
                let entry = init_iface_totals.entry(ip.clone()).or_insert((0, 0));
                entry.1 = entry.1.saturating_add(s.downloaded_bytes);
            }
        }
        let iface_stats_map = Arc::new(Mutex::new(init_iface_totals));

        let init_downloaded: u64 = segments.iter().map(|s| s.downloaded_bytes).sum();
        let downloaded_bytes = Arc::new(AtomicU64::new(init_downloaded));
        let bytes_since_tick = Arc::new(AtomicU64::new(0));
        let segments_arc = Arc::new(Mutex::new(segments));

        if let Ok(mut g) = ctrl.meta_flush_state.lock() {
            *g = Some(MetaFlushSnapshot {
                meta_path: meta_file_path.clone(),
                task_id: task_id.clone(),
                total_bytes,
                accept_ranges,
                downloaded_bytes: downloaded_bytes.clone(),
                segments: segments_arc.clone(),
            });
        }

        let (tick_stop_tx, mut tick_stop_rx) = watch::channel(false);
        let tick_app = app.clone();
        let tick_tid = task_id.clone();
        let tick_dl = downloaded_bytes.clone();
        let tick_since = bytes_since_tick.clone();
        let tick_segs = segments_arc.clone();
        let tick_ctrl = ctrl.clone();
        let tick_meta = meta_file_path.clone();
        let tick_iface_stats = iface_stats_map.clone();
        let tick_iface_meta = iface_meta_map.clone();

        let tick_handle = tokio::spawn(async move {
            let mut last_tick = Instant::now();
            let mut interval = tokio::time::interval(Duration::from_millis(400));
            interval.tick().await;
            loop {
                tokio::select! {
                    _ = interval.tick() => {
                        if tick_ctrl.paused.load(Ordering::Relaxed) || tick_ctrl.cancelled.load(Ordering::Relaxed) {
                            continue;
                        }
                        let elapsed = last_tick.elapsed().as_secs_f64().max(0.1);
                        last_tick = Instant::now();
                        let b = tick_since.swap(0, Ordering::Relaxed);
                        let speed_bps = ((b as f64) / elapsed).round() as u64;
                        let dl_now = tick_dl.load(Ordering::Relaxed);
                        let segs_snap = tick_segs.lock().map(|g| g.clone()).unwrap_or_default();

                        let iface_stats_snap: Vec<Value> = if let Ok(mut guard) = tick_iface_stats.lock() {
                            let tot_iface_bytes: u64 = guard.values().map(|(_, t)| *t).sum::<u64>().max(1);
                            let mut list: Vec<(u64, Value)> = guard
                                .iter_mut()
                                .filter(|(_, (since, tot))| *since > 0 || *tot > 0 || tick_iface_meta.len() > 1)
                                .map(|(ip, (since, tot))| {
                                    let tick_b = *since;
                                    *since = 0;
                                    let i_speed = ((tick_b as f64) / elapsed).round() as u64;
                                    let (name, itype) = tick_iface_meta
                                        .get(ip)
                                        .cloned()
                                        .unwrap_or_else(|| (ip.clone(), "other".to_string()));
                                    let share_pct = ((*tot as f64) * 100.0 / (tot_iface_bytes as f64)).round() as u64;
                                    (
                                        *tot,
                                        json!({
                                            "ip": ip,
                                            "name": name,
                                            "type": itype,
                                            "speedBps": i_speed,
                                            "downloadedBytes": *tot,
                                            "sharePct": share_pct,
                                        }),
                                    )
                                })
                                .collect();
                            list.sort_by(|a, b| b.0.cmp(&a.0));
                            list.into_iter().map(|(_, v)| v).collect()
                        } else {
                            Vec::new()
                        };

                        if accept_ranges {
                            let meta_val = json!({
                                "totalBytes": total_bytes,
                                "acceptRanges": accept_ranges,
                                "segments": segs_snap,
                            });
                            if let Ok(raw) = serde_json::to_string(&meta_val) {
                                let _ = tokio::fs::write(&tick_meta, raw).await;
                            }
                        }

                        let known_total = if total_bytes > 0 { total_bytes } else { dl_now.max(1) };
                        let remaining = known_total.saturating_sub(dl_now);
                        let eta = if total_bytes > 0 && speed_bps > 0 {
                            (remaining + speed_bps - 1) / speed_bps
                        } else {
                            0
                        };
                        let _ = tick_app.emit(
                            "download:progress",
                            json!({
                                "taskId": tick_tid,
                                "downloadedBytes": dl_now,
                                "totalBytes": if total_bytes > 0 { total_bytes } else { dl_now },
                                "acceptRanges": accept_ranges,
                                "speedBps": speed_bps,
                                "etaSeconds": eta,
                                "segments": segs_snap,
                                "interfaceStats": iface_stats_snap,
                            }),
                        );
                    }
                    _ = tick_stop_rx.changed() => break,
                }
            }
        });

        let download_result: Result<(), (Option<u16>, String)> = if accept_ranges {
            let next_idx = Arc::new(AtomicUsize::new(0));
            let seg_count = segments_arc.lock().map(|g| g.len()).unwrap_or(0);
            let workers = effective_conns.min(seg_count).max(1);

            let mut handles = Vec::with_capacity(workers);
            for w_idx in 0..workers {
                let iface_ip = if active_ifaces.is_empty() {
                    None
                } else {
                    Some(active_ifaces[w_idx % active_ifaces.len()])
                };
                let ctrl_w = ctrl.clone();
                let state_w = state.clone();
                let mut rx_w = cancel_rx.clone();
                let url_w = target_url.clone();
                let hdrs_w = headers.clone();
                let file_w = std::fs::OpenOptions::new()
                    .read(true)
                    .write(true)
                    .open(&temp_file_path)
                    .map(Arc::new)
                    .unwrap_or_else(|_| std_file.clone());
                let dl_w = downloaded_bytes.clone();
                let since_w = bytes_since_tick.clone();
                let segs_w = segments_arc.clone();
                let next_w = next_idx.clone();
                let iface_stats_w = iface_stats_map.clone();
                let iface_name_w = iface_ip
                    .and_then(|ip| iface_meta_map.get(&ip.to_string()).map(|x| x.0.clone()));
                let iface_ip_str = iface_ip.map(|ip| ip.to_string());

                handles.push(tokio::spawn(async move {
                    loop {
                        if ctrl_w.paused.load(Ordering::Relaxed)
                            || ctrl_w.cancelled.load(Ordering::Relaxed)
                        {
                            break;
                        }
                        let idx = next_w.fetch_add(1, Ordering::Relaxed);
                        if idx >= seg_count {
                            break;
                        }

                        let (seg_start, seg_end, seg_dl, is_done) = {
                            let mut guard = segs_w.lock().unwrap();
                            let seg = &mut guard[idx];
                            if seg.state == "done" {
                                (0, 0, 0, true)
                            } else {
                                seg.state = "active".into();
                                if let Some(ref ip_s) = iface_ip_str {
                                    seg.interface_ip = Some(ip_s.clone());
                                    if let Some(ref name_s) = iface_name_w {
                                        seg.interface_name = Some(name_s.clone());
                                    }
                                }
                                (seg.start_byte, seg.end_byte, seg.downloaded_bytes, false)
                            }
                        };
                        if is_done {
                            continue;
                        }

                        let seg_len = seg_end.saturating_sub(seg_start) + 1;
                        let start_cursor = seg_start + seg_dl.min(seg_len);
                        if start_cursor > seg_end {
                            let mut guard = segs_w.lock().unwrap();
                            guard[idx].downloaded_bytes = seg_len;
                            guard[idx].state = "done".into();
                            continue;
                        }

                        let res = stream_url_range_to_file(
                            &ctrl_w,
                            &state_w,
                            &mut rx_w,
                            &url_w,
                            start_cursor,
                            Some(seg_end),
                            &hdrs_w,
                            iface_ip,
                            file_w.clone(),
                            |n| {
                                since_w.fetch_add(n, Ordering::Relaxed);
                                if let Some(ref ip_s) = iface_ip_str {
                                    if let Ok(mut g) = iface_stats_w.lock() {
                                        let entry = g.entry(ip_s.clone()).or_insert((0, 0));
                                        entry.0 = entry.0.saturating_add(n);
                                        entry.1 = entry.1.saturating_add(n);
                                    }
                                }
                            },
                            |n| {
                                if let Ok(mut guard) = segs_w.lock() {
                                    let seg = &mut guard[idx];
                                    seg.downloaded_bytes =
                                        (seg.downloaded_bytes + n).min(seg_len);
                                }
                                dl_w.fetch_add(n, Ordering::Relaxed);
                            },
                        )
                        .await?;

                        if res.status == 410 {
                            return Err((Some(410), "HTTP 410 Gone".to_string()));
                        }
                        if !ctrl_w.paused.load(Ordering::Relaxed)
                            && !ctrl_w.cancelled.load(Ordering::Relaxed)
                        {
                            let mut guard = segs_w.lock().unwrap();
                            guard[idx].downloaded_bytes = seg_len;
                            guard[idx].state = "done".into();
                        }
                    }
                    Ok(())
                }));
            }

            let mut agg: Result<(), (Option<u16>, String)> = Ok(());
            for h in handles {
                match h.await {
                    Ok(Ok(())) => {}
                    Ok(Err(e)) => {
                        if agg.is_ok() {
                            let _ = ctrl.cancel_tx.send(true);
                            agg = Err(e);
                        }
                    }
                    Err(e) => {
                        if agg.is_ok() {
                            agg = Err((None, e.to_string()));
                        }
                    }
                }
            }
            agg
        } else {
            downloaded_bytes.store(0, Ordering::Relaxed);
            let mut rx_s = cancel_rx.clone();
            let iface_ip = active_ifaces.first().copied();
            let iface_ip_str = iface_ip.map(|ip| ip.to_string());
            if let Some(ref ip_s) = iface_ip_str {
                if let Ok(mut guard) = segments_arc.lock() {
                    if let Some(s0) = guard.get_mut(0) {
                        s0.interface_ip = Some(ip_s.clone());
                        s0.interface_name = iface_meta_map.get(ip_s).map(|x| x.0.clone());
                    }
                }
            }
            let segs_s = segments_arc.clone();
            let dl_s = downloaded_bytes.clone();
            let since_s = bytes_since_tick.clone();
            let iface_stats_s = iface_stats_map.clone();

            let res = stream_url_range_to_file(
                &ctrl,
                &state,
                &mut rx_s,
                &target_url,
                0,
                None,
                &headers,
                iface_ip,
                std_file.clone(),
                |n| {
                    since_s.fetch_add(n, Ordering::Relaxed);
                    if let Some(ref ip_s) = iface_ip_str {
                        if let Ok(mut g) = iface_stats_s.lock() {
                            let entry = g.entry(ip_s.clone()).or_insert((0, 0));
                            entry.0 = entry.0.saturating_add(n);
                            entry.1 = entry.1.saturating_add(n);
                        }
                    }
                },
                |n| {
                    let tot = dl_s.fetch_add(n, Ordering::Relaxed) + n;
                    if let Ok(mut guard) = segs_s.lock() {
                        if let Some(s0) = guard.get_mut(0) {
                            s0.downloaded_bytes = tot;
                            if total_bytes == 0 {
                                s0.end_byte = tot.saturating_sub(1);
                            }
                        }
                    }
                },
            )
            .await;

            match res {
                Ok(o) if o.status == 410 => Err((Some(410), "HTTP 410 Gone".to_string())),
                Ok(_) => {
                    if !ctrl.paused.load(Ordering::Relaxed)
                        && !ctrl.cancelled.load(Ordering::Relaxed)
                    {
                        if let Ok(mut guard) = segments_arc.lock() {
                            if let Some(s0) = guard.get_mut(0) {
                                s0.state = "done".into();
                            }
                        }
                    }
                    Ok(())
                }
                Err(e) => Err(e),
            }
        };

        let _ = tick_stop_tx.send(true);
        let _ = tick_handle.await;

        if ctrl.paused.load(Ordering::Relaxed) {
            ctrl.flush_meta(&app);
        }
        drop(std_file);

        if let Ok(mut g) = state.active_downloads.lock() {
            g.remove(&task_id);
        }

        if ctrl.paused.load(Ordering::Relaxed) || ctrl.cancelled.load(Ordering::Relaxed) {
            if ctrl.cancelled.load(Ordering::Relaxed) {
                let _ = tokio::fs::remove_file(&temp_file_path).await;
                let _ = tokio::fs::remove_file(&meta_file_path).await;
            }
            return;
        }

        match download_result {
            Ok(()) => {
                let mut final_dest = final_save_path.clone();
                if params.allow_overwrite.unwrap_or(false) {
                    if final_dest.exists() {
                        let _ = tokio::fs::remove_file(&final_dest).await;
                    }
                } else if final_dest.exists() {
                    final_dest = unique_non_colliding_path(&final_dest);
                }

                if tokio::fs::rename(&temp_file_path, &final_dest)
                    .await
                    .is_err()
                {
                    let _ = tokio::fs::copy(&temp_file_path, &final_dest).await;
                    let _ = tokio::fs::remove_file(&temp_file_path).await;
                }
                let _ = tokio::fs::remove_file(&meta_file_path).await;

                let final_size = tokio::fs::metadata(&final_dest)
                    .await
                    .map(|m| m.len())
                    .unwrap_or_else(|_| downloaded_bytes.load(Ordering::Relaxed));
                let fp = final_dest.clone();
                let sha256 = tokio::task::spawn_blocking(move || compute_file_sha256(&fp).ok())
                    .await
                    .ok()
                    .flatten();
                let final_segs: Vec<SegmentProgress> = segments_arc
                    .lock()
                    .map(|g| {
                        g.iter()
                            .cloned()
                            .map(|mut s| {
                                s.state = "done".into();
                                s
                            })
                            .collect()
                    })
                    .unwrap_or_default();

                let final_file_name = final_dest
                    .file_name()
                    .map(|s| s.to_string_lossy().to_string())
                    .unwrap_or_else(|| params.file_name.clone());

                let final_iface_stats: Vec<Value> = if let Ok(guard) = iface_stats_map.lock() {
                    let tot_iface_bytes: u64 = guard.values().map(|(_, t)| *t).sum::<u64>().max(1);
                    let mut list: Vec<(u64, Value)> = guard
                        .iter()
                        .filter(|(_, (_, tot))| *tot > 0)
                        .map(|(ip, (_, tot))| {
                            let (name, itype) = iface_meta_map
                                .get(ip)
                                .cloned()
                                .unwrap_or_else(|| (ip.clone(), "other".to_string()));
                            let share_pct = ((*tot as f64) * 100.0 / (tot_iface_bytes as f64)).round() as u64;
                            (
                                *tot,
                                json!({
                                    "ip": ip,
                                    "name": name,
                                    "type": itype,
                                    "speedBps": 0,
                                    "downloadedBytes": *tot,
                                    "sharePct": share_pct,
                                }),
                            )
                        })
                        .collect();
                    list.sort_by(|a, b| b.0.cmp(&a.0));
                    list.into_iter().map(|(_, v)| v).collect()
                } else {
                    Vec::new()
                };

                let _ = app.emit(
                    "download:progress",
                    json!({
                        "taskId": task_id,
                        "done": true,
                        "savePath": final_dest.to_string_lossy(),
                        "fileName": final_file_name,
                        "totalBytes": final_size,
                        "downloadedBytes": final_size,
                        "sha256": sha256,
                        "segments": final_segs,
                        "interfaceStats": final_iface_stats,
                    }),
                );
            }
            Err((code_opt, err_msg)) => {
                let is_410 = code_opt == Some(410) || err_msg.contains("410");
                let _ = app.emit(
                    "download:progress",
                    json!({
                        "taskId": task_id,
                        "errorCode": if is_410 { Some(410) } else { code_opt },
                        "error": err_msg,
                    }),
                );
            }
        }
    });

    json!({ "ok": true, "engine": "rust-native" })
}

pub fn update_download_params_cmd(state: &Arc<AppState>, params: UpdateDownloadParams) -> bool {
    if let Some(g_kbps) = params.global_bandwidth_limit_kbps {
        state
            .global_bandwidth_limit_kbps
            .store(g_kbps, Ordering::Relaxed);
        if let Ok(guard) = state.active_downloads.lock() {
            for ctrl in guard.values() {
                ctrl.reset_limiter();
            }
        }
    }
    if let Some(ref tid) = params.task_id {
        if let Ok(guard) = state.active_downloads.lock() {
            if let Some(ctrl) = guard.get(tid) {
                if let Some(t_kbps) = params.bandwidth_limit_kbps {
                    ctrl.bandwidth_limit_kbps.store(t_kbps, Ordering::Relaxed);
                    ctrl.reset_limiter();
                }
            }
        }
    }
    true
}

pub fn pause_native_download_cmd(app: &AppHandle, state: &Arc<AppState>, task_id: &str) -> bool {
    let ctrl_opt = state
        .active_downloads
        .lock()
        .ok()
        .and_then(|mut g| g.remove(task_id));
    if let Some(ctrl) = ctrl_opt {
        ctrl.paused.store(true, Ordering::Relaxed);
        ctrl.flush_meta(app);
        let _ = ctrl.cancel_tx.send(true);
        let pid = ctrl.child_pid.load(Ordering::Relaxed);
        if pid != 0 {
            kill_process_tree(pid);
        }
        return true;
    }
    false
}

pub fn cancel_native_download_cmd(state: &Arc<AppState>, task_id: &str) -> bool {
    let ctrl_opt = state
        .active_downloads
        .lock()
        .ok()
        .and_then(|mut g| g.remove(task_id));
    if let Some(ctrl) = ctrl_opt {
        ctrl.cancelled.store(true, Ordering::Relaxed);
        let _ = ctrl.cancel_tx.send(true);
        let pid = ctrl.child_pid.load(Ordering::Relaxed);
        if pid != 0 {
            kill_process_tree(pid);
        }
        return true;
    }
    false
}

fn base32_to_hex(b32: &str) -> Option<String> {
    const ALPHA: &[u8] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    let mut bits: u32 = 0;
    let mut bit_count: u8 = 0;
    let mut bytes = Vec::new();
    for ch in b32.to_uppercase().bytes() {
        if ch == b'=' {
            continue;
        }
        let val = ALPHA.iter().position(|&c| c == ch)? as u32;
        bits = (bits << 5) | val;
        bit_count += 5;
        if bit_count >= 8 {
            bytes.push(((bits >> (bit_count - 8)) & 0xff) as u8);
            bit_count -= 8;
        }
    }
    Some(hex::encode(bytes))
}

fn extract_magnet_info_hash_hex(uri: &str) -> Option<String> {
    let re = Regex::new(r"(?i)xt=urn:btih:([a-zA-Z0-9]+)").ok()?;
    let caps = re.captures(uri)?;
    let raw = caps.get(1)?.as_str();
    if raw.len() == 40 && raw.chars().all(|c| c.is_ascii_hexdigit()) {
        return Some(raw.to_lowercase());
    }
    if raw.len() == 32 {
        return base32_to_hex(raw).map(|h| h.to_lowercase());
    }
    None
}

fn copy_torrent_meta_if_ready(dir_file: Option<&PathBuf>, cache_file: Option<&PathBuf>) {
    if let (Some(dt), Some(cm)) = (dir_file, cache_file) {
        if dt.exists() && !cm.exists() {
            let _ = std::fs::copy(dt, cm);
        }
    }
}

enum BencodeVal<'a> {
    Int(i64),
    Bytes(&'a [u8]),
    List(Vec<BencodeVal<'a>>),
    Dict(Vec<(&'a [u8], BencodeVal<'a>)>),
}

fn parse_bencode_val<'a>(buf: &'a [u8], pos: &mut usize, depth: usize) -> Option<BencodeVal<'a>> {
    if depth > 32 || *pos >= buf.len() {
        return None;
    }
    match buf[*pos] {
        b'i' => {
            *pos += 1;
            let start = *pos;
            while *pos < buf.len() && buf[*pos] != b'e' {
                *pos += 1;
            }
            if *pos >= buf.len() {
                return None;
            }
            let num_str = std::str::from_utf8(&buf[start..*pos]).ok()?;
            *pos += 1;
            Some(BencodeVal::Int(num_str.parse::<i64>().ok()?))
        }
        b'l' => {
            *pos += 1;
            let mut items = Vec::new();
            while *pos < buf.len() && buf[*pos] != b'e' {
                items.push(parse_bencode_val(buf, pos, depth + 1)?);
            }
            if *pos >= buf.len() {
                return None;
            }
            *pos += 1;
            Some(BencodeVal::List(items))
        }
        b'd' => {
            *pos += 1;
            let mut entries = Vec::new();
            while *pos < buf.len() && buf[*pos] != b'e' {
                let key = match parse_bencode_val(buf, pos, depth + 1)? {
                    BencodeVal::Bytes(b) => b,
                    _ => return None,
                };
                let val = parse_bencode_val(buf, pos, depth + 1)?;
                entries.push((key, val));
            }
            if *pos >= buf.len() {
                return None;
            }
            *pos += 1;
            Some(BencodeVal::Dict(entries))
        }
        b'0'..=b'9' => {
            let start = *pos;
            while *pos < buf.len() && buf[*pos] != b':' {
                *pos += 1;
            }
            if *pos >= buf.len() {
                return None;
            }
            let len_str = std::str::from_utf8(&buf[start..*pos]).ok()?;
            let len = len_str.parse::<usize>().ok()?;
            *pos += 1;
            if *pos + len > buf.len() {
                return None;
            }
            let slice = &buf[*pos..*pos + len];
            *pos += len;
            Some(BencodeVal::Bytes(slice))
        }
        _ => None,
    }
}

fn sanitize_rel_component(raw: &str) -> String {
    let cleaned: String = raw
        .trim()
        .chars()
        .map(|c| {
            if matches!(c, '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*') || c.is_control() {
                '_'
            } else {
                c
            }
        })
        .collect();
    if cleaned.is_empty() || cleaned == "." || cleaned == ".." {
        "file".to_string()
    } else {
        cleaned
    }
}

fn parse_torrent_layout(bytes: &[u8]) -> Option<(String, bool, Vec<String>)> {
    let mut pos = 0usize;
    let root = parse_bencode_val(bytes, &mut pos, 0)?;
    let root_entries = match root {
        BencodeVal::Dict(e) => e,
        _ => return None,
    };
    let info_entries = root_entries
        .into_iter()
        .find(|(k, _)| *k == b"info")
        .and_then(|(_, v)| match v {
            BencodeVal::Dict(e) => Some(e),
            _ => None,
        })?;

    let mut info_name = String::new();
    let mut files_list: Option<&Vec<BencodeVal<'_>>> = None;

    for (k, v) in &info_entries {
        if *k == b"name.utf-8" {
            if let BencodeVal::Bytes(b) = v {
                info_name = String::from_utf8_lossy(b).to_string();
            }
        } else if *k == b"name" && info_name.is_empty() {
            if let BencodeVal::Bytes(b) = v {
                info_name = String::from_utf8_lossy(b).to_string();
            }
        } else if *k == b"files" {
            if let BencodeVal::List(l) = v {
                files_list = Some(l);
            }
        }
    }

    if let Some(entries) = files_list {
        let mut rel_paths = Vec::with_capacity(entries.len());
        for entry in entries {
            if let BencodeVal::Dict(f_dict) = entry {
                let mut utf8_parts: Option<&Vec<BencodeVal<'_>>> = None;
                let mut std_parts: Option<&Vec<BencodeVal<'_>>> = None;
                for (fk, fv) in f_dict {
                    if *fk == b"path.utf-8" {
                        if let BencodeVal::List(l) = fv {
                            utf8_parts = Some(l);
                        }
                    } else if *fk == b"path" {
                        if let BencodeVal::List(l) = fv {
                            std_parts = Some(l);
                        }
                    }
                }
                let chosen = utf8_parts.or(std_parts);
                let mut segs = Vec::new();
                if let Some(list) = chosen {
                    for part in list {
                        if let BencodeVal::Bytes(pb) = part {
                            let s = sanitize_rel_component(&String::from_utf8_lossy(pb));
                            if !s.is_empty() {
                                segs.push(s);
                            }
                        }
                    }
                }
                if segs.is_empty() {
                    rel_paths.push(format!("file_{}.bin", rel_paths.len() + 1));
                } else {
                    rel_paths.push(segs.join("/"));
                }
            }
        }
        Some((info_name, true, rel_paths))
    } else {
        let single_name = if info_name.is_empty() {
            "download.bin".to_string()
        } else {
            sanitize_rel_component(&info_name)
        };
        Some((info_name, false, vec![single_name]))
    }
}

fn extract_magnet_dn(uri: &str) -> Option<String> {
    let parsed = url::Url::parse(uri).ok()?;
    for (k, v) in parsed.query_pairs() {
        if k.eq_ignore_ascii_case("dn") {
            let trimmed = v.trim();
            if !trimmed.is_empty() {
                return Some(trimmed.to_string());
            }
        }
    }
    None
}

fn extract_bencode_info_slice(buf: &[u8]) -> Option<&[u8]> {
    if buf.first().copied()? != b'd' {
        return None;
    }
    let mut pos = 1usize;
    while pos < buf.len() && buf[pos] != b'e' {
        let key = match parse_bencode_val(buf, &mut pos, 1)? {
            BencodeVal::Bytes(b) => b,
            _ => return None,
        };
        let val_start = pos;
        parse_bencode_val(buf, &mut pos, 1)?;
        let val_end = pos;
        if key == b"info" {
            return Some(&buf[val_start..val_end]);
        }
    }
    None
}

fn extract_source_torrent_filename(source_uri: &str) -> Option<String> {
    let trimmed = source_uri.trim();
    if trimmed.is_empty() || trimmed.to_ascii_lowercase().starts_with("magnet:") {
        return None;
    }
    if let Ok(parsed) = url::Url::parse(trimmed) {
        if let Some(seg) = parsed.path_segments().and_then(|s| s.last()) {
            let clean = seg.trim();
            if clean.to_ascii_lowercase().ends_with(".torrent") {
                return Some(clean.to_ascii_lowercase());
            }
        }
    }
    let p = Path::new(trimmed);
    let fname = p.file_name()?.to_string_lossy().to_string();
    if fname.to_ascii_lowercase().ends_with(".torrent") {
        Some(fname.to_ascii_lowercase())
    } else {
        None
    }
}

fn snapshot_existing_torrent_files(dirs: &[&PathBuf]) -> std::collections::HashSet<PathBuf> {
    let mut set = std::collections::HashSet::new();
    for dir in dirs {
        if let Ok(entries) = std::fs::read_dir(dir) {
            for entry in entries.flatten() {
                let p = entry.path();
                if p.extension()
                    .and_then(|e| e.to_str())
                    .map(|e| e.eq_ignore_ascii_case("torrent"))
                    .unwrap_or(false)
                {
                    set.insert(p);
                }
            }
        }
    }
    set
}

fn cleanup_completed_torrent_files(
    resolved_dir: &Path,
    task_save_dir: &Path,
    parent_dir: &Path,
    meta_cache_dir: &Path,
    dir_torrent_file: Option<&PathBuf>,
    parent_torrent_file: Option<&PathBuf>,
    cached_meta_file: Option<&PathBuf>,
    initial_bytes: Option<&[u8]>,
    info_hash_hex: Option<&str>,
    source_uri: &str,
    pre_existing_torrents: &std::collections::HashSet<PathBuf>,
) {
    // 1. Always remove the direct <infoHash>.torrent generated inside download folders
    if let Some(dt) = dir_torrent_file {
        let _ = std::fs::remove_file(dt);
    }
    if let Some(pt) = parent_torrent_file {
        let _ = std::fs::remove_file(pt);
    }

    // 2. Load reference torrent bytes (either passed at start or saved by aria2c)
    let fallback_bytes = if initial_bytes.is_none() {
        cached_meta_file.and_then(|cm| std::fs::read(cm).ok())
    } else {
        None
    };
    let ref_bytes_opt = initial_bytes.or(fallback_bytes.as_deref());
    let ref_info_slice = ref_bytes_opt.and_then(extract_bencode_info_slice);
    let src_torrent_name = extract_source_torrent_filename(source_uri);
    let target_hash_torrent = info_hash_hex.map(|h| format!("{}.torrent", h.to_ascii_lowercase()));

    // 3. Collect unique user-facing download folders (never meta_cache_dir)
    let mut candidate_dirs: Vec<PathBuf> = Vec::new();
    let mut push_unique_dir = |p: PathBuf| {
        if p != meta_cache_dir && !candidate_dirs.iter().any(|x| x == &p) {
            candidate_dirs.push(p);
        }
    };
    push_unique_dir(resolved_dir.to_path_buf());
    push_unique_dir(task_save_dir.to_path_buf());
    push_unique_dir(parent_dir.to_path_buf());
    if let Some(grand) = parent_dir.parent() {
        push_unique_dir(grand.to_path_buf());
    }
    if let Ok(profile) = std::env::var("USERPROFILE") {
        let dl = PathBuf::from(profile).join("Downloads");
        if dl.exists() {
            push_unique_dir(dl);
        }
    } else if let Ok(home) = std::env::var("HOME") {
        let dl = PathBuf::from(home).join("Downloads");
        if dl.exists() {
            push_unique_dir(dl);
        }
    }

    let in_task_dirs = |dir: &Path| dir == resolved_dir || dir == task_save_dir || dir == parent_dir;

    for dir in &candidate_dirs {
        let Ok(entries) = std::fs::read_dir(dir) else {
            continue;
        };
        for entry in entries.flatten() {
            let p = entry.path();
            if !p.is_file() {
                continue;
            }
            let Some(fname) = p.file_name().and_then(|n| n.to_str()) else {
                continue;
            };
            let fname_lower = fname.to_ascii_lowercase();

            if fname_lower.ends_with(".aria2") && in_task_dirs(dir) {
                let is_newly_created = !pre_existing_torrents.contains(&p);
                let hash_aria2 = info_hash_hex
                    .map(|h| fname_lower == format!("{}.aria2", h.to_ascii_lowercase()))
                    .unwrap_or(false);
                if hash_aria2 || is_newly_created {
                    let _ = std::fs::remove_file(&p);
                }
                continue;
            }

            if !fname_lower.ends_with(".torrent") {
                continue;
            }

            let mut should_delete = false;
            if let Some(ref th) = target_hash_torrent {
                if &fname_lower == th {
                    should_delete = true;
                }
            }
            if !should_delete && in_task_dirs(dir) {
                if let Some(ref stn) = src_torrent_name {
                    if &fname_lower == stn {
                        should_delete = true;
                    }
                }
                if !should_delete && (dir == resolved_dir || dir == task_save_dir) && !pre_existing_torrents.contains(&p) {
                    should_delete = true;
                }
            }
            if !should_delete {
                if let Some(ref_slice) = ref_info_slice {
                    if std::fs::metadata(&p).map(|m| m.len() <= 16 * 1024 * 1024).unwrap_or(false) {
                        if let Ok(cand_bytes) = std::fs::read(&p) {
                            if extract_bencode_info_slice(&cand_bytes) == Some(ref_slice) {
                                should_delete = true;
                            }
                        }
                    }
                }
            }

            if should_delete {
                let _ = std::fs::remove_file(&p);
            }
        }
    }
}

pub async fn start_torrent_download_cmd(
    app: AppHandle,
    state: Arc<AppState>,
    params: StartTorrentParams,
) -> Value {
    let aria_bin = resolve_bundled_binary(&app, "aria2c");
    if aria_bin == Path::new("aria2c") {
        let mut chk = std::process::Command::new(&aria_bin);
        chk.arg("--version")
            .stdout(Stdio::null())
            .stderr(Stdio::null());
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            chk.creation_flags(0x08000000);
        }
        if chk.status().map(|s| !s.success()).unwrap_or(true) {
            return json!({
                "ok": false,
                "engine": "fallback",
                "error": "aria2c binary not available"
            });
        }
    }

    let task_save_dir = PathBuf::from(&params.save_dir);
    let parent_dir = params
        .parent_dir
        .as_deref()
        .filter(|s| !s.trim().is_empty())
        .map(PathBuf::from)
        .unwrap_or_else(|| {
            task_save_dir
                .parent()
                .map(|p| p.to_path_buf())
                .unwrap_or_else(|| task_save_dir.clone())
        });

    let app_data = app.path().app_data_dir().unwrap_or_else(|_| std::env::temp_dir());
    let meta_cache_dir = app_data.join("torrent-meta");
    let _ = std::fs::create_dir_all(&meta_cache_dir);

    let info_hash_hex = extract_magnet_info_hash_hex(&params.source_uri);
    let cached_meta_file = info_hash_hex
        .as_ref()
        .map(|h| meta_cache_dir.join(format!("{}.torrent", h)));
    let dir_torrent_file = info_hash_hex
        .as_ref()
        .map(|h| task_save_dir.join(format!("{}.torrent", h)));
    let parent_torrent_file = info_hash_hex
        .as_ref()
        .map(|h| parent_dir.join(format!("{}.torrent", h)));

    let mut input_arg = params.source_uri.clone();
    let mut torrent_bytes_opt: Option<Vec<u8>> = None;

    if let Some(ref b64) = params.torrent_base64 {
        if let Ok(bytes) = base64::engine::general_purpose::STANDARD.decode(b64) {
            if let Some(ref cm) = cached_meta_file {
                let _ = std::fs::write(cm, &bytes);
                input_arg = cm.to_string_lossy().to_string();
            } else {
                let safe_id: String = params
                    .task_id
                    .chars()
                    .map(|c| {
                        if c.is_ascii_alphanumeric() || c == '_' || c == '-' {
                            c
                        } else {
                            '_'
                        }
                    })
                    .collect();
                let tmp_t = meta_cache_dir.join(format!("{}.torrent", safe_id));
                let _ = std::fs::write(&tmp_t, &bytes);
                input_arg = tmp_t.to_string_lossy().to_string();
            }
            torrent_bytes_opt = Some(bytes);
        }
    } else if let Some(ref cm) = cached_meta_file {
        if cm.exists() && std::fs::metadata(cm).map(|m| m.len() > 0).unwrap_or(false) {
            if let Ok(bytes) = std::fs::read(cm) {
                torrent_bytes_opt = Some(bytes);
            }
            input_arg = cm.to_string_lossy().to_string();
        } else if let Some(dt) = dir_torrent_file.as_ref().or(parent_torrent_file.as_ref()) {
            if dt.exists() && std::fs::metadata(dt).map(|m| m.len() > 0).unwrap_or(false) {
                let _ = std::fs::copy(dt, cm);
                if let Ok(bytes) = std::fs::read(cm) {
                    torrent_bytes_opt = Some(bytes);
                }
                input_arg = cm.to_string_lossy().to_string();
            }
        }
    }

    let layout = torrent_bytes_opt.as_deref().and_then(parse_torrent_layout);
    let custom_name_edited = match (
        params.torrent_name.as_deref(),
        extract_magnet_dn(&params.source_uri),
    ) {
        (Some(tn), Some(dn)) => !tn.trim().is_empty() && tn.trim() != dn.trim(),
        (Some(tn), None) => !tn.trim().is_empty(),
        _ => false,
    };
    let has_selected_files = params
        .selected_file_indexes
        .as_ref()
        .map(|v| !v.is_empty())
        .unwrap_or(false);

    // Always keep torrent files inside the torrent's own folder (`task_save_dir`, e.g. .../Other/GTA)
    // whenever we have the .torrent metadata, a custom name, or selective file choices.
    let resolved_dir = if layout.is_some() || custom_name_edited || has_selected_files {
        task_save_dir.clone()
    } else {
        parent_dir.clone()
    };
    let _ = std::fs::create_dir_all(&resolved_dir);

    let mut args = vec![
        "--seed-time=0".into(),
        "--summary-interval=1".into(),
        "--follow-torrent=true".into(),
        "--bt-save-metadata=true".into(),
        "--continue=true".into(),
        "--file-allocation=none".into(),
        "--enable-dht=true".into(),
        "--bt-enable-lpd=true".into(),
        "--enable-peer-exchange=true".into(),
        "--bt-max-peers=120".into(),
        "--bt-request-peer-speed-limit=20M".into(),
        "--max-connection-per-server=16".into(),
        "--split=16".into(),
        "--min-split-size=1M".into(),
        "--disk-cache=64M".into(),
        "--bt-tracker-connect-timeout=10".into(),
        "--bt-tracker-timeout=10".into(),
        "--dir".into(),
        resolved_dir.to_string_lossy().to_string(),
    ];

    if let Some((_, true, ref rel_files)) = layout {
        for (idx0, rel_path) in rel_files.iter().enumerate() {
            args.push(format!("--index-out={}={}", idx0 + 1, rel_path));
        }
    }

    if let Some(ref idxs) = params.selected_file_indexes {
        let joined = idxs
            .iter()
            .filter(|&&i| i > 0)
            .map(|i| i.to_string())
            .collect::<Vec<_>>()
            .join(",");
        if !joined.is_empty() {
            args.push(format!("--select-file={}", joined));
            args.push("--bt-remove-unselected-file=true".into());
        }
    }

    let task_cap = params.bandwidth_limit_kbps.unwrap_or(0);
    let global_cap = state.global_bandwidth_limit_kbps.load(Ordering::Relaxed);
    let effective_cap = match (task_cap > 0, global_cap > 0) {
        (true, true) => task_cap.min(global_cap),
        _ => task_cap.max(global_cap),
    };
    if effective_cap > 0 {
        args.push("--max-download-limit".into());
        args.push(format!("{}K", effective_cap));
    }
    if let Ok(cfg) = state.proxy_config.lock() {
        if let Some(proxy_url) = get_proxy_url(&cfg) {
            args.push("--all-proxy".into());
            args.push(proxy_url);
        }
    }
    args.push(input_arg);

    let mut cmd = Command::new(&aria_bin);
    cmd.args(&args)
        .stdout(Stdio::piped())
        .stderr(Stdio::null());
    hide_tokio_cmd_window(&mut cmd);

    let mut child = match cmd.spawn() {
        Ok(c) => c,
        Err(e) => {
            return json!({
                "ok": false,
                "engine": "fallback",
                "error": e.to_string()
            })
        }
    };

    let (stop_tx, mut stop_rx) = watch::channel(false);
    let pid = child.id().unwrap_or(0);
    let t_ctrl = Arc::new(TorrentCtrl {
        child_pid: AtomicU32::new(pid),
        stop_tx,
    });

    if let Ok(mut g) = state.torrent_processes.lock() {
        g.insert(params.task_id.clone(), t_ctrl);
    }

    let pre_existing_torrents =
        snapshot_existing_torrent_files(&[&resolved_dir, &task_save_dir, &parent_dir]);

    let stdout = child.stdout.take();
    let app_c = app.clone();
    let state_c = state.clone();
    let tid = params.task_id.clone();
    let resolved_dir_c = resolved_dir.clone();
    let task_save_dir_c = task_save_dir.clone();
    let parent_dir_c = parent_dir.clone();
    let meta_cache_dir_c = meta_cache_dir.clone();
    let dir_torrent_file_c = dir_torrent_file.clone();
    let parent_torrent_file_c = parent_torrent_file.clone();
    let cached_meta_file_c = cached_meta_file.clone();
    let torrent_bytes_c = torrent_bytes_opt.clone();
    let info_hash_c = info_hash_hex.clone();
    let source_uri_c = params.source_uri.clone();

    tokio::spawn(async move {
        let out_task = tokio::spawn({
            let app_o = app_c.clone();
            let tid_o = tid.clone();
            let dt_o = dir_torrent_file.clone();
            let cm_o = cached_meta_file.clone();
            async move {
                let Some(out) = stdout else { return };
                let mut lines = BufReader::new(out).lines();
                let re_dl = Regex::new(
                    r"(?i)([\d.]+)(B|KiB|MiB|GiB)/([\d.]+)(B|KiB|MiB|GiB)",
                )
                .ok();
                let re_spd = Regex::new(r"(?i)DL:([\d.]+)(B|KiB|MiB|GiB)").ok();
                let re_cn = Regex::new(r"(?i)CN:(\d+)").ok();

                while let Ok(Some(line)) = lines.next_line().await {
                    copy_torrent_meta_if_ready(dt_o.as_ref(), cm_o.as_ref());
                    if let Some(c) = re_dl.as_ref().and_then(|r| r.captures(&line)) {
                        let dl_v = c.get(1).and_then(|m| m.as_str().parse::<f64>().ok()).unwrap_or(0.0);
                        let dl_u = c.get(2).map(|m| m.as_str()).unwrap_or("B");
                        let tot_v = c.get(3).and_then(|m| m.as_str().parse::<f64>().ok()).unwrap_or(0.0);
                        let tot_u = c.get(4).map(|m| m.as_str()).unwrap_or("B");
                        let dl_bytes = (dl_v * parse_unit_mult(dl_u)).round() as u64;
                        let tot_bytes = (tot_v * parse_unit_mult(tot_u)).round() as u64;

                        let speed_bps = re_spd
                            .as_ref()
                            .and_then(|r| r.captures(&line))
                            .map(|sc| {
                                let sv = sc.get(1).and_then(|m| m.as_str().parse::<f64>().ok()).unwrap_or(0.0);
                                let su = sc.get(2).map(|m| m.as_str()).unwrap_or("B");
                                (sv * parse_unit_mult(su)).round() as u64
                            })
                            .unwrap_or(0);
                        let peers = re_cn
                            .as_ref()
                            .and_then(|r| r.captures(&line))
                            .and_then(|cc| cc.get(1))
                            .and_then(|m| m.as_str().parse::<u64>().ok())
                            .unwrap_or(0);

                        let _ = app_o.emit(
                            "torrent:progress",
                            json!({
                                "taskId": tid_o,
                                "downloadedBytes": dl_bytes,
                                "totalBytes": tot_bytes,
                                "speedBps": speed_bps,
                                "peersCount": peers,
                            }),
                        );
                    }
                }
            }
        });

        let code_res = tokio::select! {
            st = child.wait() => Some(st),
            _ = stop_rx.changed() => {
                if let Some(p) = child.id() {
                    kill_process_tree(p);
                }
                let _ = child.kill().await;
                None
            }
        };
        let _ = out_task.await;
        copy_torrent_meta_if_ready(dir_torrent_file_c.as_ref(), cached_meta_file_c.as_ref());
        if let Ok(mut g) = state_c.torrent_processes.lock() {
            g.remove(&tid);
        }

        if let Some(st) = code_res {
            let code = st.map(|s| s.code().unwrap_or(-1)).unwrap_or(-1);
            if code == 0 {
                cleanup_completed_torrent_files(
                    &resolved_dir_c,
                    &task_save_dir_c,
                    &parent_dir_c,
                    &meta_cache_dir_c,
                    dir_torrent_file_c.as_ref(),
                    parent_torrent_file_c.as_ref(),
                    cached_meta_file_c.as_ref(),
                    torrent_bytes_c.as_deref(),
                    info_hash_c.as_deref(),
                    &source_uri_c,
                    &pre_existing_torrents,
                );
            }
            let _ = app_c.emit(
                "torrent:progress",
                json!({
                    "taskId": tid,
                    "done": code == 0,
                    "error": if code == 0 { Value::Null } else { json!(format!("aria2c exited with code {}", code)) },
                }),
            );
        }
    });

    json!({ "ok": true, "engine": "aria2c" })
}

pub fn stop_torrent_download_cmd(state: &Arc<AppState>, task_id: &str) -> bool {
    let ctrl_opt = state
        .torrent_processes
        .lock()
        .ok()
        .and_then(|mut g| g.remove(task_id));
    if let Some(ctrl) = ctrl_opt {
        let _ = ctrl.stop_tx.send(true);
        let pid = ctrl.child_pid.load(Ordering::Relaxed);
        if pid != 0 {
            kill_process_tree(pid);
        }
        return true;
    }
    false
}

pub async fn torrent_fetch_metadata_cmd(
    app: AppHandle,
    state: Arc<AppState>,
    source_uri: String,
) -> Value {
    let trimmed = source_uri.trim().to_string();
    if trimmed.is_empty() {
        return json!({ "ok": false, "error": "Empty torrent URI" });
    }

    // 1. Direct HTTP/HTTPS .torrent URL download
    if trimmed.starts_with("http://") || trimmed.starts_with("https://") {
        let proxy_cfg = state
            .proxy_config
            .lock()
            .map(|g| g.clone())
            .unwrap_or_default();
        let headers = build_headers(None, None, None);
        let mut current = trimmed.clone();
        for hop in 0..=5 {
            let Ok((parsed, addr)) = resolve_safe_target(&current, None).await else {
                return json!({ "ok": false, "error": "Invalid torrent URL" });
            };
            let host = parsed.host_str().unwrap_or("");
            let Ok(client) = build_http_client(&proxy_cfg, None, Some((host, addr))) else {
                return json!({ "ok": false, "error": "Failed to create HTTP client" });
            };
            let Ok(Ok(resp)) = tokio::time::timeout(
                Duration::from_secs(15),
                client.request(Method::GET, parsed.clone()).headers(headers.clone()).send(),
            )
            .await
            else {
                return json!({ "ok": false, "error": "Failed to fetch .torrent file" });
            };
            let status = resp.status().as_u16();
            if is_redirect_status(status) && hop < 5 {
                if let Some(loc) = resp.headers().get(LOCATION).and_then(|v| v.to_str().ok()) {
                    if let Ok(next) = parsed.join(loc) {
                        current = next.to_string();
                        continue;
                    }
                }
            }
            if !(200..300).contains(&status) {
                return json!({ "ok": false, "error": format!("HTTP {}", status) });
            }
            if let Ok(bytes) = resp.bytes().await {
                if bytes.len() <= 16 * 1024 * 1024 && bytes.starts_with(b"d") {
                    let b64 = base64::engine::general_purpose::STANDARD.encode(&bytes);
                    return json!({ "ok": true, "torrentBase64": b64 });
                }
            }
            return json!({ "ok": false, "error": "Invalid .torrent response payload" });
        }
        return json!({ "ok": false, "error": "Too many redirects" });
    }

    // 2. Magnet URI metadata fetch via aria2c (with local torrent-meta disk cache)
    let Some(info_hash_hex) = extract_magnet_info_hash_hex(&trimmed) else {
        return json!({ "ok": false, "error": "Invalid magnet infoHash" });
    };

    let app_data = app.path().app_data_dir().unwrap_or_else(|_| std::env::temp_dir());
    let meta_cache_dir = app_data.join("torrent-meta");
    let _ = std::fs::create_dir_all(&meta_cache_dir);
    let cached_meta_file = meta_cache_dir.join(format!("{}.torrent", info_hash_hex));

    if cached_meta_file.exists() {
        if let Ok(bytes) = std::fs::read(&cached_meta_file) {
            if bytes.starts_with(b"d") {
                return json!({
                    "ok": true,
                    "infoHash": info_hash_hex,
                    "torrentBase64": base64::engine::general_purpose::STANDARD.encode(&bytes),
                });
            }
        }
    }

    let aria_bin = resolve_bundled_binary(&app, "aria2c");
    if aria_bin == Path::new("aria2c") {
        let mut chk = std::process::Command::new(&aria_bin);
        chk.arg("--version").stdout(Stdio::null()).stderr(Stdio::null());
        #[cfg(windows)]
        {
            use std::os::windows::process::CommandExt;
            chk.creation_flags(0x08000000);
        }
        if chk.status().map(|s| !s.success()).unwrap_or(true) {
            return json!({ "ok": false, "error": "aria2c binary not available" });
        }
    }

    let mut args = vec![
        "--bt-metadata-only=true".into(),
        "--bt-save-metadata=true".into(),
        "--bt-stop-timeout=22".into(),
        "--enable-dht=true".into(),
        "--bt-enable-lpd=true".into(),
        "--seed-time=0".into(),
        "--dir".into(),
        meta_cache_dir.to_string_lossy().to_string(),
    ];
    if let Ok(cfg) = state.proxy_config.lock() {
        if let Some(proxy_url) = get_proxy_url(&cfg) {
            args.push("--all-proxy".into());
            args.push(proxy_url);
        }
    }
    args.push(trimmed);

    let mut cmd = Command::new(&aria_bin);
    cmd.args(&args)
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .kill_on_drop(true);
    hide_tokio_cmd_window(&mut cmd);

    let _ = tokio::time::timeout(Duration::from_secs(26), cmd.output()).await;

    if cached_meta_file.exists() {
        if let Ok(bytes) = std::fs::read(&cached_meta_file) {
            if bytes.starts_with(b"d") {
                return json!({
                    "ok": true,
                    "infoHash": info_hash_hex,
                    "torrentBase64": base64::engine::general_purpose::STANDARD.encode(&bytes),
                });
            }
        }
    }

    json!({
        "ok": false,
        "error": "Could not retrieve torrent file tree from peers/DHT yet"
    })
}
```

### `src-tauri/src/lib.rs`

```rust
mod downloader;
mod state;

use axum::{
    body::Body,
    extract::{
        ws::{Message, WebSocket, WebSocketUpgrade},
        Query, State,
    },
    http::{header, HeaderMap, HeaderValue, Method, Request, StatusCode},
    middleware::{self, Next},
    response::{IntoResponse, Response},
    routing::{get, post},
    Json, Router,
};
use serde::Deserialize;
use serde_json::{json, Value};
use std::collections::HashMap;
use std::path::PathBuf;
use std::process::Stdio;
use std::sync::atomic::Ordering;
use std::sync::Arc;
use tauri::{
    menu::{MenuBuilder, MenuItemBuilder, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, LogicalPosition, LogicalSize, Manager, State as TauriState, WebviewUrl,
    WebviewWindow, WebviewWindowBuilder, WindowEvent,
};
use tauri_plugin_notification::NotificationExt;
use tokio::process::Command;

use crate::downloader::{
    cancel_native_download_cmd, pause_native_download_cmd, probe_url_internal, run_ytdlp_extract,
    start_native_download_cmd, start_torrent_download_cmd, stop_torrent_download_cmd,
    torrent_fetch_metadata_cmd, unique_non_colliding_path, update_download_params_cmd,
    StartNativeDownloadParams, StartTorrentParams, UpdateDownloadParams,
};
use crate::state::{
    dispatch_incoming_download, get_active_network_interfaces, hide_tokio_cmd_window,
    present_main_window, resolve_bundled_binary, resolve_extension_folder, AppState, ProxyConfig,
    ALL_SCHEMAS,
};

#[derive(Clone)]
struct BridgeCtx {
    app: AppHandle,
    state: Arc<AppState>,
}

fn add_cors_headers(headers: &mut HeaderMap) {
    headers.insert(
        header::ACCESS_CONTROL_ALLOW_ORIGIN,
        HeaderValue::from_static("*"),
    );
    headers.insert(
        header::ACCESS_CONTROL_ALLOW_METHODS,
        HeaderValue::from_static("GET, POST, OPTIONS"),
    );
    headers.insert(
        header::ACCESS_CONTROL_ALLOW_HEADERS,
        HeaderValue::from_static("Content-Type"),
    );
}

/// Who may talk to the local bridge (127.0.0.1:10007):
/// the browser extension, the app's own UI and non-browser local clients (no Origin header).
/// Normal web pages (https://evil.example) are rejected, so a website you visit cannot
/// start downloads or probe the app. The Host check also stops DNS-rebinding tricks.
fn bridge_origin_allowed(origin: &str) -> bool {
    let o = origin.trim().to_ascii_lowercase();
    o.starts_with("chrome-extension://")
        || o.starts_with("moz-extension://")
        || o.starts_with("safari-web-extension://")
        || o == "tauri://localhost"
        || o == "http://tauri.localhost"
        || o == "https://tauri.localhost"
        || o.starts_with("http://localhost:")
        || o.starts_with("http://127.0.0.1:")
}

fn bridge_host_allowed(host: &str) -> bool {
    let h = host.trim().to_ascii_lowercase();
    h == "127.0.0.1:10007" || h == "localhost:10007" || h == "127.0.0.1" || h == "localhost"
}

async fn bridge_guard_middleware(req: Request<Body>, next: Next) -> Response {
    let origin_ok = match req.headers().get(header::ORIGIN) {
        None => true,
        Some(v) => v.to_str().map(bridge_origin_allowed).unwrap_or(false),
    };
    let host_ok = match req.headers().get(header::HOST) {
        None => true,
        Some(v) => v.to_str().map(bridge_host_allowed).unwrap_or(false),
    };
    if !(origin_ok && host_ok) {
        return (StatusCode::FORBIDDEN, "FluxGet bridge: forbidden").into_response();
    }
    next.run(req).await
}

async fn cors_middleware(req: Request<Body>, next: Next) -> Response {
    if req.method() == Method::OPTIONS {
        let mut resp = StatusCode::NO_CONTENT.into_response();
        add_cors_headers(resp.headers_mut());
        return resp;
    }
    let mut resp = next.run(req).await;
    add_cors_headers(resp.headers_mut());
    resp
}

async fn bridge_status(State(ctx): State<BridgeCtx>) -> Json<Value> {
    let b = ctx
        .state
        .bridge_state
        .lock()
        .map(|g| g.clone())
        .unwrap_or_default();
    Json(json!({
        "ok": true,
        "connected": true,
        "interceptionPaused": b.interception_paused,
        "excludedDomains": b.excluded_domains,
        "excludedExtensions": b.excluded_extensions,
        "minSizeKb": b.min_size_kb,
    }))
}

#[derive(Deserialize)]
struct ExtractQuery {
    url: Option<String>,
}

async fn bridge_extract(
    State(ctx): State<BridgeCtx>,
    Query(q): Query<ExtractQuery>,
) -> Json<Value> {
    let target = q.url.unwrap_or_default();
    // Run in a detached task: if the browser gives up waiting, yt-dlp still finishes
    // and the result is cached for the next request.
    let app = ctx.app.clone();
    let state = ctx.state.clone();
    let task = tauri::async_runtime::spawn(async move {
        run_ytdlp_extract(&app, &state, &target).await
    });
    match task.await {
        Ok(Ok(mut info)) => {
            if let Some(obj) = info.as_object_mut() {
                obj.insert("ok".into(), json!(true));
            }
            Json(info)
        }
        Ok(Err(err)) => Json(json!({ "ok": false, "error": err })),
        Err(e) => Json(json!({ "ok": false, "error": e.to_string() })),
    }
}

/// Fire-and-forget: start extracting a video page in the background so the
/// formats are already cached when the user clicks the download bar.
async fn bridge_prefetch(
    State(ctx): State<BridgeCtx>,
    Query(q): Query<ExtractQuery>,
) -> Json<Value> {
    let target = q.url.unwrap_or_default();
    if target.is_empty() {
        return Json(json!({ "ok": false }));
    }
    let app = ctx.app.clone();
    let state = ctx.state.clone();
    tauri::async_runtime::spawn(async move {
        let _ = run_ytdlp_extract(&app, &state, &target).await;
    });
    Json(json!({ "ok": true }))
}

async fn bridge_post_download(
    State(ctx): State<BridgeCtx>,
    Json(payload): Json<Value>,
) -> (StatusCode, Json<Value>) {
    dispatch_incoming_download(&ctx.app, &ctx.state, payload);
    (StatusCode::OK, Json(json!({ "ok": true })))
}

async fn bridge_ws_download(
    ws: WebSocketUpgrade,
    State(ctx): State<BridgeCtx>,
) -> Response {
    ws.on_upgrade(move |socket| handle_ws_socket(socket, ctx))
}

async fn handle_ws_socket(mut socket: WebSocket, ctx: BridgeCtx) {
    while let Some(Ok(msg)) = socket.recv().await {
        if let Message::Text(txt) = msg {
            if let Ok(payload) = serde_json::from_str::<Value>(&txt) {
                dispatch_incoming_download(&ctx.app, &ctx.state, payload);
            }
        }
    }
}

fn spawn_local_bridge(app: AppHandle, state: Arc<AppState>) {
    tauri::async_runtime::spawn(async move {
        let ctx = BridgeCtx {
            app: app.clone(),
            state: state.clone(),
        };
        let router = Router::new()
            .route("/status", get(bridge_status))
            .route("/extract", get(bridge_extract))
            .route("/prefetch", get(bridge_prefetch))
            .route("/download", post(bridge_post_download).get(bridge_ws_download))
            .layer(middleware::from_fn(cors_middleware))
            .layer(middleware::from_fn(bridge_guard_middleware))
            .with_state(ctx);

        match tokio::net::TcpListener::bind("127.0.0.1:10007").await {
            Ok(listener) => {
                state
                    .local_port_10007_active
                    .store(true, Ordering::Relaxed);
                let _ = app.emit("bridge:status", json!({ "localPort10007Active": true }));
                let _ = axum::serve(listener, router).await;
                state
                    .local_port_10007_active
                    .store(false, Ordering::Relaxed);
            }
            Err(_) => {
                state
                    .local_port_10007_active
                    .store(false, Ordering::Relaxed);
                let _ = app.emit("bridge:status", json!({ "localPort10007Active": false }));
            }
        }
    });
}

// ---------- Realm / Local JSON Store Commands ----------

#[tauri::command]
fn realm_query_all(state: TauriState<'_, Arc<AppState>>, schema_name: String) -> Vec<Value> {
    state
        .store_data
        .lock()
        .ok()
        .and_then(|g| g.get(&schema_name).cloned())
        .unwrap_or_default()
}

#[tauri::command]
fn realm_upsert(
    state: TauriState<'_, Arc<AppState>>,
    schema_name: String,
    doc: Value,
) -> Value {
    if let Ok(mut g) = state.store_data.lock() {
        let doc_id = doc.get("_id").and_then(|v| v.as_str()).map(|s| s.to_string());
        let list = g.entry(schema_name).or_insert_with(Vec::new);
        if let Some(id) = doc_id {
            if let Some(pos) = list
                .iter()
                .position(|x| x.get("_id").and_then(|v| v.as_str()) == Some(id.as_str()))
            {
                list[pos] = doc.clone();
            } else {
                list.push(doc.clone());
            }
        } else {
            list.push(doc.clone());
        }
    }
    state.inner().flush_store_async();
    doc
}

#[tauri::command]
fn realm_remove(state: TauriState<'_, Arc<AppState>>, schema_name: String, id: String) -> bool {
    if let Ok(mut g) = state.store_data.lock() {
        if let Some(list) = g.get_mut(&schema_name) {
            list.retain(|x| x.get("_id").and_then(|v| v.as_str()) != Some(id.as_str()));
        }
    }
    state.inner().flush_store_async();
    true
}

#[tauri::command]
fn realm_clear(state: TauriState<'_, Arc<AppState>>, schema_name: String) -> bool {
    if let Ok(mut g) = state.store_data.lock() {
        g.insert(schema_name, Vec::new());
    }
    state.inner().flush_store_async();
    true
}

#[tauri::command]
fn realm_export(state: TauriState<'_, Arc<AppState>>) -> HashMap<String, Vec<Value>> {
    state
        .store_data
        .lock()
        .map(|g| g.clone())
        .unwrap_or_else(|_| {
            ALL_SCHEMAS
                .iter()
                .map(|s| ((*s).to_string(), Vec::new()))
                .collect()
        })
}

// ---------- App, Bridge, Window & Tray Commands ----------

#[tauri::command]
fn bridge_get_status(state: TauriState<'_, Arc<AppState>>) -> Value {
    json!({
        "localPort10007Active": state.local_port_10007_active.load(Ordering::Relaxed)
    })
}

#[tauri::command]
fn bridge_consume_pending(state: TauriState<'_, Arc<AppState>>) -> Vec<Value> {
    state
        .pending_incoming
        .lock()
        .map(|mut g| std::mem::take(&mut *g))
        .unwrap_or_default()
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct SyncBridgeStatePayload {
    interception_paused: Option<bool>,
    excluded_domains: Option<Vec<String>>,
    excluded_extensions: Option<Vec<String>>,
    min_size_kb: Option<u64>,
}

#[tauri::command]
fn bridge_sync_state(
    state: TauriState<'_, Arc<AppState>>,
    payload: SyncBridgeStatePayload,
) -> bool {
    if let Ok(mut g) = state.bridge_state.lock() {
        if let Some(v) = payload.interception_paused {
            g.interception_paused = v;
        }
        if let Some(v) = payload.excluded_domains {
            g.excluded_domains = v;
        }
        if let Some(v) = payload.excluded_extensions {
            g.excluded_extensions = v;
        }
        if let Some(v) = payload.min_size_kb {
            g.min_size_kb = v;
        }
    }
    true
}

#[tauri::command]
fn app_get_default_paths(app: AppHandle) -> Value {
    let dl = app
        .path()
        .download_dir()
        .unwrap_or_else(|_| PathBuf::from("."))
        .join("FluxGet");
    let temp = app
        .path()
        .app_data_dir()
        .unwrap_or_else(|_| std::env::temp_dir())
        .join("temp");
    let ext = resolve_extension_folder(&app);
    json!({
        "downloadDir": dl.to_string_lossy(),
        "tempDir": temp.to_string_lossy(),
        "extensionDir": ext.to_string_lossy(),
    })
}

#[tauri::command]
fn app_get_version(app: AppHandle) -> String {
    app.package_info().version.to_string()
}

#[tauri::command]
fn app_present_window(app: AppHandle) -> bool {
    present_main_window(&app);
    true
}

#[tauri::command]
fn app_quit(app: AppHandle, state: TauriState<'_, Arc<AppState>>) -> bool {
    state.is_quitting.store(true, Ordering::Relaxed);
    state.flush_store_sync();
    app.exit(0);
    true
}

#[tauri::command]
fn app_open_extension_folder(app: AppHandle) -> bool {
    let dir = resolve_extension_folder(&app);
    if dir.exists() {
        open_path_os(&dir.to_string_lossy())
    } else {
        false
    }
}

#[cfg(target_os = "windows")]
fn hidden_reg_output(args: &[&str]) -> Option<std::process::Output> {
    use std::os::windows::process::CommandExt;
    std::process::Command::new("reg.exe")
        .args(args)
        .creation_flags(0x0800_0000)
        .output()
        .ok()
}

#[cfg(target_os = "windows")]
fn query_reg_value(key: &str, value_name: Option<&str>) -> Option<String> {
    let out = match value_name {
        Some(v) => hidden_reg_output(&["query", key, "/v", v])?,
        None => hidden_reg_output(&["query", key, "/ve"])?,
    };
    if !out.status.success() {
        return None;
    }
    let text = String::from_utf8_lossy(&out.stdout);
    for line in text.lines() {
        let trimmed = line.trim();
        if let Some(pos) = trimmed.find("REG_SZ") {
            let val = trimmed[pos + "REG_SZ".len()..].trim();
            if !val.is_empty() {
                return Some(val.to_string());
            }
        }
    }
    None
}

fn check_magnet_handler_internal() -> Value {
    #[cfg(target_os = "windows")]
    {
        if let Some(prog_id) = query_reg_value(
            r"HKCU\Software\Microsoft\Windows\Shell\Associations\UrlAssociations\magnet\UserChoice",
            Some("ProgId"),
        ) {
            let is_flux = prog_id.to_ascii_lowercase().contains("fluxget");
            return json!({
                "isDefault": is_flux,
                "currentHandler": if is_flux { "FluxGet".to_string() } else { prog_id },
                "hasUserChoiceLock": !is_flux,
            });
        }

        if let Some(cmd) = query_reg_value(r"HKCU\Software\Classes\magnet\shell\open\command", None) {
            let is_flux = cmd.to_ascii_lowercase().contains("fluxget");
            return json!({
                "isDefault": is_flux,
                "currentHandler": if is_flux { "FluxGet".to_string() } else { cmd },
                "hasUserChoiceLock": false,
            });
        }

        if let Some(cmd) = query_reg_value(r"HKCR\magnet\shell\open\command", None) {
            let is_flux = cmd.to_ascii_lowercase().contains("fluxget");
            return json!({
                "isDefault": is_flux,
                "currentHandler": if is_flux { "FluxGet".to_string() } else { cmd },
                "hasUserChoiceLock": false,
            });
        }

        return json!({
            "isDefault": false,
            "currentHandler": "",
            "hasUserChoiceLock": false,
        });
    }
    #[cfg(not(target_os = "windows"))]
    {
        json!({
            "isDefault": false,
            "currentHandler": "",
            "hasUserChoiceLock": false,
        })
    }
}

fn register_fluxget_protocol_keys(set_direct_classes: bool, clear_user_choice: bool) {
    #[cfg(target_os = "windows")]
    {
        let Ok(exe_path) = std::env::current_exe() else {
            return;
        };
        let exe_str = exe_path.to_string_lossy().to_string();
        let icon_val = format!("\"{}\",0", exe_str);
        let cmd_val = format!("\"{}\" \"%1\"", exe_str);

        let entries: Vec<(&str, Option<&str>, &str)> = vec![
            (r"HKCU\Software\Classes\FluxGet.Magnet", None, "URL:Magnet Protocol"),
            (r"HKCU\Software\Classes\FluxGet.Magnet", Some("URL Protocol"), ""),
            (r"HKCU\Software\Classes\FluxGet.Magnet\DefaultIcon", None, &icon_val),
            (r"HKCU\Software\Classes\FluxGet.Magnet\shell\open\command", None, &cmd_val),
            (r"HKCU\Software\Classes\FluxGet.Torrent", None, "BitTorrent Metadata File"),
            (r"HKCU\Software\Classes\FluxGet.Torrent\DefaultIcon", None, &icon_val),
            (r"HKCU\Software\Classes\FluxGet.Torrent\shell\open\command", None, &cmd_val),
            (r"HKCU\Software\FluxGet\Capabilities", Some("ApplicationName"), "FluxGet"),
            (
                r"HKCU\Software\FluxGet\Capabilities",
                Some("ApplicationDescription"),
                "FluxGet Smart Download Manager",
            ),
            (
                r"HKCU\Software\FluxGet\Capabilities\URLAssociations",
                Some("magnet"),
                "FluxGet.Magnet",
            ),
            (
                r"HKCU\Software\FluxGet\Capabilities\FileAssociations",
                Some(".torrent"),
                "FluxGet.Torrent",
            ),
            (
                r"HKCU\Software\RegisteredApplications",
                Some("FluxGet"),
                r"Software\FluxGet\Capabilities",
            ),
        ];

        for (key, val_name, data) in entries {
            match val_name {
                Some(vn) => {
                    let _ = hidden_reg_output(&["add", key, "/v", vn, "/t", "REG_SZ", "/d", data, "/f"]);
                }
                None => {
                    let _ = hidden_reg_output(&["add", key, "/ve", "/t", "REG_SZ", "/d", data, "/f"]);
                }
            }
        }

        if set_direct_classes {
            let direct_entries: Vec<(&str, Option<&str>, &str)> = vec![
                (r"HKCU\Software\Classes\magnet", None, "URL:Magnet Protocol"),
                (r"HKCU\Software\Classes\magnet", Some("URL Protocol"), ""),
                (r"HKCU\Software\Classes\magnet\DefaultIcon", None, &icon_val),
                (r"HKCU\Software\Classes\magnet\shell\open\command", None, &cmd_val),
                (r"HKCU\Software\Classes\.torrent", None, "FluxGet.Torrent"),
            ];
            for (key, val_name, data) in direct_entries {
                match val_name {
                    Some(vn) => {
                        let _ = hidden_reg_output(&["add", key, "/v", vn, "/t", "REG_SZ", "/d", data, "/f"]);
                    }
                    None => {
                        let _ = hidden_reg_output(&["add", key, "/ve", "/t", "REG_SZ", "/d", data, "/f"]);
                    }
                }
            }
        }

        if clear_user_choice {
            if let Some(prog_id) = query_reg_value(
                r"HKCU\Software\Microsoft\Windows\Shell\Associations\UrlAssociations\magnet\UserChoice",
                Some("ProgId"),
            ) {
                if !prog_id.to_ascii_lowercase().contains("fluxget") {
                    let _ = hidden_reg_output(&[
                        "delete",
                        r"HKCU\Software\Microsoft\Windows\Shell\Associations\UrlAssociations\magnet\UserChoice",
                        "/f",
                    ]);
                }
            }
        }
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (set_direct_classes, clear_user_choice);
    }
}

#[tauri::command]
fn app_check_magnet_handler() -> Value {
    check_magnet_handler_internal()
}

#[tauri::command]
fn app_register_magnet_handler() -> Value {
    register_fluxget_protocol_keys(true, true);
    let status = check_magnet_handler_internal();
    let is_def = status.get("isDefault").and_then(|v| v.as_bool()).unwrap_or(false);
    let current = status
        .get("currentHandler")
        .and_then(|v| v.as_str())
        .unwrap_or("")
        .to_string();
    let locked = status
        .get("hasUserChoiceLock")
        .and_then(|v| v.as_bool())
        .unwrap_or(false);
    json!({
        "ok": true,
        "isDefault": is_def,
        "currentHandler": current,
        "hasUserChoiceLock": locked,
        "needsWindowsDefaultPick": locked && !is_def,
    })
}

#[tauri::command]
fn app_open_default_apps() -> bool {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        return std::process::Command::new("cmd.exe")
            .args(["/C", "start", "", "ms-settings:defaultapps"])
            .creation_flags(0x0800_0000)
            .spawn()
            .is_ok();
    }
    #[cfg(not(target_os = "windows"))]
    {
        false
    }
}

fn handle_cli_launch_args(
    app: &AppHandle,
    state: &Arc<AppState>,
    args: &[String],
    queue_only: bool,
) -> bool {
    use base64::Engine;
    let mut handled = false;
    for raw in args {
        let trimmed = raw.trim().trim_matches('"');
        if trimmed.is_empty() || trimmed.starts_with('-') {
            continue;
        }
        let lower = trimmed.to_ascii_lowercase();
        let payload_opt = if lower.starts_with("magnet:") {
            Some(json!({
                "url": trimmed,
                "isTorrent": true,
                "source": "magnet-protocol",
            }))
        } else if lower.ends_with(".torrent") {
            let p = std::path::Path::new(trimmed);
            if p.is_file() && std::fs::metadata(p).map(|m| m.len() <= 16 * 1024 * 1024).unwrap_or(false) {
                if let Ok(bytes) = std::fs::read(p) {
                    let b64 = base64::engine::general_purpose::STANDARD.encode(&bytes);
                    let fname = p
                        .file_name()
                        .and_then(|n| n.to_str())
                        .unwrap_or("torrent_file.torrent")
                        .to_string();
                    Some(json!({
                        "url": trimmed,
                        "filename": fname,
                        "torrentBase64": b64,
                        "isTorrent": true,
                        "source": "torrent-file",
                    }))
                } else {
                    None
                }
            } else {
                None
            }
        } else {
            None
        };

        if let Some(payload) = payload_opt {
            handled = true;
            if queue_only {
                if let Ok(mut q) = state.pending_incoming.lock() {
                    q.push(payload);
                }
            } else {
                dispatch_incoming_download(app, state, payload);
            }
        }
    }
    handled
}

#[tauri::command]
fn app_notify(app: AppHandle, title: Option<String>, body: Option<String>) -> bool {
    app.notification()
        .builder()
        .title(title.unwrap_or_else(|| "FluxGet".to_string()))
        .body(body.unwrap_or_default())
        .show()
        .is_ok()
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct ApplyProxyPayload {
    proxy_enabled: Option<bool>,
    proxy_type: Option<String>,
    proxy_host: Option<String>,
    proxy_port: Option<u16>,
    proxy_auth_enabled: Option<bool>,
    proxy_username: Option<String>,
    proxy_password: Option<String>,
    system_proxy_pac: Option<bool>,
    pac_url: Option<String>,
}

#[tauri::command]
fn app_apply_proxy(state: TauriState<'_, Arc<AppState>>, cfg: ApplyProxyPayload) -> bool {
    if let Ok(mut g) = state.proxy_config.lock() {
        *g = ProxyConfig {
            enabled: cfg.proxy_enabled.unwrap_or(false),
            proxy_type: cfg.proxy_type.unwrap_or_else(|| "None".to_string()),
            host: cfg.proxy_host.unwrap_or_default(),
            port: cfg.proxy_port.unwrap_or(8080),
            auth_enabled: cfg.proxy_auth_enabled.unwrap_or(false),
            username: cfg.proxy_username.unwrap_or_default(),
            password: cfg.proxy_password.unwrap_or_default(),
            system_proxy_pac: cfg.system_proxy_pac.unwrap_or(false),
            pac_url: cfg.pac_url.unwrap_or_default(),
        };
    }
    true
}

#[tauri::command]
async fn select_directory(default_path: Option<String>) -> Result<Option<String>, String> {
    let mut dlg = rfd::AsyncFileDialog::new();
    if let Some(ref p) = default_path {
        let pb = PathBuf::from(p);
        if pb.exists() {
            dlg = dlg.set_directory(&pb);
        }
    }
    Ok(dlg
        .pick_folder()
        .await
        .map(|f| f.path().to_string_lossy().to_string()))
}

#[tauri::command]
async fn ffmpeg_convert_ts(
    app: AppHandle,
    input_path: String,
    output_path: String,
) -> Result<String, String> {
    let ffmpeg_bin = resolve_bundled_binary(&app, "ffmpeg");
    let mut cmd = Command::new(&ffmpeg_bin);
    cmd.args(["-y", "-i", &input_path, "-c", "copy", &output_path])
        .stdout(Stdio::null())
        .stderr(Stdio::piped());
    hide_tokio_cmd_window(&mut cmd);

    let out = cmd.output().await.map_err(|e| e.to_string())?;
    if out.status.success() {
        Ok(output_path)
    } else {
        Err(String::from_utf8_lossy(&out.stderr).to_string())
    }
}

#[tauri::command]
async fn ytdlp_extract(app: AppHandle, url: String) -> Result<Value, String> {
    let state = app.state::<Arc<AppState>>().inner().clone();
    run_ytdlp_extract(&app, &state, &url).await
}

#[tauri::command]
fn net_get_interfaces() -> Vec<crate::state::NetworkInterfaceInfo> {
    get_active_network_interfaces()
}

#[cfg(windows)]
fn query_wcm_minimize_connections() -> Option<u32> {
    use std::os::windows::process::CommandExt;
    let out = std::process::Command::new("reg")
        .args([
            "query",
            r"HKLM\SOFTWARE\Policies\Microsoft\Windows\WcmSvc\GroupPolicy",
            "/v",
            "fMinimizeConnections",
        ])
        .creation_flags(0x08000000)
        .output()
        .ok()?;
    if !out.status.success() {
        return None;
    }
    let text = String::from_utf8_lossy(&out.stdout);
    for line in text.lines() {
        if line.contains("fMinimizeConnections") {
            if let Some(hex_part) = line.split_whitespace().last() {
                if let Some(stripped) = hex_part.strip_prefix("0x") {
                    if let Ok(val) = u32::from_str_radix(stripped, 16) {
                        return Some(val);
                    }
                } else if let Ok(val) = hex_part.parse::<u32>() {
                    return Some(val);
                }
            }
        }
    }
    None
}

#[tauri::command]
fn net_check_simultaneous_connections() -> Value {
    #[cfg(windows)]
    {
        let raw = query_wcm_minimize_connections();
        let is_fixed = raw == Some(0);
        return json!({
            "supported": true,
            "isFixed": is_fixed,
            "rawValue": raw,
        });
    }
    #[cfg(not(windows))]
    {
        json!({
            "supported": false,
            "isFixed": true,
            "rawValue": Value::Null,
        })
    }
}

#[tauri::command]
async fn net_fix_simultaneous_connections() -> Value {
    #[cfg(windows)]
    {
        let res = tokio::task::spawn_blocking(|| -> Result<bool, String> {
            use std::os::windows::process::CommandExt;
            let script_path = std::env::temp_dir().join("fluxget_keep_dual_net.ps1");
            let script_body = concat!(
                "reg add \"HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\WcmSvc\\GroupPolicy\" /v fMinimizeConnections /t REG_DWORD /d 0 /f | Out-Null\r\n",
                "reg add \"HKLM\\SOFTWARE\\Microsoft\\WcmSvc\\wifinetworkmanager\\config\" /v AutoConnectAllowedOEM /t REG_DWORD /d 1 /f | Out-Null\r\n",
                "Restart-Service WcmSvc -Force -ErrorAction SilentlyContinue\r\n"
            );
            std::fs::write(&script_path, script_body).map_err(|e| e.to_string())?;
            let ps_arg = format!(
                "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File \"{}\"",
                script_path.to_string_lossy()
            );
            let launch_cmd = format!(
                "Start-Process powershell.exe -ArgumentList '{}' -Verb RunAs -Wait",
                ps_arg.replace('\'', "''")
            );
            let status = std::process::Command::new("powershell.exe")
                .args(["-NoProfile", "-WindowStyle", "Hidden", "-Command", &launch_cmd])
                .creation_flags(0x08000000)
                .status()
                .map_err(|e| e.to_string())?;
            let _ = std::fs::remove_file(&script_path);
            Ok(status.success() && query_wcm_minimize_connections() == Some(0))
        })
        .await;

        return match res {
            Ok(Ok(fixed)) => json!({
                "ok": fixed,
                "isFixed": fixed,
            }),
            Ok(Err(e)) => json!({
                "ok": false,
                "isFixed": query_wcm_minimize_connections() == Some(0),
                "error": e,
            }),
            Err(e) => json!({
                "ok": false,
                "isFixed": false,
                "error": e.to_string(),
            }),
        };
    }
    #[cfg(not(windows))]
    {
        json!({ "ok": true, "isFixed": true })
    }
}

#[tauri::command]
async fn net_disable_simultaneous_connections() -> Value {
    #[cfg(windows)]
    {
        let res = tokio::task::spawn_blocking(|| -> Result<bool, String> {
            use std::os::windows::process::CommandExt;
            let script_path = std::env::temp_dir().join("fluxget_disable_dual_net.ps1");
            let script_body = concat!(
                "reg delete \"HKLM\\SOFTWARE\\Policies\\Microsoft\\Windows\\WcmSvc\\GroupPolicy\" /v fMinimizeConnections /f 2>$null | Out-Null\r\n",
                "reg delete \"HKLM\\SOFTWARE\\Microsoft\\WcmSvc\\wifinetworkmanager\\config\" /v AutoConnectAllowedOEM /f 2>$null | Out-Null\r\n",
                "Restart-Service WcmSvc -Force -ErrorAction SilentlyContinue\r\n"
            );
            std::fs::write(&script_path, script_body).map_err(|e| e.to_string())?;
            let ps_arg = format!(
                "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File \"{}\"",
                script_path.to_string_lossy()
            );
            let launch_cmd = format!(
                "Start-Process powershell.exe -ArgumentList '{}' -Verb RunAs -Wait",
                ps_arg.replace('\'', "''")
            );
            let status = std::process::Command::new("powershell.exe")
                .args(["-NoProfile", "-WindowStyle", "Hidden", "-Command", &launch_cmd])
                .creation_flags(0x08000000)
                .status()
                .map_err(|e| e.to_string())?;
            let _ = std::fs::remove_file(&script_path);
            let still_fixed = query_wcm_minimize_connections() == Some(0);
            Ok(status.success() && !still_fixed)
        })
        .await;

        return match res {
            Ok(Ok(disabled)) => {
                let is_fixed = query_wcm_minimize_connections() == Some(0);
                json!({
                    "ok": disabled,
                    "isFixed": is_fixed,
                })
            }
            Ok(Err(e)) => json!({
                "ok": false,
                "isFixed": query_wcm_minimize_connections() == Some(0),
                "error": e,
            }),
            Err(e) => json!({
                "ok": false,
                "isFixed": query_wcm_minimize_connections() == Some(0),
                "error": e.to_string(),
            }),
        };
    }
    #[cfg(not(windows))]
    {
        json!({ "ok": true, "isFixed": false })
    }
}

#[tauri::command]
async fn net_probe_url(
    app: AppHandle,
    url: String,
    referer: Option<String>,
) -> Result<Value, String> {
    let state = app.state::<Arc<AppState>>().inner().clone();
    Ok(
        match probe_url_internal(&state, &url, referer.as_deref(), None, None).await {
            Ok(p) => serde_json::to_value(p).unwrap_or_else(|_| json!({ "ok": false })),
            Err(e) => json!({
                "ok": false,
                "status": 0,
                "totalBytes": 0,
                "acceptRanges": false,
                "contentType": "application/octet-stream",
                "fileName": "download.bin",
                "error": e,
            }),
        },
    )
}

#[tauri::command]
fn download_start(
    app: AppHandle,
    state: TauriState<'_, Arc<AppState>>,
    params: StartNativeDownloadParams,
) -> Value {
    start_native_download_cmd(app, state.inner().clone(), params)
}

#[tauri::command]
fn download_update_params(
    state: TauriState<'_, Arc<AppState>>,
    params: UpdateDownloadParams,
) -> bool {
    update_download_params_cmd(state.inner(), params)
}

#[tauri::command]
fn download_pause(
    app: AppHandle,
    state: TauriState<'_, Arc<AppState>>,
    task_id: String,
) -> bool {
    pause_native_download_cmd(&app, state.inner(), &task_id)
}

#[tauri::command]
fn download_cancel(state: TauriState<'_, Arc<AppState>>, task_id: String) -> bool {
    cancel_native_download_cmd(state.inner(), &task_id)
}

#[tauri::command]
async fn torrent_start(
    app: AppHandle,
    params: StartTorrentParams,
) -> Result<Value, String> {
    let state = app.state::<Arc<AppState>>().inner().clone();
    Ok(start_torrent_download_cmd(app, state, params).await)
}

#[tauri::command]
fn torrent_stop(state: TauriState<'_, Arc<AppState>>, task_id: String) -> bool {
    stop_torrent_download_cmd(state.inner(), &task_id)
}

#[tauri::command]
async fn torrent_fetch_metadata(
    app: AppHandle,
    source_uri: String,
) -> Result<Value, String> {
    let state = app.state::<Arc<AppState>>().inner().clone();
    Ok(torrent_fetch_metadata_cmd(app, state, source_uri).await)
}

fn open_path_os(path: &str) -> bool {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        std::process::Command::new("cmd")
            .args(["/C", "start", "", path])
            .creation_flags(0x08000000)
            .spawn()
            .is_ok()
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open").arg(path).spawn().is_ok()
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        std::process::Command::new("xdg-open").arg(path).spawn().is_ok()
    }
}

#[tauri::command]
fn shell_open_file(file_path: String) -> bool {
    let pb = PathBuf::from(&file_path);
    if !pb.exists() {
        return false;
    }
    open_path_os(&pb.to_string_lossy())
}

#[tauri::command]
fn shell_open_folder(file_path: String) -> bool {
    let pb = PathBuf::from(&file_path);
    if pb.exists() {
        #[cfg(windows)]
        {
            return std::process::Command::new("explorer")
                .args(["/select,", &pb.to_string_lossy()])
                .spawn()
                .is_ok();
        }
        #[cfg(target_os = "macos")]
        {
            return std::process::Command::new("open")
                .args(["-R", &pb.to_string_lossy()])
                .spawn()
                .is_ok();
        }
    }
    if let Some(parent) = pb.parent() {
        if parent.exists() {
            return open_path_os(&parent.to_string_lossy());
        }
    }
    false
}

#[tauri::command]
fn shell_delete_task_files(
    save_path: String,
    temp_path: Option<String>,
    is_torrent: Option<bool>,
) -> bool {
    let mut removed_any = false;

    if let Some(tp_raw) = temp_path {
        let trimmed_tp = tp_raw.trim();
        if !trimmed_tp.is_empty() {
            let tp = PathBuf::from(trimmed_tp);
            let is_task_folder = tp
                .file_name()
                .and_then(|n| n.to_str())
                .map(|n| n.starts_with("task-"))
                .unwrap_or(false);
            if is_task_folder && tp.exists() {
                if tp.is_dir() && std::fs::remove_dir_all(&tp).is_ok() {
                    removed_any = true;
                } else if tp.is_file() && std::fs::remove_file(&tp).is_ok() {
                    removed_any = true;
                }
            }
        }
    }

    let trimmed_save = save_path.trim();
    if !trimmed_save.is_empty() {
        let pb = PathBuf::from(trimmed_save);
        if pb.file_name().is_some() && pb.parent().is_some() {
            if pb.is_file() && std::fs::remove_file(&pb).is_ok() {
                removed_any = true;
            } else if is_torrent.unwrap_or(false)
                && pb.is_dir()
                && std::fs::remove_dir_all(&pb).is_ok()
            {
                removed_any = true;
            }
        }
        for suffix in [".aria2", ".part"] {
            let extra = PathBuf::from(format!("{}{}", trimmed_save, suffix));
            if extra.is_file() && std::fs::remove_file(&extra).is_ok() {
                removed_any = true;
            }
        }
    }

    removed_any
}

#[tauri::command]
fn shell_check_file_exists(file_path: String) -> Value {
    let trimmed = file_path.trim();
    if trimmed.is_empty() {
        return json!({
            "exists": false,
            "isDir": false,
            "sizeBytes": 0,
            "suggestedPath": "",
            "suggestedFileName": "",
        });
    }
    let pb = PathBuf::from(trimmed);
    let exists = pb.exists();
    let is_dir = pb.is_dir();
    let size_bytes = if pb.is_file() {
        std::fs::metadata(&pb).map(|m| m.len()).unwrap_or(0)
    } else {
        0
    };
    let suggested = unique_non_colliding_path(&pb);
    let suggested_name = suggested
        .file_name()
        .map(|s| s.to_string_lossy().to_string())
        .unwrap_or_default();
    json!({
        "exists": exists,
        "isDir": is_dir,
        "sizeBytes": size_bytes,
        "suggestedPath": suggested.to_string_lossy(),
        "suggestedFileName": suggested_name,
    })
}

#[tauri::command]
fn system_post_action(action: String) -> bool {
    match action.as_str() {
        "sleep" => {
            #[cfg(windows)]
            {
                use std::os::windows::process::CommandExt;
                std::process::Command::new("rundll32.exe")
                    .args(["powrprof.dll,SetSuspendState", "0,1,0"])
                    .creation_flags(0x08000000)
                    .spawn()
                    .is_ok()
            }
            #[cfg(target_os = "macos")]
            {
                std::process::Command::new("pmset")
                    .arg("sleepnow")
                    .spawn()
                    .is_ok()
            }
            #[cfg(all(unix, not(target_os = "macos")))]
            {
                std::process::Command::new("systemctl")
                    .arg("suspend")
                    .spawn()
                    .is_ok()
            }
        }
        "shutdown" => {
            #[cfg(windows)]
            {
                use std::os::windows::process::CommandExt;
                std::process::Command::new("shutdown.exe")
                    .args(["/s", "/t", "15"])
                    .creation_flags(0x08000000)
                    .spawn()
                    .is_ok()
            }
            #[cfg(target_os = "macos")]
            {
                std::process::Command::new("osascript")
                    .args(["-e", "tell app \"System Events\" to shut down"])
                    .spawn()
                    .is_ok()
            }
            #[cfg(all(unix, not(target_os = "macos")))]
            {
                std::process::Command::new("systemctl")
                    .arg("poweroff")
                    .spawn()
                    .is_ok()
            }
        }
        _ => false,
    }
}

#[tauri::command]
fn clipboard_read_text() -> String {
    arboard::Clipboard::new()
        .and_then(|mut cb| cb.get_text())
        .unwrap_or_default()
}

fn apply_window_vibrancy(window: &WebviewWindow, dark: bool) {
    #[cfg(target_os = "windows")]
    {
        if window_vibrancy::apply_mica(window, Some(dark)).is_err() {
            let tint = if dark {
                Some((18, 20, 32, 168))
            } else {
                Some((245, 247, 255, 182))
            };
            let _ = window_vibrancy::apply_acrylic(window, tint);
        }
    }
    #[cfg(target_os = "macos")]
    {
        let _ = window_vibrancy::apply_vibrancy(
            window,
            window_vibrancy::NSVisualEffectMaterial::HudWindow,
            None,
            None,
        );
    }
    #[cfg(all(not(target_os = "windows"), not(target_os = "macos")))]
    {
        let _ = (window, dark);
    }
}

#[tauri::command]
fn window_set_theme(app: AppHandle, state: TauriState<'_, Arc<AppState>>, dark: bool) -> bool {
    state.popup_theme_dark.store(dark, Ordering::Relaxed);
    let mut updated = false;
    for label in ["main", "popup-start", "popup-complete", "popup-progress"] {
        if let Some(window) = app.get_webview_window(label) {
            apply_window_vibrancy(&window, dark);
            updated = true;
        }
    }
    updated
}

fn resolve_popup_label(kind: &str) -> Option<&'static str> {
    match kind {
        "start" => Some("popup-start"),
        "complete" => Some("popup-complete"),
        "progress" => Some("popup-progress"),
        _ => None,
    }
}

#[cfg(target_os = "windows")]
fn is_windows_fullscreen_active() -> bool {
    #[link(name = "shell32")]
    extern "system" {
        fn SHQueryUserNotificationState(pquns: *mut i32) -> i32;
    }
    let mut state: i32 = 0;
    let hr = unsafe { SHQueryUserNotificationState(&mut state) };
    if hr != 0 {
        return false;
    }
    // QUNS_BUSY (2), QUNS_RUNNING_D3D_FULL_SCREEN (3), QUNS_PRESENTATION_MODE (4)
    matches!(state, 2 | 3 | 4)
}

#[cfg(not(target_os = "windows"))]
fn is_windows_fullscreen_active() -> bool {
    false
}

fn position_progress_popup(app: &AppHandle, win: &WebviewWindow, w: f64, h: f64) {
    let mon_opt = win
        .current_monitor()
        .ok()
        .flatten()
        .or_else(|| app.primary_monitor().ok().flatten());
    if let Some(mon) = mon_opt {
        let sf = mon.scale_factor().max(1.0);
        let wa = mon.work_area();
        let wa_x = (wa.position.x as f64) / sf;
        let wa_y = (wa.position.y as f64) / sf;
        let wa_w = (wa.size.width as f64) / sf;
        let wa_h = (wa.size.height as f64) / sf;
        let px = (wa_x + wa_w - w - 14.0).max(wa_x + 8.0);
        let py = (wa_y + wa_h - h - 10.0).max(wa_y + 8.0);
        let _ = win.set_position(LogicalPosition::new(px, py));
    }
}

#[tauri::command]
async fn popup_open(
    app: AppHandle,
    kind: String,
    payload: Value,
    width: Option<f64>,
    height: Option<f64>,
) -> Result<bool, String> {
    let state = app.state::<Arc<AppState>>().inner().clone();
    let Some(label) = resolve_popup_label(&kind) else {
        return Err("Invalid popup kind".to_string());
    };

    if let Ok(mut guard) = state.popup_payloads.lock() {
        guard.insert(kind.clone(), payload.clone());
    }

    let w = width.unwrap_or(match kind.as_str() {
        "start" => 480.0,
        "complete" => 440.0,
        _ => 368.0,
    });
    let h = height.unwrap_or(match kind.as_str() {
        "start" => 420.0,
        "complete" => 295.0,
        _ => 252.0,
    });
    let dark = state.popup_theme_dark.load(Ordering::Relaxed);
    let suppress_progress = kind == "progress" && is_windows_fullscreen_active();
    if kind == "progress" {
        state.progress_popup_desired.store(true, Ordering::Relaxed);
        state.progress_auto_hidden.store(false, Ordering::Relaxed);
        state
            .progress_hidden_by_fullscreen
            .store(suppress_progress, Ordering::Relaxed);
    }

    if let Some(existing) = app.get_webview_window(label) {
        if kind != "progress" {
            let _ = existing.set_size(LogicalSize::new(w, h));
            let _ = existing.center();
        } else if !existing.is_visible().unwrap_or(false) {
            let (cur_w, cur_h) = match (existing.inner_size(), existing.scale_factor()) {
                (Ok(sz), Ok(sf)) if sz.width > 0 && sz.height > 0 => {
                    let sf_safe = sf.max(1.0);
                    ((sz.width as f64) / sf_safe, (sz.height as f64) / sf_safe)
                }
                _ => (w, h),
            };
            position_progress_popup(&app, &existing, cur_w, cur_h);
        }
        let _ = existing.emit(
            "popup:payload",
            json!({
                "kind": kind,
                "payload": payload,
            }),
        );
        if !suppress_progress {
            let _ = existing.unminimize();
            let _ = existing.show();
            if kind != "progress" {
                let _ = existing.set_focus();
            }
        } else {
            let _ = existing.hide();
        }
        apply_window_vibrancy(&existing, dark);
        return Ok(true);
    }

    let route = format!("index.html?popup={}", kind);
    let title = match kind.as_str() {
        "start" => "FluxGet — Download",
        "complete" => "FluxGet — Complete",
        _ => "FluxGet — Progress",
    };

    let mut builder = WebviewWindowBuilder::new(&app, label, WebviewUrl::App(route.into()))
        .title(title)
        .inner_size(w, h)
        .decorations(false)
        .transparent(true)
        .shadow(true)
        .resizable(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .visible(false)
        .focused(kind != "progress");
    if kind != "progress" {
        builder = builder.center();
    }

    let win = builder.build().map_err(|e| e.to_string())?;
    if kind == "progress" {
        position_progress_popup(&app, &win, w, h);
    }
    apply_window_vibrancy(&win, dark);

    let win_fallback = win.clone();
    let state_fallback = state.clone();
    let kind_fallback = kind.clone();
    let focus_on_show = kind != "progress";
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(std::time::Duration::from_millis(650)).await;
        if kind_fallback == "progress"
            && (!state_fallback.progress_popup_desired.load(Ordering::Relaxed)
                || is_windows_fullscreen_active())
        {
            if is_windows_fullscreen_active() {
                state_fallback
                    .progress_hidden_by_fullscreen
                    .store(true, Ordering::Relaxed);
            }
            return;
        }
        if !win_fallback.is_visible().unwrap_or(true) {
            let _ = win_fallback.show();
            if focus_on_show {
                let _ = win_fallback.set_focus();
            }
        }
    });

    Ok(true)
}

#[tauri::command]
async fn popup_ready(app: AppHandle, kind: String) -> Result<bool, String> {
    let state = app.state::<Arc<AppState>>().inner().clone();
    let Some(label) = resolve_popup_label(&kind) else {
        return Ok(false);
    };
    if kind == "progress"
        && (!state.progress_popup_desired.load(Ordering::Relaxed) || is_windows_fullscreen_active())
    {
        if is_windows_fullscreen_active() && state.progress_popup_desired.load(Ordering::Relaxed) {
            state
                .progress_hidden_by_fullscreen
                .store(true, Ordering::Relaxed);
        }
        return Ok(false);
    }
    if let Some(win) = app.get_webview_window(label) {
        let _ = win.unminimize();
        let _ = win.show();
        if kind != "progress" {
            let _ = win.set_focus();
        }
        return Ok(true);
    }
    Ok(false)
}

#[tauri::command]
async fn popup_hide(app: AppHandle, kind: String, auto: Option<bool>) -> Result<bool, String> {
    let state = app.state::<Arc<AppState>>().inner().clone();
    let Some(label) = resolve_popup_label(&kind) else {
        return Ok(false);
    };
    if kind == "progress" {
        state.progress_popup_desired.store(false, Ordering::Relaxed);
        state
            .progress_hidden_by_fullscreen
            .store(false, Ordering::Relaxed);
        // auto = the popup hid itself because the task list was momentarily empty.
        // It must come back by itself when active tasks appear again (see popup_sync).
        // A normal call = the user dismissed it, so it stays hidden until the next popup_open.
        state
            .progress_auto_hidden
            .store(auto.unwrap_or(false), Ordering::Relaxed);
    }
    if let Some(win) = app.get_webview_window(label) {
        let _ = win.hide();
        return Ok(true);
    }
    Ok(false)
}

#[tauri::command]
fn popup_get_payload(state: TauriState<'_, Arc<AppState>>, kind: String) -> Option<Value> {
    state
        .popup_payloads
        .lock()
        .ok()
        .and_then(|g| g.get(&kind).cloned())
}

#[tauri::command]
async fn popup_sync(
    app: AppHandle,
    kind: String,
    payload: Value,
) -> Result<bool, String> {
    let state = app.state::<Arc<AppState>>().inner().clone();
    let Some(label) = resolve_popup_label(&kind) else {
        return Ok(false);
    };
    if let Ok(mut guard) = state.popup_payloads.lock() {
        guard.insert(kind.clone(), payload.clone());
    }
    if let Some(win) = app.get_webview_window(label) {
        let _ = win.emit(
            "popup:payload",
            json!({
                "kind": kind,
                "payload": payload,
            }),
        );
        // Progress popup hid itself (empty list) but downloads are active again -> show it again.
        if kind == "progress" {
            let has_tasks = payload
                .get("tasks")
                .and_then(|t| t.as_array())
                .map(|a| !a.is_empty())
                .unwrap_or(false);
            if has_tasks && state.progress_auto_hidden.swap(false, Ordering::Relaxed) {
                state.progress_popup_desired.store(true, Ordering::Relaxed);
                if is_windows_fullscreen_active() {
                    // the fullscreen watcher shows it again when fullscreen ends
                    state
                        .progress_hidden_by_fullscreen
                        .store(true, Ordering::Relaxed);
                } else {
                    if let (Ok(sz), Ok(sf)) = (win.inner_size(), win.scale_factor()) {
                        let sf_safe = sf.max(1.0);
                        position_progress_popup(
                            &app,
                            &win,
                            (sz.width as f64) / sf_safe,
                            (sz.height as f64) / sf_safe,
                        );
                    }
                    let _ = win.unminimize();
                    let _ = win.show();
                }
            }
        }
        return Ok(true);
    }
    Ok(false)
}

#[tauri::command]
async fn popup_resize(
    app: AppHandle,
    kind: String,
    width: f64,
    height: f64,
    dock: Option<bool>,
) -> Result<bool, String> {
    let Some(label) = resolve_popup_label(&kind) else {
        return Ok(false);
    };
    if let Some(win) = app.get_webview_window(label) {
        let _ = win.set_size(LogicalSize::new(width, height));
        if kind == "progress" || dock.unwrap_or(false) {
            position_progress_popup(&app, &win, width, height);
        } else {
            let _ = win.center();
        }
        return Ok(true);
    }
    Ok(false)
}

#[tauri::command]
async fn popup_dispatch(app: AppHandle, event_name: String, data: Value) -> Result<bool, String> {
    if let Some(main_win) = app.get_webview_window("main") {
        let _ = main_win.emit(&event_name, data);
        return Ok(true);
    }
    Ok(false)
}

#[tauri::command]
async fn popup_submit(
    app: AppHandle,
    window: WebviewWindow,
    event_name: String,
    data: Value,
) -> Result<bool, String> {
    if let Some(main_win) = app.get_webview_window("main") {
        let _ = main_win.emit(&event_name, data);
    }
    let _ = window.close();
    Ok(true)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app_state = Arc::new(AppState::new());

    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, args, _cwd| {
            let st = app.state::<Arc<AppState>>().inner().clone();
            let handled_link = handle_cli_launch_args(app, &st, &args, false);
            if !handled_link {
                present_main_window(app);
            }
        }))
        .plugin(tauri_plugin_notification::init())
        .manage(app_state.clone())
        .setup(move |app| {
            let app_data_dir = app
                .path()
                .app_data_dir()
                .unwrap_or_else(|_| std::env::temp_dir());
            app_state.init_store(&app_data_dir);

            register_fluxget_protocol_keys(false, false);
            let launch_args: Vec<String> = std::env::args().skip(1).collect();
            handle_cli_launch_args(app.handle(), &app_state, &launch_args, true);

            if let Some(window) = app.get_webview_window("main") {
                apply_window_vibrancy(&window, app_state.popup_theme_dark.load(Ordering::Relaxed));
            }

            let open_item =
                MenuItemBuilder::with_id("open", "Open FluxGet").build(app)?;
            let pause_item =
                MenuItemBuilder::with_id("pause_all", "Pause All Downloads").build(app)?;
            let sep = PredefinedMenuItem::separator(app)?;
            let quit_item =
                MenuItemBuilder::with_id("quit", "Quit FluxGet").build(app)?;

            let tray_menu = MenuBuilder::new(app)
                .items(&[&open_item, &pause_item, &sep, &quit_item])
                .build()?;

            let tray_state = app_state.clone();
            let mut tray_builder = TrayIconBuilder::new()
                .tooltip("FluxGet Download Manager")
                .menu(&tray_menu)
                .show_menu_on_left_click(false);
            if let Some(icon) = app.default_window_icon() {
                tray_builder = tray_builder.icon(icon.clone());
            }

            tray_builder
                .on_menu_event(move |app_handle, event| match event.id().as_ref() {
                    "open" => present_main_window(app_handle),
                    "pause_all" => {
                        let _ = app_handle.emit("tray:pause-all", ());
                    }
                    "quit" => {
                        tray_state.is_quitting.store(true, Ordering::Relaxed);
                        tray_state.flush_store_sync();
                        app_handle.exit(0);
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| match event {
                    TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    }
                    | TrayIconEvent::DoubleClick {
                        button: MouseButton::Left,
                        ..
                    } => {
                        present_main_window(tray.app_handle());
                    }
                    _ => {}
                })
                .build(app)?;

            spawn_local_bridge(app.handle().clone(), app_state.clone());

            let fs_app = app.handle().clone();
            let fs_state = app_state.clone();
            tauri::async_runtime::spawn(async move {
                let mut interval = tokio::time::interval(std::time::Duration::from_millis(1200));
                loop {
                    interval.tick().await;
                    if fs_state.is_quitting.load(Ordering::Relaxed) {
                        break;
                    }
                    if !fs_state.progress_popup_desired.load(Ordering::Relaxed) {
                        continue;
                    }
                    let Some(win) = fs_app.get_webview_window("popup-progress") else {
                        continue;
                    };
                    if is_windows_fullscreen_active() {
                        if win.is_visible().unwrap_or(false) {
                            fs_state
                                .progress_hidden_by_fullscreen
                                .store(true, Ordering::Relaxed);
                            let _ = win.hide();
                        }
                    } else if fs_state
                        .progress_hidden_by_fullscreen
                        .swap(false, Ordering::Relaxed)
                    {
                        if let (Ok(sz), Ok(sf)) = (win.inner_size(), win.scale_factor()) {
                            let sf_safe = sf.max(1.0);
                            position_progress_popup(
                                &fs_app,
                                &win,
                                (sz.width as f64) / sf_safe,
                                (sz.height as f64) / sf_safe,
                            );
                        }
                        let _ = win.show();
                    }
                }
            });

            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                let state = window.state::<Arc<AppState>>();
                if window.label() == "main" {
                    if !state.is_quitting.load(Ordering::Relaxed) {
                        api.prevent_close();
                        state.flush_store_sync();
                        let _ = window.hide();
                    }
                } else if window.label() == "popup-progress"
                    && !state.is_quitting.load(Ordering::Relaxed)
                {
                    api.prevent_close();
                    state.progress_popup_desired.store(false, Ordering::Relaxed);
                    state.progress_auto_hidden.store(false, Ordering::Relaxed);
                    state
                        .progress_hidden_by_fullscreen
                        .store(false, Ordering::Relaxed);
                    let _ = window.hide();
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            realm_query_all,
            realm_upsert,
            realm_remove,
            realm_clear,
            realm_export,
            bridge_get_status,
            bridge_consume_pending,
            bridge_sync_state,
            app_get_default_paths,
            app_get_version,
            app_present_window,
            app_quit,
            app_open_extension_folder,
            app_check_magnet_handler,
            app_register_magnet_handler,
            app_open_default_apps,
            app_notify,
            app_apply_proxy,
            select_directory,
            ffmpeg_convert_ts,
            ytdlp_extract,
            net_get_interfaces,
            net_check_simultaneous_connections,
            net_fix_simultaneous_connections,
            net_disable_simultaneous_connections,
            net_probe_url,
            download_start,
            download_update_params,
            download_pause,
            download_cancel,
            torrent_start,
            torrent_stop,
            torrent_fetch_metadata,
            shell_open_file,
            shell_open_folder,
            shell_delete_task_files,
            shell_check_file_exists,
            system_post_action,
            clipboard_read_text,
            window_set_theme,
            popup_open,
            popup_ready,
            popup_hide,
            popup_get_payload,
            popup_sync,
            popup_resize,
            popup_dispatch,
            popup_submit,
        ])
        .run(tauri::generate_context!())
        .expect("error while running FluxGet");
}
```

### `src-tauri/src/main.rs`

```rust
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    fluxget_lib::run();
}
```

### `src-tauri/src/state.rs`

```rust
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::{HashMap, HashSet};
use std::net::{IpAddr, Ipv4Addr, Ipv6Addr, SocketAddr};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU32, AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager};
use tokio::sync::watch;

pub const ALL_SCHEMAS: &[&str] = &[
    "DownloadTask",
    "AppSettings",
    "ExclusionRule",
    "ScheduleJob",
];

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct BridgeState {
    pub interception_paused: bool,
    pub excluded_domains: Vec<String>,
    pub excluded_extensions: Vec<String>,
    pub min_size_kb: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ProxyConfig {
    pub enabled: bool,
    pub proxy_type: String,
    pub host: String,
    pub port: u16,
    pub auth_enabled: bool,
    pub username: String,
    pub password: String,
    pub system_proxy_pac: bool,
    pub pac_url: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SegmentProgress {
    pub index: usize,
    pub start_byte: u64,
    pub end_byte: u64,
    pub downloaded_bytes: u64,
    pub state: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub interface_ip: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub interface_name: Option<String>,
}

pub struct DownloadCtrl {
    pub paused: AtomicBool,
    pub cancelled: AtomicBool,
    pub bandwidth_limit_kbps: AtomicU64,
    pub child_pid: AtomicU32,
    pub cancel_tx: watch::Sender<bool>,
    pub limiter_next: Mutex<Instant>,
    pub meta_flush_state: Mutex<Option<MetaFlushSnapshot>>,
}

#[derive(Clone)]
pub struct MetaFlushSnapshot {
    pub meta_path: PathBuf,
    pub task_id: String,
    pub total_bytes: u64,
    pub accept_ranges: bool,
    pub downloaded_bytes: Arc<AtomicU64>,
    pub segments: Arc<Mutex<Vec<SegmentProgress>>>,
}

impl DownloadCtrl {
    pub fn new(initial_limit_kbps: u64) -> (Self, watch::Receiver<bool>) {
        let (tx, rx) = watch::channel(false);
        (
            Self {
                paused: AtomicBool::new(false),
                cancelled: AtomicBool::new(false),
                bandwidth_limit_kbps: AtomicU64::new(initial_limit_kbps),
                child_pid: AtomicU32::new(0),
                cancel_tx: tx,
                limiter_next: Mutex::new(Instant::now()),
                meta_flush_state: Mutex::new(None),
            },
            rx,
        )
    }

    pub fn reset_limiter(&self) {
        if let Ok(mut guard) = self.limiter_next.lock() {
            *guard = Instant::now();
        }
    }

    pub fn reserve_bandwidth_delay(&self, bytes: u64, global_kbps: u64) -> Duration {
        let task_cap = self.bandwidth_limit_kbps.load(Ordering::Relaxed);
        let cap_kbps = match (task_cap > 0, global_kbps > 0) {
            (true, true) => task_cap.min(global_kbps),
            (true, false) => task_cap,
            (false, true) => global_kbps,
            (false, false) => 0,
        };
        if cap_kbps == 0 {
            return Duration::ZERO;
        }
        let bps = (cap_kbps as f64) * 1024.0;
        let duration = Duration::from_secs_f64((bytes as f64) / bps);
        if let Ok(mut guard) = self.limiter_next.lock() {
            let now = Instant::now();
            let scheduled = if *guard > now { *guard } else { now };
            *guard = scheduled + duration;
            scheduled.saturating_duration_since(now)
        } else {
            Duration::ZERO
        }
    }

    pub fn flush_meta(&self, app: &AppHandle) {
        let snap_opt = self.meta_flush_state.lock().ok().and_then(|g| g.clone());
        if let Some(snap) = snap_opt {
            let downloaded = snap.downloaded_bytes.load(Ordering::Relaxed);
            let segs = snap
                .segments
                .lock()
                .map(|g| g.clone())
                .unwrap_or_default();
            let meta_json = serde_json::json!({
                "totalBytes": snap.total_bytes,
                "acceptRanges": snap.accept_ranges,
                "segments": segs,
            });
            if let Ok(raw) = serde_json::to_string(&meta_json) {
                let _ = std::fs::write(&snap.meta_path, raw);
            }
            let _ = app.emit(
                "download:progress",
                serde_json::json!({
                    "taskId": snap.task_id,
                    "downloadedBytes": downloaded,
                    "totalBytes": if snap.total_bytes > 0 { snap.total_bytes } else { downloaded },
                    "acceptRanges": snap.accept_ranges,
                    "speedBps": 0,
                    "etaSeconds": 0,
                    "segments": segs,
                }),
            );
        }
    }
}

pub struct TorrentCtrl {
    pub child_pid: AtomicU32,
    pub stop_tx: watch::Sender<bool>,
}

pub struct ExtractCacheEntry {
    pub saved_at: Instant,
    pub data: Value,
}

pub struct AppState {
    pub store_path: Mutex<Option<PathBuf>>,
    pub store_data: Mutex<HashMap<String, Vec<Value>>>,
    pub store_write_lock: Mutex<()>,
    pub flush_pending: AtomicBool,
    pub bridge_state: Mutex<BridgeState>,
    pub proxy_config: Mutex<ProxyConfig>,
    pub local_port_10007_active: AtomicBool,
    pub pending_incoming: Mutex<Vec<Value>>,
    pub extract_cache: Mutex<HashMap<String, ExtractCacheEntry>>,
    pub active_downloads: Mutex<HashMap<String, Arc<DownloadCtrl>>>,
    pub torrent_processes: Mutex<HashMap<String, Arc<TorrentCtrl>>>,
    pub global_bandwidth_limit_kbps: AtomicU64,
    pub is_quitting: AtomicBool,
    pub popup_payloads: Mutex<HashMap<String, Value>>,
    pub popup_theme_dark: AtomicBool,
    pub progress_popup_desired: AtomicBool,
    pub progress_hidden_by_fullscreen: AtomicBool,
    /// Progress popup was hidden automatically (empty task list), not dismissed by the user.
    pub progress_auto_hidden: AtomicBool,
}

impl AppState {
    pub fn new() -> Self {
        let mut initial = HashMap::new();
        for s in ALL_SCHEMAS {
            initial.insert((*s).to_string(), Vec::new());
        }
        Self {
            store_path: Mutex::new(None),
            store_data: Mutex::new(initial),
            store_write_lock: Mutex::new(()),
            flush_pending: AtomicBool::new(false),
            bridge_state: Mutex::new(BridgeState {
                interception_paused: false,
                excluded_domains: vec!["reddit.com".to_string()],
                excluded_extensions: vec![
                    ".dat".to_string(),
                    ".json".to_string(),
                    ".tmp".to_string(),
                ],
                min_size_kb: 64,
            }),
            proxy_config: Mutex::new(ProxyConfig {
                enabled: false,
                proxy_type: "None".to_string(),
                host: String::new(),
                port: 8080,
                auth_enabled: false,
                username: String::new(),
                password: String::new(),
                system_proxy_pac: false,
                pac_url: String::new(),
            }),
            local_port_10007_active: AtomicBool::new(false),
            pending_incoming: Mutex::new(Vec::new()),
            extract_cache: Mutex::new(HashMap::new()),
            active_downloads: Mutex::new(HashMap::new()),
            torrent_processes: Mutex::new(HashMap::new()),
            global_bandwidth_limit_kbps: AtomicU64::new(0),
            is_quitting: AtomicBool::new(false),
            popup_payloads: Mutex::new(HashMap::new()),
            popup_theme_dark: AtomicBool::new(false),
            progress_popup_desired: AtomicBool::new(false),
            progress_hidden_by_fullscreen: AtomicBool::new(false),
            progress_auto_hidden: AtomicBool::new(false),
        }
    }

    pub fn init_store(&self, app_data_dir: &Path) {
        let _ = std::fs::create_dir_all(app_data_dir);
        let file_path = app_data_dir.join("fluxget_local_store.json");
        if let Ok(mut guard) = self.store_path.lock() {
            *guard = Some(file_path.clone());
        }
        if file_path.exists() {
            if let Ok(raw) = std::fs::read_to_string(&file_path) {
                if let Ok(parsed) = serde_json::from_str::<HashMap<String, Vec<Value>>>(&raw) {
                    if let Ok(mut data) = self.store_data.lock() {
                        for s in ALL_SCHEMAS {
                            if let Some(items) = parsed.get(*s) {
                                data.insert((*s).to_string(), items.clone());
                            }
                        }
                    }
                }
            }
        }
    }

    pub fn flush_store_sync(&self) {
        let _write_guard = self.store_write_lock.lock();
        let path_opt = self.store_path.lock().ok().and_then(|g| g.clone());
        let data_snap = self.store_data.lock().ok().map(|g| g.clone());
        if let (Some(path), Some(data)) = (path_opt, data_snap) {
            if let Ok(raw) = serde_json::to_string(&data) {
                let _ = std::fs::write(path, raw);
            }
        }
    }

    pub fn flush_store_async(self: &Arc<Self>) {
        if self.flush_pending.swap(true, Ordering::AcqRel) {
            return;
        }
        let state = self.clone();
        tauri::async_runtime::spawn(async move {
            tokio::time::sleep(Duration::from_millis(160)).await;
            state.flush_pending.store(false, Ordering::Release);
            let st_write = state.clone();
            let _ = tokio::task::spawn_blocking(move || {
                st_write.flush_store_sync();
            })
            .await;
        });
    }
}

pub fn present_main_window(app: &AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.unminimize();
        let _ = win.show();
        let _ = win.set_focus();
    }
}

pub fn dispatch_incoming_download(app: &AppHandle, state: &Arc<AppState>, payload: Value) {
    let url_ok = payload
        .get("url")
        .and_then(|v| v.as_str())
        .map(|s| !s.is_empty())
        .unwrap_or(false);
    let paused = state
        .bridge_state
        .lock()
        .map(|g| g.interception_paused)
        .unwrap_or(false);
    if !url_ok || paused {
        return;
    }

    if let Some(win) = app.get_webview_window("main") {
        let _ = win.emit("ws:incoming-download", payload);
    } else if let Ok(mut q) = state.pending_incoming.lock() {
        q.push(payload);
    }
}

pub fn resolve_bundled_binary(app: &AppHandle, base_name: &str) -> PathBuf {
    let exe_name = if cfg!(windows) {
        format!("{}.exe", base_name)
    } else {
        base_name.to_string()
    };

    let mut candidates: Vec<PathBuf> = Vec::new();
    if let Ok(res_dir) = app.path().resource_dir() {
        candidates.push(res_dir.join("resources").join("bin").join(&exe_name));
        candidates.push(res_dir.join("bin").join(&exe_name));
    }
    if let Ok(exe_path) = std::env::current_exe() {
        if let Some(parent) = exe_path.parent() {
            candidates.push(parent.join("resources").join("bin").join(&exe_name));
            candidates.push(parent.join("bin").join(&exe_name));
        }
    }
    let manifest_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    candidates.push(manifest_dir.join("resources").join("bin").join(&exe_name));

    for candidate in candidates {
        if candidate.exists() {
            return candidate;
        }
    }
    PathBuf::from(base_name)
}

pub fn resolve_extension_folder(app: &AppHandle) -> PathBuf {
    let mut candidates: Vec<PathBuf> = Vec::new();
    if let Ok(res_dir) = app.path().resource_dir() {
        candidates.push(res_dir.join("resources").join("browser-extension"));
        candidates.push(res_dir.join("browser-extension"));
    }
    if let Ok(exe_path) = std::env::current_exe() {
        if let Some(parent) = exe_path.parent() {
            candidates.push(parent.join("resources").join("browser-extension"));
            candidates.push(parent.join("browser-extension"));
        }
    }
    let manifest_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    candidates.push(manifest_dir.join("resources").join("browser-extension"));
    if let Some(root) = manifest_dir.parent() {
        candidates.push(root.join("browser-extension"));
    }
    for c in candidates {
        if c.exists() {
            return c;
        }
    }
    manifest_dir.join("resources").join("browser-extension")
}

pub fn get_proxy_url(cfg: &ProxyConfig) -> Option<String> {
    if !cfg.enabled || cfg.proxy_type == "None" || cfg.host.trim().is_empty() {
        return None;
    }
    let scheme = if cfg.proxy_type == "SOCKS5" {
        "socks5h"
    } else {
        "http"
    };
    let port = if cfg.port == 0 { 8080 } else { cfg.port };
    if cfg.auth_enabled && !cfg.username.is_empty() {
        let u = url::form_urlencoded::byte_serialize(cfg.username.as_bytes()).collect::<String>();
        let p = url::form_urlencoded::byte_serialize(cfg.password.as_bytes()).collect::<String>();
        Some(format!("{}://{}:{}@{}:{}", scheme, u, p, cfg.host.trim(), port))
    } else {
        Some(format!("{}://{}:{}", scheme, cfg.host.trim(), port))
    }
}

pub fn hide_tokio_cmd_window(cmd: &mut tokio::process::Command) {
    #[cfg(windows)]
    {
        cmd.creation_flags(0x08000000);
    }
    #[cfg(not(windows))]
    {
        let _ = cmd;
    }
}

pub fn kill_process_tree(pid: u32) {
    if pid == 0 {
        return;
    }
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        let _ = std::process::Command::new("taskkill")
            .args(["/PID", &pid.to_string(), "/T", "/F"])
            .creation_flags(0x08000000)
            .stdout(std::process::Stdio::null())
            .stderr(std::process::Stdio::null())
            .spawn();
    }
    #[cfg(not(windows))]
    {
        let _ = std::process::Command::new("kill")
            .args(["-TERM", &pid.to_string()])
            .stdout(std::process::Stdio::null())
            .stderr(std::process::Stdio::null())
            .spawn();
    }
}

pub fn is_private_or_blocked_ip(ip: IpAddr) -> bool {
    match ip {
        IpAddr::V4(v4) => is_blocked_v4(v4),
        IpAddr::V6(v6) => is_blocked_v6(v6),
    }
}

fn is_blocked_v4(ip: Ipv4Addr) -> bool {
    let oct = ip.octets();
    let [a, b, ..] = oct;
    a == 0
        || a == 10
        || a == 127
        || (a == 169 && b == 254)
        || (a == 172 && (16..=31).contains(&b))
        || (a == 192 && b == 168)
        || (a == 100 && (64..=127).contains(&b))
        || ip.is_multicast()
        || ip.is_broadcast()
}

fn is_blocked_v6(ip: Ipv6Addr) -> bool {
    if let Some(mapped) = ip.to_ipv4_mapped() {
        return is_blocked_v4(mapped);
    }
    let seg0 = ip.segments()[0];
    ip.is_loopback()
        || ip.is_unspecified()
        || ip.is_multicast()
        || (seg0 & 0xfe00) == 0xfc00
        || (seg0 & 0xffc0) == 0xfe80
}

pub async fn resolve_safe_target(
    raw_url: &str,
    required_v4: Option<bool>,
) -> Result<(url::Url, SocketAddr), String> {
    if raw_url.len() > 4096 {
        return Err("Invalid URL format".to_string());
    }
    let parsed = url::Url::parse(raw_url).map_err(|_| "Invalid URL format".to_string())?;
    let scheme = parsed.scheme();
    if scheme != "http" && scheme != "https" {
        return Err("Only HTTP and HTTPS protocols are allowed".to_string());
    }
    let host = parsed
        .host_str()
        .ok_or_else(|| "Missing host".to_string())?
        .trim_matches(['[', ']'])
        .to_lowercase();
    if host == "localhost" || host.ends_with(".local") || host.ends_with(".internal") {
        return Err("Local or internal hosts are blocked".to_string());
    }
    let port = parsed
        .port_or_known_default()
        .unwrap_or(if scheme == "https" { 443 } else { 80 });

    if let Ok(ip) = host.parse::<IpAddr>() {
        if is_private_or_blocked_ip(ip) {
            return Err("Private network IP addresses are blocked".to_string());
        }
        if let Some(need_v4) = required_v4 {
            if ip.is_ipv4() != need_v4 {
                return Err("Destination IP family mismatch".to_string());
            }
        }
        return Ok((parsed, SocketAddr::new(ip, port)));
    }

    let addrs: Vec<SocketAddr> = tokio::net::lookup_host((host.as_str(), port))
        .await
        .map_err(|e| format!("DNS resolution failed: {}", e))?
        .collect();

    if addrs.is_empty() || addrs.iter().any(|a| is_private_or_blocked_ip(a.ip())) {
        return Err("Resolved host IP is restricted".to_string());
    }

    let chosen = if let Some(need_v4) = required_v4 {
        addrs
            .into_iter()
            .find(|a| a.ip().is_ipv4() == need_v4)
            .ok_or_else(|| "Destination IP family mismatch".to_string())?
    } else {
        addrs[0]
    };

    Ok((parsed, chosen))
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NetworkInterfaceInfo {
    pub id: String,
    pub name: String,
    pub address: String,
    pub netmask: String,
    pub family: String,
    pub mac: String,
    #[serde(rename = "type")]
    pub iface_type: String,
    pub cidr: Option<String>,
}

fn classify_interface_type(name: &str) -> &'static str {
    let lower = name.to_lowercase();
    if ["rndis", "usb", "tether", "ncm", "ecm", "mobile", "wwan", "rmnet", "iphone", "android", "modem"]
        .iter()
        .any(|k| lower.contains(k))
    {
        return "usb";
    }
    if ["wi-fi", "wifi", "wlan", "wireless", "airport", "802.11"]
        .iter()
        .any(|k| lower.contains(k))
        || lower.starts_with("wl")
    {
        return "wifi";
    }
    if ["eth", "ethernet", "enp", "eno", "ens", "lan", "realtek", "intel", "igb", "nic", "local area"]
        .iter()
        .any(|k| lower.contains(k))
        || lower.starts_with("en")
    {
        return "ethernet";
    }
    "other"
}

pub fn get_active_network_interfaces() -> Vec<NetworkInterfaceInfo> {
    let Ok(ifaces) = if_addrs::get_if_addrs() else {
        return Vec::new();
    };
    let mut list = Vec::new();
    let mut seen = HashSet::new();

    for iface in ifaces {
        if iface.is_loopback() {
            continue;
        }
        let (address, netmask, family) = match iface.addr {
            if_addrs::IfAddr::V4(v4) => {
                let s = v4.ip.to_string();
                if s.starts_with("169.254.") {
                    continue;
                }
                (s, v4.netmask.to_string(), "IPv4".to_string())
            }
            if_addrs::IfAddr::V6(v6) => {
                let s = v6.ip.to_string();
                if s.to_lowercase().starts_with("fe80") {
                    continue;
                }
                (s, v6.netmask.to_string(), "IPv6".to_string())
            }
        };
        let key = format!("{}:{}", iface.name, address);
        if !seen.insert(key.clone()) {
            continue;
        }
        let iface_type = classify_interface_type(&iface.name).to_string();
        list.push(NetworkInterfaceInfo {
            id: key,
            name: iface.name,
            address,
            netmask,
            family,
            mac: "00:00:00:00:00:00".to_string(),
            iface_type,
            cidr: None,
        });
    }

    list.sort_by(|a, b| {
        let fam = (a.family != "IPv4").cmp(&(b.family != "IPv4"));
        if fam != std::cmp::Ordering::Equal {
            return fam;
        }
        let ord = |t: &str| match t {
            "wifi" => 0,
            "usb" => 1,
            "ethernet" => 2,
            _ => 3,
        };
        let t_cmp = ord(&a.iface_type).cmp(&ord(&b.iface_type));
        if t_cmp != std::cmp::Ordering::Equal {
            return t_cmp;
        }
        a.name.cmp(&b.name)
    });

    list
}
```

### `src-tauri/tauri.conf.json`

```json
{
  "$schema": "https://schema.tauri.app/config/2",
  "productName": "FluxGet",
  "version": "2.0.0",
  "identifier": "com.fluxget.app",
  "build": {
    "beforeDevCommand": "npm run dev",
    "devUrl": "http://localhost:3000",
    "beforeBuildCommand": "npm run build",
    "frontendDist": "../dist"
  },
  "app": {
    "windows": [
      {
        "label": "main",
        "title": "FluxGet v2.0.0",
        "width": 940,
        "height": 600,
        "minWidth": 760,
        "minHeight": 480,
        "decorations": false,
        "transparent": true,
        "shadow": true,
        "resizable": true,
        "center": true
      }
    ],
    "security": {
      "csp": null
    }
  },
  "bundle": {
    "active": true,
    "targets": ["nsis"],
    "icon": [
      "icons/32x32.png",
      "icons/128x128.png",
      "icons/128x128@2x.png",
      "icons/icon.icns",
      "icons/icon.ico"
    ],
    "resources": ["resources/**/*"]
  }
}
```

### `browser-extension/background.js`

```javascript
const WS_ENDPOINT = "ws://127.0.0.1:10007/download";
const HTTP_BASE = "http://127.0.0.1:10007";
let bypassActive = false;
let startupGraceUntil = 0;
const processedDownloadIds = new Set();

chrome.runtime.onStartup.addListener(() => {
  startupGraceUntil = Date.now() + 4500;
});

// Per-tab sniffed media formats map: tabId -> Map<key, MediaFormatItem>
const tabMediaMap = new Map();
const tabUrlMap = new Map();

const MEDIA_EXT_REGEX =
  /\.(mp4|webm|mkv|m4v|mov|flv|m3u8|mpd|mp3|m4a|aac|ogg)(\?|$)/i;
const SEGMENT_CHUNK_REGEX =
  /\.(ts|m4s)(\?|$)|(?:seg|chunk|frag)[_-]?\d+/i;
const MEDIA_MIME_REGEX =
  /^(video|audio)\/|application\/(vnd\.apple\.mpegurl|x-mpegurl|dash\+xml)/i;
const VIDEO_SITE_REGEX =
  /(?:youtube\.com\/(?:watch|shorts|live)|youtu\.be\/|vimeo\.com\/(?:.*\/)?\d+|dailymotion\.com\/(?:embed\/)?video|dai\.ly\/|twitch\.tv\/|tiktok\.com\/|facebook\.com\/.*(?:video|reel|watch)|fb\.watch\/|instagram\.com\/(?:reel|reels|p|tv)\/|x\.com\/.*\/status|twitter\.com\/.*\/status|reddit\.com\/r\/.*\/comments|streamable\.com\/|rumble\.com\/|bilibili\.com\/video)/i;

// ---- Video-page helpers (YouTube etc.) -------------------------------------
// Clean page URL (no playlist/time params) so the app caches ONE extraction per video.
function canonicalVideoUrl(raw) {
  try {
    const u = new URL(raw);
    const host = u.hostname.replace(/^(?:www|m|web|mobile)\./, "");
    if (host === "youtube.com" && u.pathname === "/watch" && u.searchParams.get("v")) {
      return `https://www.youtube.com/watch?v=${u.searchParams.get("v")}`;
    }
    if (host === "youtu.be" && u.pathname.length > 1) {
      return `https://www.youtube.com/watch?v=${u.pathname.slice(1).split("/")[0]}`;
    }
    if (host === "facebook.com") {
      // keep ?v=ID only for /watch pages; drop tracking params (fbclid, __cft__, mibextid...)
      if (u.pathname.startsWith("/watch") && u.searchParams.get("v")) {
        return `https://www.facebook.com/watch/?v=${u.searchParams.get("v")}`;
      }
      return `https://www.facebook.com${u.pathname}`;
    }
    if (
      /^(?:instagram\.com|tiktok\.com|x\.com|twitter\.com|dailymotion\.com|vimeo\.com|twitch\.tv|reddit\.com|streamable\.com|rumble\.com|fb\.watch|dai\.ly)$/.test(
        host
      )
    ) {
      return `${u.origin}${u.pathname}`;
    }
    return raw;
  } catch {
    return raw;
  }
}

// ---- Facebook (active video only, real title, real size, WITH audio) ----------
function isFacebookUrl(raw) {
  try {
    const h = new URL(raw).hostname.toLowerCase();
    return h === "fb.watch" || h === "facebook.com" || h.endsWith(".facebook.com");
  } catch {
    return false;
  }
}

function facebookVideoId(raw) {
  const m =
    /\/(?:reel|reels|videos?)\/(?:[^/?#]+\/)?(\d{6,})/i.exec(raw || "") ||
    /[?&]v=(\d{6,})/i.exec(raw || "");
  return m ? m[1] : "";
}

function decodeHtmlEntities(s) {
  return String(s || "")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#039;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function unescapeJsonString(s) {
  try {
    return JSON.parse(`"${s}"`);
  } catch {
    return String(s).replace(/\\\//g, "/").replace(/\\u0025/g, "%").replace(/\\u0026/g, "&");
  }
}

// og:title looks like "1.2M views · 45K reactions | Caption | Page" -> keep the caption only
function cleanFacebookTitle(raw) {
  let t = decodeHtmlEntities(raw).replace(/\s+/g, " ").trim();
  const parts = t
    .split(/\s[|•]\s|\s-\s(?=Facebook$)/)
    .map((x) => x.trim())
    .filter(
      (x) =>
        x &&
        !/^facebook$/i.test(x) &&
        !/^(?:reels?|watch|videos?)$/i.test(x) &&
        !/^[\d.,KMB\s]+(?:views?|reactions?|likes?|plays?|comments?|shares?)\b/i.test(x)
    );
  t = (parts[0] || "").replace(/\s*(?:\||-)\s*Facebook$/i, "").trim();
  return t.slice(0, 120);
}

async function fetchTextWithTimeout(url, ms) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    const res = await fetch(url, { credentials: "include", signal: controller.signal });
    if (!res.ok) return "";
    return await res.text();
  } catch {
    return "";
  } finally {
    clearTimeout(timer);
  }
}

// Real file size: HEAD first, then a 1-byte ranged GET (Content-Range total)
async function probeRemoteSize(url) {
  const tryFetch = async (init) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    try {
      return await fetch(url, { ...init, signal: controller.signal });
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  };
  const head = await tryFetch({ method: "HEAD" });
  const len = head && head.ok ? parseInt(head.headers.get("content-length") || "0", 10) : 0;
  if (len > 0) return len;
  const ranged = await tryFetch({ method: "GET", headers: { Range: "bytes=0-0" } });
  const total = ranged ? /\/(\d+)\s*$/.exec(ranged.headers.get("content-range") || "") : null;
  return total ? parseInt(total[1], 10) : 0;
}

// fbcdn URLs carry an "efg" param (base64 JSON) describing the stream: type/quality/asset id
function parseFbEfg(rawUrl) {
  try {
    const efg = new URL(rawUrl).searchParams.get("efg") || "";
    if (!efg) return null;
    const json = JSON.parse(atob(efg.replace(/-/g, "+").replace(/_/g, "/")));
    const tag = String(json.vencode_tag || json.tag || "");
    const assetId = String(json.xpv_asset_id || json.video_id || json.asset_id || "");
    const hm = /(\d{3,4})p/.exec(tag);
    return { tag, assetId, height: hm ? parseInt(hm[1], 10) : 0 };
  } catch {
    return null;
  }
}

const FB_HD_KEYS = ["hd_src_no_ratelimit", "hd_src", "playable_url_quality_hd", "browser_native_hd_url"];
const FB_SD_KEYS = ["sd_src_no_ratelimit", "sd_src", "playable_url", "browser_native_sd_url"];

function pickFacebookUrl(html, keys, id) {
  let fallback = "";
  for (const key of keys) {
    const re = new RegExp(`"${key}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"`, "g");
    let m;
    while ((m = re.exec(html))) {
      const url = unescapeJsonString(m[1]);
      if (!/^https?:\/\//i.test(url)) continue;
      const near = html.slice(Math.max(0, m.index - 6000), m.index + 400).includes(id);
      if (near) return url; // belongs to the ACTIVE video
      if (!fallback) fallback = url;
    }
  }
  return fallback;
}

function extractFacebookMedia(html, id) {
  const hd = pickFacebookUrl(html, FB_HD_KEYS, id);
  let sd = pickFacebookUrl(html, FB_SD_KEYS, id);
  if (sd && sd === hd) sd = "";
  let title = "";
  const og = /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']*)["']/i.exec(html);
  if (og) title = cleanFacebookTitle(og[1]);
  if (!title) {
    const near = new RegExp(`"title"\\s*:\\s*\\{\\s*"text"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"`).exec(html);
    if (near) title = cleanFacebookTitle(unescapeJsonString(near[1]));
  }
  if (!title) {
    const tt = /<title[^>]*>([^<]*)<\/title>/i.exec(html);
    if (tt) title = cleanFacebookTitle(tt[1]);
  }
  return { hd, sd, title };
}

// Progressive (video+audio in ONE file) HD/SD links of the active video, like the reference
// downloader did via /video/embed, plus the real title and real size. Runs inside the browser
// session, so it also works for videos that need your Facebook login.
async function resolveFacebookStreams(pageUrl, pageTitleHint) {
  const id = facebookVideoId(pageUrl);
  if (!id) return { items: [], title: "" };
  const sources = [
    `https://www.facebook.com/video/embed?video_id=${id}`,
    `https://www.facebook.com/watch/?v=${id}`,
  ];
  let media = { hd: "", sd: "", title: "" };
  for (const src of sources) {
    const html = await fetchTextWithTimeout(src, 9000);
    if (!html) continue;
    const found = extractFacebookMedia(html, id);
    media = { hd: media.hd || found.hd, sd: media.sd || found.sd, title: media.title || found.title };
    if (media.hd && media.title) break;
  }
  const hint = cleanFacebookTitle(pageTitleHint || "");
  const title = media.title || hint || `Facebook video ${id}`;
  const entries = [
    { url: media.hd, tag: "HD", fallbackHeight: 720 },
    { url: media.sd, tag: "SD", fallbackHeight: 360 },
  ].filter((e) => e.url);
  const items = await Promise.all(
    entries.map(async (e) => {
      const size = await probeRemoteSize(e.url);
      const efg = parseFbEfg(e.url);
      const height = (efg && efg.height) || 0;
      const quality = height ? `${height}p` : e.tag;
      const sizeText = formatMb(size);
      return {
        url: e.url,
        isAudioOnly: false,
        hasAudio: true,
        format: "MP4",
        mimeType: "video/mp4",
        fileSize: size,
        bitrateBps: 0,
        height: height || e.fallbackHeight,
        isHls: false,
        referer: pageUrl,
        label: sizeText ? `${quality} · ${sizeText}` : quality,
        title,
      };
    })
  );
  return { items, title };
}

// Fallback (sniffed network streams): keep ONLY the active video, and only streams that carry audio.
function filterFacebookSniffed(items, pageUrl) {
  const id = facebookVideoId(pageUrl);
  const info = items.map((it) => ({ it, efg: parseFbEfg(it.url) }));
  const kept = info.filter(({ it, efg }) => {
    if (it.isAudioOnly) return false;
    const tag = efg ? efg.tag.toLowerCase() : "";
    if (tag && /dash/.test(tag) && !/progressive/.test(tag)) return false; // video-only / audio-only DASH
    if (efg && efg.assetId && id && efg.assetId !== id) return false; // another video of the page
    return true;
  });
  const unknownOwner = kept.filter(({ efg }) => !(efg && efg.assetId));
  const result = kept.filter(({ efg }) => efg && efg.assetId).map(({ it }) => it);
  // Items whose owner cannot be told are accepted only when unambiguous (a single stream)
  if (unknownOwner.length === 1) result.push(unknownOwner[0].it);
  return result;
}

// Ask yt-dlp (through the desktop app) for the REAL formats of a video page.
async function fetchYtdlpItems(pageUrl, pageTitle) {
  const items = [];
  let error = "";
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 60000);
    const res = await fetch(`${HTTP_BASE}/extract?url=${encodeURIComponent(pageUrl)}`, {
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) {
      error = `FluxGet app returned HTTP ${res.status}`;
    } else {
      const data = await res.json();
      if (data.ok && Array.isArray(data.formats) && data.formats.length > 0) {
        const seen = new Set();
        for (const f of data.formats) {
          const targetUrl = f.format_id ? pageUrl : f.url || pageUrl;
          const key = f.format_id ? `ytdlp:${f.format_id}` : targetUrl;
          if (seen.has(key)) continue;
          seen.add(key);
          const sizeText = formatMb(f.filesize || 0);
          const qual = f.isAudioOnly
            ? `Audio ${(f.ext || "m4a").toUpperCase()}`
            : `${f.height ? `${f.height}p ` : ""}${(f.ext || "mp4").toUpperCase()}`;
          items.push({
            url: targetUrl,
            formatId: f.format_id || undefined,
            isAudioOnly: Boolean(f.isAudioOnly),
            format: (f.ext || "mp4").toUpperCase(),
            mimeType: f.isAudioOnly ? "audio/mp4" : "video/mp4",
            fileSize: f.filesize || 0,
            bitrateBps: 0,
            height: f.height || 0,
            isHls: Boolean(f.isHls),
            referer: pageUrl,
            label: sizeText ? `${qual} · ${sizeText}` : qual,
            title: data.title || pageTitle,
          });
        }
      } else {
        error = String(data.error || "yt-dlp found no downloadable formats").slice(0, 160);
      }
    }
  } catch (err) {
    error = err && err.name === "AbortError" ? "yt-dlp timed out" : "FluxGet app is not reachable";
  }
  return { items, error };
}

function sortStreams(list) {
  list.sort((a, b) => {
    if (Boolean(a.isAudioOnly) !== Boolean(b.isAudioOnly)) return a.isAudioOnly ? 1 : -1;
    return (
      (b.height || 0) - (a.height || 0) ||
      (b.bitrateBps || 0) - (a.bitrateBps || 0) ||
      (b.fileSize || 0) - (a.fileSize || 0)
    );
  });
  return list;
}

// Ads / trackers / tiny files are never the video the user wants.
const JUNK_MEDIA_URL_REGEX =
  /doubleclick|googlesyndication|imasdk|adservice|adsystem|moatads|\/vast\b|[?&/_-]ads?[?&/_.-]|preroll|thumbnail|storyboard|sprite|preview/i;
// ---- Capture rules taken from the reference downloader (generic sites) -----------
// Only successful responses of media-like requests; never images/fonts/scripts.
const NON_MEDIA_REQUEST_TYPES = new Set(["image", "font", "stylesheet", "script", "ping", "csp_report", "websocket"]);
// Names that are never a downloadable video/audio (manifests, favicons, wasm, json, dictionaries...)
const IGNORED_MEDIA_NAME_REGEX = /^manif|^favicon\.ico$|^pem\.msg$|\.wasm$|\.json$|\.dict$/i;
const MIN_GENERIC_MEDIA_BYTES = 512000; // anything smaller is an ad/preview/UI sound

function mediaFileNameFromUrl(rawUrl) {
  try {
    return decodeURIComponent(new URL(rawUrl).pathname.split("/").pop() || "").trim();
  } catch {
    return "";
  }
}

// filename from Content-Disposition (RFC 5987 filename*= first, then filename=)
function fileNameFromContentDisposition(value) {
  if (!value) return "";
  const star = /filename\*\s*=\s*(?:[\w-]+)?'[^']*'([^;]+)/i.exec(value);
  const plain = /filename\s*=\s*"?([^";]+)"?/i.exec(value);
  const raw = star ? star[1] : plain ? plain[1] : "";
  try {
    return decodeURIComponent(raw).trim();
  } catch {
    return raw.trim();
  }
}

function isJunkSniffed(item) {
  if (JUNK_MEDIA_URL_REGEX.test(item.url || "")) return true;
  if (!item.isHls && item.fileSize > 0 && item.fileSize < 300 * 1024) return true;
  return false;
}

// Ask the app to start yt-dlp in the background as soon as a video page opens,
// so the quality list is ready (instantly) when the user clicks the download bar.
const prefetchedAt = new Map();
function prefetchVideoInfo(rawUrl) {
  const url = canonicalVideoUrl(rawUrl);
  if (!VIDEO_SITE_REGEX.test(url)) return;
  const last = prefetchedAt.get(url) || 0;
  if (Date.now() - last < 4 * 60 * 1000) return;
  prefetchedAt.set(url, Date.now());
  fetch(`${HTTP_BASE}/prefetch?url=${encodeURIComponent(url)}`).catch(() => {});
}

const ITAG_LABELS = {
  "18": { label: "360p MP4", format: "MP4", isAudioOnly: false, hasAudio: true, height: 360 },
  "22": { label: "720p MP4", format: "MP4", isAudioOnly: false, hasAudio: true, height: 720 },
  "137": { label: "1080p MP4 (Video Only)", format: "MP4", isAudioOnly: false, hasAudio: false, height: 1080 },
  "136": { label: "720p MP4 (Video Only)", format: "MP4", isAudioOnly: false, hasAudio: false, height: 720 },
  "135": { label: "480p MP4 (Video Only)", format: "MP4", isAudioOnly: false, hasAudio: false, height: 480 },
  "134": { label: "360p MP4 (Video Only)", format: "MP4", isAudioOnly: false, hasAudio: false, height: 360 },
  "160": { label: "144p MP4 (Video Only)", format: "MP4", isAudioOnly: false, hasAudio: false, height: 144 },
  "140": { label: "Audio M4A", format: "M4A", isAudioOnly: true, hasAudio: true, height: 0 },
  "139": { label: "Audio M4A (Low)", format: "M4A", isAudioOnly: true, hasAudio: true, height: 0 },
  "248": { label: "1080p WebM (Video Only)", format: "WebM", isAudioOnly: false, hasAudio: false, height: 1080 },
  "247": { label: "720p WebM (Video Only)", format: "WebM", isAudioOnly: false, hasAudio: false, height: 720 },
  "244": { label: "480p WebM (Video Only)", format: "WebM", isAudioOnly: false, hasAudio: false, height: 480 },
  "251": { label: "Audio Opus", format: "Opus", isAudioOnly: true, hasAudio: true, height: 0 },
  "399": { label: "1080p AV1 (Video Only)", format: "MP4", isAudioOnly: false, hasAudio: false, height: 1080 },
  "401": { label: "2160p 4K AV1 (Video Only)", format: "MP4", isAudioOnly: false, hasAudio: false, height: 2160 },
  "313": { label: "2160p 4K WebM (Video Only)", format: "WebM", isAudioOnly: false, hasAudio: false, height: 2160 },
  "271": { label: "1440p WebM (Video Only)", format: "WebM", isAudioOnly: false, hasAudio: false, height: 1440 },
};

function formatMb(bytes) {
  if (!bytes || bytes <= 0) return "";
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

function formatDurationHuman(totalSec) {
  const s = Math.round(Number(totalSec) || 0);
  if (s <= 0) return "";
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) return `${hrs} hr ${mins} min`;
  if (mins > 0) return `${mins} min ${secs} sec`;
  return `${secs} sec`;
}

function sameOriginAndPath(a, b) {
  try {
    const ua = new URL(a);
    const ub = new URL(b);
    return ua.origin === ub.origin && ua.pathname === ub.pathname;
  } catch {
    return a === b;
  }
}

function isHashOrGenericFilename(name) {
  const clean = (name || "").trim();
  if (!clean) return true;
  const low = clean.toLowerCase();
  if (["download", "download.bin", "file.bin", "blob", "index.html"].includes(low)) {
    return true;
  }
  const hasRealExt = /\.[a-z0-9]{1,8}$/i.test(clean);
  if (!hasRealExt) {
    if (/^[a-f0-9-]{20,}$/i.test(clean) || /^[a-z0-9_-]{24,}$/i.test(clean)) {
      return true;
    }
  }
  return false;
}

function parseDispositionFilename(disp) {
  if (!disp) return "";
  const starMatch = disp.match(/filename\*\s*=\s*(?:UTF-8''|utf-8'')?["']?([^"';\r\n]+)["']?/i);
  if (starMatch && starMatch[1]) {
    try {
      return decodeURIComponent(starMatch[1].trim()).split(/[\\/]/).pop() || "";
    } catch {
      return starMatch[1].trim().split(/[\\/]/).pop() || "";
    }
  }
  const plainMatch = disp.match(/filename\s*=\s*["']?([^"';\r\n]+)["']?/i);
  if (plainMatch && plainMatch[1]) {
    const raw = plainMatch[1].trim();
    try {
      return (raw.includes("%") ? decodeURIComponent(raw) : raw).split(/[\\/]/).pop() || "";
    } catch {
      return raw.split(/[\\/]/).pop() || "";
    }
  }
  return "";
}

function extractBestFilename(rawUrl, itemFilename) {
  if (itemFilename) {
    const base = itemFilename.split(/[\\/]/).pop() || "";
    if (base && !isHashOrGenericFilename(base)) {
      return base;
    }
  }
  try {
    const u = new URL(rawUrl);
    for (const key of ["rscd", "response-content-disposition", "content-disposition"]) {
      const val = u.searchParams.get(key);
      if (val) {
        const parsed = parseDispositionFilename(val);
        if (parsed && !isHashOrGenericFilename(parsed)) return parsed;
      }
    }
    for (const key of ["filename", "file", "name", "download"]) {
      const val = u.searchParams.get(key);
      if (val && !isHashOrGenericFilename(val) && !/^https?:/i.test(val)) {
        return val.split(/[\\/]/).pop() || "";
      }
    }
    const seg = u.pathname.split("/").filter(Boolean).pop() || "";
    let decoded = seg;
    try {
      decoded = decodeURIComponent(seg);
    } catch {
      decoded = seg;
    }
    if (decoded && !isHashOrGenericFilename(decoded)) {
      return decoded;
    }
  } catch {
    // ignore URL parse failure
  }
  return "";
}

async function getCookieHeaderForUrl(targetUrl, fallbackReferer) {
  try {
    if (!chrome.cookies?.getAll || !targetUrl) return "";
    const cookies = await chrome.cookies.getAll({ url: targetUrl });
    if (cookies && cookies.length > 0) {
      return cookies.map((c) => `${c.name}=${c.value}`).join("; ");
    }
    if (fallbackReferer && /^https?:\/\//i.test(fallbackReferer)) {
      const refCookies = await chrome.cookies.getAll({ url: fallbackReferer });
      if (refCookies && refCookies.length > 0) {
        return refCookies.map((c) => `${c.name}=${c.value}`).join("; ");
      }
    }
  } catch {
    // ignore cookie read failures
  }
  return "";
}

async function getConfig() {
  const localCfg = await chrome.storage.local.get({
    paused: false,
    excludedDomains: ["reddit.com"],
    excludedExtensions: [".dat", ".json", ".tmp"],
    minSizeKb: 64,
  });
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 700);
    const res = await fetch(`${HTTP_BASE}/status`, { signal: controller.signal });
    clearTimeout(timer);
    if (res.ok) {
      const desktop = await res.json();
      return {
        paused: Boolean(localCfg.paused || desktop.interceptionPaused),
        excludedDomains: Array.isArray(desktop.excludedDomains)
          ? desktop.excludedDomains
          : localCfg.excludedDomains,
        excludedExtensions: Array.isArray(desktop.excludedExtensions)
          ? desktop.excludedExtensions
          : localCfg.excludedExtensions,
        minSizeKb: typeof desktop.minSizeKb === "number" ? desktop.minSizeKb : localCfg.minSizeKb,
      };
    }
  } catch {
    // Desktop app may not be running
  }
  return localCfg;
}

function sendToDesktopApp(payload) {
  return new Promise((resolve) => {
    try {
      const ws = new WebSocket(WS_ENDPOINT);
      const timer = setTimeout(() => {
        ws.close();
        resolve(false);
      }, 1500);
      ws.onopen = () => {
        ws.send(JSON.stringify(payload));
        clearTimeout(timer);
        setTimeout(() => ws.close(), 100);
        resolve(true);
      };
      ws.onerror = async () => {
        clearTimeout(timer);
        try {
          const res = await fetch(`${HTTP_BASE}/download`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
          resolve(res.ok);
        } catch {
          resolve(false);
        }
      };
    } catch {
      resolve(false);
    }
  });
}

async function probeDirectStream(url) {
  if (!url || !/^https?:\/\//i.test(url)) {
    return { ok: false, size: 0, mimeType: "" };
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    let res = await fetch(url, {
      method: "HEAD",
      credentials: "include",
      signal: controller.signal,
    });
    if (res.status === 405 || res.status === 501 || res.status === 403 || !res.headers.get("content-length")) {
      try {
        const rangeRes = await fetch(url, {
          method: "GET",
          headers: { Range: "bytes=0-0" },
          credentials: "include",
          signal: controller.signal,
        });
        if (rangeRes.ok || rangeRes.status === 206) {
          res = rangeRes;
        }
      } catch {
        // keep HEAD response
      }
    }
    clearTimeout(timer);
    if (!res.ok && res.status !== 206) {
      return { ok: false, size: 0, mimeType: "" };
    }
    const mimeType = (res.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    if (mimeType.startsWith("text/html") || mimeType.startsWith("application/json")) {
      return { ok: false, size: 0, mimeType };
    }
    const rangeTotal = res.headers.get("content-range")?.match(/\/(\d+)\s*$/)?.[1];
    const len = parseInt(rangeTotal || res.headers.get("content-length") || "0", 10);
    return {
      ok: true,
      size: Number.isFinite(len) && len > 0 ? len : 0,
      mimeType,
    };
  } catch {
    return { ok: false, size: 0, mimeType: "" };
  }
}

function parseM3u8Manifest(m3u8Url, text) {
  if (!text || !text.includes("#EXTM3U")) return [];
  const items = [];

  if (text.includes("#EXT-X-STREAM-INF")) {
    const lines = text.split(/\r?\n/).map((l) => l.trim());
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line.startsWith("#EXT-X-STREAM-INF:")) continue;
      let nextUri = "";
      for (let j = i + 1; j < lines.length; j++) {
        if (lines[j] && !lines[j].startsWith("#")) {
          nextUri = lines[j];
          break;
        }
      }
      if (!nextUri) continue;
      let resolvedUrl = nextUri;
      try {
        resolvedUrl = new URL(nextUri, m3u8Url).toString();
      } catch {
        continue;
      }
      const resMatch = line.match(/RESOLUTION=(\d+)x(\d+)/i);
      const bwMatch = line.match(/(?:AVERAGE-)?BANDWIDTH=(\d+)/i);
      const width = resMatch ? parseInt(resMatch[1], 10) : 0;
      const height = resMatch ? parseInt(resMatch[2], 10) : 0;
      const bwBps = bwMatch ? parseInt(bwMatch[1], 10) : 0;
      const kbps = bwBps > 0 ? Math.round(bwBps / 1000) : 0;

      let label = "HLS Stream";
      if (height > 0 && kbps > 0) {
        label = `${height}p HLS · ${kbps} Kbps (${width}x${height})`;
      } else if (width > 0 && height > 0) {
        label = `${height}p HLS · ${width}x${height}`;
      } else if (kbps > 0) {
        label = `HLS · ${kbps} Kbps`;
      }

      items.push({
        url: resolvedUrl,
        mimeType: "application/x-mpegURL",
        format: "MP4",
        fileSize: 0,
        bitrateBps: bwBps,
        isAudioOnly: false,
        isHls: true,
        height,
        label,
      });
    }
    items.sort((a, b) => (b.height || 0) - (a.height || 0) || (b.bitrateBps || 0) - (a.bitrateBps || 0));
    return items;
  }

  // Media playlist: sum segment durations ("2 min 20 sec")
  let totalSec = 0;
  let segCount = 0;
  const infMatches = text.matchAll(/#EXTINF:\s*([\d.]+)/gi);
  for (const m of infMatches) {
    totalSec += parseFloat(m[1]) || 0;
    segCount += 1;
  }
  const durText = formatDurationHuman(totalSec);
  const resInUrl = m3u8Url.match(/(?:^|[^0-9])(2160|1440|1080|720|480|360|240)p?(?:[^0-9]|$)/i);
  const height = resInUrl ? parseInt(resInUrl[1], 10) : 0;
  const qualPrefix = height >= 240 ? `${height}p HLS` : "HLS Stream";
  const label = durText
    ? `${qualPrefix} · ${durText}`
    : segCount > 0
    ? `${qualPrefix} · ${segCount} segments`
    : qualPrefix;

  return [
    {
      url: m3u8Url,
      mimeType: "application/x-mpegURL",
      format: "MP4",
      fileSize: 0,
      bitrateBps: 0,
      isAudioOnly: false,
      isHls: true,
      height,
      label,
    },
  ];
}

function parseMpdManifest(mpdUrl, text) {
  if (!text || !/<MPD[\s>]/i.test(text)) return [];
  const items = [];
  const seen = new Set();
  const repRegex = /<Representation\b([^>]*)>([\s\S]*?)<\/Representation>/gi;
  let match;
  while ((match = repRegex.exec(text)) !== null) {
    const attrs = match[1] || "";
    const body = match[2] || "";
    const bw = parseInt((attrs.match(/bandwidth=["'](\d+)["']/i) || [])[1] || "0", 10);
    const width = parseInt((attrs.match(/width=["'](\d+)["']/i) || [])[1] || "0", 10);
    const height = parseInt((attrs.match(/height=["'](\d+)["']/i) || [])[1] || "0", 10);
    const mime = ((attrs.match(/mimeType=["']([^"']+)["']/i) || [])[1] || "").toLowerCase();
    const baseMatch = body.match(/<BaseURL[^>]*>([^<]+)<\/BaseURL>/i);

    let targetUrl = mpdUrl;
    let isDirectMp4 = false;
    if (baseMatch && baseMatch[1]) {
      try {
        targetUrl = new URL(baseMatch[1].trim(), mpdUrl).toString();
        isDirectMp4 = /\.mp4(\?|$)/i.test(targetUrl) || mime.includes("mp4");
      } catch {
        targetUrl = mpdUrl;
      }
    }

    const isAudio = mime.startsWith("audio/");
    const kbps = bw > 0 ? Math.round(bw / 1000) : 0;
    const dedupe = `${targetUrl}|${height}|${kbps}|${isAudio ? "a" : "v"}`;
    if (seen.has(dedupe)) continue;
    seen.add(dedupe);

    const ext = isAudio ? "M4A" : mime.includes("webm") ? "WebM" : "MP4";
    let label;
    if (isAudio) {
      label = kbps > 0 ? `Audio ${ext} · ${kbps} Kbps` : `Audio ${ext}`;
    } else if (height > 0 && kbps > 0) {
      label = `${height}p ${ext} · ${kbps} Kbps`;
    } else if (height > 0) {
      label = `${height}p ${ext}`;
    } else if (kbps > 0) {
      label = `DASH ${ext} · ${kbps} Kbps`;
    } else {
      label = `DASH ${ext}`;
    }

    items.push({
      url: targetUrl,
      mimeType: mime || (isAudio ? "audio/mp4" : "video/mp4"),
      format: ext,
      fileSize: 0,
      bitrateBps: bw,
      isAudioOnly: isAudio,
      isHls: !isDirectMp4 || targetUrl === mpdUrl,
      height,
      label,
    });
  }

  if (items.length === 0) {
    items.push({
      url: mpdUrl,
      mimeType: "application/dash+xml",
      format: "MP4",
      fileSize: 0,
      bitrateBps: 0,
      isAudioOnly: false,
      isHls: true,
      height: 0,
      label: "DASH Stream",
    });
  }

  items.sort((a, b) => (b.height || 0) - (a.height || 0) || (b.bitrateBps || 0) - (a.bitrateBps || 0));
  return items;
}

function storeTabMediaItem(tabId, key, entry) {
  if (tabId < 0 || !entry?.url) return;
  if (!tabMediaMap.has(tabId)) {
    tabMediaMap.set(tabId, new Map());
  }
  const perTab = tabMediaMap.get(tabId);
  const existing = perTab.get(key);
  perTab.set(key, {
    ...(existing || {}),
    ...entry,
    fileSize: Math.max(entry.fileSize || 0, existing?.fileSize || 0),
    capturedAt: Date.now(),
  });
}

async function expandManifestUrl(manifestUrl, kindHint) {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(manifestUrl, {
      method: "GET",
      credentials: "include",
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const text = await res.text();
    if (text.includes("#EXTM3U") || kindHint === "m3u8") {
      return parseM3u8Manifest(manifestUrl, text);
    }
    if (/<MPD[\s>]/i.test(text) || kindHint === "mpd") {
      return parseMpdManifest(manifestUrl, text);
    }
    return [];
  } catch {
    return [];
  }
}

const expandedManifestCache = new Set();

// Passively sniff media URLs per tab via webRequest with real Content-Range, clen & manifest auto-expansion
chrome.webRequest.onHeadersReceived.addListener(
  (details) => {
    if (details.tabId < 0) return;
    // Reference-downloader rules: successful responses only, never images/fonts/scripts
    if (details.statusCode !== 200 && details.statusCode !== 206) return;
    if (NON_MEDIA_REQUEST_TYPES.has(details.type)) return;

    const urlLow = details.url.toLowerCase();
    // Skip individual HLS/DASH media chunks (.ts / .m4s / seg_1) when playlists exist
    if (SEGMENT_CHUNK_REGEX.test(details.url) && !urlLow.includes(".m3u8") && !urlLow.includes(".mpd")) {
      return;
    }

    const contentTypeHeader = details.responseHeaders?.find(
      (h) => h.name.toLowerCase() === "content-type"
    );
    const contentLengthHeader = details.responseHeaders?.find(
      (h) => h.name.toLowerCase() === "content-length"
    );
    const contentRangeHeader = details.responseHeaders?.find(
      (h) => h.name.toLowerCase() === "content-range"
    );

    const mime = contentTypeHeader?.value?.split(";")[0]?.trim()?.toLowerCase() || "";
    const serverHeader = details.responseHeaders?.find((h) => h.name.toLowerCase() === "server");
    const dispositionHeader = details.responseHeaders?.find(
      (h) => h.name.toLowerCase() === "content-disposition"
    );
    if (/DCLK-AdSvr/i.test(serverHeader?.value || "")) return; // DoubleClick ad server
    const rangeTotalMatch = contentRangeHeader?.value?.match(/\/(\d+)\s*$/);
    const headerSize = rangeTotalMatch
      ? parseInt(rangeTotalMatch[1], 10)
      : contentLengthHeader
      ? parseInt(contentLengthHeader.value || "0", 10)
      : 0;

    const isGoogleVideo = details.url.includes("googlevideo.com/videoplayback");
    const isHls = urlLow.includes(".m3u8") || mime.includes("mpegurl");
    const isMpd = urlLow.includes(".mpd") || mime.includes("dash+xml");
    const isMediaUrl =
      MEDIA_EXT_REGEX.test(details.url) ||
      MEDIA_MIME_REGEX.test(mime) ||
      isGoogleVideo ||
      isHls ||
      isMpd;

    if (!isMediaUrl) return;

    // Generic sites only (YouTube keeps its own rules): MPEG-TS style segments and ignored names
    if (!isGoogleVideo && !isHls && !isMpd) {
      if (mime === "video/mp2t" || mime === "video/f4f") return;
      const nameLow = mediaFileNameFromUrl(details.url).toLowerCase();
      if (IGNORED_MEDIA_NAME_REGEX.test(nameLow)) return;
      if (JUNK_MEDIA_URL_REGEX.test(details.url)) return;
    }

    let fullUrl = details.url;
    let size = Number.isFinite(headerSize) ? headerSize : 0;
    let label = "";
    let format = "MP4";
    let isAudioOnly = false;
    let height = 0;
    let dedupeKey = details.url;
    const frameReferer = details.initiator || details.documentUrl || tabUrlMap.get(details.tabId) || "";

    if (isGoogleVideo) {
      try {
        const u = new URL(details.url);
        const itag = u.searchParams.get("itag") || "";
        const clen = parseInt(u.searchParams.get("clen") || "0", 10);
        if (Number.isFinite(clen) && clen > 0) size = clen;
        u.searchParams.delete("range");
        u.searchParams.delete("rn");
        u.searchParams.delete("rbuf");
        fullUrl = u.toString();
        dedupeKey = `yt:${itag}`;
        const known = ITAG_LABELS[itag];
        if (known) {
          label = known.label;
          format = known.format;
          isAudioOnly = known.isAudioOnly;
          height = known.height || 0;
        } else {
          isAudioOnly = mime.startsWith("audio/");
          format = mime.includes("webm") ? "WebM" : isAudioOnly ? "M4A" : "MP4";
          label = `${isAudioOnly ? "Audio" : "Video"} ${format}`;
        }
      } catch {
        // fallback below
      }
    } else {
      // Strip Facebook / Instagram / CDN byte-range query parameters so URL fetches the full video
      try {
        const u = new URL(details.url);
        const hadByteParams =
          u.searchParams.has("bytestart") ||
          u.searchParams.has("byteend") ||
          u.searchParams.has("range");
        if (hadByteParams) {
          u.searchParams.delete("bytestart");
          u.searchParams.delete("byteend");
          u.searchParams.delete("range");
          fullUrl = u.toString();
          dedupeKey = fullUrl;
        }
      } catch {
        // keep original URL
      }
    }

    // Ignore tiny media clips / UI sound effects / animation blobs under 64 KB AFTER checking clen & manifests
    if (isGoogleVideo) {
      if (size > 0 && size < 64 * 1024) return;
    } else if (!isHls && !isMpd) {
      if (size > 0 && size < MIN_GENERIC_MEDIA_BYTES) return;
      if (/\.(wmv|asf)(\?|$)/i.test(details.url) && size > 0 && size <= 2560000) return;
    }
    const dispositionName = fileNameFromContentDisposition(dispositionHeader?.value || "");

    if (!label) {
      format = isHls || isMpd
        ? "MP4"
        : urlLow.includes(".webm") || mime.includes("webm")
        ? "WebM"
        : mime.startsWith("audio/") || /\.(m4a|mp3|aac|ogg)(\?|$)/i.test(details.url)
        ? "M4A"
        : "MP4";
      isAudioOnly = format === "M4A";
      label = isHls ? "HLS Stream" : isMpd ? "DASH Stream" : format;
    }

    const sizeText = formatMb(size);
    storeTabMediaItem(details.tabId, dedupeKey, {
      url: fullUrl,
      mimeType: mime || (isAudioOnly ? "audio/mp4" : "video/mp4"),
      format,
      fileSize: size,
      bitrateBps: 0,
      height,
      isAudioOnly,
      isHls: isHls || isMpd,
      referer: frameReferer,
      tabUrl: tabUrlMap.get(details.tabId) || "",
      fileName: dispositionName || undefined,
      label: sizeText ? `${label} · ${sizeText}` : isHls || isMpd ? label : `${label} · Stream`,
    });

    // Proactively expand master .m3u8 / .mpd in background so all qualities are ready instantly
    if ((isHls || isMpd) && !expandedManifestCache.has(fullUrl)) {
      expandedManifestCache.add(fullUrl);
      if (expandedManifestCache.size > 300) {
        const first = expandedManifestCache.values().next().value;
        expandedManifestCache.delete(first);
      }
      expandManifestUrl(fullUrl, isMpd ? "mpd" : "m3u8").then((variants) => {
        for (const v of variants) {
          storeTabMediaItem(details.tabId, `manifest:${v.url}`, {
            ...v,
            referer: frameReferer,
            tabUrl: tabUrlMap.get(details.tabId) || "",
          });
        }
      });
    }
  },
  { urls: ["<all_urls>"] },
  ["responseHeaders"]
);

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.url) {
    const prev = tabUrlMap.get(tabId);
    tabUrlMap.set(tabId, changeInfo.url);
    if (prev && !sameOriginAndPath(prev, changeInfo.url)) {
      tabMediaMap.delete(tabId);
    }
  }
  const openedUrl = changeInfo.url || (changeInfo.status === "complete" ? tab?.url : "");
  if (openedUrl && VIDEO_SITE_REGEX.test(openedUrl)) {
    prefetchVideoInfo(openedUrl);
  }
});

chrome.tabs.onRemoved.addListener((tabId) => {
  tabMediaMap.delete(tabId);
  tabUrlMap.delete(tabId);
});

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "fluxget-download-link",
    title: "Download with FluxGet",
    contexts: ["link", "video", "audio", "image"],
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== "fluxget-download-link") return;
  const targetUrl = info.linkUrl || info.srcUrl;
  if (!targetUrl) return;
  const isMagnet = /^magnet:\?/i.test(targetUrl);
  const isTorrent = isMagnet || /\.torrent(\?|$)/i.test(targetUrl);
  const cookies = isMagnet ? "" : await getCookieHeaderForUrl(targetUrl, tab?.url || "");
  await sendToDesktopApp({
    url: targetUrl,
    referer: tab?.url || "",
    cookies,
    filename: isMagnet ? "" : extractBestFilename(targetUrl, ""),
    isTorrent,
    source: "context-menu",
  });
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === "BYPASS_STATE") {
    bypassActive = Boolean(msg.active);
    sendResponse({ ok: true });
    return;
  }

  if (msg.type === "RESET_TAB_MEDIA") {
    const tabId = sender.tab?.id;
    if (tabId !== undefined) {
      const prev = tabUrlMap.get(tabId);
      if (msg.pageUrl && (!prev || !sameOriginAndPath(prev, msg.pageUrl))) {
        tabMediaMap.delete(tabId);
      }
      if (msg.pageUrl) tabUrlMap.set(tabId, msg.pageUrl);
    }
    sendResponse({ ok: true });
    return;
  }

  if (msg.type === "MANIFEST_CAPTURED") {
    const tabId = sender.tab?.id;
    if (tabId !== undefined && msg.url && msg.body) {
      const parsed =
        msg.kind === "mpd"
          ? parseMpdManifest(msg.url, msg.body)
          : parseM3u8Manifest(msg.url, msg.body);
      for (const item of parsed) {
        storeTabMediaItem(tabId, `manifest:${item.url}`, {
          ...item,
          referer: msg.pageUrl || sender.tab?.url || "",
          tabUrl: sender.tab?.url || msg.pageUrl || "",
          title: msg.title || "",
        });
      }
    }
    sendResponse({ ok: true });
    return;
  }

  if (msg.type === "GET_VIDEO_FORMATS") {
    (async () => {
      const tabId = sender.tab?.id;
      const pageUrl = canonicalVideoUrl(msg.pageUrl || sender.tab?.url || "");
      const directSrc = msg.directSrc || "";
      const sourceUrls = Array.isArray(msg.sourceUrls) ? msg.sourceUrls : [];
      const metaUrls = Array.isArray(msg.metaUrls) ? msg.metaUrls : [];
      const pageTitle = msg.pageTitle || "";

      // 0. Known video platforms (YouTube, Dailymotion, Facebook, Instagram, TikTok, X...):
      //    yt-dlp gives the REAL qualities. Sniffed network requests there are mostly ads,
      //    previews and partial chunks, so they are only a fallback.
      let ytdlpError = "";
      const onFacebook = isFacebookUrl(pageUrl);
      if (onFacebook) {
        const fbRes = await resolveFacebookStreams(pageUrl, pageTitle);
        if (fbRes.items.length > 0) {
          sendResponse({
            ok: true,
            source: "facebook",
            title: fbRes.title,
            streams: sortStreams(fbRes.items),
          });
          return;
        }
      }
      if (pageUrl && VIDEO_SITE_REGEX.test(pageUrl)) {
        const yt = await fetchYtdlpItems(pageUrl, pageTitle);
        if (yt.items.length > 0) {
          sendResponse({
            ok: true,
            source: "yt-dlp",
            title: yt.items[0].title || pageTitle,
            streams: sortStreams(yt.items).slice(0, 12),
          });
          return;
        }
        ytdlpError = yt.error;
      }

      // 1. Sniffed streams (generic sites, or fallback when yt-dlp could not help): gather all sniffed manifests (.m3u8/.mpd) & network streams immediately
      const rawSniffed =
        tabId !== undefined && tabMediaMap.has(tabId)
          ? Array.from(tabMediaMap.get(tabId).values()).filter(
              (entry) => Date.now() - (entry.capturedAt || 0) < 30 * 60 * 1000
            )
          : [];

      const candidateUrls = new Set();
      [directSrc, ...sourceUrls, ...metaUrls].forEach((u) => {
        if (typeof u === "string" && /^https?:\/\//i.test(u)) {
          candidateUrls.add(u);
        }
      });

      const resolvedItems = [];
      const seenUrls = new Set();

      // Expand any DOM or sniffed manifest URLs that haven't expanded yet
      const manifestsToExpand = new Set();
      for (const u of candidateUrls) {
        if (/\.(m3u8|mpd)(\?|$)/i.test(u)) manifestsToExpand.add(u);
      }
      for (const s of rawSniffed) {
        if (
          (s.isHls || /\.(m3u8|mpd)(\?|$)/i.test(s.url)) &&
          !s.bitrateBps &&
          !s.height &&
          !expandedManifestCache.has(s.url)
        ) {
          manifestsToExpand.add(s.url);
        }
      }

      for (const mUrl of Array.from(manifestsToExpand).slice(0, 4)) {
        expandedManifestCache.add(mUrl);
        const expanded = await expandManifestUrl(
          mUrl,
          /\.mpd(\?|$)/i.test(mUrl) ? "mpd" : "m3u8"
        );
        for (const variant of expanded) {
          if (!seenUrls.has(variant.url)) {
            seenUrls.add(variant.url);
            resolvedItems.push({
              ...variant,
              referer: pageUrl,
              title: pageTitle,
            });
          }
        }
      }

      // Add all parsed/expanded sniffed items from tabMediaMap (preferring already-expanded variants over raw master playlists)
      const hasExpandedVariants =
        resolvedItems.some((i) => i.height > 0 || i.bitrateBps > 0) ||
        rawSniffed.some((i) => i.height > 0 || i.bitrateBps > 0);

      for (const item of rawSniffed) {
        if (seenUrls.has(item.url)) continue;
        // Skip generic unexpanded master label if we already have specific resolution/bitrate items for the tab
        if (hasExpandedVariants && (item.label === "HLS Stream" || item.label === "DASH Stream")) {
          continue;
        }
        seenUrls.add(item.url);
        resolvedItems.push({
          ...item,
          title: item.title || (item.fileName ? item.fileName.replace(/\.[^./\\]+$/, "") : "") || pageTitle,
        });
      }

      // Probe direct DOM / meta candidate URLs (HEAD + Range 0-0)
      for (const candUrl of candidateUrls) {
        if (/\.(m3u8|mpd)(\?|$)/i.test(candUrl) || seenUrls.has(candUrl)) continue;
        const probe = await probeDirectStream(candUrl);
        if (!probe.ok) continue;
        seenUrls.add(candUrl);
        const sizeText = formatMb(probe.size);
        const isAudio =
          probe.mimeType.startsWith("audio/") || /\.(m4a|mp3|aac|ogg)(\?|$)/i.test(candUrl);
        const ext = isAudio
          ? "M4A"
          : probe.mimeType.includes("webm") || candUrl.includes(".webm")
          ? "WebM"
          : "MP4";
        resolvedItems.push({
          url: candUrl,
          format: ext,
          mimeType: probe.mimeType || (isAudio ? "audio/mp4" : "video/mp4"),
          fileSize: probe.size,
          bitrateBps: 0,
          height: 0,
          isAudioOnly: isAudio,
          isHls: false,
          referer: pageUrl,
          title: pageTitle,
          label: sizeText ? `${ext} · ${sizeText}` : `${ext} · Direct`,
        });
      }

      // Remove ads / previews / tiny files from the sniffed list
      for (let i = resolvedItems.length - 1; i >= 0; i--) {
        if (isJunkSniffed(resolvedItems[i])) resolvedItems.splice(i, 1);
      }
      if (onFacebook) {
        const only = filterFacebookSniffed(resolvedItems, pageUrl);
        resolvedItems.length = 0;
        resolvedItems.push(...only);
      }

      sortStreams(resolvedItems);

      if (resolvedItems.length === 0) {
        sendResponse({
          ok: true,
          source: "none",
          title: pageTitle,
          streams: [],
          reason: ytdlpError
            ? `Could not read this video (${ytdlpError}). It may be private or need a login.`
            : "Play the video for 1-2 seconds and click Refresh streams.",
        });
        return;
      }

      sendResponse({
        ok: true,
        source: "sniffed",
        title: pageTitle,
        streams: resolvedItems.slice(0, 12),
      });
    })();
    return true;
  }

  if (msg.type === "SNIFFED_MEDIA") {
    (async () => {
      const payload = { ...(msg.payload || {}) };
      if (payload.url && !payload.cookies) {
        const cookies = await getCookieHeaderForUrl(payload.url, payload.referer || "");
        if (cookies) payload.cookies = cookies;
      }
      const sent = await sendToDesktopApp(payload);
      sendResponse({ sent });
    })();
    return true;
  }

  if (msg.type === "OPEN_MAGNET") {
    (async () => {
      if (bypassActive || !msg.url) {
        sendResponse({ sent: false });
        return;
      }
      const cfg = await getConfig();
      if (cfg.paused) {
        sendResponse({ sent: false });
        return;
      }
      let dnName = "";
      try {
        const u = new URL(msg.url);
        const dn = u.searchParams.get("dn");
        if (dn && dn.trim()) dnName = dn.trim();
      } catch {
        // ignore
      }
      const sent = await sendToDesktopApp({
        url: msg.url,
        referer: msg.referer || "",
        filename: dnName || msg.title || "",
        isTorrent: true,
        source: "magnet-click",
      });
      sendResponse({ sent });
    })();
    return true;
  }

  if (msg.type === "CHECK_WS_STATUS") {
    fetch(`${HTTP_BASE}/status`)
      .then((r) => sendResponse({ connected: r.ok }))
      .catch(() => sendResponse({ connected: false }));
    return true;
  }
});

chrome.downloads.onCreated.addListener(async (item) => {
  if (!item || typeof item.id !== "number") return;
  if (bypassActive) return;
  if (processedDownloadIds.has(item.id)) return;

  // Ignore historical/completed/interrupted items replayed when the browser boots
  if (item.state && item.state !== "in_progress") return;

  // Ignore downloads initiated by extensions/browser internals
  if (item.byExtensionId) return;

  // Ignore old download records replayed from browser history (>15s old)
  if (item.startTime) {
    const startedAt = Date.parse(item.startTime);
    if (Number.isFinite(startedAt) && Date.now() - startedAt > 15000) {
      return;
    }
  }

  const targetUrl = item.finalUrl || item.url || "";
  let urlObj;
  try {
    urlObj = new URL(targetUrl);
  } catch {
    return;
  }

  // Only intercept real HTTP/HTTPS/FTP network downloads (skip blob:, data:, chrome-extension:, edge:, file:)
  if (!["http:", "https:", "ftp:"].includes(urlObj.protocol)) return;

  const hostLow = urlObj.hostname.toLowerCase();
  const pathLow = urlObj.pathname.toLowerCase();

  // Ignore internal browser component/extension updates
  if (
    /\.(crx|crx3|pexe|nexe|pak)$/i.test(pathLow) ||
    hostLow === "clients2.googleusercontent.com" ||
    hostLow === "update.googleapis.com" ||
    hostLow === "msedge.api.cdp.microsoft.com" ||
    (hostLow === "edgedl.me.gvt1.com" && pathLow.includes("chrome_component"))
  ) {
    return;
  }

  // Ignore webpage documents & API JSON payloads mistakenly queued at browser startup
  const mimeLow = (item.mime || "").split(";")[0].trim().toLowerCase();
  if (mimeLow === "text/html" || mimeLow === "application/xhtml+xml" || mimeLow === "application/json") {
    return;
  }

  // During initial browser cold-start grace window, skip orphan background downloads without a referrer or known size
  if (Date.now() < startupGraceUntil && !item.referrer && (!item.fileSize || item.fileSize <= 0)) {
    return;
  }

  const cfg = await getConfig();
  if (cfg.paused) return;

  if (cfg.excludedDomains.some((d) => hostLow.includes(d.toLowerCase()))) return;
  if (cfg.excludedExtensions.some((ext) => pathLow.endsWith(ext.toLowerCase()))) return;
  if (item.fileSize > 0 && item.fileSize < cfg.minSizeKb * 1024) return;

  processedDownloadIds.add(item.id);
  if (processedDownloadIds.size > 200) {
    const first = processedDownloadIds.values().next().value;
    processedDownloadIds.delete(first);
  }

  const isTorrent = pathLow.endsWith(".torrent") || mimeLow === "application/x-bittorrent";
  const resolvedName = extractBestFilename(targetUrl, item.filename || "");
  const cookies = await getCookieHeaderForUrl(targetUrl, item.referrer || "");

  const sent = await sendToDesktopApp({
    url: targetUrl,
    filename: resolvedName,
    referer: item.referrer || "",
    cookies,
    mimeType: item.mime || "",
    fileSize: item.fileSize || 0,
    isTorrent,
  });

  if (sent) {
    chrome.downloads.cancel(item.id);
  }
});
```

### `browser-extension/content.js`

```javascript
// Hold Delete key to temporarily bypass FluxGet interception
let deleteBypassHeld = false;
window.addEventListener("keydown", (e) => {
  if (e.key === "Delete") {
    deleteBypassHeld = true;
    chrome.runtime.sendMessage({ type: "BYPASS_STATE", active: true });
  }
});

window.addEventListener("keyup", (e) => {
  if (e.key === "Delete") {
    deleteBypassHeld = false;
    chrome.runtime.sendMessage({ type: "BYPASS_STATE", active: false });
  }
});

// Intercept magnet:? clicks directly so they open in FluxGet instead of uTorrent
document.addEventListener(
  "click",
  (e) => {
    if (deleteBypassHeld || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
      return;
    }
    const target = e.target;
    const anchor = target && target.closest ? target.closest("a[href]") : null;
    if (!anchor) return;
    const rawHref = (anchor.getAttribute("href") || anchor.href || "").trim();
    if (!/^magnet:\?/i.test(rawHref)) return;

    e.preventDefault();
    e.stopPropagation();

    chrome.runtime.sendMessage(
      {
        type: "OPEN_MAGNET",
        url: rawHref,
        referer: window.location.href,
        title: (anchor.textContent || "").trim(),
      },
      (res) => {
        if (chrome.runtime.lastError || !res || !res.sent) {
          // FluxGet desktop app is closed or paused: fall back to system protocol handler
          window.location.assign(rawHref);
        }
      }
    );
  },
  true
);

const VIDEO_PLATFORM_REGEX =
  /(?:youtube\.com|youtu\.be|vimeo\.com|dailymotion\.com|dai\.ly|twitch\.tv|tiktok\.com|facebook\.com|fb\.watch|instagram\.com|x\.com|twitter\.com|reddit\.com|rumble\.com|streamable\.com|bilibili\.com)/i;
const ON_PLATFORM = VIDEO_PLATFORM_REGEX.test(window.location.hostname);

// Link patterns that point to ONE specific video (used to find the real video URL of a feed item)
const VIDEO_PERMALINK_REGEX =
  /(?:youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/|facebook\.com\/(?:[^?#]*\/)?(?:reel|reels|videos?)\/|facebook\.com\/watch\/?\?v=|fb\.watch\/|instagram\.com\/(?:reel|reels|p|tv)\/|tiktok\.com\/@[^/]+\/video\/|(?:x|twitter)\.com\/[^/]+\/status\/\d+|dailymotion\.com\/video\/|vimeo\.com\/\d+|twitch\.tv\/(?:videos|[^/]+\/clip)\/|reddit\.com\/r\/[^/]+\/comments\/|rumble\.com\/v|streamable\.com\/\w+)/i;

const DEDICATED_VIDEO_ROUTE_REGEX =
  /(?:youtube\.com\/(?:watch|shorts|live)|youtu\.be\/|vimeo\.com\/\d+|dailymotion\.com\/video|twitch\.tv\/|tiktok\.com\/.*\/video|facebook\.com\/.*(?:reel|videos|watch)|fb\.watch\/|instagram\.com\/(?:reel|reels|p|tv)\/|x\.com\/.*\/status|twitter\.com\/.*\/status)/i;

const attachedBars = new WeakMap();
const videoStateMap = new WeakMap();

let hoveredVideo = null;
let lastActiveVideo = null;
let hoverLeaveTimer = null;

function getVideoState(video) {
  let st = videoStateMap.get(video);
  if (!st) {
    st = {
      userInteracted: false,
      hovered: false,
      listenersAttached: false,
    };
    videoStateMap.set(video, st);
  }
  return st;
}

function attachVideoLifecycleListeners(video) {
  const st = getVideoState(video);
  if (st.listenersAttached) return;
  st.listenersAttached = true;

  const markInteracted = () => {
    st.userInteracted = true;
    lastActiveVideo = video;
    scheduleReposition();
  };

  video.addEventListener("play", () => {
    // Only mark user-opened/active on non-muted playback or dedicated video routes or after user click
    if (!video.muted || DEDICATED_VIDEO_ROUTE_REGEX.test(window.location.href)) {
      st.userInteracted = true;
      lastActiveVideo = video;
    }
    scheduleReposition();
  });

  video.addEventListener("volumechange", () => {
    if (!video.muted && !video.paused) {
      markInteracted();
    }
  });

  video.addEventListener("click", markInteracted, true);
  video.addEventListener("loadeddata", scheduleReposition);
  video.addEventListener("ended", scheduleReposition);
  video.addEventListener("pause", scheduleReposition);

  video.addEventListener("mouseenter", () => {
    if (hoverLeaveTimer) {
      clearTimeout(hoverLeaveTimer);
      hoverLeaveTimer = null;
    }
    st.hovered = true;
    hoveredVideo = video;
    scheduleReposition();
  });

  video.addEventListener("mouseleave", () => {
    hoverLeaveTimer = setTimeout(() => {
      st.hovered = false;
      if (hoveredVideo === video) hoveredVideo = null;
      scheduleReposition();
    }, 450);
  });
}

function isDecorativeAnimation(video) {
  const hasControls = video.controls || video.hasAttribute("controls");
  const isLoopingMuted = video.muted && (video.loop || video.hasAttribute("loop")) && !hasControls;
  const dur = Number.isFinite(video.duration) ? video.duration : 0;

  // Short silent looping clips without controls are almost always UI animations/GIF replacements
  if (isLoopingMuted && dur > 0 && dur <= 8) {
    return true;
  }

  const cs = window.getComputedStyle(video);
  // Background/decorative video with pointer-events: none and no controls
  if (cs.pointerEvents === "none" && video.muted && !hasControls && !VIDEO_PLATFORM_REGEX.test(window.location.hostname)) {
    return true;
  }

  // Non-video-platform muted autoplay loop without controls and without audio track
  if (isLoopingMuted && !VIDEO_PLATFORM_REGEX.test(window.location.hostname)) {
    const hasDecodedAudio =
      typeof video.webkitAudioDecodedByteCount === "number"
        ? video.webkitAudioDecodedByteCount > 0
        : true;
    const hasAudioTracks =
      video.audioTracks && typeof video.audioTracks.length === "number"
        ? video.audioTracks.length > 0
        : true;
    if (!hasDecodedAudio || !hasAudioTracks) {
      return true;
    }
    if (dur === 0 || dur <= 15) {
      return true;
    }
  }

  return false;
}

function getVisibleRectMetrics(video) {
  const rect = video.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const visLeft = Math.max(0, rect.left);
  const visTop = Math.max(0, rect.top);
  const visRight = Math.min(vw, rect.right);
  const visBottom = Math.min(vh, rect.bottom);
  const visWidth = Math.max(0, visRight - visLeft);
  const visHeight = Math.max(0, visBottom - visTop);
  return { rect, visLeft, visTop, visRight, visBottom, visWidth, visHeight };
}

function isVideoOccluded(video, metrics) {
  const cx = metrics.visLeft + metrics.visWidth / 2;
  const cy = metrics.visTop + metrics.visHeight / 2;
  if (cx <= 0 || cy <= 0 || cx >= window.innerWidth || cy >= window.innerHeight) {
    return true;
  }
  const hit = document.elementFromPoint(cx, cy);
  if (!hit) return true;
  if (hit === video || video.contains(hit)) return false;
  if (hit.closest && hit.closest(".fluxget-external-bar")) return false;

  // Allow transparent player overlay controls inside the same bounded player wrapper
  const hitRect = hit.getBoundingClientRect();
  const coversVideoArea =
    Math.abs(hitRect.width - metrics.rect.width) < 120 &&
    Math.abs(hitRect.height - metrics.rect.height) < 120;
  if (coversVideoArea) return false;

  // Also check if hit shares a compact player container with the video
  let p = video.parentElement;
  for (let depth = 0; depth < 5 && p && p !== document.body; depth++) {
    if (p.contains(hit)) {
      const pRect = p.getBoundingClientRect();
      if (pRect.width <= metrics.rect.width + 140 && pRect.height <= metrics.rect.height + 140) {
        return false;
      }
      break;
    }
    p = p.parentElement;
  }

  return true;
}

function isEligibleVideo(video) {
  if (!document.contains(video)) return false;
  if (video.dataset.fluxgetDismissed === "1") return false;
  if (document.fullscreenElement) return false;
  if (!ON_PLATFORM && (video.hasAttribute("aria-hidden") || video.closest("[aria-hidden='true']"))) {
    return false;
  }

  // Must actually have loaded a playable media frame & source
  const hasSrc = Boolean(video.currentSrc || video.src || video.querySelector("source[src]"));
  // Platforms (Facebook, Instagram...) stream through MediaSource, so be lenient there
  if (!ON_PLATFORM && !hasSrc) return false;
  if (video.readyState < (ON_PLATFORM ? 1 : 2)) return false;

  const cs = window.getComputedStyle(video);
  if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity || "1") < 0.1) {
    return false;
  }

  const metrics = getVisibleRectMetrics(video);
  if (metrics.rect.width < 220 || metrics.rect.height < 130) return false;
  if (metrics.visWidth < 180 || metrics.visHeight < 110) return false;
  if (metrics.visWidth * metrics.visHeight < metrics.rect.width * metrics.rect.height * 0.45) {
    return false;
  }

  if (isDecorativeAnimation(video)) return false;
  const onDedicatedPlatformPage = ON_PLATFORM && DEDICATED_VIDEO_ROUTE_REGEX.test(window.location.href);
  if (!onDedicatedPlatformPage && isVideoOccluded(video, metrics)) return false;

  const st = getVideoState(video);
  const bar = attachedBars.get(video);
  const menuOpen = bar && bar.querySelector(".fluxget-quality-menu")?.style.display === "block";

  if (menuOpen || st.hovered || hoveredVideo === video) {
    return true;
  }

  const isPlaying = !video.paused && !video.ended && video.readyState >= 2;
  const isDedicatedPage = DEDICATED_VIDEO_ROUTE_REGEX.test(window.location.href);

  // On dedicated video/reel pages, show for the active playing video (or previously interacted paused video)
  if (isDedicatedPage) {
    return isPlaying || (st.userInteracted && lastActiveVideo === video);
  }

  // On general pages / feeds / reel shelves:
  // Only show if actively playing with sound OR user interacted/clicked it, never on silent background previews
  if (isPlaying && (!video.muted || video.controls || st.userInteracted)) {
    return true;
  }
  if (st.userInteracted && lastActiveVideo === video) {
    return true;
  }

  return false;
}

function collectCandidateUrlsFromDom(video) {
  const sourceUrls = [];
  if (video.currentSrc && !video.currentSrc.startsWith("blob:")) {
    sourceUrls.push(video.currentSrc);
  }
  if (video.src && !video.src.startsWith("blob:") && !sourceUrls.includes(video.src)) {
    sourceUrls.push(video.src);
  }
  video.querySelectorAll("source").forEach((srcEl) => {
    const u = srcEl.src || srcEl.getAttribute("src") || "";
    if (u && /^https?:\/\//i.test(u) && !sourceUrls.includes(u)) {
      sourceUrls.push(u);
    }
  });

  const metaUrls = [];
  const metaSelectors = [
    'meta[property="og:video:secure_url"]',
    'meta[property="og:video:url"]',
    'meta[property="og:video"]',
    'meta[name="twitter:player:stream"]',
  ];
  metaSelectors.forEach((sel) => {
    document.querySelectorAll(sel).forEach((el) => {
      const content = el.getAttribute("content") || "";
      if (/^https?:\/\//i.test(content) && !metaUrls.includes(content)) {
        metaUrls.push(content);
      }
    });
  });

  return { sourceUrls, metaUrls };
}

function positionBarOutsideVideo(video, bar) {
  if (!document.contains(video)) {
    bar.remove();
    return false;
  }
  const metrics = getVisibleRectMetrics(video);
  const rect = metrics.rect;
  bar.style.display = "flex";
  const barWidth = bar.offsetWidth || 128;
  const menu = bar.querySelector(".fluxget-quality-menu");

  // Sit strictly ABOVE the video frame when there is room so it NEVER overlaps player buttons
  if (rect.top >= 34) {
    bar.style.top = `${Math.round(rect.top + window.scrollY - 28)}px`;
    bar.style.left = `${Math.max(4, Math.min(window.innerWidth - barWidth - 6, Math.round(rect.right + window.scrollX - barWidth)))}px`;
    if (menu) {
      menu.style.right = "0";
      menu.style.left = "auto";
    }
  } else {
    // If video touches top of viewport, place discreetly at top-left of the video frame
    bar.style.top = `${Math.round(Math.max(4, rect.top) + window.scrollY + 8)}px`;
    bar.style.left = `${Math.max(4, Math.round(rect.left + window.scrollX + 10))}px`;
    if (menu) {
      menu.style.left = "0";
      menu.style.right = "auto";
    }
  }
  return true;
}

function resolveVideoPageUrl(video) {
  const here = window.location.href;
  // Facebook /watch/ (video feed) has no video id in its URL -> use the permalink of the playing video
  const fbFeedWithoutId =
    /facebook\.com/i.test(window.location.hostname) &&
    !/(?:\/(?:reel|reels|videos?)\/(?:[^/?#]+\/)?\d{6,}|[?&]v=\d{6,})/i.test(here);
  if (!ON_PLATFORM || (DEDICATED_VIDEO_ROUTE_REGEX.test(here) && !fbFeedWithoutId)) return here;
  let node = video;
  for (let depth = 0; depth < 16 && node && node !== document.body; depth++) {
    node = node.parentElement;
    if (!node || !node.querySelectorAll) continue;
    for (const a of node.querySelectorAll("a[href]")) {
      const href = a.href || "";
      if (VIDEO_PERMALINK_REGEX.test(href)) return href;
    }
  }
  return here;
}

// Largest on-screen video, with relaxed checks (used on dedicated video/reel pages)
function pickLargestVisibleVideo(videos) {
  let best = null;
  let bestArea = 0;
  for (const v of videos) {
    if (!document.contains(v) || v.dataset.fluxgetDismissed === "1" || document.fullscreenElement) continue;
    const cs = window.getComputedStyle(v);
    if (cs.display === "none" || cs.visibility === "hidden") continue;
    const m = getVisibleRectMetrics(v);
    if (m.rect.width < 200 || m.rect.height < 120) continue;
    const area = m.visWidth * m.visHeight;
    if (area < m.rect.width * m.rect.height * 0.3) continue;
    if (area > bestArea) {
      best = v;
      bestArea = area;
    }
  }
  return best;
}

function createNonIntrusiveVideoBar(video) {
  const wrapper = document.createElement("div");
  wrapper.className = "fluxget-external-bar";
  wrapper.style.cssText =
    "position:absolute;z-index:2147483646;display:none;align-items:center;gap:2px;font-family:system-ui,-apple-system,sans-serif;direction:ltr;opacity:0.9;transition:opacity 0.15s;";

  wrapper.onmouseenter = () => {
    if (hoverLeaveTimer) {
      clearTimeout(hoverLeaveTimer);
      hoverLeaveTimer = null;
    }
    const st = getVideoState(video);
    st.hovered = true;
    hoveredVideo = video;
    wrapper.style.opacity = "1";
  };
  wrapper.onmouseleave = () => {
    if (menu.style.display !== "block") {
      wrapper.style.opacity = "0.9";
      hoverLeaveTimer = setTimeout(() => {
        const st = getVideoState(video);
        st.hovered = false;
        if (hoveredVideo === video) hoveredVideo = null;
        scheduleReposition();
      }, 350);
    }
  };

  const mainBtn = document.createElement("button");
  mainBtn.type = "button";
  mainBtn.style.cssText =
    "display:flex;align-items:center;gap:5px;height:24px;background:rgba(15,23,42,0.94);color:#fff;border:1px solid rgba(91,91,214,0.72);border-radius:6px 0 0 6px;padding:0 9px;font-size:11px;font-weight:600;cursor:pointer;box-shadow:0 3px 10px rgba(0,0,0,0.3);backdrop-filter:blur(6px);";

  const iconSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  iconSvg.setAttribute("width", "12");
  iconSvg.setAttribute("height", "12");
  iconSvg.setAttribute("viewBox", "0 0 32 32");
  iconSvg.setAttribute("fill", "none");
  const fPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
  fPath.setAttribute("d", "M8 8.5H23V11.8H11.5V15H16V18.2H11.5V24H8V8.5Z");
  fPath.setAttribute("fill", "white");
  const arrowPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
  arrowPath.setAttribute("d", "M20.5 14.5V22.5M17 19.5L20.5 23L24 19.5");
  arrowPath.setAttribute("stroke", "#67E8F9");
  arrowPath.setAttribute("stroke-width", "2.6");
  arrowPath.setAttribute("stroke-linecap", "round");
  arrowPath.setAttribute("stroke-linejoin", "round");
  iconSvg.appendChild(fPath);
  iconSvg.appendChild(arrowPath);

  const labelSpan = document.createElement("span");
  labelSpan.textContent = "Download";
  mainBtn.appendChild(iconSvg);
  mainBtn.appendChild(labelSpan);

  const dismissBtn = document.createElement("button");
  dismissBtn.type = "button";
  dismissBtn.title = "Hide";
  dismissBtn.textContent = "×";
  dismissBtn.style.cssText =
    "height:24px;width:20px;background:rgba(15,23,42,0.94);color:#94a3b8;border:1px solid rgba(91,91,214,0.72);border-left:none;border-radius:0 6px 6px 0;font-size:13px;line-height:1;cursor:pointer;padding:0;";
  dismissBtn.onclick = (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    video.dataset.fluxgetDismissed = "1";
    wrapper.remove();
  };

  const menu = document.createElement("div");
  menu.className = "fluxget-quality-menu";
  menu.style.cssText =
    "display:none;position:absolute;top:28px;right:0;min-width:255px;max-width:320px;background:#0f172a;color:#f8fafc;border:1px solid #334155;border-radius:8px;padding:4px;box-shadow:0 12px 28px rgba(0,0,0,0.48);font-size:12px;";

  const populateMenu = () => {
    menu.textContent = "";
    const loadingEl = document.createElement("div");
    loadingEl.textContent = "Fetching real video streams...";
    loadingEl.style.cssText = "padding:8px 10px;font-size:11px;color:#94a3b8;";
    menu.appendChild(loadingEl);

    const { sourceUrls, metaUrls } = collectCandidateUrlsFromDom(video);

    chrome.runtime.sendMessage(
      {
        type: "GET_VIDEO_FORMATS",
        pageUrl: resolveVideoPageUrl(video),
        directSrc: video.currentSrc || video.src || "",
        sourceUrls,
        metaUrls,
        pageTitle: document.title || "",
      },
      (res) => {
        menu.textContent = "";
        const title = document.createElement("div");
        title.textContent = (res?.title || document.title || "Video").slice(0, 48);
        title.style.cssText =
          "padding:6px 8px;font-size:11px;color:#94a3b8;border-bottom:1px solid #1e293b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;";
        menu.appendChild(title);

        const streams = Array.isArray(res?.streams) ? res.streams : [];
        if (streams.length === 0) {
          const empty = document.createElement("div");
          empty.textContent =
            res?.reason ||
            "No downloadable stream detected yet. Play the video briefly or open FluxGet Desktop.";
          empty.style.cssText = "padding:8px;color:#94a3b8;font-size:11px;line-height:1.45;";
          menu.appendChild(empty);

          const retryBtn = document.createElement("button");
          retryBtn.type = "button";
          retryBtn.textContent = "↻ Refresh streams";
          retryBtn.style.cssText =
            "display:block;width:100%;text-align:center;padding:6px 8px;margin-top:2px;border:none;background:#1e293b;color:#e2e8f0;border-radius:5px;cursor:pointer;font-size:11px;font-weight:600;";
          retryBtn.onclick = (e) => {
            e.preventDefault();
            e.stopPropagation();
            populateMenu();
          };
          menu.appendChild(retryBtn);
          return;
        }

        streams.slice(0, 12).forEach((item) => {
          const opt = document.createElement("button");
          opt.type = "button";
          opt.textContent = item.label;
          opt.style.cssText =
            "display:block;width:100%;text-align:left;padding:7px 8px;border:none;background:transparent;color:#f8fafc;border-radius:5px;cursor:pointer;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;";
          opt.onmouseenter = () => (opt.style.background = "#1e293b");
          opt.onmouseleave = () => (opt.style.background = "transparent");
          opt.addEventListener("click", (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            const safeName =
              (item.title || res?.title || document.title || "video")
                .replace(/[<>:"/\\|?*\x00-\x1f]/g, "")
                .trim()
                .slice(0, 64) || "captured_video";
            const ext = item.isAudioOnly
              ? "m4a"
              : item.isHls
              ? "mp4"
              : (item.format || "mp4").toLowerCase();

            opt.textContent = "Sending to FluxGet...";
            chrome.runtime.sendMessage(
              {
                type: "SNIFFED_MEDIA",
                payload: {
                  url: item.url,
                  referer: item.referer || window.location.href,
                  filename: `${safeName}.${ext}`,
                  mimeType: item.mimeType,
                  fileSize: item.fileSize || 0,
                  formatId: item.formatId || undefined,
                  isAudioOnly: Boolean(item.isAudioOnly),
                  isHls: Boolean(item.isHls),
                },
              },
              (sendRes) => {
                if (sendRes && sendRes.sent) {
                  menu.style.display = "none";
                } else {
                  opt.textContent = "FluxGet not running (port 10007)";
                  setTimeout(() => {
                    opt.textContent = item.label;
                  }, 2200);
                }
              }
            );
          });
          menu.appendChild(opt);
        });
      }
    );
  };

  mainBtn.addEventListener("click", (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    const isOpen = menu.style.display === "block";
    if (isOpen) {
      menu.style.display = "none";
    } else {
      populateMenu();
      menu.style.display = "block";
    }
  });

  document.addEventListener("click", (ev) => {
    if (!wrapper.contains(ev.target)) {
      menu.style.display = "none";
    }
  });

  wrapper.appendChild(mainBtn);
  wrapper.appendChild(dismissBtn);
  wrapper.appendChild(menu);
  return wrapper;
}

function attachVideoSnifferButtons() {
  const videos = Array.from(document.querySelectorAll("video"));

  // Register listeners on all videos first
  videos.forEach((video) => {
    attachVideoLifecycleListeners(video);
  });

  // Evaluate which videos are genuinely eligible right now
  const eligible = [];
  videos.forEach((video) => {
    if (isEligibleVideo(video)) {
      const metrics = getVisibleRectMetrics(video);
      const st = getVideoState(video);
      const bar = attachedBars.get(video);
      const menuOpen = bar && bar.querySelector(".fluxget-quality-menu")?.style.display === "block";
      const score =
        (menuOpen ? 1000000 : 0) +
        (st.hovered || hoveredVideo === video ? 500000 : 0) +
        (!video.paused ? 100000 : 0) +
        (!video.muted ? 50000 : 0) +
        metrics.visWidth * metrics.visHeight;
      eligible.push({ video, score });
    }
  });

  // Show the bar ONLY for the single top-priority active/opened/hovered video (IDM behavior — zero overlap)
  eligible.sort((a, b) => b.score - a.score);
  let chosenVideo = eligible.length > 0 ? eligible[0].video : null;
  if (!chosenVideo && ON_PLATFORM && DEDICATED_VIDEO_ROUTE_REGEX.test(window.location.href)) {
    chosenVideo = pickLargestVisibleVideo(videos);
  }

  videos.forEach((video) => {
    const existingBar = attachedBars.get(video);
    if (video !== chosenVideo) {
      if (existingBar) {
        existingBar.style.display = "none";
      }
      return;
    }

    if (existingBar) {
      positionBarOutsideVideo(video, existingBar);
      return;
    }

    const bar = createNonIntrusiveVideoBar(video);
    document.body.appendChild(bar);
    attachedBars.set(video, bar);
    positionBarOutsideVideo(video, bar);
  });
}

let repositionScheduled = false;
function scheduleReposition() {
  if (repositionScheduled) return;
  repositionScheduled = true;
  requestAnimationFrame(() => {
    repositionScheduled = false;
    attachVideoSnifferButtons();
  });
}

// Forward M3U8/MPD manifests captured in MAIN world to background sniffer
window.addEventListener("message", (event) => {
  if (event.source !== window || !event.data || !event.data.__fluxgetManifest) return;
  try {
    chrome.runtime.sendMessage({
      type: "MANIFEST_CAPTURED",
      kind: event.data.kind,
      url: event.data.url,
      body: event.data.body,
      pageUrl: window.location.href,
      title: document.title || "",
    });
  } catch {
    // ignore
  }
});

let lastObservedHref = window.location.href;
let lastObservedBase = (() => {
  try {
    const u = new URL(window.location.href);
    return `${u.origin}${u.pathname}`;
  } catch {
    return window.location.href;
  }
})();

function handleSpaNavigation() {
  if (window.location.href !== lastObservedHref) {
    lastObservedHref = window.location.href;
    let nextBase = lastObservedHref;
    try {
      const u = new URL(lastObservedHref);
      nextBase = `${u.origin}${u.pathname}`;
    } catch {
      nextBase = lastObservedHref;
    }
    const routeChanged = nextBase !== lastObservedBase;
    lastObservedBase = nextBase;

    hoveredVideo = null;
    lastActiveVideo = null;
    document.querySelectorAll("video").forEach((v) => {
      delete v.dataset.fluxgetDismissed;
      const st = videoStateMap.get(v);
      if (st) {
        st.userInteracted = false;
        st.hovered = false;
      }
    });
    if (routeChanged && window === window.top) {
      chrome.runtime.sendMessage({ type: "RESET_TAB_MEDIA", pageUrl: lastObservedHref });
    }
  }
  scheduleReposition();
}

const observer = new MutationObserver(handleSpaNavigation);
observer.observe(document.documentElement, { childList: true, subtree: true });
window.addEventListener("scroll", scheduleReposition, { passive: true });
window.addEventListener("resize", scheduleReposition, { passive: true });
window.addEventListener("yt-navigate-finish", handleSpaNavigation);
window.addEventListener("popstate", handleSpaNavigation);
document.addEventListener("fullscreenchange", scheduleReposition);
attachVideoSnifferButtons();
```

### `browser-extension/manifest.json`

```json
{
  "manifest_version": 3,
  "name": "FluxGet Companion",
  "version": "2.2.0",
  "description": "IDM-style floating video download bar for all websites (HTML5, HLS .m3u8/.ts, MP4, WebM) with multi-quality picker and ws://127.0.0.1:10007/download bridge.",
  "permissions": ["downloads", "contextMenus", "storage", "activeTab", "cookies", "webRequest"],
  "host_permissions": ["<all_urls>"],
  "icons": {
    "16": "icons/icon-16.png",
    "32": "icons/icon-32.png",
    "48": "icons/icon-48.png",
    "128": "icons/icon-128.png"
  },
  "action": {
    "default_popup": "popup.html",
    "default_title": "FluxGet Companion",
    "default_icon": {
      "16": "icons/icon-16.png",
      "32": "icons/icon-32.png",
      "48": "icons/icon-48.png",
      "128": "icons/icon-128.png"
    }
  },
  "background": {
    "service_worker": "background.js"
  },
  "content_scripts": [
    {
      "matches": ["<all_urls>"],
      "js": ["pageHook.js"],
      "world": "MAIN",
      "all_frames": true,
      "run_at": "document_start"
    },
    {
      "matches": ["<all_urls>"],
      "js": ["content.js"],
      "all_frames": true,
      "run_at": "document_idle"
    }
  ]
}
```

### `browser-extension/pageHook.js`

```javascript
(() => {
  if (window.__fluxgetHooked) return;
  window.__fluxgetHooked = true;

  const MAX_TEXT_BYTES = 1500000;
  const MANIFEST_URL_HINT = /\.(m3u8|mpd)(\?|$)|playlist|manifest|master|chunklist/i;
  const SKIP_MIME_HINT = /^(image|font|video|audio)\//i;

  function inspectTextPayload(url, text) {
    if (!text || text.length > MAX_TEXT_BYTES) return;
    const head = text.slice(0, 512).trimStart();
    if (head.startsWith("#EXTM3U")) {
      window.postMessage(
        {
          __fluxgetManifest: true,
          kind: "m3u8",
          url: String(url || ""),
          body: text,
        },
        "*"
      );
    } else if (/<MPD[\s>]/i.test(head)) {
      window.postMessage(
        {
          __fluxgetManifest: true,
          kind: "mpd",
          url: String(url || ""),
          body: text,
        },
        "*"
      );
    }
  }

  function shouldInspectResponse(url, contentType) {
    const ct = (contentType || "").split(";")[0].trim().toLowerCase();
    if (SKIP_MIME_HINT.test(ct)) return false;
    if (ct === "application/json" || ct === "text/html" || ct === "text/css" || ct.includes("javascript")) {
      return false;
    }
    if (
      ct.includes("mpegurl") ||
      ct.includes("dash+xml") ||
      ct === "application/vnd.apple.mpegurl" ||
      ct === "application/x-mpegurl"
    ) {
      return true;
    }
    if (MANIFEST_URL_HINT.test(url || "")) return true;
    if (!ct || ct === "text/plain" || ct === "application/octet-stream" || ct.includes("xml")) {
      return true;
    }
    return false;
  }

  // Passive tee on window.fetch
  const origFetch = window.fetch;
  if (typeof origFetch === "function") {
    window.fetch = function (...args) {
      const reqUrl =
        typeof args[0] === "string"
          ? args[0]
          : args[0] && typeof args[0].url === "string"
          ? args[0].url
          : "";
      const p = origFetch.apply(this, args);
      p.then((res) => {
        try {
          if (!res || !res.ok || typeof res.clone !== "function") return;
          const finalUrl = res.url || reqUrl;
          const ct = res.headers ? res.headers.get("content-type") || "" : "";
          const len = parseInt((res.headers && res.headers.get("content-length")) || "0", 10);
          if (len > MAX_TEXT_BYTES) return;
          if (!shouldInspectResponse(finalUrl, ct)) return;
          res
            .clone()
            .text()
            .then((txt) => inspectTextPayload(finalUrl, txt))
            .catch(() => {});
        } catch {
          // never interfere with page fetch
        }
      }).catch(() => {});
      return p;
    };
  }

  // Passive listener on XMLHttpRequest
  const origOpen = XMLHttpRequest.prototype.open;
  const origSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    try {
      this.__fgUrl = typeof url === "string" ? url : String(url || "");
    } catch {
      this.__fgUrl = "";
    }
    return origOpen.call(this, method, url, ...rest);
  };

  XMLHttpRequest.prototype.send = function (...args) {
    try {
      this.addEventListener(
        "load",
        function () {
          try {
            if (this.status < 200 || this.status >= 300) return;
            if (this.responseType && this.responseType !== "text") return;
            const ct = this.getResponseHeader("content-type") || "";
            const finalUrl = this.responseURL || this.__fgUrl || "";
            if (!shouldInspectResponse(finalUrl, ct)) return;
            const txt = this.responseText;
            if (typeof txt === "string") {
              inspectTextPayload(finalUrl, txt);
            }
          } catch {
            // ignore
          }
        },
        { once: true }
      );
    } catch {
      // ignore
    }
    return origSend.apply(this, args);
  };
})();
```

### `browser-extension/popup.html`

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>FluxGet Companion</title>
    <style>
      body { font-family: system-ui, sans-serif; width: 290px; margin: 0; padding: 14px; background: #15161f; color: #ececf4; }
      h1 { font-size: 14px; margin: 0; }
      .brand { display: flex; align-items: center; gap: 8px; margin-bottom: 12px; }
      .row { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; font-size: 12px; }
      button { width: 100%; padding: 8px 10px; border-radius: 6px; border: 1px solid #2b2d3c; background: #1e202c; color: #ececf4; cursor: pointer; font-size: 12px; margin-top: 6px; }
      button.primary { background: #5b5bd6; border-color: #5b5bd6; }
      .ok { color: #34d399; }
      .off { color: #f87171; }
    </style>
  </head>
  <body>
    <div class="brand">
      <svg width="22" height="22" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="fg-bg" x1="3" y1="2" x2="29" y2="30" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#7C7CFF" />
            <stop offset="100%" stop-color="#3B3BA8" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="28" height="28" rx="8.5" fill="url(#fg-bg)" />
        <path d="M9.2 10.2C9.2 9.4268 9.8268 8.8 10.6 8.8H21.8C22.5732 8.8 23.2 9.4268 23.2 10.2C23.2 10.9732 22.5732 11.6 21.8 11.6H12.2V14.7H15.8C16.5732 14.7 17.2 15.3268 17.2 16.1C17.2 16.8732 16.5732 17.5 15.8 17.5H12.2V22.2C12.2 22.9732 11.5732 23.6 10.8 23.6H10.6C9.8268 23.6 9.2 22.9732 9.2 22.2V10.2Z" fill="white" />
        <path d="M20.1 14.3V21.7M16.9 19.1L20.1 22.4L23.3 19.1" stroke="#67E8F9" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
      <h1>FluxGet Companion</h1>
    </div>
    <div class="row">
      <span>127.0.0.1:10007/download</span>
      <span id="ws-status" class="off">Checking...</span>
    </div>
    <button id="toggle-pause" class="primary">Pause Interception</button>
    <button id="exclude-site">Exclude Current Site</button>
    <script src="popup.js"></script>
  </body>
</html>
```

### `browser-extension/popup.js`

```javascript
const statusEl = document.getElementById("ws-status");
const toggleBtn = document.getElementById("toggle-pause");
const excludeBtn = document.getElementById("exclude-site");

chrome.runtime.sendMessage({ type: "CHECK_WS_STATUS" }, (res) => {
  if (res?.connected) {
    statusEl.textContent = "Connected";
    statusEl.className = "ok";
  } else {
    statusEl.textContent = "Disconnected";
    statusEl.className = "off";
  }
});

chrome.storage.local.get({ paused: false }, (cfg) => {
  toggleBtn.textContent = cfg.paused ? "Resume Interception" : "Pause Interception";
});

toggleBtn.addEventListener("click", async () => {
  const cfg = await chrome.storage.local.get({ paused: false });
  const next = !cfg.paused;
  await chrome.storage.local.set({ paused: next });
  toggleBtn.textContent = next ? "Resume Interception" : "Pause Interception";
});

excludeBtn.addEventListener("click", async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.url) return;
  const host = new URL(tab.url).hostname;
  const cfg = await chrome.storage.local.get({ excludedDomains: [] });
  if (!cfg.excludedDomains.includes(host)) {
    cfg.excludedDomains.push(host);
    await chrome.storage.local.set({ excludedDomains: cfg.excludedDomains });
  }
  excludeBtn.textContent = `Excluded: ${host}`;
});
```

### `.github/workflows/build-windows.yml`

```yaml
name: Build FluxGet Windows Installer + Browser Extension

on:
  workflow_dispatch:
  push:
    tags:
      - "v*"

jobs:
  build-windows:
    runs-on: windows-latest
    permissions:
      contents: read

    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Setup Rust Toolchain (stable)
        uses: dtolnay/rust-toolchain@stable

      - name: Cache Rust build artifacts
        uses: Swatinem/rust-cache@v2
        with:
          workspaces: src-tauri

      - name: Setup Node.js 22
        uses: actions/setup-node@v4
        with:
          node-version: "22"

      - name: Install Node.js dependencies
        shell: pwsh
        run: |
          Remove-Item -Path "node_modules" -Recurse -Force -ErrorAction SilentlyContinue
          Remove-Item -Path "package-lock.json" -Force -ErrorAction SilentlyContinue
          npm install --include=optional

      - name: Generate Tauri & Extension PNG Icons from SVG
        shell: pwsh
        run: |
          $iconWork = Join-Path $env:RUNNER_TEMP "fluxget-icon"
          New-Item -ItemType Directory -Force -Path $iconWork | Out-Null
          New-Item -ItemType Directory -Force -Path "src-tauri/icons" | Out-Null
          New-Item -ItemType Directory -Force -Path "browser-extension/icons" | Out-Null
          $srcSvg = (Resolve-Path "public/favicon.svg").Path
          $extDir = (Resolve-Path "browser-extension/icons").Path
          $outPng = Join-Path $iconWork "icon-1024.png"
          Push-Location $iconWork
          npm init -y | Out-Null
          npm install sharp | Out-Null
          node -e "const path = require('path'); const sharp = require('sharp'); (async () => { const src = process.argv[1]; await sharp(src).resize(1024, 1024).png().toFile(process.argv[2]); for (const s of [16, 32, 48, 128]) { await sharp(src).resize(s, s).png().toFile(path.join(process.argv[3], 'icon-' + s + '.png')); } console.log('Generated Tauri and extension icons'); })().catch((e) => { console.error(e); process.exit(1); });" "$srcSvg" "$outPng" "$extDir"
          Pop-Location
          npx tauri icon "$outPng" -o "src-tauri/icons"

      - name: Bundle yt-dlp.exe, ffmpeg.exe, deno.exe, aria2c.exe & Browser Extension into src-tauri/resources
        shell: pwsh
        run: |
          $binDir = "src-tauri/resources/bin"
          New-Item -ItemType Directory -Force -Path $binDir | Out-Null

          Write-Host "Downloading yt-dlp.exe..."
          Invoke-WebRequest -Uri "https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe" -OutFile "$binDir/yt-dlp.exe"

          Write-Host "Downloading FFmpeg (win64 GPL build)..."
          Invoke-WebRequest -Uri "https://github.com/yt-dlp/FFmpeg-Builds/releases/latest/download/ffmpeg-master-latest-win64-gpl.zip" -OutFile "ffmpeg.zip"
          Expand-Archive -Path "ffmpeg.zip" -DestinationPath "ffmpeg-tmp" -Force
          $ffmpegExe = Get-ChildItem -Path "ffmpeg-tmp" -Filter "ffmpeg.exe" -Recurse | Select-Object -First 1
          if (-not $ffmpegExe) { throw "ffmpeg.exe not found inside archive" }
          Copy-Item -Path $ffmpegExe.FullName -Destination "$binDir/ffmpeg.exe" -Force
          Remove-Item -Path "ffmpeg.zip", "ffmpeg-tmp" -Recurse -Force

          Write-Host "Downloading Deno (JavaScript runtime required by yt-dlp for YouTube)..."
          Invoke-WebRequest -Uri "https://github.com/denoland/deno/releases/latest/download/deno-x86_64-pc-windows-msvc.zip" -OutFile "deno.zip"
          Expand-Archive -Path "deno.zip" -DestinationPath "deno-tmp" -Force
          $denoExe = Get-ChildItem -Path "deno-tmp" -Filter "deno.exe" -Recurse | Select-Object -First 1
          if (-not $denoExe) { throw "deno.exe not found inside archive" }
          Copy-Item -Path $denoExe.FullName -Destination "$binDir/deno.exe" -Force
          Remove-Item -Path "deno.zip", "deno-tmp" -Recurse -Force

          Write-Host "Downloading aria2c.exe (BitTorrent engine)..."
          Invoke-WebRequest -Uri "https://github.com/aria2/aria2/releases/download/release-1.37.0/aria2-1.37.0-win-64bit-build1.zip" -OutFile "aria2.zip"
          Expand-Archive -Path "aria2.zip" -DestinationPath "aria2-tmp" -Force
          $ariaExe = Get-ChildItem -Path "aria2-tmp" -Filter "aria2c.exe" -Recurse | Select-Object -First 1
          if ($ariaExe) { Copy-Item -Path $ariaExe.FullName -Destination "$binDir/aria2c.exe" -Force }
          Remove-Item -Path "aria2.zip", "aria2-tmp" -Recurse -Force

          Remove-Item -Path "src-tauri/resources/browser-extension" -Recurse -Force -ErrorAction SilentlyContinue
          Copy-Item -Path "browser-extension" -Destination "src-tauri/resources/browser-extension" -Recurse -Force
          Get-ChildItem $binDir

      - name: Build FluxGet app binary (Tauri v2, no NSIS bundle)
        shell: pwsh
        run: |
          # --no-bundle = compile the app (and build the frontend into dist/) but do NOT create
          # the NSIS/MSI installer. FluxGet is shipped ONLY through the custom branded
          # installer (src-tauri/installer) that is built in the next steps.
          npx tauri build --no-bundle
          if (-not (Test-Path "src-tauri/target/release/fluxget.exe")) { throw "fluxget.exe was not produced" }
          if (-not (Test-Path "dist/index.html")) { throw "Frontend dist/ was not built" }

      - name: Read FluxGet Version
        id: meta
        shell: pwsh
        run: |
          $cfg = Get-Content -Raw "src-tauri/tauri.conf.json" | ConvertFrom-Json
          echo "version=$($cfg.version)" >> $env:GITHUB_OUTPUT

      - name: Package Browser Extension & Build Custom Branded FluxGet Setup EXE
        shell: pwsh
        run: |
          $ver = "${{ steps.meta.outputs.version }}"
          Compress-Archive -Path "browser-extension/*" -DestinationPath "FluxGet-Browser-Extension.zip" -Force

          $sfxWork = Join-Path $env:RUNNER_TEMP "fluxget-sfx-stage"
          $sfxZip = Join-Path $env:RUNNER_TEMP "fluxget-sfx-payload.zip"
          Remove-Item -Path $sfxWork, $sfxZip -Recurse -Force -ErrorAction SilentlyContinue
          New-Item -ItemType Directory -Force -Path $sfxWork | Out-Null

          Copy-Item -Path "src-tauri/target/release/fluxget.exe" -Destination "$sfxWork/FluxGet.exe" -Force
          Get-ChildItem -Path "src-tauri/target/release" -Filter "*.dll" -ErrorAction SilentlyContinue | ForEach-Object {
            Copy-Item -Path $_.FullName -Destination $sfxWork -Force
          }
          Copy-Item -Path "src-tauri/resources" -Destination "$sfxWork/resources" -Recurse -Force
          Compress-Archive -Path "$sfxWork/*" -DestinationPath $sfxZip -Force

          New-Item -ItemType Directory -Force -Path "src-tauri/installer/icons" | Out-Null
          Copy-Item -Path "src-tauri/icons/*" -Destination "src-tauri/installer/icons" -Recurse -Force

          # The installer embeds ../../dist (its updated custom UI = index.html?installer=1).
          # Always rebuild it from scratch so it can never embed a stale UI.
          Remove-Item -Path "src-tauri/installer/target" -Recurse -Force -ErrorAction SilentlyContinue
          cargo build --release --manifest-path "src-tauri/installer/Cargo.toml"

          $stubExe = (Resolve-Path "src-tauri/installer/target/release/fluxget-setup.exe").Path
          $outSetup = Join-Path (Get-Location).Path "FluxGet-Setup-v$ver-win64.exe"

          $zipLen = [uint64](Get-Item $sfxZip).Length
          $lenBytes = [BitConverter]::GetBytes($zipLen)
          $magicBytes = [System.Text.Encoding]::ASCII.GetBytes("FXGTPKG1")

          $outStream = [System.IO.File]::Create($outSetup)
          try {
            $stubStream = [System.IO.File]::OpenRead($stubExe)
            try { $stubStream.CopyTo($outStream) } finally { $stubStream.Dispose() }

            $zipStream = [System.IO.File]::OpenRead($sfxZip)
            try { $zipStream.CopyTo($outStream) } finally { $zipStream.Dispose() }

            $outStream.Write($lenBytes, 0, $lenBytes.Length)
            $outStream.Write($magicBytes, 0, $magicBytes.Length)
          } finally {
            $outStream.Dispose()
          }
          Remove-Item -Path $sfxWork, $sfxZip -Recurse -Force -ErrorAction SilentlyContinue
          Get-Item $outSetup

      - name: Upload branded Setup EXE & Browser Extension
        uses: actions/upload-artifact@v4
        with:
          name: FluxGet-Windows-v${{ steps.meta.outputs.version }}
          path: |
            FluxGet-Setup-v${{ steps.meta.outputs.version }}-win64.exe
            FluxGet-Browser-Extension.zip
          if-no-files-found: error
```

### `src/App.tsx`

```tsx
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { MotrixBar, MotrixNav } from "./components/fluent/MotrixNav";
import { MotrixTasks } from "./components/fluent/MotrixTasks";
import { AddUrlModal, CreateTaskParams } from "./components/AddUrlModal";
import { BrowsersModal } from "./components/BrowsersModal";
import { DeleteTaskModal } from "./components/DeleteTaskModal";
import { DuplicateFileModal, DuplicateFilePromptData } from "./components/DuplicateFileModal";
import { ElectronRealmView } from "./components/ElectronRealmView";
import { ExclusionsView } from "./components/ExclusionsView";
import {
  IdmCompleteDialog,
  IdmProgressWindow,
  IdmStartDialog,
  IncomingPromptItem,
} from "./components/IdmDialogs";
import { NetworksModal } from "./components/NetworksModal";
import { PropertiesModal } from "./components/PropertiesModal";
import { SchedulerView } from "./components/SchedulerView";
import { SettingsModal } from "./components/SettingsModal";
import { UpdateModal } from "./components/UpdateModal";
import {
  getInterfaceColor,
  parseInterfaceStatsSafely,
  SparkSeries,
} from "./components/fluent/FluentTransfers";
import {
  buildInitialSegments,
  buildTaskSavePath,
  classifyFileCategory,
  DEFAULT_SETTINGS,
  realmDb,
} from "./db/realmDatabase";
import {
  parseEnabledInterfaceIps,
  pauseDownloadTask,
  probeRemoteUrl,
  rebalanceSegmentsForConnections,
  startOrResumeDownloadTask,
  stopDownloadTask,
  triggerDiskSave,
} from "./engine/downloadEngine";
import { UI_COPY } from "./i18n/translations";
import {
  AppSettings,
  DownloadCategory,
  DownloadStatus,
  DownloadTask,
  ExclusionRule,
  ScheduleJob,
  StateFilter,
  WorkspaceView,
} from "./types/app";
import { extractReadableUrlFilename, isHashOrGenericFilename } from "./utils/formatters";
import { playDownloadCompleteSound, primeNotificationAudio } from "./utils/sound";
import { isTorrentOrMagnetInput, parseMagnetUri } from "./utils/torrentParser";
import { checkForFluxGetUpdate } from "./utils/updater";

function parseHhMmToMinutes(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec((hhmm || "").trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

function isScheduleJobActiveNow(job: ScheduleJob, now: Date): boolean {
  if (!job.enabled) return false;
  const startMin = parseHhMmToMinutes(job.startTime);
  const stopMin = parseHhMmToMinutes(job.stopTime);
  if (startMin === null || stopMin === null) return false;

  const day = now.getDay(); // 0=Sun .. 6=Sat
  if (job.repeat === "weekdays" && (day === 0 || day === 6)) {
    return false;
  }
  if (job.repeat === "once" && now.getTime() - job.createdAt > 24 * 3600 * 1000) {
    return false;
  }

  const curMin = now.getHours() * 60 + now.getMinutes();
  if (startMin <= stopMin) {
    return curMin >= startMin && curMin < stopMin;
  }
  // Overnight window (e.g. 23:00 -> 06:00)
  return curMin >= startMin || curMin < stopMin;
}

function isMonitorableClipboardUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048 || /[\r\n\s]/.test(trimmed)) return false;
  if (isTorrentOrMagnetInput(trimmed)) return true;
  if (!/^https?:\/\/[^\s"'<>]+$/i.test(trimmed)) return false;

  const withoutHash = trimmed.split("#")[0];
  const lower = withoutHash.toLowerCase();
  const pathPart = lower.split("?")[0];

  const extMatch = /\.(zip|rar|7z|tar|gz|bz2|xz|iso|img|exe|msi|dmg|pkg|deb|rpm|appimage|apk|mp4|mkv|webm|avi|mov|flv|m4v|mp3|flac|wav|m4a|aac|ogg|pdf|docx?|xlsx?|pptx?|epub|torrent|m3u8)$/i;
  if (extMatch.test(pathPart)) return true;

  if (
    /youtube\.com\/(watch|playlist|shorts)|youtu\.be\/|vimeo\.com\/\d+|soundcloud\.com\/|dailymotion\.com\/video|dai\.ly\/|facebook\.com\/.*(video|reel|watch)|fb\.watch\/|instagram\.com\/(reel|reels|p|tv)\/|(x|twitter)\.com\/.*\/status|tiktok\.com\/.*video/i.test(
      withoutHash
    )
  ) {
    return true;
  }

  if (/[?&](download|file|filename)=/i.test(lower) || /\/download(\/|$)/i.test(pathPart)) {
    return true;
  }

  return false;
}

function buildIndexedFileName(fileName: string, index: number): string {
  const dotIdx = fileName.lastIndexOf(".");
  if (dotIdx > 0) {
    const stem = fileName.slice(0, dotIdx);
    const ext = fileName.slice(dotIdx);
    return `${stem} (${index})${ext}`;
  }
  return `${fileName} (${index})`;
}

interface EnqueueUrlParams {
  url: string;
  fileName?: string;
  connections?: number;
  bandwidthLimitKbps?: number;
  totalBytes?: number;
  referer?: string;
  cookiesJson?: string;
  headersJson?: string;
  mimeType?: string;
  isHls?: boolean;
  convertToMp4?: boolean;
  mode?: "real" | "simulated";
  acceptRanges?: boolean;
  isTorrent?: boolean;
  torrentInfoHash?: string;
  torrentTrackersJson?: string;
  torrentFilesJson?: string;
  torrentSelectedFilesJson?: string;
  torrentBase64?: string;
  startedBySchedule?: boolean;
  formatId?: string;
  isAudioOnly?: boolean;
}

interface EnqueueUrlOptions {
  startImmediately?: boolean;
  silentToast?: boolean;
  conflictResolution?: "rename" | "overwrite";
}

interface PendingDuplicateResolution extends DuplicateFilePromptData {
  params: EnqueueUrlParams;
  options?: EnqueueUrlOptions;
}

export default function App() {
  const [tasks, setTasks] = useState<DownloadTask[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [exclusions, setExclusions] = useState<ExclusionRule[]>([]);
  const [schedules, setSchedules] = useState<ScheduleJob[]>([]);
  const [loaded, setLoaded] = useState(false);

  const [activeView, setActiveView] = useState<WorkspaceView>("downloads");
  const [subNavOpen, setSubNavOpen] = useState(true);
  const [stateFilter, setStateFilter] = useState<StateFilter>("all");
  const [categoryFilter, setCategoryFilter] = useState<DownloadCategory | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  // Modals & Expandable Task Row state
  const [addUrlOpen, setAddUrlOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [browsersOpen, setBrowsersOpen] = useState(false);
  const [networksOpen, setNetworksOpen] = useState(false);
  const [updateModalOpen, setUpdateModalOpen] = useState(false);
  const [hasUpdateAvailable, setHasUpdateAvailable] = useState(false);
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  const [propertiesTaskId, setPropertiesTaskId] = useState<string | null>(null);
  const [speedHistoryMap, setSpeedHistoryMap] = useState<Record<string, number[]>>({});
  const [ifaceSpeedHistoryMap, setIfaceSpeedHistoryMap] = useState<Record<string, SparkSeries[]>>({});
  const [globalIfaceSeries, setGlobalIfaceSeries] = useState<SparkSeries[]>([]);

  // IDM-style Mini Dialogs & Floating Monitor state
  const [pendingStartPrompt, setPendingStartPrompt] = useState<IncomingPromptItem | null>(null);
  const [miniMonitorVisible, setMiniMonitorVisible] = useState(false);
  const [miniMonitorTaskId, setMiniMonitorTaskId] = useState<string | null>(null);
  const [completedPromptTask, setCompletedPromptTask] = useState<DownloadTask | null>(null);
  const [deleteTargetTask, setDeleteTargetTask] = useState<DownloadTask | null>(null);
  const [duplicatePrompt, setDuplicatePrompt] = useState<PendingDuplicateResolution | null>(null);

  // WebSocket & Extension Interception state
  const [wsConnected, setWsConnected] = useState(false);
  const [localPort10007Active, setLocalPort10007Active] = useState(false);
  const [interceptionPaused, setInterceptionPaused] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);

  // Frameless window state (Tauri v2 or browser fullscreen)
  const [isMaximized, setIsMaximized] = useState(false);

  // Toast notice
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const tasksRef = useRef(tasks);
  tasksRef.current = tasks;
  const miniMonitorTaskIdRef = useRef(miniMonitorTaskId);
  miniMonitorTaskIdRef.current = miniMonitorTaskId;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const schedulesRef = useRef(schedules);
  schedulesRef.current = schedules;
  const exclusionsRef = useRef(exclusions);
  exclusionsRef.current = exclusions;
  const interceptionPausedRef = useRef(interceptionPaused);
  interceptionPausedRef.current = interceptionPaused;

  const prevStatusesRef = useRef<Map<string, DownloadStatus>>(new Map());
  const initializedStatusesRef = useRef(false);
  const promotingQueueRef = useRef(false);
  const startingIdsRef = useRef<Set<string>>(new Set());
  const lastClipboardRef = useRef<string>("");

  const openMiniMonitorForTask = useCallback(
    (task: DownloadTask, extraTasks?: DownloadTask[]) => {
      setMiniMonitorTaskId(task._id);
      const sourceList = extraTasks
        ? [task, ...extraTasks.filter((t) => t._id !== task._id)]
        : tasksRef.current;
      const activeSubset = sourceList.filter(
        (t) => t._id === task._id || t.status === "downloading" || t.status === "merging"
      );
      if (window.electronRealm?.openPopupDialog) {
        window.electronRealm
          .openPopupDialog(
            "progress",
            {
              focusedTaskId: task._id,
              tasks: activeSubset.length > 0 ? activeSubset : [task],
            },
            368,
            252
          )
          .catch(() => {});
      } else {
        setMiniMonitorVisible(true);
      }
    },
    []
  );

  const loadAllFromRealm = useCallback(async () => {
    try {
      const [tList, sList, eList, jList] = await Promise.all([
        realmDb.objects<DownloadTask>("DownloadTask"),
        realmDb.objects<AppSettings>("AppSettings"),
        realmDb.objects<ExclusionRule>("ExclusionRule"),
        realmDb.objects<ScheduleJob>("ScheduleJob"),
      ]);

      tList.sort((a, b) => b.createdAt - a.createdAt);
      setTasks(tList);
      setSpeedHistoryMap((prev) => {
        const next = { ...prev };
        for (const task of tList) {
          const hist = next[task._id] ? [...next[task._id]] : [0];
          const sample = task.status === "downloading" ? task.speedBps : 0;
          if (hist[hist.length - 1] !== sample || task.status === "downloading") {
            hist.push(sample);
            if (hist.length > 24) hist.shift();
            next[task._id] = hist;
          }
        }
        return next;
      });
      setIfaceSpeedHistoryMap((prev) => {
        const next = { ...prev };
        for (const task of tList) {
          const stats = parseInterfaceStatsSafely(task.interfaceStatsJson);
          if (stats.length === 0) continue;
          const prevSeries = next[task._id] || [];
          const usedColors = new Set<string>();
          next[task._id] = stats.map((st, idx) => {
            const existing = prevSeries.find((s) => s.id === st.ip);
            const color = existing?.color || getInterfaceColor(idx, st.type, usedColors);
            usedColors.add(color);
            const hist = existing ? [...existing.data] : [0];
            const spd = task.status === "downloading" ? st.speedBps : 0;
            if (hist[hist.length - 1] !== spd || task.status === "downloading") {
              hist.push(spd);
              if (hist.length > 24) hist.shift();
            }
            return {
              id: st.ip,
              name: st.name,
              type: st.type,
              color,
              data: hist,
              speedBps: spd,
              downloadedBytes: st.downloadedBytes,
              sharePct: st.sharePct,
            };
          });
        }
        return next;
      });
      if (sList[0]) {
        const nextSettings = { ...DEFAULT_SETTINGS, ...sList[0] };
        setSettings((prev) =>
          JSON.stringify(prev) === JSON.stringify(nextSettings) ? prev : nextSettings
        );
      }
      setExclusions((prev) =>
        JSON.stringify(prev) === JSON.stringify(eList) ? prev : eList
      );
      setSchedules((prev) =>
        JSON.stringify(prev) === JSON.stringify(jList) ? prev : jList
      );
    } catch (err) {
      console.error("Failed to load Realm DB:", err);
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    loadAllFromRealm();
    const unsub = realmDb.subscribe(() => {
      loadAllFromRealm();
    });
    return () => {
      unsub();
    };
  }, [loadAllFromRealm]);

  // Subtle startup check for FluxGet updates (non-blocking)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      checkForFluxGetUpdate()
        .then((res) => {
          if (res.ok && res.hasUpdate) setHasUpdateAvailable(true);
        })
        .catch(() => {});
    }, 3500);
    return () => window.clearTimeout(timer);
  }, []);

  // Aggregate per-network speed history across active Multi-WAN downloads every 1s for the sidebar chart
  useEffect(() => {
    const id = window.setInterval(() => {
      const active = tasksRef.current.filter((t) => t.status === "downloading");
      const aggMap = new Map<
        string,
        { id: string; name: string; type: ReturnType<typeof parseInterfaceStatsSafely>[number]["type"]; speedBps: number; downloadedBytes: number }
      >();
      for (const task of active) {
        for (const st of parseInterfaceStatsSafely(task.interfaceStatsJson)) {
          const cur = aggMap.get(st.ip);
          if (cur) {
            cur.speedBps += st.speedBps || 0;
            cur.downloadedBytes += st.downloadedBytes || 0;
          } else {
            aggMap.set(st.ip, {
              id: st.ip,
              name: st.name,
              type: st.type,
              speedBps: st.speedBps || 0,
              downloadedBytes: st.downloadedBytes || 0,
            });
          }
        }
      }

      setGlobalIfaceSeries((prev) => {
        if (aggMap.size === 0) {
          if (prev.length === 0) return prev;
          if (prev.every((s) => s.data.every((v) => v === 0))) return [];
          return prev.map((s) => ({
            ...s,
            speedBps: 0,
            data: [...s.data.slice(1), 0],
          }));
        }
        const usedColors = new Set<string>();
        const entries = Array.from(aggMap.values()).sort(
          (a, b) => b.downloadedBytes - a.downloadedBytes
        );
        return entries.map((item, idx) => {
          const existing = prev.find((p) => p.id === item.id);
          const color = existing?.color || getInterfaceColor(idx, item.type, usedColors);
          usedColors.add(color);
          const base = existing ? existing.data : Array(30).fill(0);
          const nextData = [...base.slice(-29), item.speedBps];
          while (nextData.length < 30) nextData.unshift(0);
          return {
            id: item.id,
            name: item.name,
            type: item.type,
            color,
            data: nextData,
            speedBps: item.speedBps,
            downloadedBytes: item.downloadedBytes,
          };
        });
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Prime Web Audio context on first user gesture so completion chime always plays reliably
  useEffect(() => {
    const unlock = () => {
      primeNotificationAudio();
    };
    window.addEventListener("pointerdown", unlock, { once: true, passive: true });
    window.addEventListener("keydown", unlock, { once: true, passive: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  // Apply theme, RTL/LTR direction & native Tauri vibrancy tint
  useEffect(() => {
    const root = document.documentElement;
    const isDark = settings.theme === "dark";
    if (isDark) {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    root.lang = settings.language;
    root.dir = settings.language === "ar" ? "rtl" : "ltr";
    window.electronRealm?.setWindowTheme?.(isDark).catch(() => {});
  }, [settings.theme, settings.language]);

  // Sync frameless window maximize/fullscreen state
  useEffect(() => {
    const syncMax = async () => {
      if (window.electronRealm?.isWindowMaximized) {
        try {
          const max = await window.electronRealm.isWindowMaximized();
          setIsMaximized(Boolean(max));
        } catch {
          // ignore
        }
      } else {
        setIsMaximized(Boolean(document.fullscreenElement));
      }
    };
    syncMax();
    const unsubResize = window.electronRealm?.onWindowResized?.(() => {
      void syncMax();
    });
    const onFs = () => setIsMaximized(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    return () => {
      unsubResize?.();
      document.removeEventListener("fullscreenchange", onFs);
    };
  }, []);

  const checkExclusionMatch = useCallback((url: string, totalBytes?: number): string | null => {
    const currentSettings = settingsRef.current;
    const activeRules = exclusionsRef.current.filter((r) => r.enabled);
    const lowerUrl = url.toLowerCase();

    for (const rule of activeRules) {
      if (rule.ruleType === "domain" && lowerUrl.includes(rule.pattern.toLowerCase())) {
        return currentSettings.language === "ar"
          ? `تم تجاهل الرابط حسب قاعدة الاستبعاد (${rule.pattern})`
          : `Bypassed by exclusion rule (${rule.pattern})`;
      }
      if (
        rule.ruleType === "extension" &&
        lowerUrl.split("?")[0].endsWith(rule.pattern.toLowerCase())
      ) {
        return currentSettings.language === "ar"
          ? `تم تجاهل الامتداد المستبعد (${rule.pattern})`
          : `Bypassed excluded extension (${rule.pattern})`;
      }
    }

    if (
      totalBytes &&
      totalBytes > 0 &&
      totalBytes < currentSettings.minFileSizeKb * 1024
    ) {
      return currentSettings.language === "ar"
        ? `الملف أصغر من الحد الأدنى (${currentSettings.minFileSizeKb} KB)`
        : `Skipped: smaller than ${currentSettings.minFileSizeKb} KB threshold`;
    }

    return null;
  }, []);

  const enqueueIncomingUrl = useCallback(
    async (params: EnqueueUrlParams, options?: EnqueueUrlOptions) => {
      const currentSettings = settingsRef.current;
      const excludedReason = checkExclusionMatch(params.url, params.totalBytes);
      if (excludedReason) {
        if (!options?.silentToast) showToast(excludedReason);
        return;
      }

      const startImmediately = options?.startImmediately ?? true;
      const isMagnet = /^magnet:\?/i.test(params.url);
      const isTorrent = Boolean(params.isTorrent || isTorrentOrMagnetInput(params.url));
      const magnetMeta = isMagnet ? parseMagnetUri(params.url) : null;

      const readableFromUrl = extractReadableUrlFilename(params.url);
      let derivedName =
        (params.fileName && !isHashOrGenericFilename(params.fileName) ? params.fileName : "") ||
        magnetMeta?.name ||
        (!isHashOrGenericFilename(readableFromUrl) ? readableFromUrl : "") ||
        params.fileName ||
        readableFromUrl ||
        `download_${Date.now()}.bin`;

      let totalBytes =
        params.totalBytes && params.totalBytes > 0
          ? params.totalBytes
          : 0;
      let resolvedMime = params.mimeType;
      let resolvedAcceptRanges = params.acceptRanges;

      if (!isTorrent && /^https?:\/\//i.test(params.url) && isHashOrGenericFilename(derivedName)) {
        try {
          const probed = await probeRemoteUrl(params.url, params.referer);
          if (probed.ok) {
            if (probed.fileName && !isHashOrGenericFilename(probed.fileName)) {
              derivedName = probed.fileName;
            }
            if (probed.totalBytes > 0 && totalBytes <= 0) {
              totalBytes = probed.totalBytes;
            }
            if (probed.contentType && !resolvedMime) {
              resolvedMime = probed.contentType;
            }
            if (probed.acceptRanges !== undefined) {
              resolvedAcceptRanges = probed.acceptRanges;
            }
          }
        } catch {
          // fall back cleanly
        }
      }

      const conns = Math.max(1, Math.min(32, params.connections ?? currentSettings.maxConnections));
      const isHls = Boolean(
        !isTorrent && (params.isHls || /\.m3u8(\?|$)/i.test(params.url) || /\.ts$/i.test(derivedName))
      );
      const taskId = `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

      const sep = currentSettings.downloadDir.includes("\\") ? "\\" : "/";
      const category = isTorrent
        ? "Other"
        : classifyFileCategory(derivedName, resolvedMime);
      const organizeByCategory = currentSettings.organizeByCategory ?? true;

      const existingTasks = await realmDb.objects<DownloadTask>("DownloadTask");

      let finalFileName = derivedName;
      let targetSavePath = buildTaskSavePath(
        currentSettings.downloadDir,
        category,
        finalFileName,
        organizeByCategory
      );

      const diskCheck = await window.electronRealm
        ?.checkFileExists?.(targetSavePath)
        .catch(() => null);
      const existingTaskConflict = existingTasks.find(
        (t) => t.savePath.toLowerCase() === targetSavePath.toLowerCase()
      );
      const hasConflict = Boolean(diskCheck?.exists || existingTaskConflict);

      if (hasConflict) {
        let suggestedFileName = diskCheck?.suggestedFileName || finalFileName;
        let suggestedSavePath = diskCheck?.suggestedPath || targetSavePath;
        const nameMatchesConflict = (candPath: string) =>
          existingTasks.some((t) => t.savePath.toLowerCase() === candPath.toLowerCase());

        if (
          suggestedSavePath.toLowerCase() === targetSavePath.toLowerCase() ||
          nameMatchesConflict(suggestedSavePath)
        ) {
          for (let i = 1; i < 1000; i++) {
            const candName = isTorrent
              ? `${derivedName} (${i})`
              : buildIndexedFileName(derivedName, i);
            const candPath = buildTaskSavePath(
              currentSettings.downloadDir,
              category,
              candName,
              organizeByCategory
            );
            if (nameMatchesConflict(candPath)) continue;
            const candDisk = await window.electronRealm
              ?.checkFileExists?.(candPath)
              .catch(() => null);
            if (!candDisk?.exists) {
              suggestedFileName = candName;
              suggestedSavePath = candPath;
              break;
            }
          }
        }

        if (!options?.conflictResolution) {
          if (options?.silentToast) {
            finalFileName = suggestedFileName;
            targetSavePath = suggestedSavePath;
          } else {
            setDuplicatePrompt({
              params: {
                ...params,
                fileName: derivedName,
                totalBytes,
                mimeType: resolvedMime,
                acceptRanges: resolvedAcceptRanges,
                isTorrent,
                torrentInfoHash: params.torrentInfoHash || magnetMeta?.infoHash,
                torrentTrackersJson:
                  params.torrentTrackersJson ||
                  (magnetMeta ? JSON.stringify(magnetMeta.trackers) : undefined),
              },
              options,
              fileName: derivedName,
              savePath: targetSavePath,
              existingSizeBytes:
                diskCheck?.sizeBytes || existingTaskConflict?.totalBytes || 0,
              suggestedFileName,
              suggestedSavePath,
              isTorrent,
            });
            window.electronRealm?.presentWindow?.().catch(() => {});
            return;
          }
        } else if (options.conflictResolution === "rename") {
          finalFileName = suggestedFileName;
          targetSavePath = suggestedSavePath;
        }
      }

      const activeCount = existingTasks.filter(
        (t) =>
          t.status === "downloading" ||
          t.status === "merging" ||
          startingIdsRef.current.has(t._id)
      ).length;
      const maxConc = Math.max(1, currentSettings.maxConcurrentDownloads ?? 2);
      const canStartNow = startImmediately && activeCount < maxConc;

      const newTask: DownloadTask = {
        _id: taskId,
        fileName: finalFileName,
        url: params.url,
        category,
        status: startImmediately ? "queued" : "paused",
        totalBytes,
        downloadedBytes: 0,
        speedBps: 0,
        etaSeconds: 0,
        connections: conns,
        bandwidthLimitKbps: params.bandwidthLimitKbps ?? 0,
        lastTryAt: Date.now(),
        createdAt: Date.now(),
        savePath: targetSavePath,
        tempPath: `${currentSettings.tempDir}${sep}${taskId}`,
        referer: params.referer,
        cookiesJson: params.cookiesJson,
        headersJson: params.headersJson,
        segmentsJson: JSON.stringify(buildInitialSegments(totalBytes, conns, 0)),
        isHls,
        convertToMp4: Boolean(params.convertToMp4 ?? (isHls && currentSettings.autoConvertMp4)),
        mode: "real",
        acceptRanges: resolvedAcceptRanges,
        isTorrent,
        torrentInfoHash: params.torrentInfoHash || magnetMeta?.infoHash,
        torrentTrackersJson:
          params.torrentTrackersJson ||
          (magnetMeta ? JSON.stringify(magnetMeta.trackers) : undefined),
        torrentFilesJson: params.torrentFilesJson,
        torrentSelectedFilesJson: params.torrentSelectedFilesJson,
        torrentBase64: params.torrentBase64,
        startedBySchedule: params.startedBySchedule,
        formatId: params.formatId,
        isAudioOnly: params.isAudioOnly,
        allowOverwrite: options?.conflictResolution === "overwrite",
      };

      if (canStartNow) {
        startingIdsRef.current.add(newTask._id);
      }

      await realmDb.upsert("DownloadTask", newTask);

      if (canStartNow) {
        try {
          if (currentSettings.showIdmProgressDialog !== false) {
            openMiniMonitorForTask(newTask, existingTasks);
          }
          await startOrResumeDownloadTask(
            newTask,
            () => settingsRef.current,
            () => showToast(UI_COPY[settingsRef.current.language].ntlmWarning)
          );
        } finally {
          startingIdsRef.current.delete(newTask._id);
        }
      } else if (!startImmediately) {
        if (!options?.silentToast) {
          showToast(
            currentSettings.language === "ar"
              ? "تمت إضافة المهمة للتنزيل لاحقاً"
              : "Added for later download"
          );
        }
      } else if (!options?.silentToast) {
        showToast(
          currentSettings.language === "ar"
            ? `أُضيفت إلى طابور الانتظار (الحد المتزامن: ${maxConc})`
            : `Added to queue (concurrent limit: ${maxConc})`
        );
      }
    },
    [checkExclusionMatch, openMiniMonitorForTask, showToast]
  );

  const enqueueBatchItems = useCallback(
    async (items: CreateTaskParams[]) => {
      if (items.length === 0) return;
      for (const item of items) {
        await enqueueIncomingUrl(item, { startImmediately: true, silentToast: true });
      }
      const lang = settingsRef.current.language;
      showToast(
        lang === "ar"
          ? `تمت إضافة ${items.length} مهمة إلى قائمة التنزيل والانتظار`
          : `Enqueued ${items.length} download(s)`
      );
    },
    [enqueueIncomingUrl, showToast]
  );

  const routeIncomingExternalLink = useCallback(
    (rawItem: IncomingPromptItem) => {
      const excludedReason = checkExclusionMatch(rawItem.url, rawItem.totalBytes);
      if (excludedReason) {
        showToast(excludedReason);
        return;
      }

      const isMagnet = /^magnet:\?/i.test(rawItem.url);
      const isTorrent = Boolean(rawItem.isTorrent || isTorrentOrMagnetInput(rawItem.url));
      const magnetMeta = isMagnet ? parseMagnetUri(rawItem.url) : null;
      const urlReadable = extractReadableUrlFilename(rawItem.url);
      const preferredFileName =
        rawItem.fileName && !isHashOrGenericFilename(rawItem.fileName)
          ? rawItem.fileName
          : !isHashOrGenericFilename(urlReadable)
          ? urlReadable
          : rawItem.fileName;

      const enriched: IncomingPromptItem = {
        ...rawItem,
        isTorrent,
        fileName: preferredFileName || magnetMeta?.name,
        torrentInfoHash: rawItem.torrentInfoHash || magnetMeta?.infoHash,
        torrentTrackersJson:
          rawItem.torrentTrackersJson ||
          (magnetMeta ? JSON.stringify(magnetMeta.trackers) : undefined),
      };

      if (settingsRef.current.showIdmStartDialog !== false) {
        if (window.electronRealm?.openPopupDialog) {
          window.electronRealm.openPopupDialog("start", enriched, 480, 415).catch(() => {});
        } else {
          setPendingStartPrompt(enriched);
        }
      } else {
        void enqueueIncomingUrl(enriched, { startImmediately: true });
      }
    },
    [checkExclusionMatch, enqueueIncomingUrl, showToast]
  );

  // Sync live tasks into standalone external Mini Progress window when open
  useEffect(() => {
    if (!loaded || !window.electronRealm?.syncPopupPayload) return;
    const focusId = miniMonitorTaskIdRef.current;
    const relevant = tasks.filter(
      (t) => t._id === focusId || t.status === "downloading" || t.status === "merging"
    );
    window.electronRealm
      .syncPopupPayload("progress", {
        focusedTaskId: focusId,
        tasks: relevant,
      })
      .catch(() => {});
  }, [tasks, loaded, miniMonitorTaskId]);

  // Listen to standalone Tauri popup confirmations & mini-window controls
  useEffect(() => {
    if (!window.electronRealm?.onPopupAction) return;

    const unsubStart = window.electronRealm.onPopupAction<{
      confirmed?: IncomingPromptItem & {
        fileName: string;
        totalBytes: number;
        mode: "real" | "simulated";
        acceptRanges?: boolean;
      };
      startImmediately?: boolean;
    }>("popup:start-confirm", (data) => {
      if (data?.confirmed?.url) {
        void enqueueIncomingUrl(data.confirmed, {
          startImmediately: Boolean(data.startImmediately),
        });
      }
    });

    const unsubDisableComplete = window.electronRealm.onPopupAction(
      "popup:disable-complete-popups",
      () => {
        const next: AppSettings = {
          ...settingsRef.current,
          showIdmCompleteDialog: false,
        };
        setSettings(next);
        void realmDb.upsert("AppSettings", next);
      }
    );

    const unsubProgressSelect = window.electronRealm.onPopupAction<{ taskId?: string }>(
      "popup:progress-select",
      (data) => {
        if (data?.taskId) setMiniMonitorTaskId(data.taskId);
      }
    );

    const unsubProgressPause = window.electronRealm.onPopupAction<{ taskId?: string }>(
      "popup:progress-pause",
      (data) => {
        const t = tasksRef.current.find((x) => x._id === data?.taskId);
        if (t) void pauseDownloadTask(t);
      }
    );

    const unsubProgressResume = window.electronRealm.onPopupAction<{ taskId?: string }>(
      "popup:progress-resume",
      (data) => {
        const t = tasksRef.current.find((x) => x._id === data?.taskId);
        if (!t || startingIdsRef.current.has(t._id)) return;
        if (t.status === "error_410") {
          setPropertiesTaskId(t._id);
          return;
        }
        const curSettings = settingsRef.current;
        const maxConc = Math.max(1, curSettings.maxConcurrentDownloads ?? 2);
        const activeCount = tasksRef.current.filter(
          (x) =>
            x._id !== t._id &&
            (x.status === "downloading" ||
              x.status === "merging" ||
              startingIdsRef.current.has(x._id))
        ).length;
        if (activeCount >= maxConc) {
          if (t.status !== "queued") {
            void realmDb.upsert("DownloadTask", {
              ...t,
              status: "queued",
              lastTryAt: Date.now(),
            });
          }
          return;
        }
        startingIdsRef.current.add(t._id);
        void startOrResumeDownloadTask(
          t,
          () => settingsRef.current,
          () => showToast(UI_COPY[settingsRef.current.language].ntlmWarning)
        ).finally(() => {
          startingIdsRef.current.delete(t._id);
        });
      }
    );

    const unsubProgressCancel = window.electronRealm.onPopupAction<{ taskId?: string }>(
      "popup:progress-cancel",
      (data) => {
        const t = tasksRef.current.find((x) => x._id === data?.taskId);
        if (t) {
          stopDownloadTask(t._id);
          void realmDb.remove("DownloadTask", t._id);
        }
      }
    );

    const unsubProgressCap = window.electronRealm.onPopupAction<{
      taskId?: string;
      capKbps?: number;
      connections?: number;
    }>("popup:progress-cap", (data) => {
      if (!data?.taskId) return;
      const t = tasksRef.current.find((x) => x._id === data.taskId);
      if (!t) return;
      const cap = Math.max(0, Number(data.capKbps) || 0);
      window.electronRealm
        ?.updateNativeDownloadParams?.({
          taskId: t._id,
          bandwidthLimitKbps: cap,
          globalBandwidthLimitKbps: settingsRef.current.globalBandwidthLimitKbps,
        })
        .catch(() => {});
      void realmDb.upsert("DownloadTask", { ...t, bandwidthLimitKbps: cap });
    });

    return () => {
      unsubStart();
      unsubDisableComplete();
      unsubProgressSelect();
      unsubProgressPause();
      unsubProgressResume();
      unsubProgressCancel();
      unsubProgressCap();
    };
  }, [enqueueIncomingUrl]);

  // Connect to Local WebSocket Bridge (/ws/download in Web preview or Native IPC in Tauri/Desktop)
  useEffect(() => {
    const isDesktopRuntime =
      Boolean(window.electronRealm?.isElectron) || window.location.protocol === "file:";
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${protocol}//${window.location.host}/ws/download`;
    let socket: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let bridgePollTimer: number | null = null;
    let disposed = false;

    const connect = () => {
      if (disposed) return;
      if (isDesktopRuntime) {
        const pollStatus = () => {
          if (disposed || !window.electronRealm?.getBridgeStatus) return;
          window.electronRealm
            .getBridgeStatus()
            .then((st) => {
              if (!disposed) {
                setWsConnected(Boolean(st?.localPort10007Active));
                setLocalPort10007Active(Boolean(st?.localPort10007Active));
              }
            })
            .catch(() => {});
        };
        pollStatus();
        bridgePollTimer = window.setInterval(pollStatus, 3000);
        return;
      }
      socket = new WebSocket(wsUrl);
      wsRef.current = socket;

      socket.onopen = () => setWsConnected(true);
      socket.onclose = () => {
        setWsConnected(false);
        if (!disposed) {
          reconnectTimer = window.setTimeout(connect, 3000);
        }
      };
      socket.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg.type === "bridge-status") {
            setLocalPort10007Active(Boolean(msg.localPort10007Active));
          } else if (msg.type === "incoming-download" && msg.payload?.url) {
            if (interceptionPausedRef.current) return;
            routeIncomingExternalLink({
              url: msg.payload.url,
              fileName: msg.payload.filename,
              referer: msg.payload.referer,
              mimeType: msg.payload.mimeType,
              totalBytes: msg.payload.fileSize,
              cookiesJson: msg.payload.cookies,
              headersJson: msg.payload.headers ? JSON.stringify(msg.payload.headers) : undefined,
              formatId: msg.payload.formatId,
              isAudioOnly: Boolean(msg.payload.isAudioOnly),
              isHls: Boolean(msg.payload.isHls),
            });
          }
        } catch {
          // ignore malformed frame
        }
      };
    };

    connect();

    let unsubElectron: (() => void) | undefined;
    if (window.electronRealm?.onIncomingWebSocketTask) {
      unsubElectron = window.electronRealm.onIncomingWebSocketTask((payload: unknown) => {
        const data = payload as Record<string, unknown>;
        if (typeof data?.url === "string" && !interceptionPausedRef.current) {
          routeIncomingExternalLink({
            url: data.url,
            fileName: typeof data.filename === "string" ? data.filename : undefined,
            referer: typeof data.referer === "string" ? data.referer : undefined,
            mimeType: typeof data.mimeType === "string" ? data.mimeType : undefined,
            totalBytes: typeof data.fileSize === "number" ? data.fileSize : undefined,
            cookiesJson: typeof data.cookies === "string" ? data.cookies : undefined,
            headersJson:
              data.headers && typeof data.headers === "object"
                ? JSON.stringify(data.headers)
                : undefined,
            formatId: typeof data.formatId === "string" ? data.formatId : undefined,
            isAudioOnly: Boolean(data.isAudioOnly),
            isHls: Boolean(data.isHls),
          });
        }
      });
    }

    if (window.electronRealm?.consumePendingIncomingTasks) {
      window.electronRealm.consumePendingIncomingTasks().then((pendingList) => {
        if (disposed || !Array.isArray(pendingList)) return;
        for (const payload of pendingList) {
          const data = payload as Record<string, unknown>;
          if (typeof data?.url === "string" && !interceptionPausedRef.current) {
            routeIncomingExternalLink({
              url: data.url,
              fileName: typeof data.filename === "string" ? data.filename : undefined,
              referer: typeof data.referer === "string" ? data.referer : undefined,
              mimeType: typeof data.mimeType === "string" ? data.mimeType : undefined,
              totalBytes: typeof data.fileSize === "number" ? data.fileSize : undefined,
              cookiesJson: typeof data.cookies === "string" ? data.cookies : undefined,
              headersJson:
                data.headers && typeof data.headers === "object"
                  ? JSON.stringify(data.headers)
                  : undefined,
              formatId: typeof data.formatId === "string" ? data.formatId : undefined,
              isAudioOnly: Boolean(data.isAudioOnly),
              isHls: Boolean(data.isHls),
            });
          }
        }
      }).catch(() => {});
    }

    const unsubBridgeStatus = window.electronRealm?.onBridgeStatus?.((st) => {
      setWsConnected(Boolean(st?.localPort10007Active));
      setLocalPort10007Active(Boolean(st?.localPort10007Active));
    });

    const unsubTrayPause = window.electronRealm?.onTrayPauseAll?.(() => {
      realmDb.objects<DownloadTask>("DownloadTask").then((all) => {
        all.filter((t) => t.status === "downloading").forEach((t) => pauseDownloadTask(t));
      });
    });

    return () => {
      disposed = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      if (bridgePollTimer !== null) window.clearInterval(bridgePollTimer);
      if (socket) socket.close();
      unsubElectron?.();
      unsubBridgeStatus?.();
      unsubTrayPause?.();
    };
  }, [routeIncomingExternalLink]);

  // Sync proxy, exclusions & interception state to Electron Main Process
  useEffect(() => {
    if (!loaded || !window.electronRealm?.isElectron) return;
    window.electronRealm.applyProxy?.(settings).catch(() => {});
    window.electronRealm
      .updateNativeDownloadParams?.({
        globalBandwidthLimitKbps: settings.globalBandwidthLimitKbps,
      })
      .catch(() => {});
    window.electronRealm
      .syncBridgeState?.({
        interceptionPaused,
        excludedDomains: exclusions
          .filter((r) => r.enabled && r.ruleType === "domain")
          .map((r) => r.pattern),
        excludedExtensions: exclusions
          .filter((r) => r.enabled && r.ruleType === "extension")
          .map((r) => r.pattern),
        minSizeKb: settings.minFileSizeKb,
      })
      .catch(() => {});
  }, [loaded, settings, exclusions, interceptionPaused]);

  // Queue promotion, IDM completion dialog trigger & post-download actions
  useEffect(() => {
    if (!loaded) return;

    if (!initializedStatusesRef.current) {
      const initMap = new Map<string, DownloadStatus>();
      for (const t of tasks) {
        initMap.set(t._id, t.status);
      }
      prevStatusesRef.current = initMap;
      initializedStatusesRef.current = true;
    } else {
      const justCompleted: DownloadTask[] = [];
      const nextMap = new Map<string, DownloadStatus>();

      for (const t of tasks) {
        const prev = prevStatusesRef.current.get(t._id);
        if ((prev === "downloading" || prev === "merging") && t.status === "complete") {
          justCompleted.push(t);
        }
        nextMap.set(t._id, t.status);
      }
      prevStatusesRef.current = nextMap;

      if (justCompleted.length > 0) {
        const latestDone = justCompleted[0];
        const curSettings = settingsRef.current;

        playDownloadCompleteSound();

        if (curSettings.showIdmCompleteDialog !== false) {
          if (window.electronRealm?.openPopupDialog) {
            window.electronRealm.openPopupDialog("complete", latestDone, 440, 295).catch(() => {});
          } else {
            setCompletedPromptTask(latestDone);
          }
        } else {
          window.electronRealm?.notifyNative?.({
            title: curSettings.language === "ar" ? "اكتمل التنزيل" : "Download Complete",
            body: latestDone.fileName,
          }).catch(() => {});
        }

        const anyRemainingActiveOrQueued = tasks.some(
          (t) =>
            t.status === "downloading" ||
            t.status === "merging" ||
            t.status === "queued"
        );
        const postAction = curSettings.postDownloadAction ?? "none";

        if (!anyRemainingActiveOrQueued && postAction !== "none") {
          if (postAction === "openFolder") {
            window.electronRealm?.openContainingFolder?.(latestDone.savePath).catch(() => {});
            showToast(
              curSettings.language === "ar"
                ? "تم فتح مجلد التنزيلات بعد اكتمال جميع المهام"
                : "Opened downloads folder after all tasks completed"
            );
          } else if (postAction === "sleep" || postAction === "shutdown") {
            window.electronRealm?.runPostDownloadAction?.(postAction).catch(() => {});
            showToast(
              curSettings.language === "ar"
                ? postAction === "sleep"
                  ? "اكتملت جميع التنزيلات — جاري تفعيل وضع السكون..."
                  : "اكتملت جميع التنزيلات — جاري إيقاف تشغيل الجهاز..."
                : postAction === "sleep"
                ? "All downloads finished — entering sleep mode..."
                : "All downloads finished — shutting down..."
            );
          }
        }
      }
    }

    // Auto-promote queued tasks when active slots free up
    const maxConc = Math.max(1, settingsRef.current.maxConcurrentDownloads ?? 2);
    const activeCount = tasks.filter(
      (t) =>
        t.status === "downloading" ||
        t.status === "merging" ||
        startingIdsRef.current.has(t._id)
    ).length;

    if (activeCount < maxConc && !promotingQueueRef.current) {
      const queuedCandidates = tasks
        .filter((t) => t.status === "queued" && !startingIdsRef.current.has(t._id))
        .sort((a, b) => a.createdAt - b.createdAt)
        .slice(0, maxConc - activeCount);

      if (queuedCandidates.length > 0) {
        promotingQueueRef.current = true;
        Promise.all(
          queuedCandidates.map(async (candidate) => {
            startingIdsRef.current.add(candidate._id);
            try {
              await startOrResumeDownloadTask(
                candidate,
                () => settingsRef.current,
                () => showToast(UI_COPY[settingsRef.current.language].ntlmWarning)
              );
            } finally {
              startingIdsRef.current.delete(candidate._id);
            }
          })
        ).finally(() => {
          promotingQueueRef.current = false;
        });
      }
    }
  }, [tasks, loaded, showToast]);

  // Background Scheduler tick (checks active ScheduleJobs every 15s)
  useEffect(() => {
    if (!loaded) return;

    const evaluateSchedule = async () => {
      const curSettings = settingsRef.current;
      if (curSettings.schedulerEnabled === false) return;

      const jobs = schedulesRef.current;
      if (jobs.length === 0) return;

      const now = new Date();
      const activeJobs = jobs.filter((job) => isScheduleJobActiveNow(job, now));
      const allTasks = await realmDb.objects<DownloadTask>("DownloadTask");

      if (activeJobs.length > 0) {
        const activeJob = activeJobs[0];
        const maxConc = Math.max(1, curSettings.maxConcurrentDownloads ?? 2);
        const activeCount = allTasks.filter(
          (t) =>
            t.status === "downloading" ||
            t.status === "merging" ||
            startingIdsRef.current.has(t._id)
        ).length;

        if (activeCount < maxConc) {
          const candidates = allTasks
            .filter(
              (t) =>
                (t.status === "queued" || t.status === "paused") &&
                !startingIdsRef.current.has(t._id)
            )
            .sort((a, b) => a.createdAt - b.createdAt)
            .slice(0, maxConc - activeCount);

          for (const candidate of candidates) {
            startingIdsRef.current.add(candidate._id);
            try {
              const scheduledTask: DownloadTask = {
                ...candidate,
                startedBySchedule: true,
                bandwidthLimitKbps:
                  activeJob.bandwidthCapKbps > 0
                    ? activeJob.bandwidthCapKbps
                    : candidate.bandwidthLimitKbps,
              };
              await startOrResumeDownloadTask(
                scheduledTask,
                () => settingsRef.current,
                () => showToast(UI_COPY[settingsRef.current.language].ntlmWarning)
              );
            } finally {
              startingIdsRef.current.delete(candidate._id);
            }
          }
        }
      } else {
        const toPause = allTasks.filter(
          (t) =>
            t.startedBySchedule &&
            (t.status === "downloading" || t.status === "queued")
        );
        for (const t of toPause) {
          await pauseDownloadTask(t);
        }
      }
    };

    const timer = window.setInterval(() => {
      evaluateSchedule().catch(() => {});
    }, 15000);

    return () => window.clearInterval(timer);
  }, [loaded, showToast]);

  // Clipboard Link Monitor
  useEffect(() => {
    if (!loaded || !settings.clipboardMonitorEnabled) return;

    const inspectClipboardText = (raw: string | undefined | null) => {
      if (!raw) return;
      const trimmed = raw.trim();
      if (!trimmed || trimmed === lastClipboardRef.current) return;
      lastClipboardRef.current = trimmed;
      if (isMonitorableClipboardUrl(trimmed)) {
        routeIncomingExternalLink({ url: trimmed });
      }
    };

    if (window.electronRealm?.readClipboardText) {
      let initialized = false;
      const poll = async () => {
        try {
          const text = await window.electronRealm?.readClipboardText?.();
          if (!initialized) {
            lastClipboardRef.current = (text || "").trim();
            initialized = true;
            return;
          }
          inspectClipboardText(text);
        } catch {
          // ignore clipboard errors
        }
      };
      poll();
      const interval = window.setInterval(poll, 1600);
      return () => window.clearInterval(interval);
    }

    const onWindowFocus = async () => {
      try {
        if (!navigator.clipboard?.readText) return;
        const text = await navigator.clipboard.readText();
        inspectClipboardText(text);
      } catch {
        // Browser may deny clipboard read without prior user gesture; fail silently
      }
    };

    window.addEventListener("focus", onWindowFocus);
    return () => window.removeEventListener("focus", onWindowFocus);
  }, [loaded, settings.clipboardMonitorEnabled, routeIncomingExternalLink]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((task) => {
      if (stateFilter === "complete" && task.status !== "complete") return false;
      if (stateFilter === "incomplete" && task.status === "complete") return false;
      if (categoryFilter && task.category !== categoryFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        if (!task.fileName.toLowerCase().includes(q) && !task.url.toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [tasks, stateFilter, categoryFilter, searchQuery]);

  const propertiesTask = useMemo(
    () => tasks.find((t) => t._id === propertiesTaskId) || null,
    [tasks, propertiesTaskId]
  );

  const handlePauseTask = async (task: DownloadTask) => {
    await pauseDownloadTask(task);
  };

  const handleResumeTask = async (task: DownloadTask) => {
    if (task.status === "error_410") {
      setPropertiesTaskId(task._id);
      return;
    }

    const curSettings = settingsRef.current;
    const maxConc = Math.max(1, curSettings.maxConcurrentDownloads ?? 2);
    const activeCount = tasks.filter(
      (t) =>
        t._id !== task._id &&
        (t.status === "downloading" ||
          t.status === "merging" ||
          startingIdsRef.current.has(t._id))
    ).length;

    if (activeCount >= maxConc) {
      if (task.status !== "queued") {
        await realmDb.upsert("DownloadTask", {
          ...task,
          status: "queued",
          lastTryAt: Date.now(),
        });
      }
      showToast(
        curSettings.language === "ar"
          ? `تمت الإضافة إلى طابور الانتظار (الحد المتزامن: ${maxConc})`
          : `Queued (concurrent limit: ${maxConc})`
      );
      return;
    }

    startingIdsRef.current.add(task._id);
    try {
      if (curSettings.showIdmProgressDialog !== false) {
        openMiniMonitorForTask(task);
      }
      await startOrResumeDownloadTask(
        task,
        () => settingsRef.current,
        () => showToast(UI_COPY[settingsRef.current.language].ntlmWarning)
      );
    } finally {
      startingIdsRef.current.delete(task._id);
    }
  };

  const handleResumeAll = async () => {
    const candidates = tasks
      .filter((t) => t.status === "paused" || t.status === "queued")
      .sort((a, b) => a.createdAt - b.createdAt);
    if (candidates.length === 0) return;

    const maxConc = Math.max(1, settingsRef.current.maxConcurrentDownloads ?? 2);
    let activeCount = tasks.filter(
      (t) => t.status === "downloading" || t.status === "merging"
    ).length;

    for (const candidate of candidates) {
      if (activeCount < maxConc) {
        activeCount++;
        await startOrResumeDownloadTask(
          candidate,
          () => settingsRef.current,
          () => showToast(UI_COPY[settingsRef.current.language].ntlmWarning)
        );
      } else if (candidate.status !== "queued") {
        await realmDb.upsert("DownloadTask", {
          ...candidate,
          status: "queued",
          lastTryAt: Date.now(),
        });
      }
    }
  };

  const handleDeleteTask = async (task: DownloadTask) => {
    stopDownloadTask(task._id);
    await realmDb.remove("DownloadTask", task._id);
    if (expandedTaskId === task._id) setExpandedTaskId(null);
    if (miniMonitorTaskId === task._id) setMiniMonitorTaskId(null);
  };

  const handleConfirmDeleteTask = async (task: DownloadTask, deleteFromDisk: boolean) => {
    setDeleteTargetTask(null);
    const wasRunning = task.status === "downloading" || task.status === "merging";
    stopDownloadTask(task._id);
    if (deleteFromDisk) {
      if (wasRunning) {
        await new Promise((resolve) => setTimeout(resolve, 150));
      }
      await window.electronRealm
        ?.deleteTaskFiles?.({
          savePath: task.savePath,
          tempPath: task.tempPath,
          isTorrent: task.isTorrent,
        })
        .catch(() => false);
    }
    await handleDeleteTask(task);
    showToast(
      settings.language === "ar"
        ? deleteFromDisk
          ? "تم حذف المهمة والملف من الجهاز"
          : "تم حذف المهمة من القائمة"
        : deleteFromDisk
        ? "Deleted task and file from disk"
        : "Removed task from list"
    );
  };

  const handleClearCompleted = async () => {
    const doneTasks = tasks.filter((t) => t.status === "complete");
    for (const task of doneTasks) {
      stopDownloadTask(task._id);
      await realmDb.remove("DownloadTask", task._id);
      if (expandedTaskId === task._id) setExpandedTaskId(null);
    }
    showToast(
      settings.language === "ar"
        ? `تم مسح ${doneTasks.length} تنزيل مكتمل`
        : `Cleared ${doneTasks.length} completed download(s)`
    );
  };

  const handleUpdateLiveParams = async (
    taskId: string,
    bandwidthKbps: number,
    connections: number
  ) => {
    const allTasks = await realmDb.objects<DownloadTask>("DownloadTask");
    const task = allTasks.find((t) => t._id === taskId) || tasks.find((t) => t._id === taskId);
    if (!task) return;
    let effectiveConns = Math.max(1, Math.min(32, connections));
    if (
      settings.proxyEnabled &&
      settings.proxyAuthEnabled &&
      settings.proxyAuthMethod === "NTLM" &&
      effectiveConns > 16
    ) {
      effectiveConns = 12;
      showToast(UI_COPY[settings.language].ntlmWarning);
    }

    await window.electronRealm?.updateNativeDownloadParams?.({
      taskId,
      bandwidthLimitKbps: bandwidthKbps,
      globalBandwidthLimitKbps: settingsRef.current.globalBandwidthLimitKbps,
    }).catch(() => {});

    const updatedSegments =
      effectiveConns === task.connections
        ? JSON.parse(task.segmentsJson || "[]")
        : rebalanceSegmentsForConnections(task, effectiveConns);
    await realmDb.upsert("DownloadTask", {
      ...task,
      bandwidthLimitKbps: bandwidthKbps,
      connections: effectiveConns,
      segmentsJson: JSON.stringify(updatedSegments),
    });
    showToast(
      settings.language === "ar"
        ? `تم تحديث السرعة (${bandwidthKbps} KB/s) والخيوط (${effectiveConns})`
        : `Updated live limit (${bandwidthKbps} KB/s) & ${effectiveConns} threads`
    );
  };

  const handleSaveProperties = async (
    taskId: string,
    updates: {
      url: string;
      fileName: string;
      connections: number;
      bandwidthLimitKbps: number;
      referer?: string;
    },
    autoResume: boolean
  ) => {
    const task = tasks.find((t) => t._id === taskId);
    if (!task) return;
    const nextCategory = task.isTorrent ? "Other" : classifyFileCategory(updates.fileName);
    const updatedTask: DownloadTask = {
      ...task,
      url: updates.url,
      fileName: updates.fileName,
      category: nextCategory,
      savePath: buildTaskSavePath(
        settings.downloadDir,
        nextCategory,
        updates.fileName,
        settings.organizeByCategory ?? true
      ),
      connections: updates.connections,
      bandwidthLimitKbps: updates.bandwidthLimitKbps,
      referer: updates.referer,
      status: task.status === "error_410" ? "paused" : task.status,
      errorMessage: undefined,
      segmentsJson: JSON.stringify(rebalanceSegmentsForConnections(task, updates.connections)),
    };
    await realmDb.upsert("DownloadTask", updatedTask);
    if (autoResume && updatedTask.status !== "complete") {
      await handleResumeTask(updatedTask);
    }
  };

  const handleApplySettings = async (updated: AppSettings) => {
    await realmDb.upsert("AppSettings", updated);
    setSettings(updated);
    if (!updated.developerMode && activeView === "electron") {
      setActiveView("downloads");
    }
    showToast(updated.language === "ar" ? "تم حفظ الإعدادات" : "Settings saved");
  };

  const handleExportBackup = async () => {
    const snapshot = await realmDb.exportSnapshot();
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `fluxget_backup_${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
    showToast(
      settings.language === "ar"
        ? "تم تصدير النسخة الاحتياطية بنجاح"
        : "Backup exported"
    );
  };

  const handleResetDatabase = async () => {
    tasks.forEach((t) => stopDownloadTask(t._id));
    await realmDb.resetDatabase();
    setActiveView("downloads");
    setMiniMonitorVisible(false);
    setCompletedPromptTask(null);
    showToast(
      settings.language === "ar"
        ? "تمت إعادة تهيئة قاعدة البيانات"
        : "Database reset"
    );
  };

  const handleOpenCompletedFolder = async (task: DownloadTask) => {
    if (window.electronRealm?.openContainingFolder) {
      await window.electronRealm.openContainingFolder(task.savePath);
      return;
    }
    triggerDiskSave(task);
    showToast(
      settings.language === "ar"
        ? `المسار المستهدف: ${task.savePath}`
        : `Target path: ${task.savePath}`
    );
  };

  const realmCounts = useMemo(
    () => ({
      DownloadTask: tasks.length,
      AppSettings: 1,
      ExclusionRule: exclusions.length,
      ScheduleJob: schedules.length,
    }),
    [tasks.length, exclusions.length, schedules.length]
  );

  const handleMinimizeWindow = useCallback(() => {
    if (window.electronRealm?.minimizeWindow) {
      window.electronRealm.minimizeWindow().catch(() => {});
    } else {
      showToast(
        settings.language === "ar"
          ? "زر التصغير يعمل في تطبيق سطح المكتب (Tauri)"
          : "Minimize works in the Tauri desktop app"
      );
    }
  }, [settings.language, showToast]);

  const handleToggleMaximizeWindow = useCallback(() => {
    if (window.electronRealm?.toggleMaximizeWindow) {
      window.electronRealm
        .toggleMaximizeWindow()
        .then((max) => setIsMaximized(Boolean(max)))
        .catch(() => {});
    } else if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  const handleHideWindow = useCallback(() => {
    if (window.electronRealm?.hideWindow) {
      window.electronRealm.hideWindow().catch(() => {});
    } else {
      showToast(
        settings.language === "ar"
          ? "يتم إخفاء النافذة لشريط النظام في تطبيق سطح المكتب"
          : "Hide to system tray works in the Tauri desktop app"
      );
    }
  }, [settings.language, showToast]);

  const handleQuitApp = useCallback(() => {
    if (window.electronRealm?.quitApp) {
      window.electronRealm.quitApp().catch(() => {});
    } else {
      showToast(
        settings.language === "ar"
          ? "زر الإنهاء يغلق التطبيق بالكامل في نسخة سطح المكتب"
          : "Quit closes the background process in the Tauri desktop app"
      );
    }
  }, [settings.language, showToast]);

  if (!loaded) {
    return (
      <div className="fl-root mx-root mx-main-surface fl-acrylic fl-glass-shell h-screen flex items-center justify-center text-sm text-[var(--fl-sub)]">
        Loading FluxGet...
      </div>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="fl-root mx-root !bg-transparent h-screen w-screen overflow-hidden flex">
        <MotrixNav
          locale={settings.language}
          theme={settings.theme}
          tasks={tasks}
          activeView={activeView}
          stateFilter={stateFilter}
          categoryFilter={categoryFilter}
          wsConnected={wsConnected}
          developerMode={Boolean(settings.developerMode)}
          multiWanCount={settings.multiWanEnabled ? parseEnabledInterfaceIps(settings).length : 0}
          ifaceSeries={globalIfaceSeries}
          hasUpdateAvailable={hasUpdateAvailable}
          subNavOpen={subNavOpen}
          onToggleSubNav={() => setSubNavOpen((v) => !v)}
          onChangeView={setActiveView}
          onChangeStateFilter={setStateFilter}
          onSelectCategory={setCategoryFilter}
          onOpenAddUrl={() => setAddUrlOpen(true)}
          onOpenBrowsers={() => setBrowsersOpen(true)}
          onOpenNetworks={() => setNetworksOpen(true)}
          onOpenSettings={() => setOptionsOpen(true)}
          onCheckUpdates={() => setUpdateModalOpen(true)}
          onToggleTheme={() =>
            handleApplySettings({ ...settings, theme: settings.theme === "dark" ? "light" : "dark" })
          }
          onToggleLocale={() =>
            handleApplySettings({ ...settings, language: settings.language === "ar" ? "en" : "ar" })
          }
        />

        <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden mx-main-surface fl-acrylic">
          <MotrixBar
            locale={settings.language}
            activeView={activeView}
            subNavOpen={subNavOpen}
            onToggleSubNav={() => setSubNavOpen((v) => !v)}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onOpenAddUrl={() => setAddUrlOpen(true)}
            onPauseAll={() => tasks.filter((t) => t.status === "downloading").forEach(handlePauseTask)}
            onResumeAll={handleResumeAll}
            isMaximized={isMaximized}
            onMinimizeWindow={handleMinimizeWindow}
            onToggleMaximizeWindow={handleToggleMaximizeWindow}
            onHideWindow={handleHideWindow}
            onQuitApp={handleQuitApp}
          />

          <main className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeView}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                className="flex-1 flex flex-col min-w-0 min-h-0"
              >
                {activeView === "downloads" && (
                  <MotrixTasks
                    locale={settings.language}
                    tasks={filteredTasks}
                    allTasks={tasks}
                    stateFilter={stateFilter}
                    categoryFilter={categoryFilter}
                    expandedId={expandedTaskId}
                    speedHistoryMap={speedHistoryMap}
                    ifaceSpeedHistoryMap={ifaceSpeedHistoryMap}
                    onChangeStateFilter={setStateFilter}
                    onSelectCategory={setCategoryFilter}
                    onExpand={setExpandedTaskId}
                    onOpenProperties={(task) => setPropertiesTaskId(task._id)}
                    onPauseTask={handlePauseTask}
                    onResumeTask={handleResumeTask}
                    onDeleteTask={(task) => setDeleteTargetTask(task)}
                    onSaveFile={triggerDiskSave}
                    onOpenFolder={handleOpenCompletedFolder}
                    onCopyUrl={async (url) => {
                      await navigator.clipboard.writeText(url);
                      showToast(settings.language === "ar" ? "تم نسخ الرابط" : "URL copied");
                    }}
                    onUpdateLiveParams={handleUpdateLiveParams}
                    onOpenAddUrl={() => setAddUrlOpen(true)}
                    onDropUrls={(urls) => {
                      if (urls.length === 1) {
                        routeIncomingExternalLink({ url: urls[0] });
                      } else if (urls.length > 1) {
                        urls.forEach((u) => enqueueIncomingUrl({ url: u }, { startImmediately: true, silentToast: true }));
                        showToast(
                          settings.language === "ar"
                            ? `تمت إضافة ${urls.length} رابط`
                            : `Enqueued ${urls.length} link(s)`
                        );
                      }
                    }}
                    onClearCompleted={handleClearCompleted}
                    onOpenMiniMonitor={(task) => openMiniMonitorForTask(task)}
                  />
                )}

                {activeView === "scheduler" && (
                  <SchedulerView
                    locale={settings.language}
                    jobs={schedules}
                    onCreateJob={async (job) => {
                      await realmDb.upsert("ScheduleJob", {
                        ...job,
                        _id: `sched-${Date.now()}`,
                        createdAt: Date.now(),
                      });
                    }}
                    onToggleJob={async (job) => {
                      await realmDb.upsert("ScheduleJob", {
                        ...job,
                        enabled: !job.enabled,
                      });
                    }}
                    onDeleteJob={(id) => realmDb.remove("ScheduleJob", id)}
                  />
                )}

                {activeView === "exclusions" && (
                  <ExclusionsView
                    locale={settings.language}
                    rules={exclusions}
                    settings={settings}
                    onAddRule={async (ruleType, pattern) => {
                      await realmDb.upsert("ExclusionRule", {
                        _id: `rule-${Date.now()}`,
                        ruleType,
                        pattern,
                        enabled: true,
                        createdAt: Date.now(),
                      });
                    }}
                    onToggleRule={async (rule) => {
                      await realmDb.upsert("ExclusionRule", {
                        ...rule,
                        enabled: !rule.enabled,
                      });
                    }}
                    onDeleteRule={(id) => realmDb.remove("ExclusionRule", id)}
                    onUpdateMinSize={(minKb) =>
                      handleApplySettings({ ...settings, minFileSizeKb: minKb })
                    }
                  />
                )}

                {activeView === "electron" && settings.developerMode && (
                  <ElectronRealmView
                    locale={settings.language}
                    counts={realmCounts}
                    onResetDatabase={handleResetDatabase}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>

        {/* Modals */}
        <AddUrlModal
          locale={settings.language}
          isOpen={addUrlOpen}
          settings={settings}
          onClose={() => setAddUrlOpen(false)}
          onCreateTask={(params) => enqueueIncomingUrl(params)}
          onCreateBatch={enqueueBatchItems}
        />

        <PropertiesModal
          locale={settings.language}
          task={propertiesTask}
          onClose={() => setPropertiesTaskId(null)}
          onSaveProperties={handleSaveProperties}
        />

        <SettingsModal
          locale={settings.language}
          isOpen={optionsOpen}
          settings={settings}
          onClose={() => setOptionsOpen(false)}
          onApplySettings={handleApplySettings}
          onExportBackup={handleExportBackup}
          onResetDatabase={handleResetDatabase}
          onOpenNetworks={() => setNetworksOpen(true)}
          onCheckUpdates={() => setUpdateModalOpen(true)}
        />

        <UpdateModal
          locale={settings.language}
          isOpen={updateModalOpen}
          onClose={() => setUpdateModalOpen(false)}
          onStatusResolved={(hasUpd) => setHasUpdateAvailable(hasUpd)}
          onDownloadUpdate={(url, fileName) => {
            void enqueueIncomingUrl({ url, fileName }, { startImmediately: true });
          }}
        />

        <NetworksModal
          locale={settings.language}
          isOpen={networksOpen}
          settings={settings}
          onClose={() => setNetworksOpen(false)}
          onApplySettings={handleApplySettings}
        />

        <BrowsersModal
          locale={settings.language}
          isOpen={browsersOpen}
          onClose={() => setBrowsersOpen(false)}
          wsConnected={wsConnected}
          localPort10007Active={localPort10007Active}
          interceptionPaused={interceptionPaused}
          onToggleInterceptionPaused={() => setInterceptionPaused((p) => !p)}
          onOneClickExcludeSite={async (domain) => {
            await realmDb.upsert("ExclusionRule", {
              _id: `rule-${Date.now()}`,
              ruleType: "domain",
              pattern: domain.toLowerCase(),
              enabled: true,
              createdAt: Date.now(),
            });
            showToast(
              settings.language === "ar"
                ? `تمت إضافة ${domain} إلى قائمة الاستبعاد`
                : `Excluded ${domain}`
            );
          }}
        />

        {/* Delete Confirmation Modal with optional disk file cleanup */}
        <DeleteTaskModal
          locale={settings.language}
          task={deleteTargetTask}
          onClose={() => setDeleteTargetTask(null)}
          onConfirmDelete={handleConfirmDeleteTask}
        />

        {/* Duplicate / Existing File Conflict Modal */}
        <DuplicateFileModal
          locale={settings.language}
          prompt={duplicatePrompt}
          onCancel={() => setDuplicatePrompt(null)}
          onAutoRename={() => {
            const p = duplicatePrompt;
            setDuplicatePrompt(null);
            if (p) {
              void enqueueIncomingUrl(p.params, {
                ...p.options,
                conflictResolution: "rename",
              });
            }
          }}
          onOverwrite={() => {
            const p = duplicatePrompt;
            setDuplicatePrompt(null);
            if (p) {
              void enqueueIncomingUrl(p.params, {
                ...p.options,
                conflictResolution: "overwrite",
              });
            }
          }}
        />

        {/* IDM-Style Start File Info Popup (Web preview fallback; desktop uses external window) */}
        <IdmStartDialog
          locale={settings.language}
          item={pendingStartPrompt}
          settings={settings}
          onClose={() => setPendingStartPrompt(null)}
          onConfirm={(confirmedParams, startImmediately) => {
            setPendingStartPrompt(null);
            void enqueueIncomingUrl(confirmedParams, { startImmediately });
          }}
        />

        {/* IDM-Style Floating Live Monitor Window (Web preview fallback; desktop uses external window) */}
        {!window.electronRealm?.openPopupDialog && (
          <AnimatePresence>
            {miniMonitorVisible && (
              <IdmProgressWindow
                locale={settings.language}
                tasks={tasks}
                focusedTaskId={miniMonitorTaskId}
                visible={miniMonitorVisible}
                onSelectTask={(id) => setMiniMonitorTaskId(id)}
                onClose={() => setMiniMonitorVisible(false)}
                onPauseTask={handlePauseTask}
                onResumeTask={handleResumeTask}
                onCancelTask={handleDeleteTask}
                onUpdateSpeedCap={handleUpdateLiveParams}
              />
            )}
          </AnimatePresence>
        )}

        {/* IDM-Style Download Complete Popup */}
        <IdmCompleteDialog
          locale={settings.language}
          task={completedPromptTask}
          onClose={() => setCompletedPromptTask(null)}
          onOpenFile={triggerDiskSave}
          onOpenFolder={handleOpenCompletedFolder}
          onDisableFuturePopups={() => {
            void handleApplySettings({
              ...settingsRef.current,
              showIdmCompleteDialog: false,
            });
          }}
        />

        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ duration: 0.18 }}
              className="fixed bottom-5 start-5 z-50 px-4 py-2.5 rounded-xl fl-acrylic border border-[var(--fl-stroke)] bg-[var(--fl-card-hover)] text-[var(--fl-text)] text-[13px] font-medium shadow-xl"
            >
              {toast}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
```

### `src/bridge/tauriAdapter.ts`

```typescript
import { AppSettings, NetworkInterfaceInfo, SegmentProgress } from "../types/app";
import type { SchemaName } from "../db/realmDatabase";

export function isTauriEnvironment(): boolean {
  return (
    typeof window !== "undefined" &&
    ("__TAURI_INTERNALS__" in window || "__TAURI__" in window)
  );
}

export async function initDesktopBridge(): Promise<void> {
  if (typeof window === "undefined") return;
  if (window.electronRealm?.isElectron) return;
  if (!isTauriEnvironment()) return;

  const [{ invoke }, { listen }, { getCurrentWindow }] = await Promise.all([
    import("@tauri-apps/api/core"),
    import("@tauri-apps/api/event"),
    import("@tauri-apps/api/window"),
  ]);

  const appWindow = getCurrentWindow();
  document.body.classList.add("tauri-glass");

  const subscribeEvent = <T>(eventName: string, cb: (payload: T) => void): (() => void) => {
    let active = true;
    let unlistenFn: (() => void) | null = null;
    listen<T>(eventName, (event) => {
      if (active) cb(event.payload);
    })
      .then((unsub) => {
        if (active) {
          unlistenFn = unsub;
        } else {
          unsub();
        }
      })
      .catch(() => {});
    return () => {
      active = false;
      if (unlistenFn) unlistenFn();
    };
  };

  window.electronRealm = {
    isElectron: true,
    isTauri: true,

    queryAll: <T>(schemaName: SchemaName) =>
      invoke<T[]>("realm_query_all", { schemaName }),

    upsert: <T>(schemaName: SchemaName, doc: T) =>
      invoke<T>("realm_upsert", { schemaName, doc }),

    remove: (schemaName: SchemaName, id: string) =>
      invoke<boolean>("realm_remove", { schemaName, id }),

    clearSchema: (schemaName: SchemaName) =>
      invoke<boolean>("realm_clear", { schemaName }),

    exportSnapshot: () =>
      invoke<Record<string, unknown[]>>("realm_export"),

    onIncomingWebSocketTask: (cb: (payload: unknown) => void) =>
      subscribeEvent<unknown>("ws:incoming-download", cb),

    onBridgeStatus: (cb: (payload: { localPort10007Active: boolean }) => void) =>
      subscribeEvent<{ localPort10007Active: boolean }>("bridge:status", cb),

    onTrayPauseAll: (cb: () => void) =>
      subscribeEvent<void>("tray:pause-all", () => cb()),

    getBridgeStatus: () =>
      invoke<{ localPort10007Active: boolean }>("bridge_get_status"),

    consumePendingIncomingTasks: () =>
      invoke<unknown[]>("bridge_consume_pending"),

    syncBridgeState: (state) =>
      invoke<boolean>("bridge_sync_state", { payload: state }),

    getDefaultPaths: () =>
      invoke<{ downloadDir: string; tempDir: string; extensionDir: string }>(
        "app_get_default_paths"
      ),

    getAppVersion: () => invoke<string>("app_get_version"),

    presentWindow: () => invoke<boolean>("app_present_window"),

    quitApp: () => invoke<boolean>("app_quit"),

    openExtensionFolder: () => invoke<boolean>("app_open_extension_folder"),

    notifyNative: (payload) =>
      invoke<boolean>("app_notify", {
        title: payload?.title,
        body: payload?.body,
      }),

    applyProxy: (cfg: AppSettings) =>
      invoke<boolean>("app_apply_proxy", { cfg }),

    selectDirectory: (defaultPath?: string) =>
      invoke<string | null>("select_directory", {
        defaultPath: defaultPath ?? null,
      }),

    extractVideoFormats: (url: string) =>
      invoke("ytdlp_extract", { url }),

    getNetworkInterfaces: () =>
      invoke<NetworkInterfaceInfo[]>("net_get_interfaces"),

    probeUrl: (params: { url: string; referer?: string }) =>
      invoke("net_probe_url", {
        url: params.url,
        referer: params.referer ?? null,
      }),

    startNativeDownload: (params: {
      taskId: string;
      url: string;
      fileName: string;
      savePath: string;
      tempDir: string;
      connections: number;
      bandwidthLimitKbps: number;
      globalBandwidthLimitKbps: number;
      totalBytes?: number;
      referer?: string;
      cookiesJson?: string;
      headersJson?: string;
      formatId?: string;
      isAudioOnly?: boolean;
      isHls?: boolean;
      convertToMp4?: boolean;
      segments?: SegmentProgress[];
      boundInterfaceIps?: string[];
      allowOverwrite?: boolean;
    }) => invoke<{ ok: boolean; engine?: string; error?: string }>("download_start", { params }),

    updateNativeDownloadParams: (params) =>
      invoke<boolean>("download_update_params", { params }),

    pauseNativeDownload: (taskId: string) =>
      invoke<boolean>("download_pause", { taskId }),

    cancelNativeDownload: (taskId: string) =>
      invoke<boolean>("download_cancel", { taskId }),

    onNativeDownloadProgress: (cb) =>
      subscribeEvent("download:progress", cb),

    openDownloadedFile: (filePath: string) =>
      invoke<boolean>("shell_open_file", { filePath }),

    openContainingFolder: (filePath: string) =>
      invoke<boolean>("shell_open_folder", { filePath }),

    deleteTaskFiles: (params) =>
      invoke<boolean>("shell_delete_task_files", {
        savePath: params.savePath,
        tempPath: params.tempPath ?? null,
        isTorrent: params.isTorrent ?? false,
      }),

    checkFileExists: (filePath: string) =>
      invoke("shell_check_file_exists", { filePath }),

    checkSimultaneousConnections: () =>
      invoke("net_check_simultaneous_connections"),

    fixSimultaneousConnections: () =>
      invoke("net_fix_simultaneous_connections"),

    disableSimultaneousConnections: () =>
      invoke("net_disable_simultaneous_connections"),

    checkMagnetHandler: () =>
      invoke("app_check_magnet_handler"),

    registerMagnetHandler: () =>
      invoke("app_register_magnet_handler"),

    openDefaultAppsSettings: () =>
      invoke<boolean>("app_open_default_apps"),

    runPostDownloadAction: (action: string) =>
      invoke<boolean>("system_post_action", { action }),

    readClipboardText: () =>
      invoke<string>("clipboard_read_text"),

    startTorrentDownload: (params) =>
      invoke<{ ok: boolean; engine: "aria2c" | "fallback"; error?: string }>(
        "torrent_start",
        { params }
      ),

    stopTorrentDownload: (taskId: string) =>
      invoke<boolean>("torrent_stop", { taskId }),

    fetchTorrentMetadata: (sourceUri: string) =>
      invoke("torrent_fetch_metadata", { sourceUri }),

    openPopupDialog: (kind, payload, width, height) =>
      invoke<boolean>("popup_open", {
        kind,
        payload,
        width: width ?? null,
        height: height ?? null,
      }),

    getPopupPayload: <T = unknown>(kind: "start" | "complete" | "progress") =>
      invoke<T | null>("popup_get_payload", { kind }),

    syncPopupPayload: (kind, payload) =>
      invoke<boolean>("popup_sync", { kind, payload }),

    resizePopupDialog: (kind, width, height, dock) =>
      invoke<boolean>("popup_resize", { kind, width, height, dock: dock ?? null }),

    readyPopupDialog: (kind) =>
      invoke<boolean>("popup_ready", { kind }),

    hidePopupDialog: (kind, auto) =>
      invoke<boolean>("popup_hide", { kind, auto: auto ?? null }),

    dispatchPopupAction: (eventName, data) =>
      invoke<boolean>("popup_dispatch", { eventName, data }),

    submitPopupAction: (eventName, data) =>
      invoke<boolean>("popup_submit", { eventName, data }),

    onPopupPayload: <T = unknown>(
      cb: (ev: { kind: "start" | "complete" | "progress"; payload: T }) => void
    ) => subscribeEvent("popup:payload", cb),

    onPopupAction: <T = unknown>(eventName: string, cb: (data: T) => void) =>
      subscribeEvent<T>(eventName, cb),

    closeCurrentWindow: async () => {
      await appWindow.close();
    },

    onTorrentProgress: (cb) =>
      subscribeEvent("torrent:progress", cb),

    // Native frameless window controls (Tauri v2)
    minimizeWindow: async () => {
      await appWindow.minimize();
    },

    toggleMaximizeWindow: async () => {
      await appWindow.toggleMaximize();
      return appWindow.isMaximized();
    },

    isWindowMaximized: () => appWindow.isMaximized(),

    hideWindow: async () => {
      await appWindow.hide();
    },

    showWindow: async () => {
      await appWindow.show();
    },

    startDragging: async () => {
      await appWindow.startDragging();
    },

    onWindowResized: (cb: () => void) => {
      let active = true;
      let unlistenFn: (() => void) | null = null;
      appWindow
        .onResized(() => {
          if (active) cb();
        })
        .then((unsub) => {
          if (active) unlistenFn = unsub;
          else unsub();
        })
        .catch(() => {});
      return () => {
        active = false;
        if (unlistenFn) unlistenFn();
      };
    },

    setWindowTheme: (dark: boolean) =>
      invoke<boolean>("window_set_theme", { dark }),
  };
}
```

### `src/components/AddUrlModal.tsx`

```tsx
import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Check,
  Download,
  FileText,
  Film,
  Folder,
  Link2,
  ListChecks,
  Loader2,
  Magnet,
  Music,
  Network,
  Search,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { buildTaskSavePath, classifyFileCategory } from "../db/realmDatabase";
import { parseEnabledInterfaceIps, probeRemoteUrl } from "../engine/downloadEngine";
import { CATEGORY_LABELS, UI_COPY } from "../i18n/translations";
import { AppSettings, Locale } from "../types/app";
import { extractReadableUrlFilename, formatBytes } from "../utils/formatters";
import {
  base64ToArrayBuffer,
  isTorrentOrMagnetInput,
  ParsedTorrentMetadata,
  parseMagnetUri,
  parseTorrentBuffer,
} from "../utils/torrentParser";
import { InfoHint } from "./InfoHint";
import { TorrentFileTreePicker } from "./TorrentFileTree";

interface ExtractedQuality {
  id: string;
  label: string;
  format: string;
  sizeBytes: number;
  url: string;
  pageUrl?: string;
  formatId?: string;
  isAudioOnly?: boolean;
  mimeType: string;
  isHls: boolean;
}

interface PlaylistEntry {
  id: string;
  title: string;
  url: string;
  selected: boolean;
}

export interface CreateTaskParams {
  url: string;
  fileName: string;
  connections: number;
  bandwidthLimitKbps: number;
  totalBytes: number;
  referer?: string;
  mimeType?: string;
  isHls: boolean;
  convertToMp4: boolean;
  mode: "real" | "simulated";
  acceptRanges?: boolean;
  isTorrent?: boolean;
  torrentInfoHash?: string;
  torrentTrackersJson?: string;
  torrentFilesJson?: string;
  torrentSelectedFilesJson?: string;
  torrentBase64?: string;
  formatId?: string;
  isAudioOnly?: boolean;
}

interface AddUrlModalProps {
  locale: Locale;
  isOpen: boolean;
  settings: AppSettings;
  onClose: () => void;
  onCreateTask: (params: CreateTaskParams) => void;
  onCreateBatch?: (items: CreateTaskParams[]) => void;
}

type ModalMode = "single" | "batch" | "torrent";

function sanitizeFileBase(name: string): string {
  return name.replace(/[<>:"/\\|?*\x00-\x1f]/g, "_").trim().slice(0, 96) || "media_download";
}

function sanitizeTorrentName(name: string): string {
  const cleaned = name.replace(/[<>:"/\\|?*\x00-\x1f]/g, "_").trim();
  if (!cleaned || cleaned === "." || cleaned === "..") return "torrent_download";
  return cleaned.slice(0, 180);
}

export const AddUrlModal: React.FC<AddUrlModalProps> = ({
  locale,
  isOpen,
  settings,
  onClose,
  onCreateTask,
  onCreateBatch,
}) => {
  const t = UI_COPY[locale];
  const [tabMode, setTabMode] = useState<ModalMode>("single");

  // Single URL state
  const [url, setUrl] = useState("");
  const [fileName, setFileName] = useState("");
  const [referer, setReferer] = useState("");
  const [connections, setConnections] = useState(settings.maxConnections);
  const [bandwidth, setBandwidth] = useState(settings.globalBandwidthLimitKbps);
  const [probedSize, setProbedSize] = useState<number>(0);
  const [acceptRanges, setAcceptRanges] = useState(false);
  const [detectedMime, setDetectedMime] = useState<string | undefined>(undefined);
  const [probing, setProbing] = useState(false);
  const [probeMessage, setProbeMessage] = useState<string | null>(null);
  const [isHls, setIsHls] = useState(false);
  const [convertToMp4, setConvertToMp4] = useState(settings.autoConvertMp4);
  const [mode, setMode] = useState<"real" | "simulated">("real");

  // Media / Playlist Extraction state
  const [extractedTitle, setExtractedTitle] = useState<string | null>(null);
  const [extractedAuthor, setExtractedAuthor] = useState<string | null>(null);
  const [extractedStreams, setExtractedStreams] = useState<ExtractedQuality[]>([]);
  const [selectedStreamId, setSelectedStreamId] = useState<string | null>(null);
  const [playlistEntries, setPlaylistEntries] = useState<PlaylistEntry[]>([]);
  const [requiresDesktopExtractor, setRequiresDesktopExtractor] = useState(false);

  // Batch state
  const [batchText, setBatchText] = useState("");
  const batchFileInputRef = useRef<HTMLInputElement | null>(null);

  // Torrent state
  const [magnetInput, setMagnetInput] = useState("");
  const [torrentName, setTorrentName] = useState("");
  const torrentNameEditedRef = useRef(false);
  const [parsedTorrent, setParsedTorrent] = useState<ParsedTorrentMetadata | null>(null);
  const [selectedTorrentFiles, setSelectedTorrentFiles] = useState<number[]>([]);
  const [fetchingTorrentMeta, setFetchingTorrentMeta] = useState(false);
  const [torrentError, setTorrentError] = useState<string | null>(null);
  const torrentFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setConnections(settings.maxConnections);
      setBandwidth(settings.globalBandwidthLimitKbps);
      setConvertToMp4(settings.autoConvertMp4);
    }
  }, [isOpen, settings.maxConnections, settings.globalBandwidthLimitKbps, settings.autoConvertMp4]);

  const resetForm = () => {
    setTabMode("single");
    setUrl("");
    setFileName("");
    setReferer("");
    setProbedSize(0);
    setAcceptRanges(false);
    setDetectedMime(undefined);
    setProbeMessage(null);
    setIsHls(false);
    setMode("real");
    setExtractedTitle(null);
    setExtractedAuthor(null);
    setExtractedStreams([]);
    setSelectedStreamId(null);
    setPlaylistEntries([]);
    setRequiresDesktopExtractor(false);
    setBatchText("");
    setMagnetInput("");
    setTorrentName("");
    torrentNameEditedRef.current = false;
    setParsedTorrent(null);
    setSelectedTorrentFiles([]);
    setFetchingTorrentMeta(false);
    setTorrentError(null);
  };

  const applyExtractedQuality = (opt: ExtractedQuality, titleBase?: string | null) => {
    setSelectedStreamId(opt.id);
    setUrl(opt.pageUrl || opt.url);
    const ext = opt.isHls
      ? "ts"
      : opt.isAudioOnly || opt.mimeType.startsWith("audio/") || opt.format === "m4a"
      ? "m4a"
      : opt.format || "mp4";
    const base = sanitizeFileBase(titleBase || fileName || "video");
    const cleanBase = base.replace(/\.(mp4|webm|ts|m4a|mp3|m3u8)$/i, "");
    setFileName(`${cleanBase}.${ext}`);
    setIsHls(opt.isHls);
    setDetectedMime(opt.mimeType);
    if (opt.sizeBytes > 0) {
      setProbedSize(opt.sizeBytes);
      setAcceptRanges(true);
    }
    setMode("real");
  };

  const runMediaExtraction = async (targetUrl: string): Promise<boolean> => {
    if (window.electronRealm?.extractVideoFormats) {
      try {
        const info = await window.electronRealm.extractVideoFormats(targetUrl);
        if (info.isPlaylist && Array.isArray(info.entries) && info.entries.length > 0) {
          setExtractedTitle(info.title || "Playlist");
          setPlaylistEntries(
            info.entries.map((e, i) => ({
              id: e.id || `pl-${i}`,
              title: e.title || `Item ${i + 1}`,
              url: e.url || "",
              selected: true,
            }))
          );
          setExtractedStreams([]);
          setRequiresDesktopExtractor(false);
          return true;
        }

        const formats: ExtractedQuality[] = (info.formats || [])
          .filter((f) => Boolean(f.url || f.format_id))
          .slice(0, 12)
          .map((f, idx) => {
            const ext = (f.ext || "mp4").toLowerCase();
            const isAudio = Boolean(f.isAudioOnly || ext === "m4a" || ext === "mp3" || ext === "opus");
            const isHlsStream = Boolean(f.isHls || ext === "ts" || ext === "m3u8");
            return {
              id: f.format_id || `yt-${idx}`,
              label: `${isAudio ? "Audio " : f.height ? `${f.height}p ` : ""}${ext.toUpperCase()}${
                f.filesize ? ` · ${formatBytes(f.filesize)}` : ""
              }`,
              format: ext,
              sizeBytes: f.filesize || 0,
              url: f.url || targetUrl,
              pageUrl: targetUrl,
              formatId: f.format_id || undefined,
              isAudioOnly: isAudio,
              mimeType: isAudio ? "audio/mp4" : isHlsStream ? "application/x-mpegURL" : "video/mp4",
              isHls: isHlsStream,
            };
          });

        if (formats.length > 0) {
          setExtractedTitle(info.title || targetUrl);
          setExtractedAuthor(null);
          setExtractedStreams(formats);
          setRequiresDesktopExtractor(false);
          applyExtractedQuality(formats[0], info.title || null);
          return true;
        }
      } catch {
        // Fallback to web endpoint
      }
    }

    try {
      const res = await fetch("/api/media-extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: targetUrl }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) return false;

      const streams: ExtractedQuality[] = (data.streams || []).map(
        (s: { url: string; format: string; quality: string; mimeType: string }, idx: number) => {
          const isHlsStream = s.format === "ts" || s.mimeType?.includes("mpegurl") || s.url.includes(".m3u8");
          return {
            id: `ext-${idx}`,
            label: `${s.quality} · ${s.format.toUpperCase()}`,
            format: s.format || "mp4",
            sizeBytes: 0,
            url: s.url,
            mimeType: s.mimeType || "video/mp4",
            isHls: isHlsStream,
          };
        }
      );

      setExtractedTitle(data.title || targetUrl);
      setExtractedAuthor(data.author || null);
      setExtractedStreams(streams);
      setRequiresDesktopExtractor(Boolean(data.requiresDesktopExtractor));

      if (streams.length > 0) {
        applyExtractedQuality(streams[0], data.title || null);
      } else if (data.title) {
        setFileName(`${sanitizeFileBase(data.title)}.mp4`);
      }
      return true;
    } catch {
      return false;
    }
  };

  const handleProbeOrExtract = async () => {
    const trimmed = url.trim();
    if (!trimmed) return;

    if (isTorrentOrMagnetInput(trimmed)) {
      setTabMode("torrent");
      if (/^magnet:\?/i.test(trimmed)) {
        try {
          const meta = parseMagnetUri(trimmed);
          setParsedTorrent(meta);
          setSelectedTorrentFiles(meta.files.map((f, i) => f.index ?? i + 1));
          if (!torrentNameEditedRef.current) {
            setTorrentName(meta.name);
          }
          setMagnetInput(trimmed);
          setTorrentError(null);
        } catch (err) {
          setTorrentError(err instanceof Error ? err.message : "Invalid magnet URI");
        }
      } else {
        setMagnetInput(trimmed);
      }
      return;
    }

    setProbing(true);
    setProbeMessage(null);
    setExtractedTitle(null);
    setExtractedAuthor(null);
    setExtractedStreams([]);
    setPlaylistEntries([]);
    setSelectedStreamId(null);
    setRequiresDesktopExtractor(false);

    const isKnownVideoSite =
      /(?:youtube\.com|youtu\.be|vimeo\.com|dailymotion\.com|dai\.ly|twitch\.tv|tiktok\.com|facebook\.com\/.*(?:video|reel|watch)|fb\.watch|instagram\.com\/(?:reel|reels|p|tv)\/|(?:x|twitter)\.com\/.*\/status|reddit\.com\/r\/.*\/comments|streamable\.com|rumble\.com|bilibili\.com\/video)/i.test(trimmed);

    if (isKnownVideoSite) {
      const extracted = await runMediaExtraction(trimmed);
      setProbing(false);
      if (extracted) {
        setProbeMessage(
          locale === "ar"
            ? "تم تحليل الرابط — اختر العناصر أو الجودة بالأسفل"
            : "Analyzed — select items or quality below"
        );
      } else {
        setProbeMessage(
          locale === "ar"
            ? "تعذر استخراج الجودات من هذا الرابط"
            : "Could not extract video qualities from this URL"
        );
      }
      return;
    }

    const result = await probeRemoteUrl(trimmed, referer.trim() || undefined);
    const contentType = (result.contentType || "").toLowerCase();

    if (result.ok && contentType.includes("text/html")) {
      const extracted = await runMediaExtraction(trimmed);
      setProbing(false);
      if (extracted) {
        setProbeMessage(
          locale === "ar"
            ? "صفحة ويب: تم فحص الروابط المتاحة بداخلها"
            : "Webpage scanned for downloadable streams"
        );
        return;
      }
    }

    setProbing(false);

    if (result.ok) {
      const detectedName = result.fileName || fileName;
      const hlsDetected =
        /\.m3u8(\?|$)/i.test(trimmed) ||
        /\.ts(\?|$)/i.test(detectedName) ||
        contentType.includes("mpegurl");

      setFileName(detectedName);
      setDetectedMime(result.contentType);
      setIsHls(hlsDetected);
      setProbedSize(result.totalBytes || 0);
      setAcceptRanges(result.acceptRanges);
      setMode("real");
      setProbeMessage(
        locale === "ar"
          ? `فحص OK (${result.status}) · ${result.totalBytes > 0 ? formatBytes(result.totalBytes) : "حجم تلقائي"} · ${result.acceptRanges ? "يدعم الاستئناف" : "تدفق قياسي"}`
          : `Probe OK (${result.status}) · ${result.totalBytes > 0 ? formatBytes(result.totalBytes) : "Auto size"} · ${result.acceptRanges ? "Resumable" : "Standard"}`
      );
    } else {
      const extracted = await runMediaExtraction(trimmed);
      if (extracted) return;

      const derived = extractReadableUrlFilename(trimmed) || "download.bin";
      if (!fileName) setFileName(derived);
      setMode("real");
      setProbeMessage(
        locale === "ar"
          ? "تعذر الفحص المباشر — يمكنك بدء التنزيل مباشرة"
          : "Direct probe unavailable — ready to start download"
      );
    }
  };

  const applyParsedTorrentMeta = (meta: ParsedTorrentMetadata) => {
    setParsedTorrent(meta);
    setSelectedTorrentFiles(meta.files.map((f, idx) => f.index ?? idx + 1));
    if (!torrentNameEditedRef.current || !torrentName.trim()) {
      setTorrentName(meta.name);
    }
  };

  const handleMagnetParse = (val: string) => {
    setMagnetInput(val);
    setTorrentError(null);
    if (!val.trim()) {
      setParsedTorrent(null);
      setSelectedTorrentFiles([]);
      return;
    }
    if (/^magnet:\?/i.test(val.trim())) {
      try {
        applyParsedTorrentMeta(parseMagnetUri(val.trim()));
      } catch (err) {
        setParsedTorrent(null);
        setSelectedTorrentFiles([]);
        setTorrentError(err instanceof Error ? err.message : "Invalid magnet link");
      }
    }
  };

  const handleFetchTorrentTree = async () => {
    const uri = magnetInput.trim();
    if (!uri) return;
    if (!window.electronRealm?.fetchTorrentMetadata) {
      setTorrentError(
        locale === "ar"
          ? "جلب شجرة ملفات Magnet متاح في تطبيق سطح المكتب (Windows)"
          : "Fetching magnet file trees requires the desktop app"
      );
      return;
    }
    setFetchingTorrentMeta(true);
    setTorrentError(null);
    try {
      const res = await window.electronRealm.fetchTorrentMetadata(uri);
      if (!res?.ok || !res.torrentBase64) {
        setTorrentError(
          res?.error ||
            (locale === "ar"
              ? "تعذر جلب قائمة الملفات من الشبكة حالياً"
              : "Could not retrieve torrent file list from peers")
        );
        return;
      }
      const buf = base64ToArrayBuffer(res.torrentBase64);
      const meta = await parseTorrentBuffer(buf, parsedTorrent?.name || "torrent_download");
      applyParsedTorrentMeta(meta);
    } catch (err) {
      setTorrentError(err instanceof Error ? err.message : "Failed to parse torrent metadata");
    } finally {
      setFetchingTorrentMeta(false);
    }
  };

  const handleTorrentFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setTorrentError(null);
    try {
      const buf = await file.arrayBuffer();
      const meta = await parseTorrentBuffer(buf, file.name);
      applyParsedTorrentMeta(meta);
      setMagnetInput(meta.sourceUri);
    } catch (err) {
      setParsedTorrent(null);
      setSelectedTorrentFiles([]);
      setTorrentError(err instanceof Error ? err.message : "Failed to parse .torrent file");
    }
    e.target.value = "";
  };

  const handleBatchTxtImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setBatchText((prev) => (prev.trim() ? `${prev.trim()}\n${text}` : text));
    e.target.value = "";
  };

  const batchUrls = batchText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => /^(?:https?:\/\/|magnet:\?xt=urn:btih:)/i.test(line));

  const submitSingleOrPlaylist = (overrideStream?: ExtractedQuality) => {
    if (playlistEntries.length > 0 && !overrideStream) {
      const chosen = playlistEntries.filter((e) => e.selected && e.url);
      if (chosen.length === 0) return;
      const items: CreateTaskParams[] = chosen.map((entry) => ({
        url: entry.url,
        fileName: `${sanitizeFileBase(entry.title)}.mp4`,
        connections: Math.max(1, Math.min(32, connections)),
        bandwidthLimitKbps: Math.max(0, bandwidth),
        totalBytes: 0,
        referer: referer.trim() || undefined,
        mimeType: "video/mp4",
        isHls: false,
        convertToMp4: true,
        mode: "real",
      }));
      if (onCreateBatch) onCreateBatch(items);
      else items.forEach(onCreateTask);
      resetForm();
      onClose();
      return;
    }

    const activeChosenStream =
      overrideStream || extractedStreams.find((s) => s.id === selectedStreamId);
    const activeUrl = (
      activeChosenStream?.pageUrl ||
      overrideStream?.url ||
      url
    ).trim();
    if (!activeUrl) return;

    let derivedName =
      fileName.trim() || activeUrl.split("/").pop()?.split("?")[0] || "download_file.bin";
    if (overrideStream) {
      const ext = overrideStream.isHls
        ? "ts"
        : overrideStream.isAudioOnly ||
          overrideStream.mimeType.startsWith("audio/") ||
          overrideStream.format === "m4a"
        ? "m4a"
        : overrideStream.format || "mp4";
      const base = sanitizeFileBase(extractedTitle || derivedName);
      derivedName = `${base.replace(/\.(mp4|webm|ts|m4a|mp3|m3u8)$/i, "")}.${ext}`;
    }

    const hlsDetected =
      overrideStream?.isHls ||
      isHls ||
      /\.m3u8(\?|$)/i.test(activeUrl) ||
      /\.ts(\?|$)/i.test(derivedName);

    const size =
      overrideStream?.sizeBytes && overrideStream.sizeBytes > 0
        ? overrideStream.sizeBytes
        : probedSize > 0
        ? probedSize
        : 0;

    onCreateTask({
      url: activeUrl,
      fileName: derivedName,
      connections: Math.max(1, Math.min(32, connections)),
      bandwidthLimitKbps: Math.max(0, bandwidth),
      totalBytes: size,
      referer: referer.trim() || undefined,
      mimeType: overrideStream?.mimeType || detectedMime,
      isHls: hlsDetected,
      convertToMp4: hlsDetected && convertToMp4,
      mode: "real",
      acceptRanges,
      formatId: activeChosenStream?.formatId,
      isAudioOnly: activeChosenStream?.isAudioOnly,
    });
    resetForm();
    onClose();
  };

  const submitBatch = () => {
    if (batchUrls.length === 0) return;
    const items: CreateTaskParams[] = batchUrls.map((lineUrl) => {
      if (/^magnet:\?/i.test(lineUrl)) {
        try {
          const meta = parseMagnetUri(lineUrl);
          return {
            url: meta.sourceUri,
            fileName: meta.name,
            connections: Math.max(1, Math.min(32, connections)),
            bandwidthLimitKbps: Math.max(0, bandwidth),
            totalBytes: meta.totalSize || 0,
            isHls: false,
            convertToMp4: false,
            mode: "real",
            isTorrent: true,
            torrentInfoHash: meta.infoHash,
            torrentTrackersJson: JSON.stringify(meta.trackers),
            torrentFilesJson: JSON.stringify(meta.files),
          };
        } catch {
          // fallback below
        }
      }
      const derived = lineUrl.split("/").pop()?.split("?")[0] || `batch_${Date.now()}.bin`;
      return {
        url: lineUrl,
        fileName: derived,
        connections: Math.max(1, Math.min(32, connections)),
        bandwidthLimitKbps: Math.max(0, bandwidth),
        totalBytes: 0,
        isHls: /\.m3u8(\?|$)/i.test(lineUrl),
        convertToMp4: false,
        mode: "real",
      };
    });
    if (onCreateBatch) onCreateBatch(items);
    else items.forEach(onCreateTask);
    resetForm();
    onClose();
  };

  const submitTorrent = () => {
    if (!parsedTorrent) return;
    const finalTorrentName = sanitizeTorrentName(torrentName || parsedTorrent.name);
    const allCount = parsedTorrent.files.length;
    const isPartialSelection =
      allCount > 0 && selectedTorrentFiles.length > 0 && selectedTorrentFiles.length < allCount;
    const selectedSize =
      allCount > 0
        ? parsedTorrent.files
            .filter((f, idx) => selectedTorrentFiles.includes(f.index ?? idx + 1))
            .reduce((acc, f) => acc + f.length, 0)
        : parsedTorrent.totalSize;

    onCreateTask({
      url: parsedTorrent.sourceUri,
      fileName: finalTorrentName,
      connections: Math.max(1, Math.min(32, connections)),
      bandwidthLimitKbps: Math.max(0, bandwidth),
      totalBytes: selectedSize > 0 ? selectedSize : parsedTorrent.totalSize > 0 ? parsedTorrent.totalSize : 0,
      isHls: false,
      convertToMp4: false,
      mode: "real",
      isTorrent: true,
      torrentInfoHash: parsedTorrent.infoHash,
      torrentTrackersJson: JSON.stringify(parsedTorrent.trackers),
      torrentFilesJson: JSON.stringify(parsedTorrent.files),
      torrentSelectedFilesJson: isPartialSelection
        ? JSON.stringify(selectedTorrentFiles)
        : undefined,
      torrentBase64: parsedTorrent.torrentBase64,
    });
    resetForm();
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (tabMode === "batch") submitBatch();
    else if (tabMode === "torrent") submitTorrent();
    else submitSingleOrPlaylist();
  };

  const previewName = fileName.trim() || url.trim().split("/").pop()?.split("?")[0] || "file.bin";
  const previewCategory = classifyFileCategory(previewName, detectedMime);
  const previewSavePath = buildTaskSavePath(
    settings.downloadDir,
    previewCategory,
    previewName,
    settings.organizeByCategory ?? true
  );

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: "spring", stiffness: 440, damping: 34 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-2xl border border-[var(--fl-stroke)] bg-[var(--fl-modal)] fl-acrylic fl-glass-shell text-[var(--fl-text)] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--fl-stroke)] bg-[var(--fl-card)]">
              <h2 className="text-sm font-semibold">{t.addUrl}</h2>
              <button
                type="button"
                onClick={onClose}
                className="fl-focus p-1.5 rounded-lg text-[var(--fl-sub)] hover:text-[var(--fl-text)] hover:bg-[var(--fl-stroke)] cursor-pointer transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Mode Switcher: Single / Batch / Torrent */}
            <div className="px-5 pt-4">
              <div className="inline-flex p-0.5 rounded-lg bg-[var(--fl-card)] border border-[var(--fl-stroke)]">
                {(
                  [
                    ["single", Link2, locale === "ar" ? "رابط فردي" : "Single URL"],
                    ["batch", ListChecks, locale === "ar" ? "دفعة (.txt)" : "Batch (.txt)"],
                    ["torrent", Magnet, locale === "ar" ? "تورنت / Magnet" : "Torrent"],
                  ] as const
                ).map(([key, Icon, label]) => {
                  const active = tabMode === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setTabMode(key)}
                      className={`fl-focus relative inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        active ? "text-[var(--fl-text)] font-semibold" : "text-[var(--fl-sub)]"
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="addurl-tab-pill"
                          transition={{ type: "spring", stiffness: 460, damping: 34 }}
                          className="absolute inset-0 rounded-md bg-[var(--fl-bg)] shadow-xs"
                        />
                      )}
                      <Icon className="relative w-3.5 h-3.5" />
                      <span className="relative">{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
              {tabMode === "single" && (
                <>
                  <div>
                    <div className="flex items-center gap-1.5 mb-1">
                      <label className="text-xs font-medium text-[var(--fl-text)]">
                        {locale === "ar" ? "الرابط" : "URL"}
                      </label>
                      <InfoHint
                        text={
                          locale === "ar"
                            ? "أدخل رابط ملف مباشر أو صفحة فيديو أو قائمة تشغيل يوتيوب."
                            : "Enter a direct file URL, video page, or YouTube playlist URL."
                        }
                        side="bottom"
                        align="start"
                      />
                    </div>
                    <div className="flex gap-2">
                      <input
                        autoFocus
                        type="text"
                        required={playlistEntries.length === 0}
                        value={url}
                        onChange={(e) => setUrl(e.target.value)}
                        placeholder="https://example.com/file.zip or https://youtube.com/..."
                        className="fl-focus flex-1 px-3 py-2 text-xs font-mono-tabular rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleProbeOrExtract}
                        disabled={probing || !url.trim()}
                        className="fl-focus inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] text-[var(--fl-text)] disabled:opacity-50 cursor-pointer transition whitespace-nowrap"
                      >
                        {probing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                        <span>{locale === "ar" ? "فحص / استخراج" : "Probe / Extract"}</span>
                      </button>
                    </div>
                    {probeMessage && <p className="mt-1.5 text-[11px] text-[var(--fl-accent)]">{probeMessage}</p>}
                  </div>

                  {/* Playlist Items Selection */}
                  {playlistEntries.length > 0 && (
                    <div className="rounded-xl border border-[var(--fl-stroke)] bg-[var(--fl-card)]/70 p-3.5 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold truncate">{extractedTitle}</span>
                        <span className="text-[11px] text-[var(--fl-sub)] tabular-nums">
                          {playlistEntries.filter((p) => p.selected).length}/{playlistEntries.length}
                        </span>
                      </div>
                      <div className="max-h-40 overflow-y-auto space-y-1">
                        {playlistEntries.map((entry, idx) => (
                          <label
                            key={entry.id + idx}
                            className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-[var(--fl-bg)] text-xs cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={entry.selected}
                              onChange={() =>
                                setPlaylistEntries((prev) =>
                                  prev.map((item, i) => (i === idx ? { ...item, selected: !item.selected } : item))
                                )
                              }
                              className="rounded accent-[var(--fl-accent)] shrink-0"
                            />
                            <span className="truncate flex-1">{entry.title}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Extracted Video Qualities */}
                  {(extractedTitle || extractedStreams.length > 0 || requiresDesktopExtractor) &&
                    playlistEntries.length === 0 && (
                      <div className="rounded-xl border border-[var(--fl-stroke)] bg-[var(--fl-card)]/70 p-3.5 space-y-2.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <Sparkles className="w-3.5 h-3.5 text-[var(--fl-accent)] shrink-0" />
                            <span className="font-semibold text-[var(--fl-text)] truncate" dir="auto">
                              {extractedTitle}
                            </span>
                          </div>
                          {extractedAuthor && (
                            <span className="text-[11px] text-[var(--fl-sub)] shrink-0 truncate max-w-[140px]">
                              {extractedAuthor}
                            </span>
                          )}
                        </div>

                        {extractedStreams.length > 0 && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-40 overflow-y-auto">
                            {extractedStreams.map((st) => {
                              const selected = selectedStreamId === st.id;
                              const isAudio = st.mimeType.startsWith("audio/") || st.format === "m4a";
                              return (
                                <div
                                  key={st.id}
                                  className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border text-xs transition ${
                                    selected
                                      ? "border-[var(--fl-accent)] bg-[var(--fl-accent-soft)] text-[var(--fl-text)]"
                                      : "border-[var(--fl-stroke)] bg-[var(--fl-bg)] hover:bg-[var(--fl-card-hover)]"
                                  }`}
                                >
                                  <button
                                    type="button"
                                    onClick={() => applyExtractedQuality(st, extractedTitle)}
                                    className="flex items-center gap-2 min-w-0 flex-1 text-start cursor-pointer"
                                  >
                                    {isAudio ? (
                                      <Music className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                                    ) : (
                                      <Film className="w-3.5 h-3.5 text-[var(--fl-accent)] shrink-0" />
                                    )}
                                    <span className="truncate font-medium">{st.label}</span>
                                    {selected && <Check className="w-3.5 h-3.5 text-[var(--fl-accent)] shrink-0" />}
                                  </button>
                                  <button
                                    type="button"
                                    title={locale === "ar" ? "تنزيل هذه الجودة فوراً" : "Download this quality"}
                                    onClick={() => submitSingleOrPlaylist(st)}
                                    className="p-1 rounded-md bg-[var(--fl-accent)] hover:bg-[var(--fl-accent-hover)] text-white shrink-0 cursor-pointer transition"
                                  >
                                    <Download className="w-3 h-3" />
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {requiresDesktopExtractor && extractedStreams.length === 0 && (
                          <div className="p-2.5 rounded-lg border border-amber-500/25 bg-amber-500/10 text-[11px] text-amber-700 dark:text-amber-300 leading-relaxed">
                            {locale === "ar"
                              ? "في تطبيق سطح المكتب Tauri (مع yt-dlp + FFmpeg) يتم استخراج كل الجودات وقوائم التشغيل تلقائياً."
                              : "In the Tauri desktop app (yt-dlp + FFmpeg), all video qualities and playlists extract directly."}
                          </div>
                        )}
                      </div>
                    )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[var(--fl-text)] mb-1">
                        {locale === "ar" ? "اسم الملف" : "File Name"}
                      </label>
                      <input
                        type="text"
                        value={fileName}
                        onChange={(e) => setFileName(e.target.value)}
                        placeholder="auto-detected.zip"
                        className="fl-focus w-full px-3 py-2 text-xs rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[var(--fl-text)] mb-1">
                        Referer ({locale === "ar" ? "اختياري" : "Optional"})
                      </label>
                      <input
                        type="text"
                        value={referer}
                        onChange={(e) => setReferer(e.target.value)}
                        placeholder="https://origin-site.com"
                        className="fl-focus w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
                      />
                    </div>
                  </div>
                </>
              )}

              {tabMode === "batch" && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <label className="text-xs font-medium text-[var(--fl-text)]">
                        {locale === "ar" ? "قائمة الروابط" : "Links List"}
                      </label>
                      <InfoHint
                        text={
                          locale === "ar"
                            ? "ضع كل رابط في سطر مستقل أو استورد ملف .txt وسيتم وضعها في الطابور تلقائياً."
                            : "Paste one URL per line or import a .txt file to queue them automatically."
                        }
                        side="bottom"
                        align="start"
                      />
                    </div>

                    <div>
                      <input
                        ref={batchFileInputRef}
                        type="file"
                        accept=".txt,text/plain"
                        onChange={handleBatchTxtImport}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => batchFileInputRef.current?.click()}
                        className="fl-focus inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5 text-[var(--fl-accent)]" />
                        <span>{locale === "ar" ? "استيراد .txt" : "Import .txt"}</span>
                      </button>
                    </div>
                  </div>

                  <textarea
                    rows={5}
                    value={batchText}
                    onChange={(e) => setBatchText(e.target.value)}
                    placeholder={"https://example.com/file1.zip\nhttps://example.com/file2.iso"}
                    dir="ltr"
                    className="fl-focus w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] outline-none resize-y"
                  />

                  <div className="text-[11px] text-[var(--fl-sub)] tabular-nums">
                    {locale === "ar"
                      ? `عدد الروابط الصالحة: ${batchUrls.length}`
                      : `Valid URLs detected: ${batchUrls.length}`}
                  </div>
                </div>
              )}

              {tabMode === "torrent" && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <label className="text-xs font-medium text-[var(--fl-text)]">
                        {locale === "ar" ? "رابط Magnet أو ملف .torrent" : "Magnet Link or .torrent File"}
                      </label>
                      <InfoHint
                        text={
                          locale === "ar"
                            ? "يدعم قراءة ملفات .torrent وروابط magnet مع استخراج الملفات وInfoHash تلقائياً."
                            : "Parses .torrent files and magnet links with infoHash and file tree preview."
                        }
                        side="bottom"
                        align="start"
                      />
                    </div>
                    <div>
                      <input
                        ref={torrentFileInputRef}
                        type="file"
                        accept=".torrent,application/x-bittorrent"
                        onChange={handleTorrentFilePick}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => torrentFileInputRef.current?.click()}
                        className="fl-focus inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5 text-[var(--fl-accent)]" />
                        <span>{locale === "ar" ? "اختيار .torrent" : "Browse .torrent"}</span>
                      </button>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={magnetInput}
                      onChange={(e) => handleMagnetParse(e.target.value)}
                      placeholder="magnet:?xt=urn:btih:... or https://.../file.torrent"
                      dir="ltr"
                      className="fl-focus flex-1 px-3 py-2 text-xs font-mono-tabular rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleFetchTorrentTree}
                      disabled={fetchingTorrentMeta || !magnetInput.trim()}
                      className="fl-focus inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] disabled:opacity-50 cursor-pointer whitespace-nowrap transition"
                    >
                      {fetchingTorrentMeta ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--fl-accent)]" />
                      ) : (
                        <Folder className="w-3.5 h-3.5 text-[var(--fl-accent)]" />
                      )}
                      <span>
                        {fetchingTorrentMeta
                          ? locale === "ar"
                            ? "جاري الجلب..."
                            : "Loading..."
                          : locale === "ar"
                          ? "تصفح الملفات"
                          : "Browse Files"}
                      </span>
                    </button>
                  </div>

                  {torrentError && <p className="text-[11px] text-rose-500">{torrentError}</p>}

                  {parsedTorrent && (
                    <div className="rounded-xl border border-[var(--fl-stroke)] bg-[var(--fl-card)]/70 p-3.5 space-y-2.5 text-xs">
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <label className="text-[11px] font-medium text-[var(--fl-sub)]">
                            {locale === "ar"
                              ? "اسم التورنت (مجلد الحفظ)"
                              : "Torrent Name (Save Folder)"}
                          </label>
                          <span className="text-[11px] font-mono-tabular text-[var(--fl-sub)] shrink-0">
                            {parsedTorrent.totalSize > 0 ? formatBytes(parsedTorrent.totalSize) : "Magnet"}
                          </span>
                        </div>
                        <input
                          type="text"
                          value={torrentName}
                          onChange={(e) => {
                            torrentNameEditedRef.current = true;
                            setTorrentName(e.target.value);
                          }}
                          placeholder={parsedTorrent.name}
                          dir="auto"
                          className="fl-focus w-full px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
                        />
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-[var(--fl-sub)]">
                        <Folder className="w-3.5 h-3.5 text-[var(--fl-accent)] shrink-0" />
                        <span className="font-mono-tabular truncate text-[var(--fl-text)]" dir="ltr">
                          {buildTaskSavePath(
                            settings.downloadDir,
                            "Other",
                            sanitizeTorrentName(torrentName || parsedTorrent.name),
                            settings.organizeByCategory ?? true
                          )}
                        </span>
                      </div>
                      <div className="text-[10.5px] font-mono-tabular text-[var(--fl-sub)] truncate" dir="ltr">
                        InfoHash: {parsedTorrent.infoHash} · {parsedTorrent.trackers.length} tracker(s)
                      </div>
                      {parsedTorrent.files.length > 0 ? (
                        <TorrentFileTreePicker
                          locale={locale}
                          files={parsedTorrent.files}
                          selectedIndexes={selectedTorrentFiles}
                          onChangeSelected={setSelectedTorrentFiles}
                        />
                      ) : (
                        <div className="px-3 py-2 rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-bg)] text-[11px] text-[var(--fl-sub)]">
                          {locale === "ar"
                            ? "اضغط «تصفح الملفات» لجلب شجرة المجلدات واختيار الملفات المطلوبة قبل التحميل."
                            : "Click “Browse Files” to fetch the folder tree and pick specific files before downloading."}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Shared Connections & Bandwidth */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--fl-text)] mb-1">
                    {t.maxConnections}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={32}
                    value={connections}
                    onChange={(e) => setConnections(Number(e.target.value))}
                    className="fl-focus w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--fl-text)] mb-1">
                    {t.limitBandwidth} ({t.unlimitedHint})
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={bandwidth}
                    onChange={(e) => setBandwidth(Number(e.target.value))}
                    className="fl-focus w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
                  />
                </div>
              </div>

              {settings.multiWanEnabled && parseEnabledInterfaceIps(settings).length > 0 && tabMode !== "torrent" && (
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[var(--fl-accent-soft)] border border-[var(--fl-accent)]/25 text-[11px] text-[var(--fl-text)]">
                  <Network className="w-3.5 h-3.5 text-[var(--fl-accent)] shrink-0" />
                  <span>
                    {locale === "ar"
                      ? `دمج ${parseEnabledInterfaceIps(settings).length} شبكات نشط`
                      : `${parseEnabledInterfaceIps(settings).length} network(s) bonded`}
                  </span>
                </div>
              )}

              {tabMode === "single" && url.trim() && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[var(--fl-card)] border border-[var(--fl-stroke)] text-[11px] text-[var(--fl-sub)]">
                  <Folder className="w-3.5 h-3.5 text-[var(--fl-accent)] shrink-0" />
                  <span className="shrink-0">{CATEGORY_LABELS[previewCategory][locale]}:</span>
                  <span className="font-mono-tabular truncate text-[var(--fl-text)]" dir="ltr">
                    {previewSavePath}
                  </span>
                </div>
              )}

              {tabMode === "single" && (
                <div className="flex flex-wrap items-center gap-5 pt-1 text-xs text-[var(--fl-sub)]">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isHls}
                      onChange={(e) => setIsHls(e.target.checked)}
                      className="rounded accent-[var(--fl-accent)]"
                    />
                    <span>{locale === "ar" ? "وضع دمج مقاطع HLS (.ts)" : "HLS .ts Segment Merge"}</span>
                  </label>

                  {isHls && (
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={convertToMp4}
                        onChange={(e) => setConvertToMp4(e.target.checked)}
                        className="rounded accent-[var(--fl-accent)]"
                      />
                      <span>{locale === "ar" ? "تحويل تلقائي إلى .mp4 عبر FFmpeg" : "Convert .ts → .mp4"}</span>
                    </label>
                  )}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--fl-stroke)]">
                <button
                  type="button"
                  onClick={onClose}
                  className="fl-focus px-4 py-2 text-xs font-medium rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] text-[var(--fl-text)] cursor-pointer transition"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  disabled={
                    (tabMode === "batch" && batchUrls.length === 0) ||
                    (tabMode === "torrent" && !parsedTorrent)
                  }
                  className="fl-focus px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--fl-accent)] hover:bg-[var(--fl-accent-hover)] disabled:opacity-50 text-white cursor-pointer transition active:scale-[.98]"
                >
                  {tabMode === "batch"
                    ? locale === "ar"
                      ? `إضافة (${batchUrls.length}) للطابور`
                      : `Queue (${batchUrls.length})`
                    : tabMode === "torrent"
                    ? locale === "ar"
                      ? "بدء التورنت"
                      : "Start Torrent"
                    : playlistEntries.length > 0
                    ? locale === "ar"
                      ? `إضافة المحدد (${playlistEntries.filter((p) => p.selected).length})`
                      : `Queue Selected (${playlistEntries.filter((p) => p.selected).length})`
                    : locale === "ar"
                    ? "بدء التنزيل"
                    : "Start Download"}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
```

### `src/components/BrowsersModal.tsx`

```tsx
import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CheckCircle2, Chrome, Compass, ExternalLink, FolderOpen, Globe, Magnet, Pause, Play, ShieldBan, Wifi, WifiOff, X } from "lucide-react";
import { UI_COPY } from "../i18n/translations";
import { Locale } from "../types/app";
import { InfoHint } from "./InfoHint";

interface BrowsersModalProps {
  locale: Locale;
  isOpen: boolean;
  onClose: () => void;
  wsConnected: boolean;
  localPort10007Active: boolean;
  interceptionPaused: boolean;
  onToggleInterceptionPaused: () => void;
  onOneClickExcludeSite: (domain: string) => void;
}

export const BrowsersModal: React.FC<BrowsersModalProps> = ({
  locale,
  isOpen,
  onClose,
  wsConnected,
  localPort10007Active,
  interceptionPaused,
  onToggleInterceptionPaused,
  onOneClickExcludeSite,
}) => {
  const t = UI_COPY[locale];
  const [excludeDomain, setExcludeDomain] = useState("");
  const [magnetStatus, setMagnetStatus] = useState<{
    isDefault: boolean;
    currentHandler: string;
    hasUserChoiceLock: boolean;
    needsWindowsDefaultPick?: boolean;
  } | null>(null);
  const [magnetBusy, setMagnetBusy] = useState(false);

  useEffect(() => {
    if (!isOpen || !window.electronRealm?.checkMagnetHandler) return;
    let active = true;
    window.electronRealm
      .checkMagnetHandler()
      .then((res) => {
        if (active && res) setMagnetStatus(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isOpen]);

  const handleSetMagnetDefault = async () => {
    if (!window.electronRealm?.registerMagnetHandler) return;
    setMagnetBusy(true);
    try {
      const res = await window.electronRealm.registerMagnetHandler();
      if (res) setMagnetStatus(res);
    } finally {
      setMagnetBusy(false);
    }
  };

  const browsers = [
    {
      name: "Google Chrome / Chromium (Brave, Opera, Vivaldi)",
      version: "Manifest V3 · /browser-extension",
      href: "https://chromewebstore.google.com/",
      icon: <Chrome className="w-5 h-5 text-[var(--fl-accent)]" />,
    },
    {
      name: "Mozilla Firefox",
      version: "WebExtension · /browser-extension",
      href: "https://addons.mozilla.org/",
      icon: <Compass className="w-5 h-5 text-amber-500" />,
    },
    {
      name: "Microsoft Edge",
      version: "Edge Add-ons · Manifest V3",
      href: "https://microsoftedge.microsoft.com/addons/",
      icon: <Globe className="w-5 h-5 text-emerald-500" />,
    },
  ];

  const handleExcludeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = excludeDomain.trim().replace(/^https?:\/\//i, "").split("/")[0];
    if (!cleaned) return;
    onOneClickExcludeSite(cleaned);
    setExcludeDomain("");
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: "spring", stiffness: 440, damping: 34 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-2xl border border-[var(--fl-stroke)] bg-[var(--fl-modal)] fl-acrylic fl-glass-shell text-[var(--fl-text)] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--fl-stroke)] bg-[var(--fl-card)]">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold">{t.browsers}</h2>
                <InfoHint
                  text={
                    locale === "ar"
                      ? "تثبيت إضافة المتصفح لالتقاط روابط التنزيل تلقائياً عبر الجسر المحلي."
                      : "Connect browser extensions to intercept download links via the local WebSocket bridge."
                  }
                  side="bottom"
                  align="start"
                />
              </div>
              <button
                type="button"
                onClick={onClose}
                className="fl-focus p-1.5 rounded-lg text-[var(--fl-sub)] hover:text-[var(--fl-text)] hover:bg-[var(--fl-stroke)] cursor-pointer transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto">
              {/* Live Bridge Status & Interception Toggle */}
              <div className="rounded-xl border border-[var(--fl-stroke)] p-3.5 bg-[var(--fl-card)] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  {wsConnected ? (
                    <Wifi className="w-4 h-4 text-emerald-500 shrink-0" />
                  ) : (
                    <WifiOff className="w-4 h-4 text-amber-500 shrink-0" />
                  )}
                  <span className="text-xs font-semibold text-[var(--fl-text)]">
                    {wsConnected ? t.wsConnected : locale === "ar" ? "جسر الإضافة غير متصل" : "Bridge Disconnected"}
                  </span>
                  <InfoHint
                    text={`ws://127.0.0.1:10007/download (${localPort10007Active || wsConnected ? "Ready" : "Standby"})`}
                    side="bottom"
                    align="start"
                  />
                </div>

                <button
                  type="button"
                  onClick={onToggleInterceptionPaused}
                  className={`fl-focus inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                    interceptionPaused
                      ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                      : "bg-amber-600 hover:bg-amber-700 text-white"
                  }`}
                >
                  {interceptionPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                  <span>
                    {interceptionPaused
                      ? locale === "ar"
                        ? "استئناف الالتقاط"
                        : "Resume Interception"
                      : locale === "ar"
                      ? "إيقاف مؤقت"
                      : "Pause Interception"}
                  </span>
                </button>
              </div>

              {/* Supported Browsers */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-[var(--fl-sub)]">
                    {locale === "ar" ? "إضافات المتصفحات" : "Browser Extensions"}
                  </h3>
                  {window.electronRealm?.openExtensionFolder && (
                    <button
                      type="button"
                      onClick={() => window.electronRealm?.openExtensionFolder?.()}
                      className="fl-focus inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] text-[var(--fl-text)] cursor-pointer transition"
                    >
                      <FolderOpen className="w-3.5 h-3.5 text-[var(--fl-accent)]" />
                      <span>{locale === "ar" ? "فتح مجلد الإضافة" : "Open Extension Folder"}</span>
                    </button>
                  )}
                </div>
                <div className="divide-y divide-[var(--fl-stroke)] rounded-xl border border-[var(--fl-stroke)] bg-[var(--fl-card)]/60">
                  {browsers.map((b) => (
                    <div key={b.name} className="flex items-center justify-between px-4 py-2.5 text-xs">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {b.icon}
                        <span className="font-medium text-[var(--fl-text)] truncate">{b.name}</span>
                      </div>
                      <a
                        href={b.href}
                        target="_blank"
                        rel="noreferrer"
                        className="fl-focus px-3 py-1.5 rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-bg)] hover:bg-[var(--fl-card-hover)] font-medium text-[var(--fl-text)] whitespace-nowrap transition"
                      >
                        {locale === "ar" ? "المتجر" : "Store"}
                      </a>
                    </div>
                  ))}
                </div>
              </div>

              {/* Magnet & .torrent Protocol Association */}
              <div className="rounded-xl border border-[var(--fl-stroke)] p-4 bg-[var(--fl-card)]/60 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Magnet className="w-4 h-4 text-[var(--fl-accent)] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[var(--fl-text)]">
                        {locale === "ar"
                          ? "روابط Magnet وملفات .torrent"
                          : "Magnet Links & .torrent Association"}
                      </div>
                      <div className="text-[11px] text-[var(--fl-sub)]">
                        {magnetStatus?.isDefault
                          ? locale === "ar"
                            ? "FluxGet هو البرنامج الافتراضي لفتح روابط التورنت."
                            : "FluxGet is registered as the default handler."
                          : magnetStatus?.currentHandler
                          ? locale === "ar"
                            ? `مرتبط حالياً بـ: ${magnetStatus.currentHandler} — إضافة المتصفح تلتقط نقرات Magnet تلقائياً عند تشغيل FluxGet.`
                            : `Currently set to ${magnetStatus.currentHandler} — browser extension still routes clicks to FluxGet.`
                          : locale === "ar"
                          ? "اجعل FluxGet يفتح روابط Magnet وملفات .torrent مباشرة بدل أي برنامج آخر."
                          : "Route magnet: links and .torrent files directly into FluxGet."}
                      </div>
                    </div>
                  </div>

                  {window.electronRealm?.registerMagnetHandler && (
                    <div className="flex items-center gap-2 shrink-0">
                      {magnetStatus?.isDefault ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/12 text-emerald-500 text-[11px] font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{locale === "ar" ? "مُفعّل" : "Default"}</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={magnetBusy}
                          onClick={handleSetMagnetDefault}
                          className="fl-focus inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[var(--fl-accent)] hover:bg-[var(--fl-accent-hover)] text-white disabled:opacity-50 cursor-pointer transition"
                        >
                          <Magnet className="w-3.5 h-3.5" />
                          <span>
                            {locale === "ar" ? "تعيين كافتراضي" : "Set as Default"}
                          </span>
                        </button>
                      )}
                      {magnetStatus?.needsWindowsDefaultPick &&
                        window.electronRealm?.openDefaultAppsSettings && (
                          <button
                            type="button"
                            onClick={() => window.electronRealm?.openDefaultAppsSettings?.()}
                            className="fl-focus inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-bg)] hover:bg-[var(--fl-card-hover)] text-[var(--fl-text)] cursor-pointer transition"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>
                              {locale === "ar" ? "تطبيقات ويندوز الافتراضية" : "Windows Default Apps"}
                            </span>
                          </button>
                        )}
                    </div>
                  )}
                </div>
              </div>

              {/* Quick Domain Exclusion */}
              <form
                onSubmit={handleExcludeSubmit}
                className="rounded-xl border border-[var(--fl-stroke)] p-4 bg-[var(--fl-card)]/60 space-y-2.5"
              >
                <div className="text-xs font-semibold text-[var(--fl-text)]">
                  {locale === "ar" ? "استبعاد موقع من اعتراض المتصفح" : "Quick Exclude Domain from Interception"}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={excludeDomain}
                    onChange={(e) => setExcludeDomain(e.target.value)}
                    placeholder="example.com"
                    className="fl-focus flex-1 px-3 py-1.5 text-xs font-mono-tabular rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!excludeDomain.trim()}
                    className="fl-focus inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-bg)] hover:bg-[var(--fl-card-hover)] disabled:opacity-50 text-[var(--fl-text)] cursor-pointer transition"
                  >
                    <ShieldBan className="w-3.5 h-3.5 text-rose-500" />
                    <span>{locale === "ar" ? "استبعاد" : "Exclude"}</span>
                  </button>
                </div>
              </form>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
```

### `src/components/DeleteTaskModal.tsx`

```tsx
import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertTriangle, Trash2, X } from "lucide-react";
import { DownloadTask, Locale } from "../types/app";
import { formatBytes } from "../utils/formatters";

interface DeleteTaskModalProps {
  locale: Locale;
  task: DownloadTask | null;
  onClose: () => void;
  onConfirmDelete: (task: DownloadTask, deleteFromDisk: boolean) => void;
}

export const DeleteTaskModal: React.FC<DeleteTaskModalProps> = ({
  locale,
  task,
  onClose,
  onConfirmDelete,
}) => {
  const [deleteFromDisk, setDeleteFromDisk] = useState(false);

  useEffect(() => {
    setDeleteFromDisk(false);
  }, [task?._id]);

  useEffect(() => {
    if (!task) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [task, onClose]);

  if (!task) return null;

  const isAr = locale === "ar";

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[2px] p-4"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 8 }}
          transition={{ type: "spring", stiffness: 440, damping: 32 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-md rounded-2xl border border-[var(--fl-stroke)] bg-[var(--fl-modal)] fl-acrylic fl-glass-shell text-[var(--fl-text)] shadow-2xl overflow-hidden"
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--fl-stroke)] bg-[var(--fl-card)]">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-500" />
              <h3 className="text-xs font-semibold">
                {isAr ? "تأكيد حذف المهمة" : "Confirm Delete Task"}
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="fl-focus p-1 rounded-lg text-[var(--fl-sub)] hover:text-[var(--fl-text)] hover:bg-[var(--fl-stroke)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 space-y-3 text-xs">
            <p className="text-[var(--fl-text)] leading-relaxed">
              {isAr
                ? "هل أنت متأكد من حذف هذا التنزيل من القائمة؟"
                : "Are you sure you want to remove this download from the list?"}
            </p>

            <div className="rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)] px-3 py-2 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[var(--fl-text)] truncate" dir="auto">
                  {task.fileName}
                </span>
                {task.totalBytes > 0 && (
                  <span className="text-[11px] font-mono-tabular text-[var(--fl-sub)] shrink-0">
                    {formatBytes(task.totalBytes)}
                  </span>
                )}
              </div>
              <div className="text-[10.5px] font-mono-tabular text-[var(--fl-sub)] truncate" dir="ltr">
                {task.savePath}
              </div>
            </div>

            <label className="flex items-center gap-2.5 px-3 py-2 rounded-lg border border-rose-500/25 bg-rose-500/5 hover:bg-rose-500/10 transition-colors cursor-pointer select-none">
              <input
                type="checkbox"
                checked={deleteFromDisk}
                onChange={(e) => setDeleteFromDisk(e.target.checked)}
                className="rounded accent-rose-500 cursor-pointer"
              />
              <span className="text-[11.5px] font-medium text-[var(--fl-text)]">
                {isAr
                  ? "حذف الملف المحمّل من الجهاز أيضاً"
                  : "Also delete downloaded file from disk"}
              </span>
            </label>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--fl-stroke)]">
              <button
                type="button"
                onClick={onClose}
                className="fl-focus px-3.5 py-1.5 rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] cursor-pointer transition"
              >
                {isAr ? "إلغاء" : "Cancel"}
              </button>
              <button
                type="button"
                onClick={() => onConfirmDelete(task, deleteFromDisk)}
                className="fl-focus inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold cursor-pointer transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isAr ? "حذف" : "Delete"}</span>
              </button>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
```

### `src/components/DuplicateFileModal.tsx`

```tsx
import React, { useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertTriangle, CopyPlus, FileWarning, FolderSearch, RefreshCw, X } from "lucide-react";
import { Locale } from "../types/app";
import { formatBytes } from "../utils/formatters";

export interface DuplicateFilePromptData {
  fileName: string;
  savePath: string;
  existingSizeBytes: number;
  suggestedFileName: string;
  suggestedSavePath: string;
  isTorrent?: boolean;
}

interface DuplicateFileModalProps {
  locale: Locale;
  prompt: DuplicateFilePromptData | null;
  onCancel: () => void;
  onAutoRename: () => void;
  onOverwrite: () => void;
}

export const DuplicateFileModal: React.FC<DuplicateFileModalProps> = ({
  locale,
  prompt,
  onCancel,
  onAutoRename,
  onOverwrite,
}) => {
  useEffect(() => {
    if (!prompt) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [prompt, onCancel]);

  if (!prompt) return null;

  const isAr = locale === "ar";

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onCancel}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[2px] p-4"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 8 }}
          transition={{ type: "spring", stiffness: 440, damping: 32 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-md rounded-2xl border border-[var(--fl-stroke)] bg-[var(--fl-modal)] fl-acrylic fl-glass-shell text-[var(--fl-text)] shadow-2xl overflow-hidden"
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--fl-stroke)] bg-[var(--fl-card)]">
            <div className="flex items-center gap-2">
              <FileWarning className="w-4 h-4 text-amber-500" />
              <h3 className="text-xs font-semibold">
                {isAr ? "تنبيه: الملف موجود مسبقاً" : "File Already Exists"}
              </h3>
            </div>
            <button
              type="button"
              onClick={onCancel}
              className="fl-focus p-1 rounded-lg text-[var(--fl-sub)] hover:text-[var(--fl-text)] hover:bg-[var(--fl-stroke)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 space-y-3 text-xs">
            <p className="text-[var(--fl-text)] leading-relaxed">
              {isAr
                ? "يوجد ملف أو مجلد بنفس الاسم في مسار الحفظ بالفعل. كيف تريد المتابعة؟"
                : "A file or folder with the same name already exists in the destination. How would you like to proceed?"}
            </p>

            <div className="rounded-xl border border-[var(--fl-stroke)] bg-[var(--fl-card)] px-3 py-2.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[var(--fl-text)] truncate" dir="auto">
                  {prompt.fileName}
                </span>
                {prompt.existingSizeBytes > 0 && (
                  <span className="text-[11px] font-mono-tabular text-[var(--fl-sub)] shrink-0">
                    {formatBytes(prompt.existingSizeBytes)}
                  </span>
                )}
              </div>
              <div className="text-[10.5px] font-mono-tabular text-[var(--fl-sub)] truncate" dir="ltr">
                {prompt.savePath}
              </div>
            </div>

            <div className="flex items-start gap-2 rounded-xl border border-[var(--fl-accent)]/25 bg-[var(--fl-accent-soft)] px-3 py-2 text-[11px] text-[var(--fl-text)]">
              <AlertTriangle className="w-3.5 h-3.5 text-[var(--fl-accent)] shrink-0 mt-0.5" />
              <span className="min-w-0 leading-relaxed">
                {isAr ? "عند اختيار حفظ بنسخة جديدة سيُحفظ باسم: " : "Auto-rename will save as: "}
                <strong className="font-mono-tabular" dir="auto">
                  {prompt.suggestedFileName}
                </strong>
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--fl-stroke)]">
              {window.electronRealm?.openContainingFolder ? (
                <button
                  type="button"
                  onClick={() => {
                    window.electronRealm?.openContainingFolder?.(prompt.savePath).catch(() => {});
                  }}
                  className="fl-focus inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] text-[11px] font-medium cursor-pointer transition"
                >
                  <FolderSearch className="w-3.5 h-3.5 text-[var(--fl-accent)]" />
                  <span>{isAr ? "عرض الموجود" : "Show Existing"}</span>
                </button>
              ) : (
                <span />
              )}

              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onCancel}
                  className="fl-focus px-3 py-1.5 rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] cursor-pointer transition"
                >
                  {isAr ? "إلغاء" : "Cancel"}
                </button>
                <button
                  type="button"
                  onClick={onOverwrite}
                  className="fl-focus inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-300 font-semibold cursor-pointer transition"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{isAr ? "استبدال القديم" : "Overwrite"}</span>
                </button>
                <button
                  type="button"
                  onClick={onAutoRename}
                  className="fl-focus inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--fl-accent)] hover:bg-[var(--fl-accent-hover)] text-white font-semibold cursor-pointer transition"
                >
                  <CopyPlus className="w-3.5 h-3.5" />
                  <span>{isAr ? "حفظ بنسخة جديدة" : "Save Copy"}</span>
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
```

### `src/components/ElectronRealmView.tsx`

```tsx
import React, { useEffect, useState } from "react";
import { Check, Copy, Database, Download, RotateCcw, Terminal } from "lucide-react";
import { REALM_SCHEMAS, realmDb } from "../db/realmDatabase";
import { Locale } from "../types/app";
import { InfoHint } from "./InfoHint";

interface ElectronRealmViewProps {
  locale: Locale;
  counts: Record<string, number>;
  onResetDatabase: () => void;
}

export const ElectronRealmView: React.FC<ElectronRealmViewProps> = ({
  locale,
  counts,
  onResetDatabase,
}) => {
  const [kitFiles, setKitFiles] = useState<Record<string, string>>({});
  const [selectedFile, setSelectedFile] = useState("browser-extension/manifest.json");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch("/api/kit-files")
      .then((r) => r.json())
      .then((data) => {
        if (data?.files) {
          setKitFiles(data.files);
        }
      })
      .catch(() => {});
  }, []);

  const handleExportRealmJson = async () => {
    const snapshot = await realmDb.exportSnapshot();
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `fluxget_realm_snapshot_${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  };

  const handleCopyCode = async () => {
    const content = kitFiles[selectedFile];
    if (!content) return;
    await navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const fileKeys = Object.keys(kitFiles);

  return (
    <div className="flex-1 overflow-y-auto p-6 text-[var(--fl-text)]">
      <div className="max-w-5xl space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[var(--fl-stroke)]">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-[var(--fl-text)]">
              {locale === "ar" ? "قاعدة البيانات ومحرك Tauri v2" : "Local Store & Tauri v2 Engine"}
            </h2>
            <InfoHint
              text={
                locale === "ar"
                  ? `وضع التشغيل: ${realmDb.runtimeMode === "electron-realm" ? "Tauri v2 Rust Native Engine" : "متصفح (IndexedDB متوافق مع Realm)"}`
                  : `Active Runtime: ${realmDb.runtimeMode === "electron-realm" ? "Tauri v2 Rust Native" : realmDb.runtimeMode}`
              }
              side="bottom"
              align="start"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportRealmJson}
              className="fl-focus inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] text-[var(--fl-text)] cursor-pointer transition"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{locale === "ar" ? "تصدير Realm JSON" : "Export Snapshot"}</span>
            </button>

            <button
              type="button"
              onClick={onResetDatabase}
              className="fl-focus inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-rose-500/30 bg-rose-500/5 hover:bg-rose-500/15 text-rose-500 cursor-pointer transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{locale === "ar" ? "إعادة تهيئة القاعدة" : "Reset DB"}</span>
            </button>
          </div>
        </div>

        {/* Realm Schemas Overview */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {REALM_SCHEMAS.map((schema) => (
            <div
              key={schema.name}
              className="p-4 rounded-xl border border-[var(--fl-stroke)] bg-[var(--fl-card)] space-y-2"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--fl-text)]">
                  <Database className="w-3.5 h-3.5 text-[var(--fl-accent)]" />
                  <span>{schema.name}</span>
                </div>
                <span className="font-mono-tabular text-xs font-semibold text-[var(--fl-accent)]">
                  {counts[schema.name] ?? 0}
                </span>
              </div>
              <div className="text-[11px] font-mono-tabular text-[var(--fl-sub)]">
                primaryKey: {schema.primaryKey} · {Object.keys(schema.properties).length} fields
              </div>
            </div>
          ))}
        </div>

        {/* Tauri Packaging Guide */}
        <div className="p-4 rounded-xl border border-[var(--fl-stroke)] bg-[var(--fl-card)]/80 fl-acrylic space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--fl-text)]">
            <Terminal className="w-4 h-4 text-[var(--fl-accent)]" />
            <span>
              {locale === "ar"
                ? "خطوات البناء والتغليف لتطبيق سطح المكتب Tauri v2 + Rust"
                : "Build & Package as Desktop App (Tauri v2 + Rust Native Engine)"}
            </span>
          </div>
          <pre
            dir="ltr"
            className="p-3.5 rounded-xl bg-[#15161f]/90 text-[#ececf4] text-xs font-mono-tabular overflow-x-auto leading-relaxed border border-white/10"
          >
{`# 1. Install Node & Tauri CLI dependencies
npm install

# 2. Run FluxGet in Tauri v2 Dev Mode (WebView2 + Rust HTTP/WS Bridge :10007)
npx tauri dev

# 3. Build optimized Windows installer (.exe / .msi)
npm run build && npx tauri build`}
          </pre>
        </div>

        {/* Live Source Inspector */}
        {fileKeys.length > 0 && (
          <div className="rounded-xl border border-[var(--fl-stroke)] overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-[var(--fl-card)] border-b border-[var(--fl-stroke)]">
              <div className="flex flex-wrap items-center gap-1.5">
                {fileKeys.map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectedFile(key)}
                    className={`fl-focus px-2.5 py-1 text-[11px] font-mono-tabular rounded-lg cursor-pointer transition ${
                      selectedFile === key
                        ? "bg-[var(--fl-accent)] text-white font-semibold"
                        : "text-[var(--fl-sub)] hover:bg-[var(--fl-stroke)] hover:text-[var(--fl-text)]"
                    }`}
                  >
                    {key}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleCopyCode}
                className="fl-focus inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-bg)] hover:bg-[var(--fl-card-hover)] text-[var(--fl-text)] cursor-pointer transition"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? (locale === "ar" ? "تم النسخ" : "Copied") : locale === "ar" ? "نسخ" : "Copy"}</span>
              </button>
            </div>
            <pre
              dir="ltr"
              className="p-4 max-h-80 overflow-auto bg-[#15161f] text-[#ececf4] text-xs font-mono-tabular leading-relaxed"
            >
              {kitFiles[selectedFile] || ""}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
};
```

### `src/components/ExclusionsView.tsx`

```tsx
import React, { useState } from "react";
import { Plus, ShieldBan, Trash2 } from "lucide-react";
import { AppSettings, ExclusionRule, Locale } from "../types/app";
import { InfoHint } from "./InfoHint";

interface ExclusionsViewProps {
  locale: Locale;
  rules: ExclusionRule[];
  settings: AppSettings;
  onAddRule: (ruleType: "domain" | "extension", pattern: string) => void;
  onToggleRule: (rule: ExclusionRule) => void;
  onDeleteRule: (id: string) => void;
  onUpdateMinSize: (minKb: number) => void;
}

export const ExclusionsView: React.FC<ExclusionsViewProps> = ({
  locale,
  rules,
  settings,
  onAddRule,
  onToggleRule,
  onDeleteRule,
  onUpdateMinSize,
}) => {
  const [ruleType, setRuleType] = useState<"domain" | "extension">("domain");
  const [pattern, setPattern] = useState("");
  const [minKb, setMinKb] = useState(String(settings.minFileSizeKb));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pattern.trim()) return;
    let normalized = pattern.trim().toLowerCase();
    if (ruleType === "extension" && !normalized.startsWith(".")) {
      normalized = `.${normalized}`;
    }
    onAddRule(ruleType, normalized);
    setPattern("");
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 text-[var(--fl-text)]">
      <div className="max-w-4xl space-y-6">
        <div className="pb-3 border-b border-[var(--fl-stroke)] flex items-center gap-2">
          <h2 className="text-base font-bold text-[var(--fl-text)]">
            {locale === "ar" ? "قواعد الاستبعاد" : "Exclusion Rules"}
          </h2>
          <InfoHint
            text={
              locale === "ar"
                ? "استبعاد مواقع أو امتدادات محددة لمنع التقاط الملفات غير المقصودة مثل .dat أو .json من المتصفح."
                : "Exclude specific domains or extensions to prevent unwanted browser interception like .dat or .json."
            }
            side="bottom"
            align="start"
          />
        </div>

        {/* Minimum file size threshold */}
        <div className="p-4 rounded-xl border border-[var(--fl-stroke)] bg-[var(--fl-card)]/60 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-[var(--fl-text)]">
              {locale === "ar" ? "الحد الأدنى لحجم الملف (KB)" : "Minimum File Size (KB)"}
            </span>
            <InfoHint
              text={
                locale === "ar"
                  ? "يتم تمرير الملفات الأصغر من هذا الحد مباشرة إلى المتصفح دون التقاط."
                  : "Files smaller than this threshold bypass FluxGet automatically."
              }
              align="start"
            />
          </div>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={0}
              value={minKb}
              onChange={(e) => setMinKb(e.target.value)}
              className="fl-focus w-28 px-3 py-1.5 text-xs font-mono-tabular rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
            />
            <button
              type="button"
              onClick={() => onUpdateMinSize(Math.max(0, parseInt(minKb, 10) || 0))}
              className="fl-focus px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[var(--fl-accent)] hover:bg-[var(--fl-accent-hover)] text-white cursor-pointer transition active:scale-[.98]"
            >
              {locale === "ar" ? "حفظ" : "Save"}
            </button>
          </div>
        </div>

        {/* Add Rule Form */}
        <form
          onSubmit={handleSubmit}
          className="flex flex-col sm:flex-row gap-2.5 p-4 rounded-xl border border-[var(--fl-stroke)] bg-[var(--fl-card)]"
        >
          <select
            value={ruleType}
            onChange={(e) => setRuleType(e.target.value as "domain" | "extension")}
            className="fl-focus px-3 py-2 text-xs rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
          >
            <option value="domain">{locale === "ar" ? "نطاق موقع (Domain)" : "Domain"}</option>
            <option value="extension">{locale === "ar" ? "امتداد ملف (Extension)" : "Extension"}</option>
          </select>

          <input
            type="text"
            required
            value={pattern}
            onChange={(e) => setPattern(e.target.value)}
            placeholder={ruleType === "domain" ? "reddit.com" : ".dat"}
            className="fl-focus flex-1 px-3 py-2 text-xs font-mono-tabular rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
          />

          <button
            type="submit"
            className="fl-focus inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--fl-accent)] hover:bg-[var(--fl-accent-hover)] text-white cursor-pointer transition active:scale-[.98]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{locale === "ar" ? "إضافة قاعدة" : "Add Rule"}</span>
          </button>
        </form>

        {/* Rules List */}
        <div className="rounded-xl border border-[var(--fl-stroke)] bg-[var(--fl-card)]/60 divide-y divide-[var(--fl-stroke)]">
          {rules.map((rule) => (
            <div key={rule._id} className="flex items-center justify-between px-4 py-3 text-xs">
              <div className="flex items-center gap-3">
                <ShieldBan className="w-4 h-4 text-rose-500 shrink-0" />
                <div>
                  <span className="font-mono-tabular font-semibold text-[var(--fl-text)]">{rule.pattern}</span>
                  <span className="ms-2 text-[11px] text-[var(--fl-sub)]">
                    · {rule.ruleType === "domain" ? (locale === "ar" ? "نطاق" : "Domain") : locale === "ar" ? "امتداد" : "Extension"}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onToggleRule(rule)}
                  className={`fl-focus px-3 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition ${
                    rule.enabled
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                      : "border-[var(--fl-stroke)] bg-[var(--fl-bg)] text-[var(--fl-sub)]"
                  }`}
                >
                  {rule.enabled ? (locale === "ar" ? "نشط" : "Active") : locale === "ar" ? "معطل" : "Paused"}
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteRule(rule._id)}
                  className="fl-focus p-1.5 rounded-lg hover:bg-rose-500/10 text-rose-500 cursor-pointer transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
```

### `src/components/IdmDialogs.tsx`

```tsx
import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  FileOutput,
  Folder,
  FolderSearch,
  FolderTree,
  Gauge,
  Loader2,
  Magnet,
  Minimize2,
  Maximize2,
  Pause,
  Play,
  ShieldCheck,
  Square,
  X,
} from "lucide-react";
import { buildTaskSavePath, classifyFileCategory } from "../db/realmDatabase";
import { probeRemoteUrl } from "../engine/downloadEngine";
import { CATEGORY_LABELS } from "../i18n/translations";
import { AppSettings, DownloadTask, Locale, TorrentFileEntry } from "../types/app";
import {
  extractReadableUrlFilename,
  formatBytes,
  formatEta,
  formatSpeed,
  isHashOrGenericFilename,
  parseSegmentsSafely,
} from "../utils/formatters";
import { base64ToArrayBuffer, parseTorrentBuffer } from "../utils/torrentParser";
import { TorrentFileTreePicker } from "./TorrentFileTree";
import { CAT_ICON } from "./fluent/FluentNav";
import { ST_COLOR } from "./fluent/FluentTransfers";

export interface IncomingPromptItem {
  url: string;
  fileName?: string;
  referer?: string;
  mimeType?: string;
  totalBytes?: number;
  cookiesJson?: string;
  headersJson?: string;
  isTorrent?: boolean;
  torrentInfoHash?: string;
  torrentTrackersJson?: string;
  torrentFilesJson?: string;
  torrentSelectedFilesJson?: string;
  torrentBase64?: string;
  formatId?: string;
  isAudioOnly?: boolean;
  isHls?: boolean;
}

interface IdmStartDialogProps {
  locale: Locale;
  item: IncomingPromptItem | null;
  settings: AppSettings;
  standalone?: boolean;
  onClose: () => void;
  onConfirm: (
    params: IncomingPromptItem & {
      fileName: string;
      totalBytes: number;
      mode: "real" | "simulated";
      acceptRanges?: boolean;
    },
    startImmediately: boolean
  ) => void;
}

export const IdmStartDialog: React.FC<IdmStartDialogProps> = ({
  locale,
  item,
  settings,
  standalone = false,
  onClose,
  onConfirm,
}) => {
  const [fileName, setFileName] = useState("");
  const [probedSize, setProbedSize] = useState(0);
  const [acceptRanges, setAcceptRanges] = useState(false);
  const [probedMime, setProbedMime] = useState<string | undefined>(undefined);
  const [probing, setProbing] = useState(false);
  const [mode, setMode] = useState<"real" | "simulated">("real");

  const [torrentFiles, setTorrentFiles] = useState<TorrentFileEntry[]>([]);
  const [selectedFileIndexes, setSelectedFileIndexes] = useState<number[]>([]);
  const [torrentBase64, setTorrentBase64] = useState<string | undefined>(undefined);
  const [torrentInfoHash, setTorrentInfoHash] = useState<string | undefined>(undefined);
  const [torrentTrackersJson, setTorrentTrackersJson] = useState<string | undefined>(undefined);
  const [loadingTorrentMeta, setLoadingTorrentMeta] = useState(false);
  const [torrentMetaError, setTorrentMetaError] = useState("");

  const userEditedNameRef = useRef(false);

  // Minimize = collapse to the header bar docked bottom-right; click again to restore + center
  const [minimized, setMinimized] = useState(false);
  const minimizedRef = useRef(false);
  useEffect(() => {
    if (!standalone) return;
    if (!minimized && !minimizedRef.current) return;
    minimizedRef.current = minimized;
    const fullW = torrentFiles.length > 0 ? 520 : 480;
    const fullH = torrentFiles.length > 0 ? 575 : 415;
    window.electronRealm
      ?.resizePopupDialog?.("start", fullW, minimized ? 44 : fullH, minimized)
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [minimized, standalone]);
  const activeUrlRef = useRef("");

  useEffect(() => {
    if (!item) return;
    activeUrlRef.current = item.url;
    userEditedNameRef.current = false;

    const urlReadable = extractReadableUrlFilename(item.url);
    const derived =
      item.fileName && !isHashOrGenericFilename(item.fileName)
        ? item.fileName
        : urlReadable && !isHashOrGenericFilename(urlReadable)
        ? urlReadable
        : item.fileName || urlReadable || `download_${Date.now()}.bin`;

    setFileName(derived);
    setProbedSize(item.totalBytes || 0);
    setProbedMime(item.mimeType);
    setAcceptRanges(false);
    setMode("real");

    let initialFiles: TorrentFileEntry[] = [];
    if (item.torrentFilesJson) {
      try {
        const parsed = JSON.parse(item.torrentFilesJson);
        if (Array.isArray(parsed)) {
          initialFiles = parsed.map((f: TorrentFileEntry, idx: number) => ({
            ...f,
            index: f.index ?? idx + 1,
          }));
        }
      } catch {
        initialFiles = [];
      }
    }
    setTorrentFiles(initialFiles);

    let initialSelected: number[] = initialFiles.map((f, idx) => f.index ?? idx + 1);
    if (item.torrentSelectedFilesJson) {
      try {
        const parsedSel = JSON.parse(item.torrentSelectedFilesJson);
        if (Array.isArray(parsedSel)) {
          initialSelected = parsedSel.filter((n: unknown) => typeof n === "number");
        }
      } catch {
        // keep all selected
      }
    }
    setSelectedFileIndexes(initialSelected);
    setTorrentBase64(item.torrentBase64);
    setTorrentInfoHash(item.torrentInfoHash);
    setTorrentTrackersJson(item.torrentTrackersJson);
    setLoadingTorrentMeta(false);
    setTorrentMetaError("");
    setMinimized(false);

    if (standalone) {
      window.electronRealm
        ?.resizePopupDialog?.("start", initialFiles.length > 0 ? 520 : 480, initialFiles.length > 0 ? 570 : 415)
        .catch(() => {});
    }

    const shouldProbe =
      !item.isTorrent &&
      /^https?:\/\//i.test(item.url) &&
      (!item.totalBytes ||
        item.totalBytes <= 0 ||
        isHashOrGenericFilename(item.fileName) ||
        isHashOrGenericFilename(derived));

    if (shouldProbe) {
      let active = true;
      setProbing(true);
      probeRemoteUrl(item.url, item.referer)
        .then((res) => {
          if (!active || !res.ok) return;
          if (
            !userEditedNameRef.current &&
            res.fileName &&
            !isHashOrGenericFilename(res.fileName) &&
            (!item.fileName ||
              isHashOrGenericFilename(item.fileName) ||
              isHashOrGenericFilename(derived) ||
              !/\.[a-z0-9]{1,8}$/i.test(derived))
          ) {
            setFileName(res.fileName);
          }
          if (res.totalBytes > 0) setProbedSize(res.totalBytes);
          if (res.contentType) setProbedMime(res.contentType);
          setAcceptRanges(res.acceptRanges);
          setMode("real");
        })
        .finally(() => {
          if (active) setProbing(false);
        });
      return () => {
        active = false;
      };
    }
  }, [item, standalone]);

  const handleBrowseTorrentFiles = async () => {
    if (!item || !window.electronRealm?.fetchTorrentMetadata) return;
    const reqUrl = item.url;
    setLoadingTorrentMeta(true);
    setTorrentMetaError("");
    try {
      const res = await window.electronRealm.fetchTorrentMetadata(reqUrl);
      if (activeUrlRef.current !== reqUrl) return;
      if (!res.ok || !res.torrentBase64) {
        setTorrentMetaError(
          res.error ||
            (locale === "ar"
              ? "تعذر جلب قائمة ملفات التورنت — يمكنك بدء التحميل مباشرة"
              : "Could not fetch torrent file list — you can still start downloading")
        );
        return;
      }

      const buf = base64ToArrayBuffer(res.torrentBase64);
      const parsed = await parseTorrentBuffer(buf, fileName || "torrent");
      if (activeUrlRef.current !== reqUrl) return;

      setTorrentBase64(res.torrentBase64);
      setTorrentInfoHash(parsed.infoHash || torrentInfoHash);
      if (parsed.trackers.length > 0) {
        setTorrentTrackersJson(JSON.stringify(parsed.trackers));
      }
      if (!userEditedNameRef.current && parsed.name && !isHashOrGenericFilename(parsed.name)) {
        setFileName(parsed.name);
      }
      if (parsed.totalSize > 0) {
        setProbedSize(parsed.totalSize);
      }
      setTorrentFiles(parsed.files);
      setSelectedFileIndexes(parsed.files.map((f, idx) => f.index ?? idx + 1));

      if (standalone && parsed.files.length > 0 && !minimizedRef.current) {
        window.electronRealm?.resizePopupDialog?.("start", 520, 575).catch(() => {});
      }
    } catch (err) {
      setTorrentMetaError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingTorrentMeta(false);
    }
  };

  if (!item) return null;

  const category = item.isTorrent ? "Other" : classifyFileCategory(fileName || "file.bin", probedMime);
  const savePath = buildTaskSavePath(
    settings.downloadDir,
    category,
    fileName || "file.bin",
    settings.organizeByCategory ?? true
  );
  const CatIcon = item.isTorrent ? Magnet : CAT_ICON[category];
  const noTorrentFilesSelected = torrentFiles.length > 0 && selectedFileIndexes.length === 0;

  const confirmPayload = (startImmediately: boolean) => {
    onConfirm(
      {
        ...item,
        fileName: fileName.trim() || "download.bin",
        totalBytes: probedSize,
        mimeType: probedMime,
        mode,
        acceptRanges,
        torrentInfoHash,
        torrentTrackersJson,
        torrentFilesJson: torrentFiles.length > 0 ? JSON.stringify(torrentFiles) : item.torrentFilesJson,
        torrentSelectedFilesJson:
          torrentFiles.length > 0
            ? selectedFileIndexes.length < torrentFiles.length
              ? JSON.stringify(selectedFileIndexes)
              : undefined
            : item.torrentSelectedFilesJson,
        torrentBase64: torrentBase64 || item.torrentBase64,
      },
      startImmediately
    );
  };

  const cardInner = (
    <>
      <div
        data-tauri-drag-region={standalone ? true : undefined}
        onMouseDown={
          standalone
            ? (e) => {
                if (e.button === 0 && !(e.target as HTMLElement).closest("button")) {
                  window.electronRealm?.startDragging?.();
                }
              }
            : undefined
        }
        className={`flex items-center justify-between px-4 py-3 border-b border-[var(--fl-stroke)] bg-[var(--fl-card)] ${
          standalone ? "cursor-move select-none" : ""
        }`}
      >
        <div className="flex items-center gap-2 pointer-events-none">
          <CatIcon className="w-4 h-4 text-[var(--fl-accent)]" />
          <h3 className="text-xs font-semibold">
            {locale === "ar" ? "معلومات التنزيل" : "Download File Info"}
          </h3>
          {minimized && fileName && (
            <span className="text-[11px] text-[var(--fl-sub)] truncate max-w-[170px]">{fileName}</span>
          )}
        </div>
        <div className="flex items-center gap-1">
          {standalone && (
            <button
              type="button"
              onClick={() => setMinimized((m) => !m)}
              title={minimized ? (locale === "ar" ? "توسيع" : "Expand") : locale === "ar" ? "تصغير" : "Minimize"}
              className="fl-focus p-1 rounded-lg text-[var(--fl-sub)] hover:text-[var(--fl-text)] hover:bg-[var(--fl-stroke)] cursor-pointer"
            >
              {minimized ? <Maximize2 className="w-4 h-4" /> : <Minimize2 className="w-4 h-4" />}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="fl-focus p-1 rounded-lg text-[var(--fl-sub)] hover:text-[var(--fl-text)] hover:bg-[var(--fl-stroke)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className={`${standalone ? "flex-1 min-h-0 overflow-y-auto" : ""} p-4 space-y-3 text-xs`}>
        <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--fl-sub)]">
          <span className="px-2 py-0.5 rounded bg-[var(--fl-card)] border border-[var(--fl-stroke)]">
            {item.isTorrent ? "BitTorrent" : CATEGORY_LABELS[category][locale]}
          </span>
          <span className="font-mono-tabular">
            {probing
              ? locale === "ar"
                ? "جاري الفحص..."
                : "Probing..."
              : probedSize > 0
              ? formatBytes(probedSize)
              : locale === "ar"
              ? "الحجم تلقائي"
              : "Auto size"}
          </span>
        </div>

        <div>
          <label className="block text-[11px] text-[var(--fl-sub)] mb-1">
            {item.isTorrent
              ? locale === "ar"
                ? "اسم التورنت (مجلد الحفظ)"
                : "Torrent Name (Save Folder)"
              : locale === "ar"
              ? "الاسم"
              : "File"}
          </label>
          <input
            type="text"
            value={fileName}
            onChange={(e) => {
              userEditedNameRef.current = true;
              setFileName(e.target.value);
            }}
            className="fl-focus w-full px-3 py-1.5 text-xs rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] outline-none"
          />
        </div>

        <div
          className="text-[11px] font-mono-tabular text-[var(--fl-sub)] truncate bg-[var(--fl-card)] px-2.5 py-1.5 rounded-lg border border-[var(--fl-stroke)]"
          dir="ltr"
        >
          {item.url}
        </div>

        <div className="flex items-center gap-2 text-[11px] text-[var(--fl-sub)]">
          <Folder className="w-3.5 h-3.5 shrink-0 text-[var(--fl-accent)]" />
          <span className="truncate font-mono-tabular" dir="ltr">
            {savePath}
          </span>
        </div>

        {item.isTorrent && (
          <div className="space-y-2 pt-1">
            {torrentFiles.length === 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)]/60">
                <span className="text-[11px] text-[var(--fl-sub)]">
                  {locale === "ar"
                    ? "تصفح مجلدات التورنت لاختيار ملفات محددة قبل التحميل"
                    : "Browse torrent contents to select specific files"}
                </span>
                {window.electronRealm?.fetchTorrentMetadata && (
                  <button
                    type="button"
                    disabled={loadingTorrentMeta}
                    onClick={handleBrowseTorrentFiles}
                    className="fl-focus inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[var(--fl-stroke)] bg-[var(--fl-bg)] hover:bg-[var(--fl-card-hover)] text-[11px] font-medium cursor-pointer disabled:opacity-60"
                  >
                    {loadingTorrentMeta ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--fl-accent)]" />
                    ) : (
                      <FolderTree className="w-3.5 h-3.5 text-[var(--fl-accent)]" />
                    )}
                    <span>
                      {loadingTorrentMeta
                        ? locale === "ar"
                          ? "جاري جلب البيانات..."
                          : "Fetching..."
                        : locale === "ar"
                        ? "تصفح الملفات"
                        : "Browse Files"}
                    </span>
                  </button>
                )}
              </div>
            ) : (
              <TorrentFileTreePicker
                locale={locale}
                files={torrentFiles}
                selectedIndexes={selectedFileIndexes}
                onChangeSelected={setSelectedFileIndexes}
                maxHeightClass="max-h-44"
              />
            )}
            {torrentMetaError && (
              <p className="text-[11px] text-rose-500">{torrentMetaError}</p>
            )}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--fl-stroke)]">
          <button
            type="button"
            onClick={onClose}
            className="fl-focus px-3 py-1.5 rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] cursor-pointer transition"
          >
            {locale === "ar" ? "إلغاء" : "Cancel"}
          </button>
          <button
            type="button"
            disabled={noTorrentFilesSelected}
            onClick={() => confirmPayload(false)}
            className="fl-focus inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] font-medium cursor-pointer transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Clock className="w-3.5 h-3.5 text-[var(--fl-sub)]" />
            <span>{locale === "ar" ? "تنزيل لاحقاً" : "Download Later"}</span>
          </button>
          <button
            type="button"
            disabled={noTorrentFilesSelected}
            onClick={() => confirmPayload(true)}
            className="fl-focus inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[var(--fl-accent)] hover:bg-[var(--fl-accent-hover)] text-white font-semibold cursor-pointer transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{locale === "ar" ? "بدء التحميل" : "Start Download"}</span>
          </button>
        </div>
      </div>
    </>
  );

  if (standalone) {
    return (
      <div className="fl-root mx-root mx-modal-surface fl-acrylic fl-glass-shell h-screen w-screen flex flex-col rounded-xl border border-[var(--fl-stroke)] text-[var(--fl-text)] overflow-hidden">
        {cardInner}
      </div>
    );
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[2px] p-4"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 8 }}
          transition={{ type: "spring", stiffness: 440, damping: 32 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-lg rounded-2xl border border-[var(--fl-stroke)] bg-[var(--fl-modal)] fl-acrylic fl-glass-shell text-[var(--fl-text)] shadow-2xl overflow-hidden"
        >
          {cardInner}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};

interface IdmProgressWindowProps {
  locale: Locale;
  tasks: DownloadTask[];
  focusedTaskId: string | null;
  visible: boolean;
  standalone?: boolean;
  onSelectTask: (id: string) => void;
  onClose: () => void;
  onPauseTask: (task: DownloadTask) => void;
  onResumeTask: (task: DownloadTask) => void;
  onCancelTask: (task: DownloadTask) => void;
  onUpdateSpeedCap: (taskId: string, capKbps: number, connections: number) => void;
}

export const IdmProgressWindow: React.FC<IdmProgressWindowProps> = ({
  locale,
  tasks,
  focusedTaskId,
  visible,
  standalone = false,
  onSelectTask,
  onClose,
  onPauseTask,
  onResumeTask,
  onCancelTask,
  onUpdateSpeedCap,
}) => {
  const [minimized, setMinimized] = useState(false);
  const [capInput, setCapInput] = useState(0);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const lastHeightRef = useRef<number | null>(null);

  const activeTask =
    tasks.find((t) => t._id === focusedTaskId) ||
    tasks.find((t) => t.status === "downloading") ||
    tasks[0] ||
    null;

  useEffect(() => {
    if (activeTask) {
      setCapInput(activeTask.bandwidthLimitKbps);
    }
    setConfirmingCancel(false);
  }, [activeTask?._id, activeTask?.bandwidthLimitKbps]);

  useEffect(() => {
    if (activeTask?.status === "complete") {
      setConfirmingCancel(false);
    }
  }, [activeTask?.status]);

  const activeListCount = activeTask
    ? tasks.filter((t) => t.status === "downloading" || t._id === activeTask._id).length
    : 0;

  useEffect(() => {
    if (!standalone) return;
    const baseHeight = activeListCount > 1 ? 286 : 252;
    const targetHeight = minimized ? 44 : baseHeight + (confirmingCancel ? 48 : 0);
    if (lastHeightRef.current === targetHeight) return;
    lastHeightRef.current = targetHeight;
    window.electronRealm?.resizePopupDialog?.("progress", 368, targetHeight).catch(() => {});
  }, [standalone, minimized, activeListCount, confirmingCancel]);

  if (!visible || !activeTask) return null;

  const pct =
    activeTask.totalBytes > 0
      ? Math.min(100, (activeTask.downloadedBytes / activeTask.totalBytes) * 100)
      : 0;
  const running = activeTask.status === "downloading";
  const color = ST_COLOR[activeTask.status];
  const segs = parseSegmentsSafely(activeTask.segmentsJson) as Array<{
    startByte: number;
    endByte: number;
    downloadedBytes: number;
    state: string;
  }>;
  const activeList = tasks.filter((t) => t.status === "downloading" || t._id === activeTask._id);

  const content = (
    <>
      {/* Header */}
      <div
        data-tauri-drag-region={standalone ? true : undefined}
        onMouseDown={
          standalone
            ? (e) => {
                if (e.button === 0 && !(e.target as HTMLElement).closest("button")) {
                  window.electronRealm?.startDragging?.();
                }
              }
            : undefined
        }
        className={`flex items-center justify-between gap-2 px-3.5 py-2.5 bg-[var(--fl-card)] border-b border-[var(--fl-stroke)] ${
          standalone ? "cursor-move select-none" : ""
        }`}
      >
        <div className="flex items-center gap-2 min-w-0 pointer-events-none">
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ background: color }}
          />
          <span className="text-xs font-semibold truncate" dir="auto">
            {activeTask.fileName}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <span className="text-[11px] font-mono-tabular font-semibold" style={{ color }}>
            {pct.toFixed(0)}%
          </span>
          <button
            type="button"
            onClick={() => setMinimized((m) => !m)}
            title={minimized ? (locale === "ar" ? "توسيع" : "Expand") : locale === "ar" ? "تصغير" : "Minimize"}
            className="p-1 rounded-md text-[var(--fl-sub)] hover:text-[var(--fl-text)] hover:bg-[var(--fl-stroke)] cursor-pointer"
          >
            {minimized ? <Maximize2 className="w-3.5 h-3.5" /> : <Minimize2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            title={locale === "ar" ? "إخفاء" : "Hide"}
            className="p-1 rounded-md text-[var(--fl-sub)] hover:text-[var(--fl-text)] hover:bg-[var(--fl-stroke)] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Multi-task tabs if multiple downloads active */}
      {!minimized && activeList.length > 1 && (
        <div className="flex items-center gap-1 px-3 py-1.5 border-b border-[var(--fl-stroke)] overflow-x-auto bg-[var(--fl-card)]/40 shrink-0">
          {activeList.slice(0, 5).map((item, idx) => (
            <button
              key={item._id}
              type="button"
              onClick={() => onSelectTask(item._id)}
              className={`px-2 py-0.5 rounded text-[10px] font-medium truncate max-w-[110px] cursor-pointer transition ${
                item._id === activeTask._id
                  ? "bg-[var(--fl-accent)] text-white"
                  : "bg-[var(--fl-bg)] border border-[var(--fl-stroke)] text-[var(--fl-sub)]"
              }`}
            >
              #{idx + 1} {item.fileName}
            </button>
          ))}
        </div>
      )}

      {/* Body */}
      {!minimized && (
        <div className="p-3.5 space-y-2.5 text-xs flex-1 min-h-0 overflow-y-auto">
          <div className="flex items-center justify-between text-[11px] text-[var(--fl-sub)] tabular-nums">
            <span>
              {formatBytes(activeTask.downloadedBytes)} / {formatBytes(activeTask.totalBytes)}
            </span>
            <span className="font-mono-tabular text-[var(--fl-text)] font-medium">
              {running ? formatSpeed(activeTask.speedBps) : activeTask.status}
            </span>
          </div>

          <div className="h-2 rounded-full bg-[var(--fl-stroke)] overflow-hidden">
            <div
              className="h-full rounded-full transition-[width] duration-300"
              style={{ width: `${pct}%`, background: color }}
            />
          </div>

          {/* Mini Segment Visualizer */}
          <div className="flex gap-[2px] h-1.5">
            {segs.slice(0, 32).map((s, idx) => {
              const len = Math.max(1, s.endByte - s.startByte + 1);
              const segPct = Math.min(100, (s.downloadedBytes / len) * 100);
              return (
                <div key={idx} className="flex-1 rounded-xs bg-[var(--fl-stroke)] overflow-hidden">
                  <div className="h-full" style={{ width: `${segPct}%`, background: color }} />
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between text-[11px] text-[var(--fl-sub)]">
            <span>
              {activeTask.isTorrent
                ? `BitTorrent · ${activeTask.peersCount || 0} ${locale === "ar" ? "أقران" : "peers"}`
                : activeTask.acceptRanges || activeTask.mode === "real"
                ? locale === "ar"
                  ? "الاستئناف: مدعوم"
                  : "Resume: Yes"
                : locale === "ar"
                ? "وضع التجزئة السريع"
                : "Segmented"}
            </span>
            <span className="tabular-nums">
              {running ? `${locale === "ar" ? "المتبقي:" : "ETA:"} ${formatEta(activeTask.etaSeconds)}` : ""}
            </span>
          </div>

          {/* Speed Cap + Pause / Cancel / Close */}
          <div className="space-y-2 pt-2 border-t border-[var(--fl-stroke)]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Gauge className="w-3.5 h-3.5 text-[var(--fl-sub)]" />
                <input
                  type="number"
                  min={0}
                  disabled={activeTask.status === "complete"}
                  value={capInput}
                  onChange={(e) => setCapInput(Math.max(0, Number(e.target.value) || 0))}
                  onBlur={() => onUpdateSpeedCap(activeTask._id, capInput, activeTask.connections)}
                  title={locale === "ar" ? "حد السرعة (KB/s، 0 = مفتوح)" : "Speed limit (KB/s, 0 = unlimited)"}
                  className="w-16 px-2 py-1 text-[11px] font-mono-tabular rounded border border-[var(--fl-stroke)] bg-[var(--fl-input)] outline-none disabled:opacity-60"
                />
                <span className="text-[10px] text-[var(--fl-sub)]">KB/s</span>
              </div>

              <div className="flex items-center gap-1.5">
                {activeTask.status === "complete" ? (
                  <button
                    type="button"
                    onClick={onClose}
                    className="fl-focus inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[var(--fl-accent)] hover:bg-[var(--fl-accent-hover)] text-white text-[11px] font-semibold cursor-pointer transition"
                  >
                    <X className="w-3 h-3" />
                    <span>{locale === "ar" ? "إغلاق" : "Close"}</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => (running ? onPauseTask(activeTask) : onResumeTask(activeTask))}
                      className="fl-focus inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] text-[11px] font-medium cursor-pointer"
                    >
                      {running ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                      <span>{running ? (locale === "ar" ? "إيقاف" : "Pause") : locale === "ar" ? "استئناف" : "Resume"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingCancel(true)}
                      className="fl-focus inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-500/30 bg-rose-500/5 hover:bg-rose-500/15 text-rose-500 text-[11px] font-medium cursor-pointer"
                    >
                      <Square className="w-3 h-3" />
                      <span>{locale === "ar" ? "إلغاء" : "Cancel"}</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {confirmingCancel && activeTask.status !== "complete" && (
              <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-rose-500/35 bg-rose-500/10 text-[11px]">
                <span className="text-rose-600 dark:text-rose-400 font-medium truncate">
                  {locale === "ar"
                    ? "تأكيد إلغاء وحذف التنزيل؟"
                    : "Cancel & remove this download?"}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmingCancel(false)}
                    className="fl-focus px-2 py-0.5 rounded border border-[var(--fl-stroke)] bg-[var(--fl-bg)] hover:bg-[var(--fl-card-hover)] text-[var(--fl-text)] font-medium cursor-pointer"
                  >
                    {locale === "ar" ? "تراجع" : "Keep"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmingCancel(false);
                      onCancelTask(activeTask);
                      onClose();
                    }}
                    className="fl-focus px-2 py-0.5 rounded bg-rose-600 hover:bg-rose-700 text-white font-semibold cursor-pointer"
                  >
                    {locale === "ar" ? "تأكيد الإلغاء" : "Confirm"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );

  if (standalone) {
    return (
      <div className="fl-root mx-root mx-modal-surface fl-acrylic fl-glass-shell h-screen w-screen flex flex-col rounded-xl border border-[var(--fl-stroke)] text-[var(--fl-text)] overflow-hidden">
        {content}
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 16, scale: 0.96 }}
      transition={{ duration: 0.18 }}
      className="fixed bottom-4 end-4 z-40 w-[356px] max-w-[calc(100vw-2rem)] rounded-2xl border border-[var(--fl-stroke)] bg-[var(--fl-modal)] fl-acrylic fl-glass-shell text-[var(--fl-text)] shadow-2xl overflow-hidden"
    >
      {content}
    </motion.div>
  );
};

interface IdmCompleteDialogProps {
  locale: Locale;
  task: DownloadTask | null;
  standalone?: boolean;
  onClose: () => void;
  onOpenFile: (task: DownloadTask) => void;
  onOpenFolder: (task: DownloadTask) => void;
  onDisableFuturePopups: () => void;
}

export const IdmCompleteDialog: React.FC<IdmCompleteDialogProps> = ({
  locale,
  task,
  standalone = false,
  onClose,
  onOpenFile,
  onOpenFolder,
  onDisableFuturePopups,
}) => {
  const [dontShowAgain, setDontShowAgain] = useState(false);
  const [copiedHash, setCopiedHash] = useState(false);

  const [minimized, setMinimized] = useState(false);
  const minimizedRef = useRef(false);

  useEffect(() => {
    setDontShowAgain(false);
    setCopiedHash(false);
    setMinimized(false);
  }, [task?._id]);

  // Minimize = collapse to the header bar docked bottom-right; click again to restore + center
  useEffect(() => {
    if (!standalone) return;
    if (!minimized && !minimizedRef.current) return;
    minimizedRef.current = minimized;
    window.electronRealm
      ?.resizePopupDialog?.("complete", 440, minimized ? 44 : 295, minimized)
      .catch(() => {});
  }, [minimized, standalone]);

  if (!task) return null;

  const handleClose = () => {
    if (dontShowAgain) onDisableFuturePopups();
    onClose();
  };

  const handleCopySha = async () => {
    if (!task.sha256) return;
    await navigator.clipboard.writeText(task.sha256);
    setCopiedHash(true);
    setTimeout(() => setCopiedHash(false), 1800);
  };

  const cardInner = (
    <>
      <div
        data-tauri-drag-region={standalone ? true : undefined}
        onMouseDown={
          standalone
            ? (e) => {
                if (e.button === 0 && !(e.target as HTMLElement).closest("button")) {
                  window.electronRealm?.startDragging?.();
                }
              }
            : undefined
        }
        className={`flex items-center justify-between px-4 py-3 border-b border-[var(--fl-stroke)] bg-[var(--fl-card)] ${
          standalone ? "cursor-move select-none" : ""
        }`}
      >
        <div className="flex items-center gap-2 pointer-events-none">
          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          <h3 className="text-xs font-semibold">
            {locale === "ar" ? "اكتمل التنزيل" : "Download Complete"}
          </h3>
          {minimized && task.fileName && (
            <span className="text-[11px] text-[var(--fl-sub)] truncate max-w-[170px]">{task.fileName}</span>
          )}
        </div>
        <div className="flex items-center gap-1">
          {standalone && (
            <button
              type="button"
              onClick={() => setMinimized((m) => !m)}
              title={minimized ? (locale === "ar" ? "توسيع" : "Expand") : locale === "ar" ? "تصغير" : "Minimize"}
              className="fl-focus p-1 rounded-lg text-[var(--fl-sub)] hover:text-[var(--fl-text)] hover:bg-[var(--fl-stroke)] cursor-pointer"
            >
              {minimized ? <Maximize2 className="w-4 h-4" /> : <Minimize2 className="w-4 h-4" />}
            </button>
          )}
          <button
            type="button"
            onClick={handleClose}
            className="fl-focus p-1 rounded-lg text-[var(--fl-sub)] hover:text-[var(--fl-text)] hover:bg-[var(--fl-stroke)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className={`${standalone ? "flex-1 min-h-0 overflow-y-auto" : ""} p-4 space-y-3 text-xs`}>
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold text-[var(--fl-text)] truncate" dir="auto">
            {task.fileName}
          </span>
          <span className="text-[11px] font-mono-tabular text-[var(--fl-sub)] shrink-0">
            {formatBytes(task.totalBytes)}
          </span>
        </div>

        <div
          className="px-2.5 py-1.5 rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)] text-[11px] font-mono-tabular text-[var(--fl-sub)] truncate"
          dir="ltr"
        >
          {task.savePath}
        </div>

        {task.sha256 && (
          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)]/60 text-[11px]">
            <div className="flex items-center gap-1.5 min-w-0">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <span className="font-mono-tabular truncate text-[var(--fl-sub)]" dir="ltr">
                SHA-256: {task.sha256}
              </span>
            </div>
            <button
              type="button"
              onClick={handleCopySha}
              className="p-1 rounded hover:bg-[var(--fl-stroke)] text-[var(--fl-sub)] hover:text-[var(--fl-text)] shrink-0 cursor-pointer"
              title="Copy SHA-256"
            >
              {copiedHash ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>
        )}

        <label className="inline-flex items-center gap-2 text-[11px] text-[var(--fl-sub)] cursor-pointer">
          <input
            type="checkbox"
            checked={dontShowAgain}
            onChange={(e) => setDontShowAgain(e.target.checked)}
            className="rounded accent-[var(--fl-accent)]"
          />
          <span>{locale === "ar" ? "عدم إظهار هذه النافذة مجدداً" : "Don't show this dialog again"}</span>
        </label>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[var(--fl-stroke)]">
          <button
            type="button"
            onClick={() => {
              onOpenFolder(task);
              handleClose();
            }}
            className="fl-focus inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] font-medium cursor-pointer transition"
          >
            <FolderSearch className="w-3.5 h-3.5 text-[var(--fl-accent)]" />
            <span>{locale === "ar" ? "فتح المجلد" : "Open Folder"}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onOpenFile(task);
              handleClose();
            }}
            className="fl-focus inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[var(--fl-accent)] hover:bg-[var(--fl-accent-hover)] text-white font-semibold cursor-pointer transition"
          >
            <FileOutput className="w-3.5 h-3.5" />
            <span>{locale === "ar" ? "فتح" : "Open"}</span>
          </button>
          <button
            type="button"
            onClick={handleClose}
            className="fl-focus px-3 py-1.5 rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] cursor-pointer transition"
          >
            {locale === "ar" ? "إغلاق" : "Close"}
          </button>
        </div>
      </div>
    </>
  );

  if (standalone) {
    return (
      <div className="fl-root mx-root mx-modal-surface fl-acrylic fl-glass-shell h-screen w-screen flex flex-col rounded-xl border border-[var(--fl-stroke)] text-[var(--fl-text)] overflow-hidden">
        {cardInner}
      </div>
    );
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={handleClose}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[2px] p-4"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 8 }}
          transition={{ type: "spring", stiffness: 440, damping: 32 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-md rounded-2xl border border-[var(--fl-stroke)] bg-[var(--fl-modal)] fl-acrylic fl-glass-shell text-[var(--fl-text)] shadow-2xl overflow-hidden"
        >
          {cardInner}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
```

### `src/components/InfoHint.tsx`

```tsx
import React from "react";
import { AlertCircle } from "lucide-react";

interface InfoHintProps {
  text: string;
  align?: "start" | "end" | "center";
  side?: "top" | "bottom";
}

export const InfoHint: React.FC<InfoHintProps> = ({
  text,
  align = "center",
  side = "top",
}) => {
  const alignClass =
    align === "start"
      ? "start-0"
      : align === "end"
      ? "end-0"
      : "start-1/2 -translate-x-1/2 rtl:translate-x-1/2";

  const sideClass =
    side === "bottom" ? "top-full mt-2" : "bottom-full mb-2";

  return (
    <span
      className="relative inline-flex items-center group align-middle"
      onClick={(e) => e.stopPropagation()}
    >
      <span
        role="note"
        tabIndex={0}
        aria-label={text}
        className="inline-flex items-center justify-center w-4 h-4 rounded-full text-[var(--fl-sub)] hover:text-[var(--fl-accent)] focus:text-[var(--fl-accent)] transition-colors cursor-help outline-none"
      >
        <AlertCircle className="w-3.5 h-3.5" />
      </span>

      <span
        role="tooltip"
        className={`pointer-events-none opacity-0 scale-95 group-hover:opacity-100 group-hover:scale-100 group-focus-within:opacity-100 group-focus-within:scale-100 transition-all duration-150 absolute ${sideClass} ${alignClass} z-50 w-60 max-w-[75vw] px-3 py-2 rounded-xl border border-[var(--fl-stroke)] bg-[var(--fl-bg)] text-[var(--fl-text)] text-[11px] font-normal leading-relaxed shadow-xl text-start whitespace-normal`}
      >
        {text}
      </span>
    </span>
  );
};
```

### `src/components/InstallerApp.tsx`

```tsx
import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  FolderOpen,
  HardDriveDownload,
  Languages,
  Minus,
  Moon,
  RefreshCw,
  Rocket,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  X,
} from "lucide-react";
import { BrandMark } from "./fluent/BrandMark";
import { APP_VERSION } from "../utils/updater";

type InstallerMode = "install" | "update" | "uninstall";
type InstallerStage = "ready" | "running" | "complete" | "error";

interface InstallerInspectInfo {
  mode: InstallerMode;
  newVersion: string;
  existingVersion?: string | null;
  installDir: string;
  runningPidCount: number;
  hasPayload: boolean;
}

interface InstallerProgressEvent {
  pct: number;
  step: string;
  detail?: string;
}

const isTauriEnv = () =>
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

const COPY = {
  ar: {
    brandTitle: "مُثبّت FluxGet الذكي",
    installBadge: "تثبيت جديد",
    updateBadge: "تحديث متاح",
    uninstallBadge: "إزالة البرنامج",
    installTitle: "تثبيت FluxGet على جهازك",
    updateTitle: "تحديث FluxGet مع الحفاظ على بياناتك",
    uninstallTitle: "إلغاء تثبيت FluxGet",
    installSubtitle:
      "مدير التنزيلات فائق السرعة مع دمج الواجهات، محرك yt-dlp و FFmpeg و aria2c.",
    updateSubtitle:
      "تم اكتشاف نسخة مثبتة مسبقاً. سيتم تحديث ملفات البرنامج مع الاحتفاظ بسجل التحميلات والإعدادات.",
    uninstallSubtitle:
      "سيتم حذف ملفات البرنامج والاختصارات من جهازك. ملفاتك المحمّلة ستبقى محفوظة بأمان.",
    versionLabel: "الإصدار",
    installedLabel: "المثبت حالياً",
    targetLabel: "الإصدار الجديد",
    installDirLabel: "مجلد التثبيت",
    browse: "استعراض",
    desktopShortcut: "إنشاء اختصار على سطح المكتب",
    startMenuShortcut: "إضافة إلى قائمة ابدأ",
    launchAfter: "تشغيل FluxGet بعد اكتمال التثبيت",
    preserveNote:
      "ملاحظة: سجل التنزيلات والإعدادات الحالية محفوظة تلقائياً ولن تتأثر.",
    runningNotice:
      "سيتم إغلاق النسخة المفتوحة من FluxGet تلقائياً قبل المتابعة.",
    removeUserData: "حذف الإعدادات وسجل التنزيلات أيضاً (ملفاتك المحمّلة لن تُحذف)",
    startInstall: "بدء التثبيت",
    startUpdate: "تحديث الآن",
    startUninstall: "تأكيد الإزالة",
    cancel: "إلغاء",
    installingTitle: "جاري تثبيت FluxGet...",
    updatingTitle: "جاري تحديث FluxGet...",
    uninstallingTitle: "جاري إزالة FluxGet...",
    completeInstallTitle: "تم التثبيت بنجاح!",
    completeUpdateTitle: "تم التحديث بنجاح!",
    completeUninstallTitle: "تمت إزالة البرنامج بنجاح",
    completeInstallSub:
      "أصبح FluxGet جاهزاً للاستخدام. يمكنك تفعيل إضافة المتصفح من الإعدادات للربط المباشر.",
    completeUpdateSub:
      "تم التحديث إلى أحدث إصدار بنجاح مع الحفاظ على جميع تنزيلاتك وإعداداتك.",
    completeUninstallSub: "تمت إزالة FluxGet واختصاراته من النظام بنجاح.",
    launchBtn: "تشغيل FluxGet",
    closeBtn: "إغلاق",
    retryBtn: "إعادة المحاولة",
    errorTitle: "تعذر إكمال العملية",
    previewTag: "معاينة الواجهة",
    steps: {
      stopping: "إيقاف النسخة قيد التشغيل...",
      extracting: "استخراج ملفات البرنامج والمحركات...",
      uninstaller: "إعداد أداة التحديث والإزالة...",
      shortcuts: "إنشاء اختصارات سطح المكتب وقائمة ابدأ...",
      registry: "تسجيل البرنامج في النظام...",
      cleaning: "تنظيف الملفات والاختصارات...",
      done: "اكتمل!",
    } as Record<string, string>,
  },
  en: {
    brandTitle: "FluxGet Smart Installer",
    installBadge: "Fresh Install",
    updateBadge: "Update Detected",
    uninstallBadge: "Uninstall",
    installTitle: "Install FluxGet on your PC",
    updateTitle: "Update FluxGet & Keep Your Data",
    uninstallTitle: "Uninstall FluxGet",
    installSubtitle:
      "High-speed multi-segment download manager with Multi-WAN, yt-dlp, FFmpeg & aria2c.",
    updateSubtitle:
      "An existing installation was found. Program binaries will update while preserving your history and settings.",
    uninstallSubtitle:
      "FluxGet binaries and shortcuts will be removed. Your downloaded files remain untouched.",
    versionLabel: "Version",
    installedLabel: "Installed",
    targetLabel: "New version",
    installDirLabel: "Install Location",
    browse: "Browse",
    desktopShortcut: "Create Desktop shortcut",
    startMenuShortcut: "Add Start Menu shortcut",
    launchAfter: "Launch FluxGet when finished",
    preserveNote:
      "Your existing download queue, history, and preferences are preserved safely.",
    runningNotice:
      "Any running FluxGet process will close automatically before files are updated.",
    removeUserData:
      "Also remove app settings and history database (your downloads stay safe)",
    startInstall: "Install FluxGet",
    startUpdate: "Update Now",
    startUninstall: "Uninstall FluxGet",
    cancel: "Cancel",
    installingTitle: "Installing FluxGet...",
    updatingTitle: "Updating FluxGet...",
    uninstallingTitle: "Uninstalling FluxGet...",
    completeInstallTitle: "Installation Complete!",
    completeUpdateTitle: "Updated Successfully!",
    completeUninstallTitle: "FluxGet Removed",
    completeInstallSub:
      "FluxGet is ready. Open Browsers inside the app anytime to connect the extension.",
    completeUpdateSub:
      "FluxGet is now up to date with all your previous tasks and preferences intact.",
    completeUninstallSub:
      "FluxGet and its system shortcuts have been cleanly removed.",
    launchBtn: "Launch FluxGet",
    closeBtn: "Close",
    retryBtn: "Try Again",
    errorTitle: "Operation Failed",
    previewTag: "UI Preview",
    steps: {
      stopping: "Closing running FluxGet instance...",
      extracting: "Extracting FluxGet & media engines...",
      uninstaller: "Preparing updater & uninstaller...",
      shortcuts: "Creating Desktop & Start Menu shortcuts...",
      registry: "Registering with Windows Apps & Features...",
      cleaning: "Removing program files & shortcuts...",
      done: "Done!",
    } as Record<string, string>,
  },
};

export const InstallerApp: React.FC = () => {
  const queryParams =
    typeof window !== "undefined"
      ? new URLSearchParams(window.location.search)
      : new URLSearchParams();
  const initialLang: "ar" | "en" =
    queryParams.get("lang") === "en" ||
    (typeof navigator !== "undefined" && !navigator.language?.startsWith("ar"))
      ? "en"
      : "ar";

  const [lang, setLang] = useState<"ar" | "en">(initialLang);
  const [dark, setDark] = useState<boolean>(true);
  const [inspect, setInspect] = useState<InstallerInspectInfo>({
    mode:
      queryParams.get("mode") === "update"
        ? "update"
        : queryParams.get("mode") === "uninstall"
        ? "uninstall"
        : "install",
    newVersion: APP_VERSION,
    existingVersion: queryParams.get("mode") === "update" ? "1.9.4" : null,
    installDir: "C:\\Users\\User\\AppData\\Local\\FluxGet",
    runningPidCount: 0,
    hasPayload: true,
  });

  const [stage, setStage] = useState<InstallerStage>("ready");
  const [desktopShortcut, setDesktopShortcut] = useState(true);
  const [startMenuShortcut, setStartMenuShortcut] = useState(true);
  const [launchAfter, setLaunchAfter] = useState(true);
  const [removeUserData, setRemoveUserData] = useState(false);

  const [pct, setPct] = useState(0);
  const [stepKey, setStepKey] = useState("stopping");
  const [detailText, setDetailText] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const t = COPY[lang];
  const tauri = isTauriEnv();

  // Sync glassmorphic theme + RTL/LTR
  useEffect(() => {
    const root = document.documentElement;
    if (dark) {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    root.lang = lang;
    root.dir = lang === "ar" ? "rtl" : "ltr";

    if (tauri) {
      document.body.classList.add("tauri-glass");
      import("@tauri-apps/api/core")
        .then(({ invoke }) => invoke("installer_set_theme", { dark }))
        .catch(() => {});
    }
  }, [dark, lang, tauri]);

  // Inspect existing installation on boot
  useEffect(() => {
    if (!tauri) return;
    let active = true;
    import("@tauri-apps/api/core")
      .then(({ invoke }) => invoke<InstallerInspectInfo>("installer_inspect"))
      .then((info) => {
        if (active && info) {
          setInspect(info);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [tauri]);

  const handleMinimize = async () => {
    if (!tauri) return;
    try {
      const { getCurrentWindow } = await import("@tauri-apps/api/window");
      await getCurrentWindow().minimize();
    } catch {
      // ignore
    }
  };

  const handleClose = async () => {
    if (!tauri) {
      setStage("ready");
      return;
    }
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      await invoke("installer_quit");
    } catch {
      // ignore
    }
  };

  const handleBrowse = async () => {
    if (!tauri || stage !== "ready") return;
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      const chosen = await invoke<string | null>("installer_select_dir");
      if (chosen && chosen.trim()) {
        const trimmed = chosen.replace(/[\\/]+$/, "");
        const normalized = /fluxget$/i.test(trimmed)
          ? trimmed
          : `${trimmed}\\FluxGet`;
        setInspect((prev) => ({ ...prev, installDir: normalized }));
      }
    } catch {
      // ignore
    }
  };

  const runSimulatedProgress = async (mode: InstallerMode) => {
    const sequence: Array<[number, string, string]> =
      mode === "uninstall"
        ? [
            [18, "stopping", "FluxGet.exe"],
            [56, "cleaning", inspect.installDir],
            [88, "registry", "HKCU\\...\\Uninstall\\FluxGet"],
            [100, "done", ""],
          ]
        : [
            [12, "stopping", "FluxGet.exe"],
            [36, "extracting", "FluxGet.exe"],
            [64, "extracting", "resources/bin/yt-dlp.exe & ffmpeg.exe"],
            [82, "uninstaller", "FluxGet-Uninstaller.exe"],
            [92, "shortcuts", "FluxGet.lnk"],
            [98, "registry", "FluxGet v" + inspect.newVersion],
            [100, "done", ""],
          ];

    for (const [p, s, d] of sequence) {
      setPct(p);
      setStepKey(s);
      setDetailText(d);
      await new Promise((r) => setTimeout(r, 320));
    }
    setStage("complete");
  };

  const handleStartAction = async () => {
    setErrorMsg("");
    setPct(4);
    setStepKey(inspect.mode === "uninstall" ? "cleaning" : "stopping");
    setDetailText("");
    setStage("running");

    if (!tauri) {
      await runSimulatedProgress(inspect.mode);
      return;
    }

    let unlisten: (() => void) | undefined;
    try {
      const [{ invoke }, { listen }] = await Promise.all([
        import("@tauri-apps/api/core"),
        import("@tauri-apps/api/event"),
      ]);

      unlisten = await listen<InstallerProgressEvent>("installer:progress", (ev) => {
        if (!ev.payload) return;
        setPct(Math.max(0, Math.min(100, ev.payload.pct)));
        setStepKey(ev.payload.step);
        setDetailText(ev.payload.detail || "");
      });

      if (inspect.mode === "uninstall") {
        await invoke("installer_uninstall", {
          installDir: inspect.installDir,
          removeUserData,
        });
      } else {
        await invoke("installer_run", {
          installDir: inspect.installDir,
          createDesktopShortcut: desktopShortcut,
          createStartMenuShortcut: startMenuShortcut,
        });
      }

      setPct(100);
      setStepKey("done");
      setStage("complete");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
      setStage("error");
    } finally {
      unlisten?.();
    }
  };

  const handleLaunchAndClose = async () => {
    if (!tauri) {
      setStage("ready");
      return;
    }
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      await invoke("installer_launch_app", { installDir: inspect.installDir });
      await invoke("installer_quit");
    } catch {
      // ignore
    }
  };

  const isUpdate = inspect.mode === "update";
  const isUninstall = inspect.mode === "uninstall";

  const badgeText = isUninstall
    ? t.uninstallBadge
    : isUpdate
    ? t.updateBadge
    : t.installBadge;

  const badgeTone = isUninstall
    ? "bg-rose-500/15 text-rose-500 border-rose-500/25"
    : isUpdate
    ? "bg-emerald-500/15 text-emerald-500 border-emerald-500/25"
    : "bg-[var(--fl-accent-soft)] text-[var(--fl-accent)] border-[var(--fl-accent)]/25";

  const stepLabel = t.steps[stepKey] || stepKey;

  return (
    <div className="fl-root mx-root h-screen w-screen flex flex-col select-none overflow-hidden rounded-[14px] border border-[var(--fl-stroke)] fl-acrylic fl-glass-shell mx-main-surface">
      {/* Frameless Glass Header */}
      <header
        data-tauri-drag-region
        className="h-11 px-4 flex items-center justify-between border-b border-[var(--fl-stroke)] shrink-0"
      >
        <div data-tauri-drag-region className="flex items-center gap-2.5">
          <BrandMark size={22} />
          <span className="text-[12.5px] font-bold tracking-tight text-[var(--fl-text)]">
            {t.brandTitle}
          </span>
          <span
            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${badgeTone}`}
          >
            {badgeText}
          </span>
          {!tauri && (
            <button
              type="button"
              onClick={() =>
                setInspect((prev) => ({
                  ...prev,
                  mode:
                    prev.mode === "install"
                      ? "update"
                      : prev.mode === "update"
                      ? "uninstall"
                      : "install",
                  existingVersion: prev.mode === "install" ? "1.9.4" : null,
                }))
              }
              title="Switch preview mode"
              className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-[var(--fl-card)] border border-[var(--fl-stroke)] text-[var(--fl-sub)] hover:text-[var(--fl-text)] cursor-pointer"
            >
              {t.previewTag}: {inspect.mode}
            </button>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setLang((l) => (l === "ar" ? "en" : "ar"))}
            title={lang === "ar" ? "English" : "العربية"}
            className="h-7 px-2 rounded-md text-[11px] font-semibold text-[var(--fl-sub)] hover:text-[var(--fl-text)] hover:bg-[var(--fl-card-hover)] flex items-center gap-1 cursor-pointer transition-colors"
          >
            <Languages className="w-3.5 h-3.5" />
            <span>{lang === "ar" ? "EN" : "AR"}</span>
          </button>
          <button
            type="button"
            onClick={() => setDark((d) => !d)}
            title="Theme"
            className="w-7 h-7 rounded-md text-[var(--fl-sub)] hover:text-[var(--fl-text)] hover:bg-[var(--fl-card-hover)] flex items-center justify-center cursor-pointer transition-colors"
          >
            {dark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={handleMinimize}
            title="Minimize"
            className="w-7 h-7 rounded-md text-[var(--fl-sub)] hover:text-[var(--fl-text)] hover:bg-[var(--fl-card-hover)] flex items-center justify-center cursor-pointer transition-colors"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleClose}
            title="Close"
            className="w-7 h-7 rounded-md text-[var(--fl-sub)] hover:text-white hover:bg-rose-500 flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Main Content Body */}
      <main className="flex-1 px-6 py-5 flex flex-col justify-between overflow-y-auto">
        {stage === "ready" && (
          <>
            <div className="space-y-4">
              {/* Hero Banner */}
              <div className="flex items-start gap-4 p-4 rounded-xl bg-[var(--fl-card)] border border-[var(--fl-stroke)]">
                <div className="w-12 h-12 rounded-xl bg-[var(--fl-accent-soft)] flex items-center justify-center shrink-0">
                  {isUninstall ? (
                    <Trash2 className="w-6 h-6 text-rose-500" />
                  ) : isUpdate ? (
                    <RefreshCw className="w-6 h-6 text-emerald-500" />
                  ) : (
                    <BrandMark size={38} />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <h1 className="text-[16px] font-bold text-[var(--fl-text)] leading-snug">
                    {isUninstall
                      ? t.uninstallTitle
                      : isUpdate
                      ? t.updateTitle
                      : t.installTitle}
                  </h1>
                  <p className="text-[12px] text-[var(--fl-sub)] mt-1 leading-relaxed">
                    {isUninstall
                      ? t.uninstallSubtitle
                      : isUpdate
                      ? t.updateSubtitle
                      : t.installSubtitle}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 mt-2.5 text-[11px] font-mono-tabular">
                    {isUpdate && inspect.existingVersion ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-emerald-500/12 text-emerald-500 font-semibold">
                        <span>
                          {t.installedLabel}: v{inspect.existingVersion}
                        </span>
                        <span>→</span>
                        <span>
                          {t.targetLabel}: v{inspect.newVersion}
                        </span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-[var(--fl-accent-soft)] text-[var(--fl-accent)] font-semibold">
                        <Sparkles className="w-3 h-3" />
                        <span>
                          {t.versionLabel} v{inspect.newVersion}
                        </span>
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Options */}
              {!isUninstall ? (
                <div className="space-y-3">
                  <div>
                    <label className="block text-[11.5px] font-semibold text-[var(--fl-sub)] mb-1.5">
                      {t.installDirLabel}
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={inspect.installDir}
                        onChange={(e) =>
                          setInspect((prev) => ({ ...prev, installDir: e.target.value }))
                        }
                        dir="ltr"
                        className="flex-1 h-9 px-3 rounded-lg bg-[var(--fl-input)] border border-[var(--fl-stroke)] text-[12px] font-mono-tabular text-[var(--fl-text)] focus:outline-none focus:border-[var(--fl-accent)]"
                      />
                      <button
                        type="button"
                        onClick={handleBrowse}
                        className="h-9 px-3 rounded-lg bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] border border-[var(--fl-stroke)] text-[12px] font-semibold text-[var(--fl-text)] inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
                      >
                        <FolderOpen className="w-3.5 h-3.5 text-[var(--fl-accent)]" />
                        <span>{t.browse}</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2 pt-1">
                    <label className="flex items-center gap-2.5 text-[12px] text-[var(--fl-text)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={desktopShortcut}
                        onChange={(e) => setDesktopShortcut(e.target.checked)}
                        className="w-4 h-4 accent-[#5b5bd6] rounded cursor-pointer"
                      />
                      <span>{t.desktopShortcut}</span>
                    </label>
                    <label className="flex items-center gap-2.5 text-[12px] text-[var(--fl-text)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={startMenuShortcut}
                        onChange={(e) => setStartMenuShortcut(e.target.checked)}
                        className="w-4 h-4 accent-[#5b5bd6] rounded cursor-pointer"
                      />
                      <span>{t.startMenuShortcut}</span>
                    </label>
                  </div>

                  {(isUpdate || inspect.runningPidCount > 0) && (
                    <div className="flex items-start gap-2.5 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-[11.5px] text-emerald-600 dark:text-emerald-300">
                      <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
                      <div className="space-y-0.5">
                        {isUpdate && <p>{t.preserveNote}</p>}
                        {inspect.runningPidCount > 0 && <p>{t.runningNotice}</p>}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="p-3 rounded-lg bg-[var(--fl-card)] border border-[var(--fl-stroke)] text-[12px] font-mono-tabular text-[var(--fl-sub)]" dir="ltr">
                    {inspect.installDir}
                  </div>
                  <label className="flex items-center gap-2.5 text-[12px] text-[var(--fl-text)] cursor-pointer p-3 rounded-lg bg-[var(--fl-card)] border border-[var(--fl-stroke)]">
                    <input
                      type="checkbox"
                      checked={removeUserData}
                      onChange={(e) => setRemoveUserData(e.target.checked)}
                      className="w-4 h-4 accent-rose-500 rounded cursor-pointer"
                    />
                    <span>{t.removeUserData}</span>
                  </label>
                </div>
              )}
            </div>

            {/* Footer Action Buttons */}
            <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-[var(--fl-stroke)]">
              <button
                type="button"
                onClick={handleClose}
                className="h-9 px-4 rounded-lg bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] border border-[var(--fl-stroke)] text-[12.5px] font-semibold text-[var(--fl-text)] cursor-pointer transition-colors"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={handleStartAction}
                className={`h-9 px-5 rounded-lg text-[12.5px] font-semibold text-white inline-flex items-center gap-2 cursor-pointer shadow-sm transition-colors ${
                  isUninstall
                    ? "bg-rose-500 hover:bg-rose-600"
                    : "bg-[var(--fl-accent)] hover:bg-[var(--fl-accent-hover)]"
                }`}
              >
                {isUninstall ? (
                  <Trash2 className="w-4 h-4" />
                ) : isUpdate ? (
                  <RefreshCw className="w-4 h-4" />
                ) : (
                  <HardDriveDownload className="w-4 h-4" />
                )}
                <span>
                  {isUninstall
                    ? t.startUninstall
                    : isUpdate
                    ? t.startUpdate
                    : t.startInstall}
                </span>
              </button>
            </div>
          </>
        )}

        {stage === "running" && (
          <div className="flex-1 flex flex-col justify-center space-y-6 py-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-[var(--fl-accent-soft)] flex items-center justify-center shrink-0">
                <BrandMark size={36} />
              </div>
              <div>
                <h2 className="text-[16px] font-bold text-[var(--fl-text)]">
                  {isUninstall
                    ? t.uninstallingTitle
                    : isUpdate
                    ? t.updatingTitle
                    : t.installingTitle}
                </h2>
                <p className="text-[12px] text-[var(--fl-sub)] mt-0.5">
                  {stepLabel}
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-[12px] font-mono-tabular">
                <span className="text-[var(--fl-sub)] truncate max-w-[380px]" dir="ltr">
                  {detailText || inspect.installDir}
                </span>
                <span className="font-bold text-[var(--fl-accent)]">
                  {Math.round(pct)}%
                </span>
              </div>

              <div className="h-3 w-full rounded-full bg-[var(--fl-card)] border border-[var(--fl-stroke)] overflow-hidden relative">
                <div
                  className={`h-full rounded-full transition-all duration-300 relative overflow-hidden ${
                    isUninstall ? "bg-rose-500" : "bg-[var(--fl-accent)]"
                  }`}
                  style={{ width: `${Math.max(4, pct)}%` }}
                >
                  <div className="absolute inset-0 w-1/2 bg-gradient-to-r from-transparent via-white/35 to-transparent mx-shimmer" />
                </div>
              </div>
            </div>
          </div>
        )}

        {stage === "complete" && (
          <>
            <div className="flex-1 flex flex-col items-center justify-center text-center space-y-3 py-4">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-emerald-500">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h2 className="text-[17px] font-bold text-[var(--fl-text)]">
                {isUninstall
                  ? t.completeUninstallTitle
                  : isUpdate
                  ? t.completeUpdateTitle
                  : t.completeInstallTitle}
              </h2>
              <p className="text-[12.5px] text-[var(--fl-sub)] max-w-[420px] leading-relaxed">
                {isUninstall
                  ? t.completeUninstallSub
                  : isUpdate
                  ? t.completeUpdateSub
                  : t.completeInstallSub}
              </p>

              {!isUninstall && (
                <label className="inline-flex items-center gap-2 text-[12px] text-[var(--fl-text)] pt-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={launchAfter}
                    onChange={(e) => setLaunchAfter(e.target.checked)}
                    className="w-4 h-4 accent-[#5b5bd6] rounded cursor-pointer"
                  />
                  <span>{t.launchAfter}</span>
                </label>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-[var(--fl-stroke)]">
              {!isUninstall && launchAfter ? (
                <button
                  type="button"
                  onClick={handleLaunchAndClose}
                  className="h-9 px-5 rounded-lg bg-[var(--fl-accent)] hover:bg-[var(--fl-accent-hover)] text-[12.5px] font-semibold text-white inline-flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <Rocket className="w-4 h-4" />
                  <span>{t.launchBtn}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleClose}
                  className="h-9 px-5 rounded-lg bg-[var(--fl-accent)] hover:bg-[var(--fl-accent-hover)] text-[12.5px] font-semibold text-white cursor-pointer transition-colors"
                >
                  {t.closeBtn}
                </button>
              )}
            </div>
          </>
        )}

        {stage === "error" && (
          <>
            <div className="flex-1 flex flex-col justify-center space-y-3 py-4">
              <div className="p-4 rounded-xl bg-rose-500/12 border border-rose-500/25 space-y-1.5">
                <h2 className="text-[15px] font-bold text-rose-500">
                  {t.errorTitle}
                </h2>
                <p
                  className="text-[12px] font-mono-tabular text-[var(--fl-text)] break-words"
                  dir="ltr"
                >
                  {errorMsg || "Unknown error"}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-[var(--fl-stroke)]">
              <button
                type="button"
                onClick={handleClose}
                className="h-9 px-4 rounded-lg bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] border border-[var(--fl-stroke)] text-[12.5px] font-semibold text-[var(--fl-text)] cursor-pointer"
              >
                {t.closeBtn}
              </button>
              <button
                type="button"
                onClick={() => setStage("ready")}
                className="h-9 px-5 rounded-lg bg-[var(--fl-accent)] hover:bg-[var(--fl-accent-hover)] text-[12.5px] font-semibold text-white cursor-pointer"
              >
                {t.retryBtn}
              </button>
            </div>
          </>
        )}
      </main>
    </div>
  );
};
```

### `src/components/NetworksModal.tsx`

```tsx
import React, { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Cable,
  CheckCircle2,
  CheckSquare,
  Globe,
  Loader2,
  Network,
  PowerOff,
  RefreshCw,
  ShieldAlert,
  Square,
  Usb,
  Wifi,
  Wrench,
  X,
} from "lucide-react";
import { fetchNetworkInterfaces, parseEnabledInterfaceIps } from "../engine/downloadEngine";
import { AppSettings, Locale, NetworkInterfaceInfo, NetworkInterfaceType } from "../types/app";
import { InfoHint } from "./InfoHint";

interface NetworksModalProps {
  locale: Locale;
  isOpen: boolean;
  settings: AppSettings;
  onClose: () => void;
  onApplySettings: (updated: AppSettings) => void;
}

const COPY = {
  ar: {
    title: "دمج الشبكات (Multi-WAN)",
    titleTip:
      "تقسيم أجزاء التنزيل على عدة شبكات متصلة في نفس الوقت. تتحقق المضاعفة الفعلية للسرعة عند ربط مصادر إنترنت مستقلة (مثل Wi-Fi + USB Tethering) مع الخوادم الداعمة للاستئناف.",
    enableLabel: "تفعيل الدمج متعدد الشبكات",
    enableTip: "يوزع خيوط التنزيل على الشبكات المحددة أدناه بنظام تقسيم الأجزاء الذكي.",
    refresh: "تحديث",
    selectAll: "تحديد الكل",
    clearAll: "إلغاء الكل",
    available: "الشبكات المتصلة",
    selectedCount: "مختارة",
    empty: "لا توجد واجهات شبكة خارجية نشطة حالياً.",
    noSelectionWarn: "اختر شبكة واحدة على الأقل أو أوقف الدمج.",
    cancel: "إلغاء",
    save: "حفظ",
    types: {
      wifi: "Wi-Fi",
      usb: "USB Tethering",
      ethernet: "Ethernet",
      other: "شبكة",
    },
  },
  en: {
    title: "Multi-Network Bonding",
    titleTip:
      "Splits download segments across multiple active networks simultaneously. True speed aggregation requires independent internet gateways (e.g. Wi-Fi + USB Tethering) and HTTP Range support.",
    enableLabel: "Enable Multi-Network Bonding",
    enableTip: "Distributes download workers across selected adapters via socket binding & work-stealing.",
    refresh: "Refresh",
    selectAll: "Select all",
    clearAll: "Clear",
    available: "Network Interfaces",
    selectedCount: "selected",
    empty: "No active external network interfaces detected.",
    noSelectionWarn: "Select at least one interface or disable bonding.",
    cancel: "Cancel",
    save: "Save",
    types: {
      wifi: "Wi-Fi",
      usb: "USB Tethering",
      ethernet: "Ethernet",
      other: "Adapter",
    },
  },
} as const;

function AdapterIcon({ type }: { type: NetworkInterfaceType }) {
  if (type === "wifi") return <Wifi className="w-4 h-4 text-sky-500" />;
  if (type === "usb") return <Usb className="w-4 h-4 text-emerald-500" />;
  if (type === "ethernet") return <Cable className="w-4 h-4 text-[var(--fl-accent)]" />;
  return <Globe className="w-4 h-4 text-[var(--fl-sub)]" />;
}

export const NetworksModal: React.FC<NetworksModalProps> = ({
  locale,
  isOpen,
  settings,
  onClose,
  onApplySettings,
}) => {
  const t = COPY[locale];
  const [interfaces, setInterfaces] = useState<NetworkInterfaceInfo[]>([]);
  const [loading, setLoading] = useState(false);
  const [multiWanEnabled, setMultiWanEnabled] = useState(Boolean(settings.multiWanEnabled));
  const [selectedIps, setSelectedIps] = useState<string[]>(() => parseEnabledInterfaceIps(settings));
  const [dualNetStatus, setDualNetStatus] = useState<{
    supported: boolean;
    isFixed: boolean;
  } | null>(null);
  const [fixingDualNet, setFixingDualNet] = useState(false);
  const [dualNetError, setDualNetError] = useState("");
  const wasOpenRef = useRef(false);

  const loadInterfaces = useCallback(async () => {
    setLoading(true);
    const list = await fetchNetworkInterfaces();
    setInterfaces(list);
    setLoading(false);
  }, []);

  const checkDualNetStatus = useCallback(async () => {
    if (!window.electronRealm?.checkSimultaneousConnections) {
      setDualNetStatus(null);
      return;
    }
    try {
      const res = await window.electronRealm.checkSimultaneousConnections();
      setDualNetStatus({
        supported: Boolean(res?.supported),
        isFixed: Boolean(res?.isFixed),
      });
    } catch {
      setDualNetStatus(null);
    }
  }, []);

  const handleFixDualNet = async () => {
    if (!window.electronRealm?.fixSimultaneousConnections) return;
    setFixingDualNet(true);
    setDualNetError("");
    try {
      const res = await window.electronRealm.fixSimultaneousConnections();
      if (res?.isFixed) {
        setDualNetStatus({ supported: true, isFixed: true });
        await loadInterfaces();
      } else {
        setDualNetError(
          res?.error ||
            (locale === "ar"
              ? "تعذر تطبيق الإعداد — تأكد من الموافقة على صلاحية المسؤول (UAC)"
              : "Could not apply policy — please approve the UAC administrator prompt")
        );
      }
    } catch (err) {
      setDualNetError(err instanceof Error ? err.message : String(err));
    } finally {
      setFixingDualNet(false);
    }
  };

  const handleDisableDualNet = async () => {
    if (!window.electronRealm?.disableSimultaneousConnections) return;
    setFixingDualNet(true);
    setDualNetError("");
    try {
      const res = await window.electronRealm.disableSimultaneousConnections();
      if (!res?.isFixed) {
        setDualNetStatus({ supported: true, isFixed: false });
        await loadInterfaces();
      } else {
        setDualNetError(
          res?.error ||
            (locale === "ar"
              ? "تعذر إلغاء الإعداد — تأكد من الموافقة على صلاحية المسؤول (UAC)"
              : "Could not disable policy — please approve the UAC administrator prompt")
        );
      }
    } catch (err) {
      setDualNetError(err instanceof Error ? err.message : String(err));
    } finally {
      setFixingDualNet(false);
    }
  };

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      setMultiWanEnabled(Boolean(settings.multiWanEnabled));
      setSelectedIps(parseEnabledInterfaceIps(settings));
      setDualNetError("");
      void loadInterfaces();
      void checkDualNetStatus();
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, settings, loadInterfaces, checkDualNetStatus]);

  const toggleIp = (ip: string) => {
    setSelectedIps((prev) =>
      prev.includes(ip) ? prev.filter((item) => item !== ip) : [...prev, ip]
    );
  };

  const selectAll = () => {
    const ipv4s = interfaces.filter((i) => i.family === "IPv4").map((i) => i.address);
    const all = ipv4s.length > 0 ? ipv4s : interfaces.map((i) => i.address);
    setSelectedIps(Array.from(new Set(all)));
  };

  const clearAll = () => {
    setSelectedIps([]);
  };

  const handleSave = () => {
    onApplySettings({
      ...settings,
      multiWanEnabled,
      enabledInterfaceIpsJson: JSON.stringify(selectedIps),
    });
    onClose();
  };

  const activeSelectedCount = interfaces.filter((i) => selectedIps.includes(i.address)).length;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: "spring", stiffness: 440, damping: 34 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-2xl border border-[var(--fl-stroke)] bg-[var(--fl-modal)] fl-acrylic fl-glass-shell text-[var(--fl-text)] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--fl-stroke)] bg-[var(--fl-card)]">
              <div className="flex items-center gap-2 min-w-0">
                <Network className="w-4 h-4 text-[var(--fl-accent)] shrink-0" />
                <h2 className="text-sm font-semibold truncate">{t.title}</h2>
                <InfoHint text={t.titleTip} side="bottom" align="start" />
              </div>
              <button
                type="button"
                onClick={onClose}
                className="fl-focus p-1.5 rounded-lg text-[var(--fl-sub)] hover:text-[var(--fl-text)] hover:bg-[var(--fl-stroke)] cursor-pointer transition shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto">
              {/* Master Enable Toggle */}
              <label className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border border-[var(--fl-stroke)] bg-[var(--fl-card)] cursor-pointer">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--fl-text)]">
                  <span>{t.enableLabel}</span>
                  <InfoHint text={t.enableTip} side="bottom" align="start" />
                </span>
                <input
                  type="checkbox"
                  checked={multiWanEnabled}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setMultiWanEnabled(checked);
                    if (checked && selectedIps.length === 0 && interfaces.length > 0) {
                      selectAll();
                    }
                  }}
                  className="w-4 h-4 rounded accent-[var(--fl-accent)] shrink-0 cursor-pointer"
                />
              </label>

              {/* Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-medium text-[var(--fl-text)]">
                  <span>{t.available}</span>
                  <span className="px-2 py-0.5 rounded-md bg-[var(--fl-card)] border border-[var(--fl-stroke)] text-[11px] tabular-nums text-[var(--fl-sub)]">
                    {activeSelectedCount}/{interfaces.length} {t.selectedCount}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={selectAll}
                    disabled={interfaces.length === 0}
                    className="fl-focus inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] text-[var(--fl-text)] disabled:opacity-40 cursor-pointer transition"
                  >
                    <CheckSquare className="w-3.5 h-3.5 text-[var(--fl-accent)]" />
                    <span>{t.selectAll}</span>
                  </button>
                  <button
                    type="button"
                    onClick={clearAll}
                    disabled={selectedIps.length === 0}
                    className="fl-focus inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] text-[var(--fl-text)] disabled:opacity-40 cursor-pointer transition"
                  >
                    <Square className="w-3.5 h-3.5 text-[var(--fl-sub)]" />
                    <span>{t.clearAll}</span>
                  </button>
                  <button
                    type="button"
                    onClick={loadInterfaces}
                    disabled={loading}
                    className="fl-focus inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] text-[var(--fl-text)] disabled:opacity-50 cursor-pointer transition"
                  >
                    {loading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--fl-accent)]" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5 text-[var(--fl-accent)]" />
                    )}
                    <span>{t.refresh}</span>
                  </button>
                </div>
              </div>

              {/* Interfaces List */}
              {loading && interfaces.length === 0 ? (
                <div className="py-10 flex items-center justify-center gap-2 text-xs text-[var(--fl-sub)]">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{locale === "ar" ? "جاري فحص الشبكات..." : "Scanning adapters..."}</span>
                </div>
              ) : interfaces.length === 0 ? (
                <div className="py-8 px-4 rounded-xl border border-dashed border-[var(--fl-stroke)] text-center text-xs text-[var(--fl-sub)]">
                  {t.empty}
                </div>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto pe-0.5">
                  {interfaces.map((iface) => {
                    const checked = selectedIps.includes(iface.address);
                    return (
                      <label
                        key={iface.id}
                        className={`flex items-center gap-3 p-3 rounded-xl border transition-colors cursor-pointer ${
                          checked
                            ? "border-[var(--fl-accent)]/50 bg-[var(--fl-accent-soft)]"
                            : "border-[var(--fl-stroke)] bg-[var(--fl-card)]/70 hover:bg-[var(--fl-card)]"
                        }`}
                      >
                        <div className="w-9 h-9 rounded-lg bg-[var(--fl-bg)] border border-[var(--fl-stroke)] grid place-items-center shrink-0">
                          <AdapterIcon type={iface.type} />
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-semibold text-[var(--fl-text)] truncate" dir="auto">
                              {iface.name}
                            </span>
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-[var(--fl-bg)] border border-[var(--fl-stroke)] text-[var(--fl-sub)]">
                              {t.types[iface.type]}
                            </span>
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-mono-tabular bg-[var(--fl-bg)] border border-[var(--fl-stroke)] text-[var(--fl-sub)]">
                              {iface.family}
                            </span>
                          </div>
                          <div className="mt-1 flex items-center gap-3 text-[11px] font-mono-tabular text-[var(--fl-sub)]" dir="ltr">
                            <span className="text-[var(--fl-text)] font-medium">{iface.address}</span>
                            {iface.mac && iface.mac !== "00:00:00:00:00:00" && (
                              <span className="opacity-75">{iface.mac}</span>
                            )}
                          </div>
                        </div>

                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleIp(iface.address)}
                          className="w-4 h-4 rounded accent-[var(--fl-accent)] shrink-0 cursor-pointer"
                        />
                      </label>
                    );
                  })}
                </div>
              )}

              {multiWanEnabled && activeSelectedCount === 0 && (
                <div className="p-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 text-[11px] text-amber-600 dark:text-amber-300">
                  {t.noSelectionWarn}
                </div>
              )}

              {/* Windows Simultaneous Wi-Fi + Ethernet Helper */}
              {dualNetStatus?.supported && (
                <div className="p-3 rounded-xl border border-[var(--fl-stroke)] bg-[var(--fl-card)]/70 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2 min-w-0">
                      {dualNetStatus.isFixed ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      ) : (
                        <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-xs font-semibold text-[var(--fl-text)]">
                          {locale === "ar"
                            ? "منع ويندوز من فصل الواي فاي عند توصيل الإيثرنت"
                            : "Keep Wi-Fi Connected Alongside Ethernet"}
                        </div>
                        <p className="text-[11px] text-[var(--fl-sub)] leading-relaxed">
                          {dualNetStatus.isFixed
                            ? locale === "ar"
                              ? "تم تفعيل سياسة ويندوز (fMinimizeConnections = 0) للاتصال المتزامن. في أجهزة Lenovo/Dell تأكد أيضاً من إيقاف LAN/WLAN Switching من إعدادات BIOS أو كرت الواي فاي إذا استمر الفصل."
                              : "Windows policy (fMinimizeConnections = 0) is active for simultaneous links. On Lenovo/Dell laptops, also keep BIOS LAN/WLAN Auto Switching disabled if Windows still drops Wi-Fi."
                            : locale === "ar"
                            ? "ويندوز يفصل الواي فاي تلقائياً بعد دقائق من توصيل الكابل. اضغط لتعطيل هذا السلوك وتشغيل الشبكتين معاً."
                            : "Windows automatically disconnects Wi-Fi when Ethernet is plugged in. Click Fix to allow both connections simultaneously."}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={fixingDualNet}
                        onClick={handleFixDualNet}
                        className={`fl-focus inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold rounded-lg shrink-0 cursor-pointer transition disabled:opacity-60 ${
                          dualNetStatus.isFixed
                            ? "border border-[var(--fl-stroke)] bg-[var(--fl-bg)] hover:bg-[var(--fl-card-hover)] text-[var(--fl-text)]"
                            : "bg-[var(--fl-accent)] hover:bg-[var(--fl-accent-hover)] text-white"
                        }`}
                      >
                        {fixingDualNet ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Wrench className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {dualNetStatus.isFixed
                            ? locale === "ar"
                              ? "إعادة التطبيق"
                              : "Re-apply"
                            : locale === "ar"
                            ? "إصلاح الاتصال المتزامن"
                            : "Enable Dual Network"}
                        </span>
                      </button>

                      {dualNetStatus.isFixed && (
                        <button
                          type="button"
                          disabled={fixingDualNet}
                          onClick={handleDisableDualNet}
                          className="fl-focus inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold rounded-lg border border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 shrink-0 cursor-pointer transition disabled:opacity-60"
                        >
                          <PowerOff className="w-3.5 h-3.5" />
                          <span>{locale === "ar" ? "إلغاء التفعيل" : "Disable"}</span>
                        </button>
                      )}
                    </div>
                  </div>
                  {dualNetError && (
                    <p className="text-[11px] text-rose-500">{dualNetError}</p>
                  )}
                </div>
              )}

              {/* Actions */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--fl-stroke)]">
                <button
                  type="button"
                  onClick={onClose}
                  className="fl-focus px-4 py-2 text-xs font-medium rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] text-[var(--fl-text)] cursor-pointer transition"
                >
                  {t.cancel}
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  className="fl-focus px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--fl-accent)] hover:bg-[var(--fl-accent-hover)] text-white cursor-pointer transition"
                >
                  {t.save}
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
```

### `src/components/PropertiesModal.tsx`

```tsx
import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertTriangle, X } from "lucide-react";
import { UI_COPY } from "../i18n/translations";
import { DownloadTask, Locale } from "../types/app";
import { formatBytes } from "../utils/formatters";

interface PropertiesModalProps {
  locale: Locale;
  task: DownloadTask | null;
  onClose: () => void;
  onSaveProperties: (
    taskId: string,
    updates: {
      url: string;
      fileName: string;
      connections: number;
      bandwidthLimitKbps: number;
      referer?: string;
    },
    autoResume: boolean
  ) => void;
}

export const PropertiesModal: React.FC<PropertiesModalProps> = ({
  locale,
  task,
  onClose,
  onSaveProperties,
}) => {
  const t = UI_COPY[locale];
  const [url, setUrl] = useState("");
  const [fileName, setFileName] = useState("");
  const [connections, setConnections] = useState(16);
  const [bandwidth, setBandwidth] = useState(0);
  const [referer, setReferer] = useState("");

  const lastTaskIdRef = React.useRef<string | null>(null);

  useEffect(() => {
    const nextId = task?._id ?? null;
    if (task && lastTaskIdRef.current !== nextId) {
      setUrl(task.url);
      setFileName(task.fileName);
      setConnections(task.connections);
      setBandwidth(task.bandwidthLimitKbps);
      setReferer(task.referer || "");
    }
    lastTaskIdRef.current = nextId;
  }, [task]);

  const handleSubmit = (autoResume: boolean) => {
    if (!task || !url.trim()) return;
    onSaveProperties(
      task._id,
      {
        url: url.trim(),
        fileName: fileName.trim() || task.fileName,
        connections: Math.max(1, Math.min(32, connections)),
        bandwidthLimitKbps: Math.max(0, bandwidth),
        referer: referer.trim() || undefined,
      },
      autoResume
    );
    onClose();
  };

  return (
    <AnimatePresence>
      {task && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: "spring", stiffness: 440, damping: 34 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border border-[var(--fl-stroke)] bg-[var(--fl-modal)] fl-acrylic fl-glass-shell text-[var(--fl-text)] shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--fl-stroke)] bg-[var(--fl-card)]">
              <h2 className="text-sm font-semibold">{t.properties}</h2>
              <button
                type="button"
                onClick={onClose}
                className="fl-focus p-1.5 rounded-lg text-[var(--fl-sub)] hover:text-[var(--fl-text)] hover:bg-[var(--fl-stroke)] cursor-pointer transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {task.status === "error_410" && (
                <div className="p-3 rounded-xl border border-rose-500/30 bg-rose-500/10 text-xs text-rose-500 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-semibold">HTTP 410 Gone</p>
                    <p>{t.expiredLinkHint}</p>
                  </div>
                </div>
              )}

              <div className="text-xs text-[var(--fl-sub)] font-mono-tabular">
                {locale === "ar" ? "المحفوظ حالياً:" : "Saved segments:"}{" "}
                <span className="font-semibold text-[var(--fl-text)]">
                  {formatBytes(task.downloadedBytes)} / {formatBytes(task.totalBytes)}
                </span>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--fl-text)] mb-1">
                  {t.replaceUrl}
                </label>
                <input
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  className="fl-focus w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--fl-text)] mb-1">
                    {locale === "ar" ? "اسم الملف" : "File Name"}
                  </label>
                  <input
                    type="text"
                    value={fileName}
                    onChange={(e) => setFileName(e.target.value)}
                    className="fl-focus w-full px-3 py-2 text-xs rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--fl-text)] mb-1">Referer</label>
                  <input
                    type="text"
                    value={referer}
                    onChange={(e) => setReferer(e.target.value)}
                    className="fl-focus w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--fl-text)] mb-1">
                    {t.maxConnections}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={32}
                    value={connections}
                    onChange={(e) => setConnections(Number(e.target.value))}
                    className="fl-focus w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[var(--fl-text)] mb-1">
                    {t.limitBandwidth}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={bandwidth}
                    onChange={(e) => setBandwidth(Number(e.target.value))}
                    className="fl-focus w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--fl-stroke)]">
                <button
                  type="button"
                  onClick={onClose}
                  className="fl-focus px-4 py-2 text-xs font-medium rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] text-[var(--fl-text)] cursor-pointer transition"
                >
                  {t.cancel}
                </button>
                <button
                  type="button"
                  onClick={() => handleSubmit(false)}
                  className="fl-focus px-4 py-2 text-xs font-semibold rounded-lg border border-[var(--fl-accent)] text-[var(--fl-accent)] hover:bg-[var(--fl-accent-soft)] cursor-pointer transition"
                >
                  {t.ok}
                </button>
                <button
                  type="button"
                  onClick={() => handleSubmit(true)}
                  className="fl-focus px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--fl-accent)] hover:bg-[var(--fl-accent-hover)] text-white cursor-pointer transition"
                >
                  {t.ok} & {t.resume}
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
```

### `src/components/SchedulerView.tsx`

```tsx
import React, { useState } from "react";
import { Clock, Plus, Trash2 } from "lucide-react";
import { Locale, ScheduleJob } from "../types/app";
import { InfoHint } from "./InfoHint";

interface SchedulerViewProps {
  locale: Locale;
  jobs: ScheduleJob[];
  onCreateJob: (job: Omit<ScheduleJob, "_id" | "createdAt">) => void;
  onToggleJob: (job: ScheduleJob) => void;
  onDeleteJob: (id: string) => void;
}

export const SchedulerView: React.FC<SchedulerViewProps> = ({
  locale,
  jobs,
  onCreateJob,
  onToggleJob,
  onDeleteJob,
}) => {
  const [name, setName] = useState("");
  const [startTime, setStartTime] = useState("02:00");
  const [stopTime, setStopTime] = useState("06:00");
  const [capKbps, setCapKbps] = useState("0");
  const [repeat, setRepeat] = useState<"once" | "daily" | "weekdays">("daily");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onCreateJob({
      name: name.trim(),
      startTime,
      stopTime,
      bandwidthCapKbps: Math.max(0, parseInt(capKbps, 10) || 0),
      repeat,
      enabled: true,
      taskIdsJson: "[]",
    });
    setName("");
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 text-[var(--fl-text)]">
      <div className="max-w-4xl space-y-6">
        <div className="pb-3 border-b border-[var(--fl-stroke)] flex items-center gap-2">
          <h2 className="text-base font-bold text-[var(--fl-text)]">
            {locale === "ar" ? "مجدول التنزيلات الزمني" : "Download Scheduler"}
          </h2>
          <InfoHint
            text={
              locale === "ar"
                ? "جدولة بدء وإيقاف التنزيلات وتخصيص سقف السرعة حسب الوقت."
                : "Schedule automatic start/stop windows and time-based bandwidth caps."
            }
            side="bottom"
            align="start"
          />
        </div>

        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 sm:grid-cols-6 gap-3 p-4 rounded-xl border border-[var(--fl-stroke)] bg-[var(--fl-card)] items-end"
        >
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[var(--fl-text)] mb-1">
              {locale === "ar" ? "اسم الجدول" : "Schedule Name"}
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={locale === "ar" ? "تنزيل ليلي" : "Night Batch"}
              className="fl-focus w-full px-3 py-1.5 text-xs rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--fl-text)] mb-1">
              {locale === "ar" ? "البدء" : "Start"}
            </label>
            <input
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="fl-focus w-full px-2.5 py-1.5 text-xs font-mono-tabular rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--fl-text)] mb-1">
              {locale === "ar" ? "الإيقاف" : "Stop"}
            </label>
            <input
              type="time"
              value={stopTime}
              onChange={(e) => setStopTime(e.target.value)}
              className="fl-focus w-full px-2.5 py-1.5 text-xs font-mono-tabular rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--fl-text)] mb-1">
              {locale === "ar" ? "السرعة (KB/s)" : "Cap (KB/s)"}
            </label>
            <input
              type="number"
              min={0}
              value={capKbps}
              onChange={(e) => setCapKbps(e.target.value)}
              className="fl-focus w-full px-2.5 py-1.5 text-xs font-mono-tabular rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
            />
          </div>

          <button
            type="submit"
            className="fl-focus inline-flex items-center justify-center gap-1.5 px-3 py-1.5 h-8 text-xs font-semibold rounded-lg bg-[var(--fl-accent)] hover:bg-[var(--fl-accent-hover)] text-white cursor-pointer transition active:scale-[.98]"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{locale === "ar" ? "إضافة" : "Add"}</span>
          </button>

          <div className="sm:col-span-6 flex items-center gap-4 text-xs text-[var(--fl-sub)] pt-1">
            <span>{locale === "ar" ? "التكرار:" : "Repeat:"}</span>
            {(["once", "daily", "weekdays"] as const).map((opt) => (
              <label key={opt} className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="radio"
                  name="repeat"
                  checked={repeat === opt}
                  onChange={() => setRepeat(opt)}
                  className="accent-[var(--fl-accent)]"
                />
                <span>
                  {opt === "once"
                    ? locale === "ar"
                      ? "مرة واحدة"
                      : "Once"
                    : opt === "daily"
                    ? locale === "ar"
                      ? "يومياً"
                      : "Daily"
                    : locale === "ar"
                    ? "أيام العمل"
                    : "Weekdays"}
                </span>
              </label>
            ))}
          </div>
        </form>

        <div className="rounded-xl border border-[var(--fl-stroke)] bg-[var(--fl-card)]/60 divide-y divide-[var(--fl-stroke)]">
          {jobs.length === 0 ? (
            <div className="p-8 text-center text-xs text-[var(--fl-sub)]">
              {locale === "ar" ? "لا توجد مهام مجدولة حالياً." : "No scheduled jobs configured yet."}
            </div>
          ) : (
            jobs.map((job) => (
              <div key={job._id} className="flex flex-wrap items-center justify-between gap-4 px-4 py-3 text-xs">
                <div className="flex items-center gap-3">
                  <Clock className="w-4 h-4 text-[var(--fl-accent)] shrink-0" />
                  <div>
                    <div className="font-semibold text-[var(--fl-text)]">{job.name}</div>
                    <div className="text-[11px] font-mono-tabular text-[var(--fl-sub)]">
                      {job.startTime} → {job.stopTime} ·{" "}
                      {job.bandwidthCapKbps === 0 ? "Unlimited" : `${job.bandwidthCapKbps} KB/s`} · {job.repeat}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onToggleJob(job)}
                    className={`fl-focus px-3 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition ${
                      job.enabled
                        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                        : "border-[var(--fl-stroke)] bg-[var(--fl-bg)] text-[var(--fl-sub)]"
                    }`}
                  >
                    {job.enabled ? (locale === "ar" ? "مفعّل" : "Enabled") : locale === "ar" ? "معطّل" : "Disabled"}
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteJob(job._id)}
                    className="fl-focus p-1.5 rounded-lg hover:bg-rose-500/10 text-rose-500 cursor-pointer transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
```

### `src/components/SettingsModal.tsx`

```tsx
import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertTriangle, ArrowUpCircle, Code2, Download, FolderOpen, Network, RotateCcw, X } from "lucide-react";
import { parseEnabledInterfaceIps } from "../engine/downloadEngine";
import { UI_COPY } from "../i18n/translations";
import { AppSettings, AuthMethod, Locale, PostDownloadAction, ProxyType } from "../types/app";
import { APP_VERSION } from "../utils/updater";
import { InfoHint } from "./InfoHint";

interface SettingsModalProps {
  locale: Locale;
  isOpen: boolean;
  settings: AppSettings;
  onClose: () => void;
  onApplySettings: (updated: AppSettings) => void;
  onExportBackup: () => void;
  onResetDatabase: () => void;
  onOpenNetworks?: () => void;
  onCheckUpdates?: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  locale,
  isOpen,
  settings,
  onClose,
  onApplySettings,
  onExportBackup,
  onResetDatabase,
  onOpenNetworks,
  onCheckUpdates,
}) => {
  const t = UI_COPY[locale];
  const [tab, setTab] = useState<"general" | "proxy">("general");
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [maxConnInput, setMaxConnInput] = useState(String(settings.maxConnections));
  const [maxConcInput, setMaxConcInput] = useState(String(settings.maxConcurrentDownloads ?? 2));
  const [confirmReset, setConfirmReset] = useState(false);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      setDraft(settings);
      setMaxConnInput(String(settings.maxConnections));
      setMaxConcInput(String(settings.maxConcurrentDownloads ?? 2));
      setConfirmReset(false);
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, settings]);

  const isNtlmOverloaded =
    draft.proxyEnabled &&
    draft.proxyAuthEnabled &&
    draft.proxyAuthMethod === "NTLM" &&
    draft.maxConnections > 16;

  const handleSave = (closeAfter: boolean) => {
    const parsedConn = Math.max(1, Math.min(32, parseInt(maxConnInput, 10) || draft.maxConnections || 1));
    const parsedConc = Math.max(1, Math.min(10, parseInt(maxConcInput, 10) || draft.maxConcurrentDownloads || 2));
    const finalSettings: AppSettings = {
      ...draft,
      maxConnections: parsedConn,
      maxConcurrentDownloads: parsedConc,
    };
    if (
      finalSettings.proxyEnabled &&
      finalSettings.proxyAuthEnabled &&
      finalSettings.proxyAuthMethod === "NTLM" &&
      finalSettings.maxConnections > 16
    ) {
      finalSettings.maxConnections = 12;
    }
    setMaxConnInput(String(finalSettings.maxConnections));
    setMaxConcInput(String(finalSettings.maxConcurrentDownloads));
    onApplySettings(finalSettings);
    if (closeAfter) onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: "spring", stiffness: 440, damping: 34 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-2xl border border-[var(--fl-stroke)] bg-[var(--fl-modal)] fl-acrylic fl-glass-shell text-[var(--fl-text)] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--fl-stroke)] bg-[var(--fl-card)]">
              <h2 className="text-sm font-semibold">{t.options}</h2>
              <button
                type="button"
                onClick={onClose}
                className="fl-focus p-1.5 rounded-lg text-[var(--fl-sub)] hover:text-[var(--fl-text)] hover:bg-[var(--fl-stroke)] cursor-pointer transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Segmented Tab Switcher */}
            <div className="px-5 pt-4">
              <div className="inline-flex p-0.5 rounded-lg bg-[var(--fl-card)] border border-[var(--fl-stroke)]">
                {(["general", "proxy"] as const).map((key) => {
                  const active = tab === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setTab(key)}
                      className={`fl-focus relative px-4 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        active ? "text-[var(--fl-text)] font-semibold" : "text-[var(--fl-sub)]"
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="settings-tab-pill"
                          transition={{ type: "spring", stiffness: 460, damping: 34 }}
                          className="absolute inset-0 rounded-md bg-[var(--fl-bg)] shadow-xs"
                        />
                      )}
                      <span className="relative">{key === "general" ? t.generalTab : t.proxyTab}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto">
              {tab === "general" ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[var(--fl-text)] mb-1">
                        {t.maxConnections}
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={32}
                        value={maxConnInput}
                        onChange={(e) => {
                          const raw = e.target.value;
                          setMaxConnInput(raw);
                          const num = parseInt(raw, 10);
                          if (!Number.isNaN(num)) {
                            setDraft((prev) => ({
                              ...prev,
                              maxConnections: Math.max(1, Math.min(32, num)),
                            }));
                          }
                        }}
                        onBlur={() => {
                          const clamped = Math.max(
                            1,
                            Math.min(32, parseInt(maxConnInput, 10) || draft.maxConnections || 1)
                          );
                          setMaxConnInput(String(clamped));
                          setDraft((prev) => ({ ...prev, maxConnections: clamped }));
                        }}
                        className="fl-focus w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[var(--fl-text)] mb-1">
                        {t.limitBandwidth} ({t.unlimitedHint})
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={draft.globalBandwidthLimitKbps}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            globalBandwidthLimitKbps: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="fl-focus w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[var(--fl-text)] mb-1">
                      {t.downloadDir}
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={draft.downloadDir}
                        onChange={(e) => setDraft({ ...draft, downloadDir: e.target.value })}
                        className="fl-focus flex-1 px-3 py-2 text-xs font-mono-tabular rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
                        dir="ltr"
                      />
                      {window.electronRealm?.selectDirectory && (
                        <button
                          type="button"
                          onClick={async () => {
                            const picked = await window.electronRealm?.selectDirectory(draft.downloadDir);
                            if (picked) setDraft((d) => ({ ...d, downloadDir: picked }));
                          }}
                          className="fl-focus inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] cursor-pointer transition shrink-0"
                        >
                          <FolderOpen className="w-3.5 h-3.5 text-[var(--fl-accent)]" />
                          <span>{locale === "ar" ? "تصفح" : "Browse"}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[var(--fl-text)] mb-1">
                      {t.tempDir}
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={draft.tempDir}
                        onChange={(e) => setDraft({ ...draft, tempDir: e.target.value })}
                        className="fl-focus flex-1 px-3 py-2 text-xs font-mono-tabular rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
                        dir="ltr"
                      />
                      {window.electronRealm?.selectDirectory && (
                        <button
                          type="button"
                          onClick={async () => {
                            const picked = await window.electronRealm?.selectDirectory(draft.tempDir);
                            if (picked) setDraft((d) => ({ ...d, tempDir: picked }));
                          }}
                          className="fl-focus inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] cursor-pointer transition shrink-0"
                        >
                          <FolderOpen className="w-3.5 h-3.5 text-[var(--fl-accent)]" />
                          <span>{locale === "ar" ? "تصفح" : "Browse"}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <div className="flex items-center gap-1.5 mb-1">
                        <label className="text-xs font-medium text-[var(--fl-text)]">
                          {locale === "ar" ? "التنزيلات المتزامنة (الطابور)" : "Max Concurrent Downloads"}
                        </label>
                        <InfoHint
                          text={
                            locale === "ar"
                              ? "أقصى عدد ملفات تُحمّل في نفس الوقت؛ الباقي ينتظر في الطابور ويبدأ تلقائياً."
                              : "Maximum simultaneous downloads; extra tasks wait in queue and start automatically."
                          }
                          align="start"
                        />
                      </div>
                      <input
                        type="number"
                        min={1}
                        max={10}
                        value={maxConcInput}
                        onChange={(e) => {
                          const raw = e.target.value;
                          setMaxConcInput(raw);
                          const num = parseInt(raw, 10);
                          if (!Number.isNaN(num)) {
                            setDraft((prev) => ({
                              ...prev,
                              maxConcurrentDownloads: Math.max(1, Math.min(10, num)),
                            }));
                          }
                        }}
                        onBlur={() => {
                          const clamped = Math.max(
                            1,
                            Math.min(10, parseInt(maxConcInput, 10) || draft.maxConcurrentDownloads || 2)
                          );
                          setMaxConcInput(String(clamped));
                          setDraft((prev) => ({ ...prev, maxConcurrentDownloads: clamped }));
                        }}
                        className="fl-focus w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
                      />
                    </div>

                    <div>
                      <div className="flex items-center gap-1.5 mb-1">
                        <label className="text-xs font-medium text-[var(--fl-text)]">
                          {locale === "ar" ? "إجراء ما بعد الانتهاء" : "Post-Download Action"}
                        </label>
                        <InfoHint
                          text={
                            locale === "ar"
                              ? "إجراء تلقائي يُنفذ عند انتهاء كل التنزيلات في الطابور."
                              : "Automatic action triggered when all queued downloads finish."
                          }
                          align="start"
                        />
                      </div>
                      <select
                        value={draft.postDownloadAction ?? "none"}
                        onChange={(e) =>
                          setDraft({ ...draft, postDownloadAction: e.target.value as PostDownloadAction })
                        }
                        className="fl-focus w-full px-3 py-2 text-xs rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
                      >
                        <option value="none">{locale === "ar" ? "لا شيء" : "None"}</option>
                        <option value="openFolder">{locale === "ar" ? "فتح مجلد التنزيلات" : "Open Folder"}</option>
                        <option value="sleep">{locale === "ar" ? "وضع السكون (Sleep)" : "Sleep Computer"}</option>
                        <option value="shutdown">{locale === "ar" ? "إيقاف التشغيل (Shutdown)" : "Shutdown Computer"}</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="block text-xs font-medium text-[var(--fl-text)] mb-1">
                        {locale === "ar" ? "الحد الأدنى لحجم الملف (KB)" : "Minimum File Size (KB)"}
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={draft.minFileSizeKb}
                        onChange={(e) =>
                          setDraft({ ...draft, minFileSizeKb: Math.max(0, Number(e.target.value) || 0) })
                        }
                        className="fl-focus w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
                      />
                    </div>

                    <div className="flex flex-col justify-end gap-2 pb-1">
                      <label className="inline-flex items-center gap-2 text-xs text-[var(--fl-sub)] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draft.organizeByCategory ?? true}
                          onChange={(e) => setDraft({ ...draft, organizeByCategory: e.target.checked })}
                          className="rounded accent-[var(--fl-accent)]"
                        />
                        <span>
                          {locale === "ar"
                            ? "تقسيم التنزيلات في مجلدات حسب النوع"
                            : "Organize downloads into folders by type"}
                        </span>
                      </label>

                      <label className="inline-flex items-center gap-2 text-xs text-[var(--fl-sub)] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draft.autoConvertMp4}
                          onChange={(e) => setDraft({ ...draft, autoConvertMp4: e.target.checked })}
                          className="rounded accent-[var(--fl-accent)]"
                        />
                        <span>
                          {locale === "ar"
                            ? "تحويل مقاطع HLS .ts → .mp4 تلقائياً"
                            : "Auto-convert HLS .ts → .mp4"}
                        </span>
                      </label>
                    </div>
                  </div>

                  {/* Automation & IDM Mini Notifications */}
                  <div className="pt-3 border-t border-[var(--fl-stroke)] grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[var(--fl-sub)]">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.schedulerEnabled ?? true}
                        onChange={(e) => setDraft({ ...draft, schedulerEnabled: e.target.checked })}
                        className="rounded accent-[var(--fl-accent)]"
                      />
                      <span>{locale === "ar" ? "تشغيل المجدول الزمني في الخلفية" : "Auto-run Scheduler"}</span>
                    </label>

                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(draft.clipboardMonitorEnabled)}
                        onChange={(e) => setDraft({ ...draft, clipboardMonitorEnabled: e.target.checked })}
                        className="rounded accent-[var(--fl-accent)]"
                      />
                      <span>{locale === "ar" ? "مراقبة الحافظة للروابط" : "Clipboard Link Monitor"}</span>
                    </label>

                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.showIdmStartDialog ?? true}
                        onChange={(e) => setDraft({ ...draft, showIdmStartDialog: e.target.checked })}
                        className="rounded accent-[var(--fl-accent)]"
                      />
                      <span>{locale === "ar" ? "نافذة تأكيد بدء التنزيل (IDM)" : "Start File Info popup"}</span>
                    </label>

                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.showIdmProgressDialog ?? true}
                        onChange={(e) => setDraft({ ...draft, showIdmProgressDialog: e.target.checked })}
                        className="rounded accent-[var(--fl-accent)]"
                      />
                      <span>{locale === "ar" ? "نافذة المتابعة المصغرة (IDM)" : "Mini Progress window"}</span>
                    </label>

                    <label className="inline-flex items-center gap-2 cursor-pointer sm:col-span-2">
                      <input
                        type="checkbox"
                        checked={draft.showIdmCompleteDialog ?? true}
                        onChange={(e) => setDraft({ ...draft, showIdmCompleteDialog: e.target.checked })}
                        className="rounded accent-[var(--fl-accent)]"
                      />
                      <span>{locale === "ar" ? "تنبيه اكتمال التنزيل (IDM)" : "Download Complete popup"}</span>
                    </label>
                  </div>

                  {/* Multi-WAN Network Bonding */}
                  {onOpenNetworks && (
                    <div className="pt-3 border-t border-[var(--fl-stroke)]">
                      <div className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl border border-[var(--fl-stroke)] bg-[var(--fl-card)]/60">
                        <div className="flex items-center gap-2 min-w-0">
                          <Network className="w-4 h-4 text-[var(--fl-accent)] shrink-0" />
                          <span className="text-xs font-medium text-[var(--fl-text)] truncate">
                            {locale === "ar" ? "دمج الشبكات (Multi-WAN)" : "Multi-Network Bonding"}
                          </span>
                          <InfoHint
                            text={
                              locale === "ar"
                                ? "دمج اتصالات الواي فاي وUSB Tethering والإيثرنت معاً لتوزيع أجزاء التنزيل وزيادة السرعة."
                                : "Combine Wi-Fi, USB Tethering, and Ethernet links to distribute download segments."
                            }
                            align="start"
                          />
                          {draft.multiWanEnabled && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-[var(--fl-accent-soft)] text-[var(--fl-accent)] shrink-0">
                              {parseEnabledInterfaceIps(draft).length}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenNetworks();
                          }}
                          className="fl-focus shrink-0 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-bg)] hover:bg-[var(--fl-card-hover)] text-[var(--fl-text)] cursor-pointer transition"
                        >
                          {locale === "ar" ? "اختيار الشبكات" : "Select Networks"}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Backup, Reset & Developer Options */}
                  <div className="pt-3 border-t border-[var(--fl-stroke)] space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[var(--fl-text)]">
                        {locale === "ar" ? "النسخ الاحتياطي والبيانات" : "Data & Backup"}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={onExportBackup}
                          className="fl-focus inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] text-[var(--fl-text)] cursor-pointer transition"
                        >
                          <Download className="w-3.5 h-3.5 text-[var(--fl-accent)]" />
                          <span>{locale === "ar" ? "تصدير نسخة احتياطية" : "Export Backup"}</span>
                        </button>

                        {!confirmReset ? (
                          <button
                            type="button"
                            onClick={() => setConfirmReset(true)}
                            className="fl-focus inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-rose-500/30 bg-rose-500/5 hover:bg-rose-500/15 text-rose-500 cursor-pointer transition"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>{locale === "ar" ? "إعادة ضبط القاعدة" : "Reset DB"}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              onResetDatabase();
                              setConfirmReset(false);
                            }}
                            className="fl-focus inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-rose-600 hover:bg-rose-700 text-white cursor-pointer transition"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>{locale === "ar" ? "تأكيد إعادة الضبط" : "Confirm Reset"}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <label className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl border border-[var(--fl-stroke)] bg-[var(--fl-card)]/60 cursor-pointer">
                      <div className="flex items-center gap-2 min-w-0">
                        <Code2 className="w-4 h-4 text-[var(--fl-accent)] shrink-0" />
                        <span className="text-xs font-medium text-[var(--fl-text)] truncate">
                          {locale === "ar" ? "خيارات المطور (Developer options)" : "Developer options"}
                        </span>
                        <InfoHint
                          text={
                            locale === "ar"
                              ? "إظهار واجهة قاعدة البيانات المحلية ومحرك Tauri v2 والكود المصدري في القائمة الجانبية."
                              : "Show Local Store, Tauri v2 desktop packaging & source inspector in the sidebar."
                          }
                          align="start"
                        />
                      </div>
                      <input
                        type="checkbox"
                        checked={Boolean(draft.developerMode)}
                        onChange={(e) => setDraft({ ...draft, developerMode: e.target.checked })}
                        className="rounded accent-[var(--fl-accent)] shrink-0"
                      />
                    </label>

                    {onCheckUpdates && (
                      <div className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl border border-[var(--fl-stroke)] bg-[var(--fl-card)]/60">
                        <div className="flex items-center gap-2 min-w-0">
                          <ArrowUpCircle className="w-4 h-4 text-[var(--fl-accent)] shrink-0" />
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-[var(--fl-text)] truncate">
                              {locale === "ar" ? "إصدار البرنامج والتحديثات" : "Application Version & Updates"}
                            </div>
                            <div className="text-[11px] font-mono-tabular text-[var(--fl-sub)]" dir="ltr">
                              FluxGet v{APP_VERSION}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onCheckUpdates();
                          }}
                          className="fl-focus shrink-0 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-bg)] hover:bg-[var(--fl-card-hover)] text-[var(--fl-text)] cursor-pointer transition"
                        >
                          {locale === "ar" ? "التحقق من التحديثات" : "Check for Updates"}
                        </button>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--fl-text)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.proxyEnabled}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            proxyEnabled: e.target.checked,
                            proxyType: e.target.checked && draft.proxyType === "None" ? "HTTP" : draft.proxyType,
                          })
                        }
                        className="rounded accent-[var(--fl-accent)]"
                      />
                      <span>{locale === "ar" ? "تفعيل الوكيل (Proxy)" : "Enable Proxy"}</span>
                    </label>

                    <label className="inline-flex items-center gap-2 text-xs text-[var(--fl-sub)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.systemProxyPac}
                        onChange={(e) => setDraft({ ...draft, systemProxyPac: e.target.checked })}
                        className="rounded accent-[var(--fl-accent)]"
                      />
                      <span>{locale === "ar" ? "قراءة وكيل النظام وملفات PAC" : "Use System Proxy / PAC"}</span>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[var(--fl-text)] mb-1">Proxy Type</label>
                      <select
                        value={draft.proxyType}
                        onChange={(e) => setDraft({ ...draft, proxyType: e.target.value as ProxyType })}
                        className="fl-focus w-full px-3 py-2 text-xs rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
                      >
                        <option value="None">None</option>
                        <option value="HTTP">HTTP</option>
                        <option value="SOCKS5">SOCKS5</option>
                        <option value="PAC">PAC Auto-Config</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[var(--fl-text)] mb-1">Host</label>
                      <input
                        type="text"
                        value={draft.proxyHost}
                        onChange={(e) => setDraft({ ...draft, proxyHost: e.target.value })}
                        className="fl-focus w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[var(--fl-text)] mb-1">Port</label>
                      <input
                        type="number"
                        value={draft.proxyPort}
                        onChange={(e) => setDraft({ ...draft, proxyPort: Number(e.target.value) || 8080 })}
                        className="fl-focus w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
                      />
                    </div>
                  </div>

                  {(draft.systemProxyPac || draft.proxyType === "PAC") && (
                    <div>
                      <label className="block text-xs font-medium text-[var(--fl-text)] mb-1">PAC Script URL</label>
                      <input
                        type="url"
                        value={draft.pacUrl}
                        onChange={(e) => setDraft({ ...draft, pacUrl: e.target.value })}
                        placeholder="http://wpad.corp.local/wpad.dat"
                        className="fl-focus w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
                      />
                    </div>
                  )}

                  <div className="pt-2 border-t border-[var(--fl-stroke)] space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--fl-text)] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draft.proxyAuthEnabled}
                          onChange={(e) => setDraft({ ...draft, proxyAuthEnabled: e.target.checked })}
                          className="rounded accent-[var(--fl-accent)]"
                        />
                        <span>Authentication</span>
                      </label>

                      <select
                        value={draft.proxyAuthMethod}
                        onChange={(e) => setDraft({ ...draft, proxyAuthMethod: e.target.value as AuthMethod })}
                        className="fl-focus px-3 py-1.5 text-xs rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
                      >
                        <option value="Basic">Basic</option>
                        <option value="Digest">Digest</option>
                        <option value="NTLM">NTLM (DOMAIN\user)</option>
                      </select>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-[var(--fl-text)] mb-1">Username</label>
                        <input
                          type="text"
                          value={draft.proxyUsername}
                          onChange={(e) => setDraft({ ...draft, proxyUsername: e.target.value })}
                          placeholder="DOMAIN\user"
                          className="fl-focus w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-[var(--fl-text)] mb-1">Password</label>
                        <input
                          type="password"
                          value={draft.proxyPassword}
                          onChange={(e) => setDraft({ ...draft, proxyPassword: e.target.value })}
                          placeholder="••••••••"
                          className="fl-focus w-full px-3 py-2 text-xs font-mono-tabular rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] text-[var(--fl-text)] outline-none"
                        />
                      </div>
                    </div>

                    {isNtlmOverloaded && (
                      <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/10 text-xs text-amber-600 dark:text-amber-300 flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{t.ntlmWarning}</span>
                      </div>
                    )}
                  </div>
                </>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--fl-stroke)]">
                <button
                  type="button"
                  onClick={onClose}
                  className="fl-focus px-4 py-2 text-xs font-medium rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] text-[var(--fl-text)] cursor-pointer transition"
                >
                  {t.cancel}
                </button>
                <button
                  type="button"
                  onClick={() => handleSave(false)}
                  className="fl-focus px-4 py-2 text-xs font-semibold rounded-lg border border-[var(--fl-accent)] text-[var(--fl-accent)] hover:bg-[var(--fl-accent-soft)] cursor-pointer transition"
                >
                  {t.apply}
                </button>
                <button
                  type="button"
                  onClick={() => handleSave(true)}
                  className="fl-focus px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--fl-accent)] hover:bg-[var(--fl-accent-hover)] text-white cursor-pointer transition"
                >
                  {t.ok}
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
```

### `src/components/StandalonePopupApp.tsx`

```tsx
import React, { useEffect, useState } from "react";
import { MotionConfig } from "motion/react";
import { DEFAULT_SETTINGS, realmDb } from "../db/realmDatabase";
import { AppSettings, DownloadTask } from "../types/app";
import {
  IdmCompleteDialog,
  IdmProgressWindow,
  IdmStartDialog,
  IncomingPromptItem,
} from "./IdmDialogs";

export interface ProgressPopupPayload {
  focusedTaskId: string | null;
  tasks: DownloadTask[];
}

interface StandalonePopupAppProps {
  kind: "start" | "complete" | "progress";
}

export const StandalonePopupApp: React.FC<StandalonePopupAppProps> = ({ kind }) => {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [payload, setPayload] = useState<
    IncomingPromptItem | DownloadTask | ProgressPopupPayload | null
  >(null);
  const [localFocusedId, setLocalFocusedId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;

    Promise.all([
      realmDb.objects<AppSettings>("AppSettings").catch(() => []),
      window.electronRealm?.getPopupPayload?.(kind).catch(() => null) ?? Promise.resolve(null),
    ])
      .then(([sList, initialPayload]) => {
        if (!active) return;
        if (sList[0]) {
          setSettings({ ...DEFAULT_SETTINGS, ...sList[0] });
        }
        if (initialPayload) {
          setPayload(initialPayload as IncomingPromptItem | DownloadTask | ProgressPopupPayload);
          if (kind === "progress") {
            const p = initialPayload as ProgressPopupPayload;
            setLocalFocusedId(p.focusedTaskId ?? null);
          }
        }
      })
      .finally(() => {
        if (active) setReady(true);
      });

    const unsubPayload = window.electronRealm?.onPopupPayload?.((ev) => {
      if (ev.kind === kind && ev.payload) {
        setPayload(ev.payload as IncomingPromptItem | DownloadTask | ProgressPopupPayload);
        if (kind === "progress") {
          const p = ev.payload as ProgressPopupPayload;
          if (p.focusedTaskId !== undefined) {
            setLocalFocusedId(p.focusedTaskId);
          }
        }
      }
    });

    return () => {
      active = false;
      unsubPayload?.();
    };
  }, [kind]);

  useEffect(() => {
    const root = document.documentElement;
    const isDark = settings.theme === "dark";
    if (isDark) {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    root.lang = settings.language;
    root.dir = settings.language === "ar" ? "rtl" : "ltr";
  }, [settings.theme, settings.language]);

  const closePopup = () => {
    if (kind === "progress") {
      (
        window.electronRealm?.hidePopupDialog?.("progress") ??
        window.electronRealm?.hideWindow?.() ??
        window.electronRealm?.closeCurrentWindow?.() ??
        Promise.resolve()
      ).catch(() => {});
      return;
    }
    window.electronRealm?.closeCurrentWindow?.().catch(() => {});
  };

  useEffect(() => {
    if (!ready || !payload) return;
    if (
      kind === "progress" &&
      Array.isArray((payload as ProgressPopupPayload).tasks) &&
      (payload as ProgressPopupPayload).tasks.length === 0
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      (
        window.electronRealm?.readyPopupDialog?.(kind) ??
        window.electronRealm?.showWindow?.() ??
        Promise.resolve()
      ).catch(() => {});
    }, 25);
    return () => window.clearTimeout(timer);
  }, [ready, kind, payload]);

  useEffect(() => {
    if (
      ready &&
      kind === "progress" &&
      payload &&
      Array.isArray((payload as ProgressPopupPayload).tasks) &&
      (payload as ProgressPopupPayload).tasks.length === 0
    ) {
      (
        // auto = true: hidden only because nothing is active; shows again when tasks reappear
        window.electronRealm?.hidePopupDialog?.("progress", true) ??
        window.electronRealm?.hideWindow?.() ??
        window.electronRealm?.closeCurrentWindow?.() ??
        Promise.resolve()
      ).catch(() => {});
    }
  }, [ready, kind, payload]);

  if (!ready || !payload) {
    return (
      <div className="mx-root h-screen w-screen rounded-xl bg-transparent" />
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      {kind === "start" ? (
        <IdmStartDialog
          standalone
          locale={settings.language}
          item={payload as IncomingPromptItem}
          settings={settings}
          onClose={closePopup}
          onConfirm={(confirmed, startImmediately) => {
            window.electronRealm
              ?.submitPopupAction?.("popup:start-confirm", { confirmed, startImmediately })
              .catch(() => closePopup());
          }}
        />
      ) : kind === "complete" ? (
        <IdmCompleteDialog
          standalone
          locale={settings.language}
          task={payload as DownloadTask}
          onClose={closePopup}
          onOpenFile={(t) => {
            window.electronRealm?.openDownloadedFile?.(t.savePath).catch(() => {});
          }}
          onOpenFolder={(t) => {
            window.electronRealm?.openContainingFolder?.(t.savePath).catch(() => {});
          }}
          onDisableFuturePopups={() => {
            window.electronRealm
              ?.submitPopupAction?.("popup:disable-complete-popups", {})
              .catch(() => {});
          }}
        />
      ) : (
        <IdmProgressWindow
          standalone
          visible
          locale={settings.language}
          tasks={(payload as ProgressPopupPayload).tasks || []}
          focusedTaskId={localFocusedId ?? (payload as ProgressPopupPayload).focusedTaskId ?? null}
          onSelectTask={(taskId) => {
            setLocalFocusedId(taskId);
            window.electronRealm
              ?.dispatchPopupAction?.("popup:progress-select", { taskId })
              .catch(() => {});
          }}
          onClose={closePopup}
          onPauseTask={(t) => {
            window.electronRealm
              ?.dispatchPopupAction?.("popup:progress-pause", { taskId: t._id })
              .catch(() => {});
          }}
          onResumeTask={(t) => {
            window.electronRealm
              ?.dispatchPopupAction?.("popup:progress-resume", { taskId: t._id })
              .catch(() => {});
          }}
          onCancelTask={(t) => {
            window.electronRealm
              ?.dispatchPopupAction?.("popup:progress-cancel", { taskId: t._id })
              .catch(() => {});
          }}
          onUpdateSpeedCap={(taskId, capKbps, connections) => {
            window.electronRealm
              ?.dispatchPopupAction?.("popup:progress-cap", { taskId, capKbps, connections })
              .catch(() => {});
          }}
        />
      )}
    </MotionConfig>
  );
};
```

### `src/components/TorrentFileTree.tsx`

```tsx
import React, { useMemo, useState } from "react";
import {
  CheckSquare,
  ChevronDown,
  ChevronRight,
  File,
  Folder,
  FolderOpen,
  Search,
  Square,
} from "lucide-react";
import { Locale, TorrentFileEntry } from "../types/app";
import { formatBytes } from "../utils/formatters";

interface TreeNode {
  id: string;
  name: string;
  isFolder: boolean;
  fileIndex?: number;
  size: number;
  children: TreeNode[];
  leafIndexes: number[];
}

function buildFileTree(files: TorrentFileEntry[]): TreeNode[] {
  const rootMap = new Map<string, TreeNode>();

  const getOrCreateFolder = (
    map: Map<string, TreeNode>,
    name: string,
    prefix: string
  ): TreeNode => {
    const id = `${prefix}/${name}`;
    let existing = map.get(id);
    if (!existing) {
      existing = {
        id,
        name,
        isFolder: true,
        size: 0,
        children: [],
        leafIndexes: [],
      };
      map.set(id, existing);
    }
    return existing;
  };

  const folderChildrenMaps = new Map<string, Map<string, TreeNode>>();

  files.forEach((entry, arrIdx) => {
    const index = entry.index ?? arrIdx + 1;
    const parts = entry.path.split(/[\\/]+/).filter(Boolean);
    if (parts.length === 0) return;

    if (parts.length === 1) {
      rootMap.set(`file:${index}`, {
        id: `file:${index}`,
        name: parts[0],
        isFolder: false,
        fileIndex: index,
        size: entry.length,
        children: [],
        leafIndexes: [index],
      });
      return;
    }

    let currentMap = rootMap;
    let prefix = "";
    const ancestors: TreeNode[] = [];

    for (let i = 0; i < parts.length - 1; i++) {
      const folderName = parts[i];
      const folderNode = getOrCreateFolder(currentMap, folderName, prefix);
      ancestors.push(folderNode);
      prefix = `${prefix}/${folderName}`;

      let childMap = folderChildrenMaps.get(folderNode.id);
      if (!childMap) {
        childMap = new Map<string, TreeNode>();
        folderChildrenMaps.set(folderNode.id, childMap);
      }
      currentMap = childMap;
    }

    const leafName = parts[parts.length - 1];
    currentMap.set(`file:${index}`, {
      id: `file:${index}`,
      name: leafName,
      isFolder: false,
      fileIndex: index,
      size: entry.length,
      children: [],
      leafIndexes: [index],
    });

    for (const anc of ancestors) {
      anc.size += entry.length;
      anc.leafIndexes.push(index);
    }
  });

  const finalize = (map: Map<string, TreeNode>): TreeNode[] => {
    const list = Array.from(map.values()).map((node) => {
      if (!node.isFolder) return node;
      const childMap = folderChildrenMaps.get(node.id);
      return {
        ...node,
        children: childMap ? finalize(childMap) : [],
      };
    });
    list.sort((a, b) => {
      if (a.isFolder !== b.isFolder) return a.isFolder ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    return list;
  };

  return finalize(rootMap);
}

interface TorrentFileTreePickerProps {
  locale: Locale;
  files: TorrentFileEntry[];
  selectedIndexes: number[];
  onChangeSelected: (indexes: number[]) => void;
  maxHeightClass?: string;
}

export const TorrentFileTreePicker: React.FC<TorrentFileTreePickerProps> = ({
  locale,
  files,
  selectedIndexes,
  onChangeSelected,
  maxHeightClass = "max-h-52",
}) => {
  const [search, setSearch] = useState("");
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(() => new Set());

  const allIndexes = useMemo(
    () => files.map((f, idx) => f.index ?? idx + 1),
    [files]
  );

  const selectedSet = useMemo(() => new Set(selectedIndexes), [selectedIndexes]);

  const filteredFiles = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return files;
    return files
      .map((f, idx) => ({ ...f, index: f.index ?? idx + 1 }))
      .filter((f) => f.path.toLowerCase().includes(q));
  }, [files, search]);

  const tree = useMemo(() => buildFileTree(filteredFiles), [filteredFiles]);

  const selectedStats = useMemo(() => {
    let count = 0;
    let bytes = 0;
    let totalBytes = 0;
    files.forEach((f, idx) => {
      const i = f.index ?? idx + 1;
      totalBytes += f.length;
      if (selectedSet.has(i)) {
        count += 1;
        bytes += f.length;
      }
    });
    return { count, bytes, totalBytes };
  }, [files, selectedSet]);

  const toggleIndexes = (targets: number[], checked: boolean) => {
    const next = new Set(selectedSet);
    if (checked) {
      targets.forEach((i) => next.add(i));
    } else {
      targets.forEach((i) => next.delete(i));
    }
    onChangeSelected(allIndexes.filter((i) => next.has(i)));
  };

  const toggleFolderCollapse = (id: string) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const renderNode = (node: TreeNode, depth: number): React.ReactNode => {
    const padLeft = 8 + depth * 14;
    if (!node.isFolder) {
      const idx = node.fileIndex ?? 1;
      const isChecked = selectedSet.has(idx);
      return (
        <label
          key={node.id}
          style={{ paddingLeft: `${padLeft}px` }}
          className="flex items-center justify-between gap-2 pe-2.5 py-1.5 hover:bg-[var(--fl-card-hover)] text-[11.5px] cursor-pointer transition-colors select-none"
          dir="ltr"
        >
          <div className="flex items-center gap-2 min-w-0">
            <input
              type="checkbox"
              checked={isChecked}
              onChange={(e) => toggleIndexes([idx], e.target.checked)}
              className="rounded accent-[var(--fl-accent)] shrink-0 cursor-pointer"
            />
            <File className="w-3.5 h-3.5 text-[var(--fl-sub)] shrink-0" />
            <span
              className={`truncate ${
                isChecked ? "text-[var(--fl-text)]" : "text-[var(--fl-sub)] line-through opacity-70"
              }`}
              title={node.name}
            >
              {node.name}
            </span>
          </div>
          <span className="font-mono-tabular text-[10.5px] text-[var(--fl-sub)] shrink-0">
            {formatBytes(node.size)}
          </span>
        </label>
      );
    }

    const collapsed = collapsedIds.has(node.id) && !search.trim();
    const checkedCount = node.leafIndexes.filter((i) => selectedSet.has(i)).length;
    const allChecked = checkedCount === node.leafIndexes.length && node.leafIndexes.length > 0;
    const someChecked = checkedCount > 0 && checkedCount < node.leafIndexes.length;

    return (
      <div key={node.id}>
        <div
          style={{ paddingLeft: `${padLeft}px` }}
          className="flex items-center justify-between gap-2 pe-2.5 py-1.5 bg-[var(--fl-card)]/40 hover:bg-[var(--fl-card-hover)] text-[11.5px] transition-colors select-none"
          dir="ltr"
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={() => toggleFolderCollapse(node.id)}
              className="p-0.5 rounded hover:bg-[var(--fl-stroke)] text-[var(--fl-sub)] cursor-pointer shrink-0"
              aria-label={collapsed ? "Expand folder" : "Collapse folder"}
            >
              {collapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
            <input
              type="checkbox"
              checked={allChecked}
              ref={(el) => {
                if (el) el.indeterminate = someChecked;
              }}
              onChange={(e) => toggleIndexes(node.leafIndexes, e.target.checked)}
              className="rounded accent-[var(--fl-accent)] shrink-0 cursor-pointer"
            />
            {collapsed ? (
              <Folder className="w-3.5 h-3.5 text-[var(--fl-accent)] shrink-0" />
            ) : (
              <FolderOpen className="w-3.5 h-3.5 text-[var(--fl-accent)] shrink-0" />
            )}
            <button
              type="button"
              onClick={() => toggleFolderCollapse(node.id)}
              className="font-medium truncate text-[var(--fl-text)] text-start cursor-pointer"
              title={node.name}
            >
              {node.name}
            </button>
            <span className="text-[10px] text-[var(--fl-sub)] shrink-0 tabular-nums">
              ({checkedCount}/{node.leafIndexes.length})
            </span>
          </div>
          <span className="font-mono-tabular text-[10.5px] text-[var(--fl-sub)] shrink-0">
            {formatBytes(node.size)}
          </span>
        </div>
        {!collapsed && (
          <div className="divide-y divide-[var(--fl-stroke)]/40">
            {node.children.map((child) => renderNode(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  if (files.length === 0) return null;

  return (
    <div className="rounded-xl border border-[var(--fl-stroke)] bg-[var(--fl-bg)] overflow-hidden text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 border-b border-[var(--fl-stroke)] bg-[var(--fl-card)]/70">
        <div className="relative flex-1 min-w-[140px]">
          <Search className="w-3.5 h-3.5 text-[var(--fl-sub)] absolute start-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={locale === "ar" ? "بحث في ملفات التورنت..." : "Filter torrent files..."}
            className="w-full ps-7 pe-2.5 py-1 text-[11px] rounded-md border border-[var(--fl-stroke)] bg-[var(--fl-input)] focus:border-[var(--fl-accent)] outline-none"
          />
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onChangeSelected(allIndexes)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--fl-stroke)] bg-[var(--fl-bg)] hover:bg-[var(--fl-card-hover)] text-[10.5px] font-medium cursor-pointer"
          >
            <CheckSquare className="w-3 h-3 text-[var(--fl-accent)]" />
            <span>{locale === "ar" ? "تحديد الكل" : "All"}</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeSelected([])}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--fl-stroke)] bg-[var(--fl-bg)] hover:bg-[var(--fl-card-hover)] text-[10.5px] font-medium cursor-pointer"
          >
            <Square className="w-3 h-3 text-[var(--fl-sub)]" />
            <span>{locale === "ar" ? "إلغاء الكل" : "None"}</span>
          </button>
        </div>
      </div>

      <div className={`${maxHeightClass} overflow-y-auto divide-y divide-[var(--fl-stroke)]/50`}>
        {tree.length > 0 ? (
          tree.map((node) => renderNode(node, 0))
        ) : (
          <div className="py-6 text-center text-[11px] text-[var(--fl-sub)]">
            {locale === "ar" ? "لا توجد ملفات مطابقة" : "No matching files"}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between px-3 py-1.5 border-t border-[var(--fl-stroke)] bg-[var(--fl-card)]/60 text-[10.5px] text-[var(--fl-sub)] tabular-nums">
        <span>
          {locale === "ar"
            ? `المختار: ${selectedStats.count} من ${files.length} ملف`
            : `Selected: ${selectedStats.count} / ${files.length} file(s)`}
        </span>
        <span className="font-mono-tabular font-medium text-[var(--fl-text)]">
          {formatBytes(selectedStats.bytes)} / {formatBytes(selectedStats.totalBytes)}
        </span>
      </div>
    </div>
  );
};
```

### `src/components/UpdateModal.tsx`

```tsx
import React, { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertCircle,
  ArrowUpCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  Loader2,
  RefreshCw,
  X,
} from "lucide-react";
import { Locale } from "../types/app";
import {
  APP_VERSION,
  checkForFluxGetUpdate,
  getRunningAppVersion,
  GITHUB_RELEASES_PAGE,
  UpdateCheckResult,
} from "../utils/updater";
import { BrandMark } from "./fluent/BrandMark";

interface UpdateModalProps {
  locale: Locale;
  isOpen: boolean;
  onClose: () => void;
  onDownloadUpdate: (url: string, fileName?: string) => void;
  onStatusResolved?: (hasUpdate: boolean, latestVersion?: string) => void;
}

const COPY = {
  ar: {
    title: "التحقق من التحديثات",
    current: "الإصدار المثبت",
    latest: "أحدث إصدار",
    checking: "جاري التحقق من توفر تحديثات على GitHub...",
    upToDate: "تطبيق FluxGet محدّث لأحدث إصدار",
    upToDateSub: "لا توجد تحديثات جديدة متاحة في الوقت الحالي.",
    updateAvailable: "يتوفر تحديث جديد للبرنامج!",
    updateSub: "يمكنك تنزيل ملف التثبيت الآن وسيقوم بتحديث النسخة الحالية تلقائياً مع الحفاظ على بياناتك.",
    downloadUpdate: "تنزيل التحديث",
    openReleases: "صفحة الإصدارات",
    checkAgain: "فحص مرة أخرى",
    close: "إغلاق",
    notes: "ملاحظات الإصدار",
    failTitle: "تعذر الاتصال بخادم التحديثات",
  },
  en: {
    title: "Check for Updates",
    current: "Installed version",
    latest: "Latest version",
    checking: "Checking GitHub releases for FluxGet updates...",
    upToDate: "FluxGet is up to date",
    upToDateSub: "You are already running the latest available version.",
    updateAvailable: "A new update is available!",
    updateSub: "Download the installer below — running it will automatically update your installation while keeping your settings and downloads.",
    downloadUpdate: "Download Update",
    openReleases: "Releases Page",
    checkAgain: "Check Again",
    close: "Close",
    notes: "Release Notes",
    failTitle: "Could not reach update server",
  },
} as const;

export const UpdateModal: React.FC<UpdateModalProps> = ({
  locale,
  isOpen,
  onClose,
  onDownloadUpdate,
  onStatusResolved,
}) => {
  const t = COPY[locale];
  const [checking, setChecking] = useState(false);
  const [currentVersion, setCurrentVersion] = useState(APP_VERSION);
  const [result, setResult] = useState<UpdateCheckResult | null>(null);

  const runCheck = useCallback(async () => {
    setChecking(true);
    const ver = await getRunningAppVersion();
    setCurrentVersion(ver);
    const res = await checkForFluxGetUpdate(ver);
    setResult(res);
    if (res.ok) {
      onStatusResolved?.(res.hasUpdate, res.latestVersion);
    }
    setChecking(false);
  }, [onStatusResolved]);

  useEffect(() => {
    if (isOpen) {
      void runCheck();
    }
  }, [isOpen, runCheck]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: "spring", stiffness: 440, damping: 34 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-[var(--fl-stroke)] bg-[var(--fl-modal)] fl-acrylic fl-glass-shell text-[var(--fl-text)] shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--fl-stroke)] bg-[var(--fl-card)]">
              <div className="flex items-center gap-2">
                <ArrowUpCircle className="w-4 h-4 text-[var(--fl-accent)]" />
                <h2 className="text-sm font-semibold">{t.title}</h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="fl-focus p-1.5 rounded-lg text-[var(--fl-sub)] hover:text-[var(--fl-text)] hover:bg-[var(--fl-stroke)] cursor-pointer transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {/* Brand & Installed Version Banner */}
              <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-[var(--fl-stroke)] bg-[var(--fl-card)]">
                <div className="flex items-center gap-3">
                  <BrandMark size={34} />
                  <div>
                    <div className="text-sm font-bold text-[var(--fl-text)]">FluxGet</div>
                    <div className="text-[11px] text-[var(--fl-sub)]">
                      {t.current}:{" "}
                      <span className="font-mono-tabular font-semibold text-[var(--fl-text)]" dir="ltr">
                        v{currentVersion}
                      </span>
                    </div>
                  </div>
                </div>
                {result?.ok && (
                  <span
                    className={`px-2 py-0.5 rounded-md text-[11px] font-mono-tabular font-semibold border ${
                      result.hasUpdate
                        ? "border-emerald-500/40 bg-emerald-500/12 text-emerald-500"
                        : "border-[var(--fl-stroke)] bg-[var(--fl-bg)] text-[var(--fl-sub)]"
                    }`}
                    dir="ltr"
                  >
                    v{result.latestVersion}
                  </span>
                )}
              </div>

              {/* Check Status */}
              {checking ? (
                <div className="py-8 flex flex-col items-center justify-center gap-2.5 text-xs text-[var(--fl-sub)]">
                  <Loader2 className="w-6 h-6 animate-spin text-[var(--fl-accent)]" />
                  <span>{t.checking}</span>
                </div>
              ) : result && !result.ok ? (
                <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/10 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-amber-600 dark:text-amber-300">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{t.failTitle}</span>
                  </div>
                  {result.error && (
                    <p className="text-[11px] font-mono-tabular text-[var(--fl-sub)]" dir="ltr">
                      {result.error}
                    </p>
                  )}
                </div>
              ) : result?.hasUpdate ? (
                <div className="space-y-3">
                  <div className="p-3.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 space-y-1">
                    <div className="flex items-center gap-2 text-xs font-semibold text-emerald-600 dark:text-emerald-300">
                      <ArrowUpCircle className="w-4 h-4 shrink-0" />
                      <span>
                        {t.updateAvailable} (v{result.latestVersion})
                      </span>
                    </div>
                    <p className="text-[11.5px] text-[var(--fl-sub)] leading-relaxed">{t.updateSub}</p>
                  </div>

                  {result.releaseNotes && (
                    <div className="rounded-xl border border-[var(--fl-stroke)] bg-[var(--fl-card)]/70 p-3 space-y-1">
                      <div className="text-[11px] font-medium text-[var(--fl-sub)]">{t.notes}</div>
                      <pre className="text-[11px] text-[var(--fl-text)] whitespace-pre-wrap max-h-32 overflow-y-auto font-sans leading-relaxed" dir="auto">
                        {result.releaseNotes}
                      </pre>
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-3.5 rounded-xl border border-[var(--fl-stroke)] bg-[var(--fl-card)]/60 flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <div className="text-xs font-semibold text-[var(--fl-text)]">{t.upToDate}</div>
                    <p className="text-[11px] text-[var(--fl-sub)]">{t.upToDateSub}</p>
                  </div>
                </div>
              )}

              {/* Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--fl-stroke)]">
                <a
                  href={result?.htmlUrl || GITHUB_RELEASES_PAGE}
                  target="_blank"
                  rel="noreferrer"
                  className="fl-focus inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] text-[var(--fl-sub)] hover:text-[var(--fl-text)] transition"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{t.openReleases}</span>
                </a>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={checking}
                    onClick={() => void runCheck()}
                    className="fl-focus inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] text-[var(--fl-text)] disabled:opacity-50 cursor-pointer transition"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${checking ? "animate-spin" : ""}`} />
                    <span>{t.checkAgain}</span>
                  </button>

                  {result?.hasUpdate && result.downloadUrl ? (
                    <button
                      type="button"
                      onClick={() => {
                        onDownloadUpdate(result.downloadUrl!, result.downloadFileName);
                        onClose();
                      }}
                      className="fl-focus inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[var(--fl-accent)] hover:bg-[var(--fl-accent-hover)] text-white cursor-pointer transition"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{t.downloadUpdate}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onClose}
                      className="fl-focus px-3.5 py-1.5 text-xs font-medium rounded-lg bg-[var(--fl-accent)] hover:bg-[var(--fl-accent-hover)] text-white cursor-pointer transition"
                    >
                      {t.close}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
```

### `src/components/fluent/BrandMark.tsx`

```tsx
import React from "react";

interface BrandMarkProps {
  size?: number;
  className?: string;
}

export const BrandMark: React.FC<BrandMarkProps> = ({ size = 24, className = "" }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 32 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="fluxget-bg" x1="3" y1="2" x2="29" y2="30" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#7C7CFF" />
        <stop offset="52%" stopColor="#5B5BD6" />
        <stop offset="100%" stopColor="#3B3BA8" />
      </linearGradient>
      <linearGradient id="fluxget-arrow" x1="20" y1="13" x2="20" y2="24" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#A5F3FC" />
        <stop offset="100%" stopColor="#67E8F9" />
      </linearGradient>
    </defs>

    {/* Squircle badge */}
    <rect x="2" y="2" width="28" height="28" rx="8.5" fill="url(#fluxget-bg)" />
    <rect
      x="2.6"
      y="2.6"
      width="26.8"
      height="26.8"
      rx="7.9"
      stroke="white"
      strokeOpacity="0.22"
      strokeWidth="1.2"
    />

    {/* Crisp geometric "F" monogram */}
    <path
      d="M9.2 10.2C9.2 9.4268 9.8268 8.8 10.6 8.8H21.8C22.5732 8.8 23.2 9.4268 23.2 10.2C23.2 10.9732 22.5732 11.6 21.8 11.6H12.2V14.7H15.8C16.5732 14.7 17.2 15.3268 17.2 16.1C17.2 16.8732 16.5732 17.5 15.8 17.5H12.2V22.2C12.2 22.9732 11.5732 23.6 10.8 23.6H10.6C9.8268 23.6 9.2 22.9732 9.2 22.2V10.2Z"
      fill="white"
    />

    {/* Interlocking high-speed flux download arrow */}
    <path
      d="M20.1 14.3V21.7"
      stroke="url(#fluxget-arrow)"
      strokeWidth="2.5"
      strokeLinecap="round"
    />
    <path
      d="M16.9 19.1L20.1 22.4L23.3 19.1"
      stroke="url(#fluxget-arrow)"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const BrandLockup: React.FC<{ compact?: boolean; showIcon?: boolean }> = ({
  compact = false,
  showIcon = true,
}) => (
  <div className="inline-flex items-center gap-2.5 shrink-0 select-none">
    {showIcon && <BrandMark size={compact ? 26 : 30} className="shrink-0 drop-shadow-xs" />}
    <div className="leading-none">
      <span className="text-[15px] font-bold tracking-tight text-[var(--fl-text)] whitespace-nowrap">
        FluxGet
      </span>
    </div>
  </div>
);
```

### `src/components/fluent/FluentNav.tsx`

```tsx
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AppWindow, Archive, CalendarClock, ChevronDown, Database, Download, File, FileText,
  Film, Globe, Menu, Moon, Music, Pause, Play, Plus, Search, Settings, ShieldBan, Sun, Wifi, WifiOff,
} from "lucide-react";
import { DownloadCategory, DownloadTask, Locale, WorkspaceView } from "../../types/app";

export const FL_TEXT = {
  ar: { downloads: "التنزيلات", scheduler: "المجدول", exclusions: "الاستبعادات",
    electron: "قاعدة البيانات", all: "الكل", settings: "الإعدادات", browsers: "المتصفحات", search: "بحث في التنزيلات…",
    add: "إضافة رابط", pauseAll: "إيقاف الكل", resumeAll: "استئناف الكل", connected: "الجسر متصل", offline: "الجسر غير متصل",
    Videos: "فيديو", Audio: "صوت", Compressed: "مضغوطات", Documents: "مستندات", Programs: "برامج", Other: "أخرى" },
  en: { downloads: "Downloads", scheduler: "Scheduler", exclusions: "Exclusions",
    electron: "Database", all: "All", settings: "Settings", browsers: "Browsers", search: "Search downloads…",
    add: "Add URL", pauseAll: "Pause all", resumeAll: "Resume all", connected: "Bridge connected", offline: "Bridge offline",
    Videos: "Videos", Audio: "Audio", Compressed: "Compressed", Documents: "Documents", Programs: "Programs", Other: "Other" },
} as const;

export const CAT_ICON: Record<DownloadCategory, typeof File> = {
  Videos: Film, Audio: Music, Compressed: Archive, Documents: FileText, Programs: AppWindow, Other: File,
};

interface NavProps {
  locale: Locale; theme: "light" | "dark"; tasks: DownloadTask[]; activeView: WorkspaceView;
  categoryFilter: DownloadCategory | null; wsConnected: boolean; developerMode?: boolean;
  onChangeView: (v: WorkspaceView) => void; onSelectCategory: (c: DownloadCategory | null) => void;
  onOpenBrowsers: () => void; onOpenSettings: () => void;
  onToggleTheme: () => void; onToggleLocale: () => void;
}

export function FluentNav(p: NavProps) {
  const t = FL_TEXT[p.locale];
  const [open, setOpen] = useState(true);
  const [catsOpen, setCatsOpen] = useState(true);
  const cats = Object.keys(CAT_ICON) as DownloadCategory[];

  const Item = ({ icon: Icon, label, active, onClick, badge, trailing }: {
    icon: typeof File; label: string; active?: boolean; onClick: () => void; badge?: number; trailing?: React.ReactNode;
  }) => (
    <button onClick={onClick} title={label} aria-current={active ? "page" : undefined}
      className={`fl-focus relative w-full h-10 rounded-md flex items-center gap-3 px-3 text-[13px] transition-colors
        ${active ? "bg-[var(--fl-accent-soft)] font-semibold" : "hover:bg-[var(--fl-stroke)]"}`}>
      {active && <motion.span layoutId="nav-pill" className="absolute start-0 top-2.5 bottom-2.5 w-[3px] rounded-full bg-[var(--fl-accent)]" />}
      <Icon size={18} className={`shrink-0 ${active ? "text-[var(--fl-accent)]" : ""}`} />
      {open && <span className="flex-1 text-start truncate">{label}</span>}
      {open && badge !== undefined && badge > 0 && (
        <span className="text-[11px] px-1.5 rounded-full bg-[var(--fl-stroke)] tabular-nums">{badge}</span>)}
      {open && trailing}
    </button>
  );

  return (
    <motion.aside initial={false} animate={{ width: open ? 216 : 52 }} transition={{ type: "spring", stiffness: 420, damping: 38 }}
      className="fl-acrylic shrink-0 h-screen sticky top-0 flex flex-col gap-0.5 p-1.5 bg-[var(--fl-nav)] border-e border-[var(--fl-stroke)] overflow-hidden">
      <button onClick={() => setOpen(!open)} aria-label="Toggle navigation" aria-expanded={open}
        className="fl-focus h-9 w-9 rounded-md grid place-items-center hover:bg-[var(--fl-stroke)] mb-1"><Menu size={17} /></button>

      <Item icon={Download} label={t.downloads} active={p.activeView === "downloads" && !p.categoryFilter}
        badge={p.tasks.filter((x) => x.status !== "complete").length}
        onClick={() => { p.onChangeView("downloads"); p.onSelectCategory(null); }}
        trailing={<span role="button" aria-label="expand" onClick={(e) => { e.stopPropagation(); setCatsOpen(!catsOpen); }}
          className="p-1 rounded hover:bg-[var(--fl-stroke)]"><ChevronDown size={14} className={`transition-transform ${catsOpen ? "" : "-rotate-90 rtl:rotate-90"}`} /></span>} />

      <AnimatePresence initial={false}>
        {open && catsOpen && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden ms-5 border-s border-[var(--fl-stroke)] ps-1.5 flex flex-col gap-0.5">
            {cats.map((c) => (
              <Item key={c} icon={CAT_ICON[c]} label={t[c]} active={p.activeView === "downloads" && p.categoryFilter === c}
                badge={p.tasks.filter((x) => x.category === c).length}
                onClick={() => { p.onChangeView("downloads"); p.onSelectCategory(c); }} />))}
          </motion.div>)}
      </AnimatePresence>

      <Item icon={CalendarClock} label={t.scheduler} active={p.activeView === "scheduler"} onClick={() => p.onChangeView("scheduler")} />
      <Item icon={ShieldBan} label={t.exclusions} active={p.activeView === "exclusions"} onClick={() => p.onChangeView("exclusions")} />
      {p.developerMode && (
        <Item icon={Database} label={t.electron} active={p.activeView === "electron"} onClick={() => p.onChangeView("electron")} />
      )}

      <div className="flex-1" />
      <Item icon={Globe} label={t.browsers} onClick={p.onOpenBrowsers}
        trailing={p.wsConnected ? <Wifi size={14} className="text-emerald-500" /> : <WifiOff size={14} className="text-amber-500" />} />
      <Item icon={p.theme === "dark" ? Sun : Moon} label={p.theme === "dark" ? "Light" : "Dark"} onClick={p.onToggleTheme} />
      <Item icon={Globe} label={p.locale === "ar" ? "English" : "العربية"} onClick={p.onToggleLocale} />
      <Item icon={Settings} label={t.settings} onClick={p.onOpenSettings} />
    </motion.aside>
  );
}

interface BarProps {
  locale: Locale; searchQuery: string; onSearchChange: (v: string) => void; onOpenAddUrl: () => void;
  onPauseAll: () => void; onResumeAll: () => void;
}

export function FluentCommandBar(p: BarProps) {
  const t = FL_TEXT[p.locale];
  const Btn = ({ icon: Icon, label, onClick, primary }: { icon: typeof File; label: string; onClick: () => void; primary?: boolean }) => (
    <button onClick={onClick} title={label}
      className={`fl-focus h-9 px-3 rounded-md flex items-center gap-2 text-[13px] font-medium transition-all active:scale-[.97]
        ${primary ? "bg-[var(--fl-accent)] text-white hover:brightness-110" : "hover:bg-[var(--fl-stroke)]"}`}>
      <Icon size={16} /><span className="hidden lg:inline">{label}</span></button>);
  return (
    <header className="fl-acrylic sticky top-0 z-20 flex items-center gap-2 px-4 h-14 bg-[var(--fl-nav)] border-b border-[var(--fl-stroke)]">
      <Btn icon={Plus} label={t.add} onClick={p.onOpenAddUrl} primary />
      <Btn icon={Play} label={t.resumeAll} onClick={p.onResumeAll} />
      <Btn icon={Pause} label={t.pauseAll} onClick={p.onPauseAll} />
      <div className="flex-1" />
      <label className="relative w-full max-w-sm">
        <Search size={15} className="absolute start-3 top-1/2 -translate-y-1/2 text-[var(--fl-sub)]" />
        <input value={p.searchQuery} onChange={(e) => p.onSearchChange(e.target.value)} placeholder={t.search}
          className="fl-focus w-full h-9 ps-9 pe-3 text-[13px] rounded-md bg-[var(--fl-card)] border border-[var(--fl-stroke)] border-b-2 focus:border-b-[var(--fl-accent)] outline-none transition-colors" />
      </label>
    </header>
  );
}
```

### `src/components/fluent/FluentTransfers.tsx`

```tsx
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertCircle, ChevronDown, Copy, Link2, Magnet, Pause, PictureInPicture2, Play, Plus, Save, ShieldCheck, SlidersHorizontal, Trash2 } from "lucide-react";
import { DownloadCategory, DownloadStatus, DownloadTask, InterfaceTrafficStat, Locale, NetworkInterfaceType, StateFilter } from "../../types/app";
import { formatBytes, formatEta, formatLastTry, formatSpeed, parseSegmentsSafely } from "../../utils/formatters";
import { CAT_ICON, FL_TEXT } from "./FluentNav";

export const L = {
  ar: {
    all: "الكل",
    incomplete: "غير المكتملة",
    complete: "المكتملة",
    active: "نشطة",
    speed: "السرعة الكلية",
    done: "مكتملة",
    queued: "في الانتظار",
    empty: "لا توجد تنزيلات — أفلت رابطاً هنا أو اضغط إضافة",
    eta: "المتبقي",
    conns: "عدد الخيوط",
    bw: "حد السرعة (KB/s، 0 = مفتوح)",
    apply: "تطبيق مباشر",
    props: "الخصائص",
    save: "حفظ الملف",
    copy: "نسخ الرابط",
    del: "حذف",
    segs: "خريطة المقاطع",
    path: "المسار",
    last: "آخر محاولة",
    pause: "إيقاف",
    resume: "استئناف",
    drop: "أفلت الروابط للإضافة",
    showMore: "عرض المزيد",
    showLess: "إخفاء التفاصيل",
    openFile: "فتح الملف",
    showInFolder: "عرض في المجلد",
    st: {
      downloading: "جارٍ التنزيل",
      paused: "متوقف",
      complete: "مكتمل",
      error_410: "انتهى الرابط",
      queued: "منتظر",
      merging: "دمج",
    },
  },
  en: {
    all: "All",
    incomplete: "Incomplete",
    complete: "Complete",
    active: "Active",
    speed: "Total speed",
    done: "Completed",
    queued: "Queued",
    empty: "No downloads — drop a link here or press Add",
    eta: "Remaining",
    conns: "Connections",
    bw: "Speed limit (KB/s, 0 = unlimited)",
    apply: "Apply live",
    props: "Properties",
    save: "Save file",
    copy: "Copy URL",
    del: "Delete",
    segs: "Segment map",
    path: "Path",
    last: "Last try",
    pause: "Pause",
    resume: "Resume",
    drop: "Drop links to add",
    showMore: "Show details",
    showLess: "Hide details",
    openFile: "Open file",
    showInFolder: "Show in folder",
    st: {
      downloading: "Downloading",
      paused: "Paused",
      complete: "Complete",
      error_410: "Link expired",
      queued: "Queued",
      merging: "Merging",
    },
  },
} as const;

export const ST_COLOR: Record<DownloadStatus, string> = {
  downloading: "#5b5bd6",
  paused: "#d97706",
  complete: "#10b981",
  error_410: "#dc2626",
  queued: "#8a8a8a",
  merging: "#8b5cf6",
};

export interface SparkSeries {
  id: string;
  name: string;
  type?: NetworkInterfaceType;
  color: string;
  data: number[];
  speedBps?: number;
  downloadedBytes?: number;
  sharePct?: number;
}

const FALLBACK_IFACE_COLORS = ["#5b5bd6", "#10b981", "#0ea5e9", "#f59e0b", "#ec4899"];

export function getInterfaceColor(index: number, type?: NetworkInterfaceType, used?: Set<string>): string {
  const byType: Record<NetworkInterfaceType, string> = {
    ethernet: "#5b5bd6",
    wifi: "#0ea5e9",
    usb: "#10b981",
    other: "#f59e0b",
  };
  const preferred = type ? byType[type] : FALLBACK_IFACE_COLORS[index % FALLBACK_IFACE_COLORS.length];
  if (!used || !used.has(preferred)) {
    used?.add(preferred);
    return preferred;
  }
  const alt = FALLBACK_IFACE_COLORS.find((c) => !used.has(c)) || FALLBACK_IFACE_COLORS[index % FALLBACK_IFACE_COLORS.length];
  used.add(alt);
  return alt;
}

export function parseInterfaceStatsSafely(raw?: string): InterfaceTrafficStat[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export interface Props {
  locale: Locale;
  tasks: DownloadTask[];
  allTasks: DownloadTask[];
  stateFilter: StateFilter;
  categoryFilter?: DownloadCategory | null;
  expandedId: string | null;
  speedHistoryMap: Record<string, number[]>;
  ifaceSpeedHistoryMap?: Record<string, SparkSeries[]>;
  onChangeStateFilter: (f: StateFilter) => void;
  onSelectCategory?: (c: DownloadCategory | null) => void;
  onExpand: (id: string | null) => void;
  onOpenProperties: (t: DownloadTask) => void;
  onPauseTask: (t: DownloadTask) => void;
  onResumeTask: (t: DownloadTask) => void;
  onDeleteTask: (t: DownloadTask) => void;
  onSaveFile: (t: DownloadTask) => void;
  onOpenFolder?: (t: DownloadTask) => void;
  onCopyUrl: (url: string) => void;
  onUpdateLiveParams: (id: string, bw: number, conns: number) => void;
  onOpenAddUrl: () => void;
  onDropUrls: (urls: string[]) => void;
  onClearCompleted?: () => void;
  onOpenMiniMonitor?: (task: DownloadTask) => void;
}

export function Spark({
  data,
  color,
  series,
  compact = false,
}: {
  data: number[];
  color: string;
  series?: SparkSeries[];
  compact?: boolean;
}) {
  const activeSeries = (series || []).filter((s) => s.data.length > 0);
  const allValues = [
    ...data,
    ...activeSeries.flatMap((s) => s.data),
  ];
  const max = Math.max(1, ...allValues);

  const toPoints = (arr: number[]) =>
    arr
      .map((v, i) => `${(i / Math.max(1, arr.length - 1)) * 100},${28 - (v / max) * 24}`)
      .join(" ");

  const pts = toPoints(data.length > 1 ? data : [0, data[0] ?? 0]);

  return (
    <div className={`relative w-full ${compact ? "h-10" : "h-11"}`}>
      <svg
        viewBox="0 0 100 30"
        preserveAspectRatio="none"
        className="w-full h-full overflow-visible"
        style={{ transform: "scaleX(var(--flip,1))" }}
      >
        <polyline points={`0,30 ${pts} 100,30`} fill={color} opacity={activeSeries.length > 1 ? ".07" : ".12"} />
        <polyline
          points={pts}
          fill="none"
          stroke={color}
          strokeWidth={activeSeries.length > 1 ? "1.2" : "1.6"}
          strokeDasharray={activeSeries.length > 1 ? "2.5 2" : undefined}
          opacity={activeSeries.length > 1 ? "0.55" : "1"}
          vectorEffect="non-scaling-stroke"
        />
        {activeSeries.map((s) => {
          const sPts = toPoints(s.data.length > 1 ? s.data : [0, s.data[0] ?? 0]);
          return (
            <polyline
              key={s.id}
              points={sPts}
              fill="none"
              stroke={s.color}
              strokeWidth="1.75"
              vectorEffect="non-scaling-stroke"
            />
          );
        })}
      </svg>

      {/* Crisp non-stretched circular live speed markers on the active edge */}
      {activeSeries.map((s) => {
        const lastVal = s.data[s.data.length - 1] ?? 0;
        if (lastVal <= 0 && (s.speedBps ?? 0) <= 0) return null;
        const yPct = ((28 - (lastVal / max) * 24) / 30) * 100;
        return (
          <span
            key={`${s.id}-dot`}
            title={`${s.name}: ${formatSpeed(s.speedBps ?? lastVal)}`}
            className="pointer-events-none absolute end-0 -translate-y-1/2 translate-x-1/2 rtl:-translate-x-1/2 flex items-center justify-center"
            style={{ top: `${Math.max(8, Math.min(92, yPct))}%` }}
          >
            <span
              className="absolute w-3 h-3 rounded-full opacity-30"
              style={{ backgroundColor: s.color }}
            />
            <span
              className="relative w-2 h-2 rounded-full ring-[1.5px] ring-[var(--fl-bg)] shadow-xs"
              style={{ backgroundColor: s.color }}
            />
          </span>
        );
      })}
    </div>
  );
}

export function Expanded({ task, p, l }: { task: DownloadTask; p: Props; l: (typeof L)["ar"] | (typeof L)["en"] }) {
  const [conns, setConns] = useState(task.connections);
  const [bw, setBw] = useState(task.bandwidthLimitKbps);
  const segs = parseSegmentsSafely(task.segmentsJson) as {
    startByte: number;
    endByte: number;
    downloadedBytes: number;
    state: string;
    interfaceIp?: string;
    interfaceName?: string;
  }[];
  const color = ST_COLOR[task.status];
  const running = task.status === "downloading";

  const parsedIfaceStats = parseInterfaceStatsSafely(task.interfaceStatsJson);
  const segDerivedStats: InterfaceTrafficStat[] = (() => {
    if (parsedIfaceStats.length > 0) return parsedIfaceStats;
    const byIp = segs.reduce<Record<string, { name: string; bytes: number }>>((acc, s) => {
      if (!s.interfaceIp) return acc;
      if (!acc[s.interfaceIp]) {
        acc[s.interfaceIp] = { name: s.interfaceName || s.interfaceIp, bytes: 0 };
      }
      acc[s.interfaceIp].bytes += s.downloadedBytes || 0;
      return acc;
    }, {});
    const entries = Object.entries(byIp);
    if (entries.length === 0) return [];
    const total = Math.max(
      1,
      entries.reduce((sum, [, v]) => sum + v.bytes, 0)
    );
    return entries.map(([ip, v]) => ({
      ip,
      name: v.name,
      type: "other",
      speedBps: 0,
      downloadedBytes: v.bytes,
      sharePct: Math.round((v.bytes / total) * 100),
    }));
  })();

  const usedPalette = new Set<string>();
  const coloredIfaceStats = segDerivedStats.map((st, idx) => ({
    ...st,
    color: getInterfaceColor(idx, st.type, usedPalette),
  }));

  const taskSeries = p.ifaceSpeedHistoryMap?.[task._id];

  const Act = ({
    icon: I,
    label,
    onClick,
    danger,
  }: {
    icon: typeof Copy;
    label: string;
    onClick: () => void;
    danger?: boolean;
  }) => (
    <button
      type="button"
      onClick={onClick}
      className={`fl-focus h-8 px-3 rounded-lg flex items-center gap-1.5 text-xs font-medium border border-[var(--fl-stroke)] bg-[var(--fl-bg)] hover:bg-[var(--fl-card-hover)] active:scale-[.97] transition cursor-pointer whitespace-nowrap ${
        danger ? "text-rose-500 hover:border-rose-500/30" : "text-[var(--fl-text)]"
      }`}
    >
      <I size={13.5} />
      <span>{label}</span>
    </button>
  );

  return (
    <div className="p-4 pt-3 space-y-4">
      {/* Unboxed clean metadata summary line */}
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--fl-sub)] tabular-nums">
        <span className="font-semibold" style={{ color }}>
          {l.st[task.status]}
        </span>
        <span aria-hidden="true">·</span>
        <span>
          {formatBytes(task.downloadedBytes)} / {formatBytes(task.totalBytes)}
        </span>
        {running && (
          <>
            <span aria-hidden="true">·</span>
            <span className="text-[var(--fl-text)] font-medium">{formatSpeed(task.speedBps)}</span>
            <span aria-hidden="true">·</span>
            <span>
              {l.eta} {formatEta(task.etaSeconds)}
            </span>
          </>
        )}
        <span aria-hidden="true">·</span>
        <span>
          {task.connections} {p.locale === "ar" ? "خيوط" : "threads"}
        </span>
      </div>

      {task.errorMessage && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-500 text-xs">
          <AlertCircle size={14} className="shrink-0" />
          <span className="truncate" dir="auto">{task.errorMessage}</span>
        </div>
      )}

      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-3 min-w-0">
          <div className="flex items-center justify-between text-[11px] font-medium text-[var(--fl-sub)]">
            <span>{l.segs}</span>
            <span className="tabular-nums">{segs.length}x</span>
          </div>
          <div className="flex gap-[2px] h-2.5">
            {segs.map((s, i) => {
              const len = Math.max(1, s.endByte - s.startByte + 1);
              const pct = Math.min(100, (s.downloadedBytes / len) * 100);
              const ifaceHint = s.interfaceIp
                ? ` · ${s.interfaceName ? `${s.interfaceName} (${s.interfaceIp})` : s.interfaceIp}`
                : "";
              return (
                <div
                  key={i}
                  className="flex-1 rounded-sm bg-[var(--fl-stroke)] overflow-hidden"
                  title={`#${i + 1} · ${pct.toFixed(0)}%${ifaceHint}`}
                >
                  <div
                    className="h-full transition-[width] duration-500"
                    style={{ width: `${pct}%`, background: s.state === "error" ? "#dc2626" : color }}
                  />
                </div>
              );
            })}
          </div>
          <Spark
            data={p.speedHistoryMap[task._id] || [0, 0]}
            color={color}
            series={taskSeries}
          />
          {coloredIfaceStats.length > 0 && (
            <div className="space-y-1.5 rounded-lg border border-[var(--fl-stroke)] bg-[var(--fl-bg)]/70 p-2">
              {coloredIfaceStats.length > 1 && (
                <div className="flex h-1.5 rounded-full overflow-hidden bg-[var(--fl-stroke)] gap-[1px]">
                  {coloredIfaceStats.map((st) => (
                    <div
                      key={st.ip}
                      style={{
                        width: `${Math.max(4, st.sharePct ?? 0)}%`,
                        backgroundColor: st.color,
                      }}
                      title={`${st.name}: ${st.sharePct ?? 0}%`}
                    />
                  ))}
                </div>
              )}
              <div className="space-y-1">
                {coloredIfaceStats.map((st) => (
                  <div
                    key={st.ip}
                    className="flex items-center justify-between gap-2 text-[11px] tabular-nums"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: st.color }}
                      />
                      <span className="truncate font-medium text-[var(--fl-text)]" dir="auto">
                        {st.name}
                      </span>
                      {typeof st.sharePct === "number" && coloredIfaceStats.length > 1 && (
                        <span className="text-[10px] text-[var(--fl-sub)] shrink-0">
                          {st.sharePct}%
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2.5 font-mono-tabular shrink-0" dir="ltr">
                      {running && (
                        <span className="font-semibold" style={{ color: st.color }}>
                          {formatSpeed(st.speedBps)}
                        </span>
                      )}
                      <span className="text-[var(--fl-sub)]">{formatBytes(st.downloadedBytes)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
            <dt className="text-[var(--fl-sub)]">URL</dt>
            <dd className="truncate font-mono-tabular text-[var(--fl-text)]" dir="ltr">
              {task.url}
            </dd>
            <dt className="text-[var(--fl-sub)]">{l.path}</dt>
            <dd className="truncate font-mono-tabular text-[var(--fl-text)]" dir="ltr">
              {task.savePath}
            </dd>
            <dt className="text-[var(--fl-sub)]">{l.last}</dt>
            <dd className="text-[var(--fl-text)]">{formatLastTry(task.lastTryAt, p.locale)}</dd>
            {task.isTorrent && task.torrentInfoHash && (
              <>
                <dt className="text-[var(--fl-sub)] inline-flex items-center gap-1">
                  <Magnet size={11} />
                  <span>Torrent</span>
                </dt>
                <dd className="truncate font-mono-tabular text-[var(--fl-text)]" dir="ltr">
                  {task.torrentInfoHash}
                  {typeof task.peersCount === "number" ? ` · ${task.peersCount} peers` : ""}
                </dd>
              </>
            )}
            {task.sha256 && (
              <>
                <dt className="text-[var(--fl-sub)] inline-flex items-center gap-1">
                  <ShieldCheck size={11} className="text-emerald-500" />
                  <span>SHA-256</span>
                </dt>
                <dd className="truncate font-mono-tabular text-[var(--fl-text)]" dir="ltr">
                  {task.sha256}
                </dd>
              </>
            )}
          </dl>
        </div>

        <div className="space-y-3">
          <div className="text-[11px] font-medium text-[var(--fl-sub)] flex items-center gap-1.5">
            <SlidersHorizontal size={13} />
            <span>{p.locale === "ar" ? "تحكم مباشر" : "Live Controls"}</span>
          </div>
          <label className="block text-xs text-[var(--fl-text)]">
            {l.conns}: <b className="tabular-nums">{conns}</b>
            <input
              type="range"
              min={1}
              max={32}
              value={conns}
              onChange={(e) => setConns(+e.target.value)}
              className="w-full mt-1 accent-[var(--fl-accent)] cursor-pointer"
            />
          </label>
          <div className="flex items-end gap-2">
            <label className="flex-1 block text-xs text-[var(--fl-text)]">
              {l.bw}
              <input
                type="number"
                min={0}
                value={bw}
                onChange={(e) => setBw(Math.max(0, +e.target.value || 0))}
                className="fl-focus mt-1 w-full h-8 px-2.5 rounded-lg bg-[var(--fl-input)] border border-[var(--fl-stroke)] text-[var(--fl-text)] tabular-nums focus:border-[var(--fl-accent)] outline-none transition-colors"
              />
            </label>
            <button
              type="button"
              onClick={() => p.onUpdateLiveParams(task._id, bw, conns)}
              className="fl-focus h-8 px-3.5 rounded-lg bg-[var(--fl-accent)] hover:bg-[var(--fl-accent-hover)] text-white text-xs font-medium active:scale-[.97] transition cursor-pointer whitespace-nowrap"
            >
              {l.apply}
            </button>
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            {p.onOpenMiniMonitor && (
              <Act
                icon={PictureInPicture2}
                label={p.locale === "ar" ? "نافذة المتابعة" : "Mini Window"}
                onClick={() => p.onOpenMiniMonitor?.(task)}
              />
            )}
            <Act icon={SlidersHorizontal} label={l.props} onClick={() => p.onOpenProperties(task)} />
            <Act icon={Save} label={l.save} onClick={() => p.onSaveFile(task)} />
            <Act icon={Copy} label={l.copy} onClick={() => p.onCopyUrl(task.url)} />
            <Act icon={Trash2} label={l.del} onClick={() => p.onDeleteTask(task)} danger />
          </div>
        </div>
      </div>
    </div>
  );
}

export function FluentTransfers(p: Props) {
  const l = L[p.locale];
  const [dragging, setDragging] = useState(false);
  const totalSpeed = p.allTasks.reduce((s, t) => s + (t.status === "downloading" ? t.speedBps : 0), 0);
  const stats = [
    { label: l.active, value: String(p.allTasks.filter((t) => t.status === "downloading").length) },
    { label: l.speed, value: formatSpeed(totalSpeed) },
    { label: l.queued, value: String(p.allTasks.filter((t) => t.status === "queued" || t.status === "paused").length) },
    { label: l.done, value: String(p.allTasks.filter((t) => t.status === "complete").length) },
  ];
  const tabs: StateFilter[] = ["all", "incomplete", "complete"];

  return (
    <div
      className="relative flex-1 p-5 space-y-4 overflow-y-auto"
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const urls = (e.dataTransfer.getData("text/uri-list") || e.dataTransfer.getData("text/plain"))
          .split(/\s+/)
          .filter((u) => /^https?:\/\//i.test(u));
        if (urls.length) p.onDropUrls(urls);
      }}
    >
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {stats.map((s) => (
          <div key={s.label} className="rounded-lg p-3.5 bg-[var(--fl-card)] border border-[var(--fl-stroke)]">
            <div className="text-[11px] text-[var(--fl-sub)]">{s.label}</div>
            <div className="text-xl font-semibold tabular-nums mt-0.5">{s.value}</div>
          </div>
        ))}
      </div>

      <div role="tablist" className="inline-flex p-0.5 rounded-lg bg-[var(--fl-stroke)]">
        {tabs.map((tab) => (
          <button
            key={tab}
            role="tab"
            aria-selected={p.stateFilter === tab}
            onClick={() => p.onChangeStateFilter(tab)}
            className="fl-focus relative h-8 px-4 text-[13px] rounded-md"
          >
            {p.stateFilter === tab && <motion.span layoutId="tab-pill" className="absolute inset-0 rounded-md bg-[var(--fl-card-hover)] shadow-sm" />}
            <span className="relative">{l[tab]}</span>
          </button>
        ))}
      </div>

      {p.tasks.length === 0 && (
        <button
          onClick={p.onOpenAddUrl}
          className="w-full py-16 rounded-lg border border-dashed border-[var(--fl-stroke)] text-sm text-[var(--fl-sub)] hover:bg-[var(--fl-card)] transition flex flex-col items-center gap-2"
        >
          <Plus size={22} />
          {l.empty}
        </button>
      )}

      <motion.ul layout className="space-y-2">
        {p.tasks.map((task) => {
          const open = p.expandedId === task._id;
          const pct = task.totalBytes > 0 ? Math.min(100, (task.downloadedBytes / task.totalBytes) * 100) : 0;
          const Icon = CAT_ICON[task.category];
          const color = ST_COLOR[task.status];
          const running = task.status === "downloading";
          return (
            <motion.li
              layout
              key={task._id}
              className={`rounded-lg border overflow-hidden transition-colors ${
                open ? "bg-[var(--fl-card-hover)] border-[var(--fl-accent)]/40 shadow-md" : "bg-[var(--fl-card)] border-[var(--fl-stroke)] hover:bg-[var(--fl-card-hover)]"
              }`}
            >
              <div
                role="button"
                tabIndex={0}
                aria-expanded={open}
                onClick={() => p.onExpand(open ? null : task._id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    p.onExpand(open ? null : task._id);
                  }
                }}
                className="fl-focus flex items-center gap-3 px-4 py-3 cursor-pointer"
              >
                <div className="w-9 h-9 rounded-md grid place-items-center shrink-0" style={{ background: `${color}1f`, color }}>
                  <Icon size={18} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline gap-2">
                    <span className="text-[13.5px] font-medium truncate" dir="auto">
                      {task.fileName}
                    </span>
                    <span className="text-[11px] shrink-0" style={{ color }}>
                      {l.st[task.status]}
                    </span>
                  </div>
                  <div className="mt-2 h-1 rounded-full bg-[var(--fl-stroke)] overflow-hidden">
                    <motion.div className="h-full rounded-full" style={{ background: color }} animate={{ width: `${pct}%` }} transition={{ ease: "easeOut", duration: 0.4 }} />
                  </div>
                  <div className="mt-1.5 flex gap-4 text-[11.5px] text-[var(--fl-sub)] tabular-nums">
                    <span>
                      {formatBytes(task.downloadedBytes)} / {formatBytes(task.totalBytes)} · {pct.toFixed(0)}%
                    </span>
                    {running && <span>{formatSpeed(task.speedBps)}</span>}
                    {running && (
                      <span>
                        {l.eta} {formatEta(task.etaSeconds)}
                      </span>
                    )}
                  </div>
                </div>
                {task.status !== "complete" && (
                  <button
                    aria-label={running ? l.pause : l.resume}
                    onClick={(e) => {
                      e.stopPropagation();
                      running ? p.onPauseTask(task) : p.onResumeTask(task);
                    }}
                    className="fl-focus w-8 h-8 rounded-full grid place-items-center hover:bg-[var(--fl-stroke)] active:scale-90 transition"
                  >
                    {running ? <Pause size={16} /> : <Play size={16} />}
                  </button>
                )}
                <ChevronDown size={16} className={`text-[var(--fl-sub)] transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
              </div>
              <AnimatePresence initial={false}>
                {open && (
                  <motion.div
                    key="body"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ type: "spring", stiffness: 380, damping: 36 }}
                    className="overflow-hidden border-t border-[var(--fl-stroke)]"
                  >
                    <Expanded task={task} p={p} l={l} />
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.li>
          );
        })}
      </motion.ul>

      <AnimatePresence>
        {dragging && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-3 rounded-xl border-2 border-dashed border-[var(--fl-accent)] bg-[var(--fl-accent-soft)] grid place-items-center pointer-events-none"
          >
            <div className="flex items-center gap-2 text-[var(--fl-accent)] font-medium">
              <Link2 size={18} />
              {l.drop}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
```

### `src/components/fluent/MotrixNav.tsx`

```tsx
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowUpCircle,
  CalendarClock,
  Check,
  Clock,
  Copy,
  Database,
  Download,
  Globe,
  Layers,
  Minus,
  Moon,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  Pause,
  Play,
  Plus,
  Power,
  Search,
  Settings,
  ShieldBan,
  Square,
  Sun,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { DownloadCategory, DownloadTask, Locale, StateFilter, WorkspaceView } from "../../types/app";
import { formatBytes, formatSpeed } from "../../utils/formatters";
import { BrandLockup, BrandMark } from "./BrandMark";
import { CAT_ICON, FL_TEXT } from "./FluentNav";
import { Spark, SparkSeries } from "./FluentTransfers";

const T = {
  ar: {
    tasks: "المهام",
    all: "كل المهام",
    incomplete: "قيد التنفيذ",
    complete: "المكتملة",
    cats: "التصنيفات",
    add: "إضافة رابط",
    resume: "استئناف الكل",
    pause: "إيقاف الكل",
    search: "بحث في التنزيلات…",
    dl: "سرعة التنزيل",
    toggleSidebar: "إظهار/إخفاء القائمة",
    networks: "دمج الشبكات (Multi-WAN)",
    checkUpdates: "التحقق من التحديثات",
    winMinimize: "تصغير النافذة",
    winMaximize: "تكبير النافذة",
    winRestore: "استعادة الحجم",
    winHide: "إخفاء في شريط المهام",
    winQuit: "إنهاء التطبيق",
    titles: {
      downloads: "المهام",
      scheduler: "المجدول الزمني",
      exclusions: "قواعد الاستبعاد",
      electron: "قاعدة البيانات ومحرك Tauri",
    },
  },
  en: {
    tasks: "Tasks",
    all: "All tasks",
    incomplete: "In progress",
    complete: "Completed",
    cats: "Categories",
    add: "Add URL",
    resume: "Resume all",
    pause: "Pause all",
    search: "Search downloads…",
    dl: "Download speed",
    toggleSidebar: "Toggle sidebar",
    networks: "Multi-Network Bonding",
    checkUpdates: "Check for Updates",
    winMinimize: "Minimize",
    winMaximize: "Maximize",
    winRestore: "Restore",
    winHide: "Hide to tray",
    winQuit: "Quit FluxGet",
    titles: {
      downloads: "Tasks",
      scheduler: "Scheduler",
      exclusions: "Exclusions",
      electron: "Database & Tauri Engine",
    },
  },
} as const;

type Ico = typeof Layers;

function RailBtn({
  icon: Icon,
  label,
  active,
  onClick,
  dot,
}: {
  icon: Ico;
  label: string;
  active?: boolean;
  onClick: () => void;
  dot?: string;
}) {
  return (
    <motion.button
      type="button"
      title={label}
      aria-label={label}
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.92 }}
      transition={{ type: "spring", stiffness: 500, damping: 32 }}
      onClick={onClick}
      className={`fl-focus relative w-9 h-9 rounded-xl grid place-items-center transition-colors cursor-pointer ${
        active ? "bg-white/15 text-white shadow-inner" : "text-white/65 hover:text-white hover:bg-white/10"
      }`}
    >
      {active && (
        <motion.span
          layoutId="rail-pill"
          transition={{ type: "spring", stiffness: 500, damping: 36 }}
          className="absolute start-0.5 w-[3px] h-4 rounded-full bg-[#9a9aff]"
        />
      )}
      <Icon size={17} />
      {dot && <span className={`absolute top-1.5 end-1.5 w-1.5 h-1.5 rounded-full ring-2 ring-[var(--mx-rail)] ${dot}`} />}
    </motion.button>
  );
}

function SubItem({
  icon: Icon,
  label,
  count,
  active,
  onClick,
}: {
  icon: Ico;
  label: string;
  count: number;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "true" : undefined}
      className={`fl-focus relative w-full h-8 rounded-lg px-2.5 flex items-center gap-2 text-[12.5px] transition-colors cursor-pointer whitespace-nowrap ${
        active ? "text-[var(--fl-accent)] font-semibold" : "text-[var(--fl-text)]/85 hover:bg-[var(--fl-stroke)]"
      }`}
    >
      {active && (
        <motion.span
          layoutId="sub-active-bg"
          transition={{ type: "spring", stiffness: 460, damping: 36 }}
          className="absolute inset-0 rounded-lg bg-[var(--fl-accent-soft)] border border-[var(--fl-accent)]/20"
        />
      )}
      <Icon size={14.5} className="relative shrink-0" />
      <span className="relative flex-1 text-start truncate">{label}</span>
      <span className="relative text-[11px] opacity-70 tabular-nums">{count}</span>
    </button>
  );
}

interface NavProps {
  locale: Locale;
  theme: "light" | "dark";
  tasks: DownloadTask[];
  activeView: WorkspaceView;
  stateFilter: StateFilter;
  categoryFilter: DownloadCategory | null;
  wsConnected: boolean;
  developerMode?: boolean;
  multiWanCount?: number;
  ifaceSeries?: SparkSeries[];
  hasUpdateAvailable?: boolean;
  subNavOpen: boolean;
  onToggleSubNav: () => void;
  onChangeView: (v: WorkspaceView) => void;
  onChangeStateFilter: (f: StateFilter) => void;
  onSelectCategory: (c: DownloadCategory | null) => void;
  onOpenAddUrl: () => void;
  onOpenBrowsers: () => void;
  onOpenNetworks: () => void;
  onOpenSettings: () => void;
  onCheckUpdates?: () => void;
  onToggleTheme: () => void;
  onToggleLocale: () => void;
}

export function MotrixNav(p: NavProps) {
  const t = T[p.locale];
  const ft = FL_TEXT[p.locale];
  const speed = p.tasks.reduce((s, x) => s + (x.status === "downloading" ? x.speedBps : 0), 0);
  const activeCount = p.tasks.filter((x) => x.status === "downloading").length;
  const ref = useRef(speed);
  ref.current = speed;
  const [hist, setHist] = useState<number[]>(() => Array(30).fill(0));
  useEffect(() => {
    const id = setInterval(() => {
      setHist((h) => {
        if (ref.current === 0 && h.every((v) => v === 0)) return h;
        return [...h.slice(1), ref.current];
      });
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const cats = (Object.keys(CAT_ICON) as DownloadCategory[]).filter((c) => p.tasks.some((x) => x.category === c));
  const go = (f: StateFilter, c: DownloadCategory | null) => {
    p.onChangeView("downloads");
    p.onChangeStateFilter(f);
    p.onSelectCategory(c);
  };

  const views: [WorkspaceView, Ico, string][] = [
    ["downloads", Download, t.tasks],
    ["scheduler", CalendarClock, t.titles.scheduler],
    ["exclusions", ShieldBan, t.titles.exclusions],
    ...(p.developerMode ? ([["electron", Database, t.titles.electron]] as [WorkspaceView, Ico, string][]) : []),
  ];

  const showSubNav = p.activeView === "downloads" && p.subNavOpen;

  return (
    <>
      <aside
        data-tauri-drag-region
        className="w-[54px] shrink-0 h-full z-30 flex flex-col items-center gap-1 py-3 bg-[var(--mx-rail)] border-e border-black/15 dark:border-white/10 select-none"
      >
        <motion.button
          type="button"
          title="FluxGet"
          aria-label="FluxGet"
          whileHover={{ scale: 1.06 }}
          whileTap={{ scale: 0.94 }}
          onClick={() => p.onChangeView("downloads")}
          className="mb-2 rounded-xl cursor-pointer shadow-lg shadow-indigo-950/40 fl-focus"
        >
          <BrandMark size={32} />
        </motion.button>

        <motion.button
          type="button"
          title={t.add}
          aria-label={t.add}
          whileHover={{ scale: 1.06 }}
          whileTap={{ scale: 0.92 }}
          onClick={p.onOpenAddUrl}
          className="fl-focus w-9 h-9 rounded-xl grid place-items-center bg-[#5b5bd6] hover:bg-[#6a6ae6] text-white shadow-md shadow-indigo-950/40 transition-colors cursor-pointer"
        >
          <Plus size={17} />
        </motion.button>

        <div className="w-5 h-px bg-white/15 my-1" />

        {views.map(([v, I, label]) => (
          <RailBtn key={v} icon={I} label={label} active={p.activeView === v} onClick={() => p.onChangeView(v)} />
        ))}

        <div className="flex-1 w-full" data-tauri-drag-region />

        <RailBtn
          icon={Network}
          label={t.networks}
          onClick={p.onOpenNetworks}
          dot={
            (p.multiWanCount || 0) >= 2
              ? "bg-emerald-400"
              : (p.multiWanCount || 0) === 1
              ? "bg-indigo-400"
              : undefined
          }
        />
        <RailBtn
          icon={p.wsConnected ? Wifi : WifiOff}
          label={ft.browsers}
          onClick={p.onOpenBrowsers}
          dot={p.wsConnected ? "bg-emerald-400" : "bg-amber-400"}
        />
        <RailBtn icon={Globe} label={p.locale === "ar" ? "English" : "العربية"} onClick={p.onToggleLocale} />
        <RailBtn
          icon={p.theme === "dark" ? Sun : Moon}
          label={p.theme === "dark" ? (p.locale === "ar" ? "الوضع الفاتح" : "Light") : p.locale === "ar" ? "الوضع الداكن" : "Dark"}
          onClick={p.onToggleTheme}
        />
        {p.onCheckUpdates && (
          <RailBtn
            icon={ArrowUpCircle}
            label={t.checkUpdates}
            onClick={p.onCheckUpdates}
            dot={p.hasUpdateAvailable ? "bg-emerald-400" : undefined}
          />
        )}
        <RailBtn icon={Settings} label={ft.settings} onClick={p.onOpenSettings} />
      </aside>

      <AnimatePresence initial={false}>
        {showSubNav && (
          <motion.nav
            key="sub"
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 172, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ type: "spring", stiffness: 420, damping: 38 }}
            className="hidden md:block shrink-0 h-full overflow-hidden mx-nav-surface fl-acrylic border-e border-[var(--fl-stroke)]"
          >
            <div className="w-[172px] h-full flex flex-col gap-0.5 p-2.5">
              <div
                data-tauri-drag-region
                className="flex items-center justify-between px-1.5 pt-0.5 pb-2.5 select-none"
              >
                <div data-tauri-drag-region className="pointer-events-none px-1">
                  <BrandLockup compact showIcon={false} />
                </div>
                <button
                  type="button"
                  onClick={p.onToggleSubNav}
                  title={t.toggleSidebar}
                  aria-label={t.toggleSidebar}
                  className="fl-focus w-6 h-6 rounded-lg grid place-items-center text-[var(--fl-sub)] hover:text-[var(--fl-text)] hover:bg-[var(--fl-stroke)] transition-colors cursor-pointer"
                >
                  <PanelLeftClose size={14} className="rtl:rotate-180" />
                </button>
              </div>

              <SubItem
                icon={Layers}
                label={t.all}
                count={p.tasks.length}
                active={p.stateFilter === "all" && !p.categoryFilter}
                onClick={() => go("all", null)}
              />
              <SubItem
                icon={Clock}
                label={t.incomplete}
                count={p.tasks.filter((x) => x.status !== "complete").length}
                active={p.stateFilter === "incomplete" && !p.categoryFilter}
                onClick={() => go("incomplete", null)}
              />
              <SubItem
                icon={Check}
                label={t.complete}
                count={p.tasks.filter((x) => x.status === "complete").length}
                active={p.stateFilter === "complete" && !p.categoryFilter}
                onClick={() => go("complete", null)}
              />

              {cats.length > 0 && (
                <div className="px-3 pt-4 pb-1 text-[11px] font-medium text-[var(--fl-sub)]">{t.cats}</div>
              )}
              {cats.map((c) => (
                <SubItem
                  key={c}
                  icon={CAT_ICON[c]}
                  label={ft[c]}
                  count={p.tasks.filter((x) => x.category === c).length}
                  active={p.categoryFilter === c}
                  onClick={() => go("all", c)}
                />
              ))}

              <div className="flex-1" />

              <div className="rounded-xl p-2.5 bg-[var(--fl-card)] fl-acrylic border border-[var(--fl-stroke)] space-y-1.5 shadow-xs">
                <div className="flex items-center justify-between gap-1 text-[10.5px] text-[var(--fl-sub)]">
                  <span className="truncate">{t.dl}</span>
                  <span className="tabular-nums font-medium shrink-0">
                    {activeCount} {p.locale === "ar" ? "نشط" : "active"}
                  </span>
                </div>
                <div className="text-sm font-semibold tabular-nums text-[var(--fl-text)]" dir="ltr">
                  {formatSpeed(speed)}
                </div>
                <Spark data={hist} color="var(--fl-accent)" series={p.ifaceSeries} compact />
                {p.ifaceSeries && p.ifaceSeries.length > 0 && (
                  <div className="pt-1 border-t border-[var(--fl-stroke)] space-y-1">
                    {p.ifaceSeries.slice(0, 3).map((s) => (
                      <div
                        key={s.id}
                        className="flex items-center justify-between gap-1 text-[10px] tabular-nums"
                        title={`${s.name}: ${formatSpeed(s.speedBps ?? 0)} · ${formatBytes(s.downloadedBytes ?? 0)}`}
                      >
                        <div className="flex items-center gap-1 min-w-0">
                          <span
                            className="w-1.5 h-1.5 rounded-full shrink-0"
                            style={{ backgroundColor: s.color }}
                          />
                          <span className="truncate text-[var(--fl-text)]" dir="auto">
                            {s.name}
                          </span>
                        </div>
                        <span className="font-mono-tabular text-[var(--fl-sub)] shrink-0" dir="ltr">
                          {formatSpeed(s.speedBps ?? 0)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </>
  );
}

interface BarProps {
  locale: Locale;
  activeView: WorkspaceView;
  subNavOpen: boolean;
  onToggleSubNav: () => void;
  searchQuery: string;
  onSearchChange: (v: string) => void;
  onOpenAddUrl: () => void;
  onPauseAll: () => void;
  onResumeAll: () => void;
  isMaximized: boolean;
  onMinimizeWindow: () => void;
  onToggleMaximizeWindow: () => void;
  onHideWindow: () => void;
  onQuitApp: () => void;
}

export function MotrixBar(p: BarProps) {
  const t = T[p.locale];
  const Ib = ({
    icon: I,
    label,
    onClick,
    primary,
  }: {
    icon: Ico;
    label: string;
    onClick: () => void;
    primary?: boolean;
  }) => (
    <motion.button
      type="button"
      title={label}
      aria-label={label}
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.92 }}
      transition={{ type: "spring", stiffness: 500, damping: 32 }}
      onClick={onClick}
      className={`fl-focus h-8 rounded-full flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
        primary
          ? "px-3.5 bg-[var(--fl-accent)] hover:bg-[var(--fl-accent-hover)] text-white text-[12.5px] font-medium shadow-sm"
          : "w-8 hover:bg-[var(--fl-stroke)] text-[var(--fl-sub)] hover:text-[var(--fl-text)]"
      }`}
    >
      <I size={15} />
      {primary && <span className="hidden sm:inline">{label}</span>}
    </motion.button>
  );

  const showBrandInBar = p.activeView !== "downloads" || !p.subNavOpen;

  const handleHeaderMouseDown = (e: MouseEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest("button, input, a, select, label")) return;
    window.electronRealm?.startDragging?.().catch(() => {});
  };

  const handleHeaderDoubleClick = (e: MouseEvent<HTMLElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest("button, input, a, select, label")) return;
    p.onToggleMaximizeWindow();
  };

  return (
    <header
      data-tauri-drag-region
      onMouseDown={handleHeaderMouseDown}
      onDoubleClick={handleHeaderDoubleClick}
      className="sticky top-0 z-20 flex items-center gap-2 px-3.5 h-12 bg-[var(--fl-bg)] fl-acrylic border-b border-[var(--fl-stroke)] select-none shrink-0"
    >
      {p.activeView === "downloads" && !p.subNavOpen && (
        <button
          type="button"
          onClick={p.onToggleSubNav}
          title={t.toggleSidebar}
          aria-label={t.toggleSidebar}
          className="hidden md:grid fl-focus w-8 h-8 rounded-lg place-items-center text-[var(--fl-sub)] hover:text-[var(--fl-text)] hover:bg-[var(--fl-stroke)] transition-colors cursor-pointer shrink-0"
        >
          <PanelLeftOpen size={16} className="rtl:rotate-180" />
        </button>
      )}

      {showBrandInBar && (
        <div data-tauri-drag-region className="flex items-center gap-2.5 shrink-0 pointer-events-none">
          <BrandLockup compact showIcon={false} />
          <span className="h-4 w-px bg-[var(--fl-stroke)]" aria-hidden="true" />
        </div>
      )}

      <h1
        data-tauri-drag-region
        className="text-[14.5px] font-semibold text-[var(--fl-text)] me-auto truncate cursor-default"
      >
        {t.titles[p.activeView as keyof typeof t.titles] ?? t.tasks}
      </h1>

      {p.activeView === "downloads" && (
        <label className="relative hidden sm:block w-44 lg:w-52 focus-within:w-60 transition-[width] duration-200">
          <Search size={13.5} className="absolute start-3 top-1/2 -translate-y-1/2 text-[var(--fl-sub)] pointer-events-none" />
          <input
            value={p.searchQuery}
            onChange={(e) => p.onSearchChange(e.target.value)}
            placeholder={t.search}
            className="fl-focus w-full h-8 ps-8 pe-3 text-[12px] rounded-full bg-[var(--fl-card)] border border-[var(--fl-stroke)] focus:border-[var(--fl-accent)] focus:bg-[var(--fl-input)] text-[var(--fl-text)] placeholder:text-[var(--fl-sub)] outline-none transition-colors"
          />
        </label>
      )}

      <Ib icon={Play} label={t.resume} onClick={p.onResumeAll} />
      <Ib icon={Pause} label={t.pause} onClick={p.onPauseAll} />
      <Ib icon={Plus} label={t.add} onClick={p.onOpenAddUrl} primary />

      {/* Integrated Frameless Window Controls + Quit */}
      <div className="flex items-center gap-0.5 ps-2 ms-0.5 border-s border-[var(--fl-stroke)] shrink-0">
        <button
          type="button"
          onClick={p.onQuitApp}
          title={t.winQuit}
          aria-label={t.winQuit}
          className="fl-focus h-7 px-2 rounded-lg inline-flex items-center gap-1 text-[11px] font-medium text-[var(--fl-sub)] hover:text-rose-500 hover:bg-rose-500/12 transition-colors cursor-pointer"
        >
          <Power size={13.5} />
          <span className="hidden xl:inline">{p.locale === "ar" ? "خروج" : "Quit"}</span>
        </button>

        <button
          type="button"
          onClick={p.onMinimizeWindow}
          title={t.winMinimize}
          aria-label={t.winMinimize}
          className="fl-focus w-7 h-7 rounded-lg grid place-items-center text-[var(--fl-sub)] hover:text-[var(--fl-text)] hover:bg-[var(--fl-stroke)] transition-colors cursor-pointer"
        >
          <Minus size={14} />
        </button>

        <button
          type="button"
          onClick={p.onToggleMaximizeWindow}
          title={p.isMaximized ? t.winRestore : t.winMaximize}
          aria-label={p.isMaximized ? t.winRestore : t.winMaximize}
          className="fl-focus w-7 h-7 rounded-lg grid place-items-center text-[var(--fl-sub)] hover:text-[var(--fl-text)] hover:bg-[var(--fl-stroke)] transition-colors cursor-pointer"
        >
          {p.isMaximized ? <Copy size={12.5} /> : <Square size={12.5} />}
        </button>

        <button
          type="button"
          onClick={p.onHideWindow}
          title={t.winHide}
          aria-label={t.winHide}
          className="fl-focus w-7 h-7 rounded-lg grid place-items-center text-[var(--fl-sub)] hover:text-rose-500 hover:bg-rose-500/15 transition-colors cursor-pointer"
        >
          <X size={14} />
        </button>
      </div>
    </header>
  );
}
```

### `src/components/fluent/MotrixTasks.tsx`

```tsx
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowDownUp,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  FileOutput,
  Filter,
  FolderSearch,
  Inbox,
  Layers,
  Link2,
  Pause,
  Play,
  Sparkles,
  Trash2,
} from "lucide-react";
import { CATEGORY_LABELS } from "../../i18n/translations";
import { DownloadCategory, DownloadTask, StateFilter } from "../../types/app";
import { formatBytes, formatEta, formatSpeed } from "../../utils/formatters";
import { CAT_ICON } from "./FluentNav";
import { Expanded, L, ST_COLOR, type Props } from "./FluentTransfers";

type SortMode = "newest" | "progress" | "speed" | "name";

const EXTRA_COPY = {
  ar: {
    compact: "عرض مبسط",
    detailed: "عرض مفصل",
    clearDone: "مسح المكتمل",
    sortNewest: "الأحدث",
    sortProgress: "التقدم",
    sortSpeed: "السرعة",
    sortName: "الاسم",
    all: "الكل",
    incomplete: "قيد التنفيذ",
    complete: "المكتملة",
    filterByType: "تصفية حسب النوع",
    allTypes: "كل الأنواع",
  },
  en: {
    compact: "Compact",
    detailed: "Detailed",
    clearDone: "Clear done",
    sortNewest: "Newest",
    sortProgress: "Progress",
    sortSpeed: "Speed",
    sortName: "Name",
    all: "All",
    incomplete: "Active",
    complete: "Done",
    filterByType: "Filter by type",
    allTypes: "All types",
  },
} as const;

const ALL_CATEGORIES: DownloadCategory[] = [
  "Videos",
  "Programs",
  "Compressed",
  "Documents",
  "Audio",
  "Other",
];

export function MotrixTasks(p: Props) {
  const l = L[p.locale];
  const ex = EXTRA_COPY[p.locale];
  const [dragging, setDragging] = useState(false);
  const [showSummaryAll, setShowSummaryAll] = useState(false);
  const [sortMode, setSortMode] = useState<SortMode>("newest");
  const [filterMenuOpen, setFilterMenuOpen] = useState(false);
  const filterWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!filterMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (filterWrapRef.current && !filterWrapRef.current.contains(e.target as Node)) {
        setFilterMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFilterMenuOpen(false);
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [filterMenuOpen]);

  const sortedTasks = useMemo(() => {
    const arr = [...p.tasks];
    if (sortMode === "name") {
      arr.sort((a, b) => a.fileName.localeCompare(b.fileName));
    } else if (sortMode === "progress") {
      arr.sort((a, b) => {
        const pa = a.totalBytes > 0 ? a.downloadedBytes / a.totalBytes : 0;
        const pb = b.totalBytes > 0 ? b.downloadedBytes / b.totalBytes : 0;
        return pb - pa;
      });
    } else if (sortMode === "speed") {
      arr.sort((a, b) => b.speedBps - a.speedBps);
    } else {
      arr.sort((a, b) => b.createdAt - a.createdAt);
    }
    return arr;
  }, [p.tasks, sortMode]);

  const completedCount = p.allTasks.filter((t) => t.status === "complete").length;
  const tabs: StateFilter[] = ["all", "incomplete", "complete"];

  const cycleSort = () => {
    const order: SortMode[] = ["newest", "progress", "speed", "name"];
    const next = order[(order.indexOf(sortMode) + 1) % order.length];
    setSortMode(next);
  };

  const sortLabel =
    sortMode === "newest"
      ? ex.sortNewest
      : sortMode === "progress"
      ? ex.sortProgress
      : sortMode === "speed"
      ? ex.sortSpeed
      : ex.sortName;

  return (
    <div
      className="relative flex-1 px-4 py-3 overflow-y-auto"
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const urls = (e.dataTransfer.getData("text/uri-list") || e.dataTransfer.getData("text/plain"))
          .split(/\s+/)
          .filter((u) => /^(https?:\/\/|magnet:\?)/i.test(u));
        if (urls.length) p.onDropUrls(urls);
      }}
    >
      {/* Sleek Task Toolbar: Filter Segmented Tabs + Sort + Compact/Detailed Toggle + Clear Done */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3.5 mb-3 border-b border-[var(--fl-stroke)]">
        <div role="tablist" className="inline-flex p-0.5 rounded-lg bg-[var(--fl-card)] border border-[var(--fl-stroke)]">
          {tabs.map((tab) => {
            const active = p.stateFilter === tab;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => p.onChangeStateFilter(tab)}
                className={`fl-focus relative h-7 px-3 text-xs rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  active ? "text-[var(--fl-text)] font-semibold" : "text-[var(--fl-sub)] hover:text-[var(--fl-text)]"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mx-tab-pill"
                    transition={{ type: "spring", stiffness: 460, damping: 34 }}
                    className="absolute inset-0 rounded-md bg-[var(--fl-bg)] shadow-xs"
                  />
                )}
                <span className="relative">{ex[tab]}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          {/* Icon-based Category Filter Dropdown */}
          {p.onSelectCategory && (
            <div ref={filterWrapRef} className="relative">
              <button
                type="button"
                onClick={() => setFilterMenuOpen((o) => !o)}
                title={
                  p.categoryFilter
                    ? `${ex.filterByType}: ${CATEGORY_LABELS[p.categoryFilter][p.locale]}`
                    : ex.filterByType
                }
                aria-label={ex.filterByType}
                aria-expanded={filterMenuOpen}
                className={`fl-focus relative h-8 w-8 rounded-lg grid place-items-center border transition-colors cursor-pointer ${
                  p.categoryFilter
                    ? "bg-[var(--fl-accent-soft)] text-[var(--fl-accent)] border-[var(--fl-accent)]/35"
                    : "bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] text-[var(--fl-sub)] hover:text-[var(--fl-text)] border-[var(--fl-stroke)]"
                }`}
              >
                {p.categoryFilter ? (
                  (() => {
                    const ActiveCatIcon = CAT_ICON[p.categoryFilter];
                    return <ActiveCatIcon size={14} />;
                  })()
                ) : (
                  <Filter size={14} />
                )}
                {p.categoryFilter && (
                  <span
                    aria-hidden="true"
                    className="absolute top-1 end-1 w-1.5 h-1.5 rounded-full bg-[var(--fl-accent)]"
                  />
                )}
              </button>

              <AnimatePresence>
                {filterMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.96 }}
                    transition={{ duration: 0.14 }}
                    className="absolute end-0 mt-1.5 z-30 w-52 rounded-xl border border-[var(--fl-stroke)] bg-[var(--fl-modal)] fl-acrylic shadow-xl py-1.5 text-xs"
                  >
                    <div className="px-3 py-1 text-[11px] font-medium text-[var(--fl-sub)] border-b border-[var(--fl-stroke)] mb-1">
                      {ex.filterByType}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        p.onSelectCategory?.(null);
                        setFilterMenuOpen(false);
                      }}
                      className={`w-full px-3 py-1.5 flex items-center gap-2.5 text-start hover:bg-[var(--fl-card-hover)] transition-colors cursor-pointer ${
                        !p.categoryFilter ? "text-[var(--fl-accent)] font-semibold" : "text-[var(--fl-text)]"
                      }`}
                    >
                      <Layers size={14} className="shrink-0" />
                      <span className="flex-1 truncate">{ex.allTypes}</span>
                      <span className="text-[11px] text-[var(--fl-sub)] tabular-nums">{p.allTasks.length}</span>
                      {!p.categoryFilter && <Check size={13} className="shrink-0" />}
                    </button>
                    {ALL_CATEGORIES.map((cat) => {
                      const CatIcon = CAT_ICON[cat];
                      const active = p.categoryFilter === cat;
                      const count = p.allTasks.filter((t) => t.category === cat).length;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => {
                            p.onSelectCategory?.(active ? null : cat);
                            setFilterMenuOpen(false);
                          }}
                          className={`w-full px-3 py-1.5 flex items-center gap-2.5 text-start hover:bg-[var(--fl-card-hover)] transition-colors cursor-pointer ${
                            active ? "text-[var(--fl-accent)] font-semibold" : "text-[var(--fl-text)]"
                          }`}
                        >
                          <CatIcon size={14} className="shrink-0" />
                          <span className="flex-1 truncate">{CATEGORY_LABELS[cat][p.locale]}</span>
                          <span className="text-[11px] text-[var(--fl-sub)] tabular-nums">{count}</span>
                          {active && <Check size={13} className="shrink-0" />}
                        </button>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          <button
            type="button"
            onClick={cycleSort}
            className="fl-focus h-8 px-2.5 rounded-lg inline-flex items-center gap-1.5 text-xs text-[var(--fl-sub)] hover:text-[var(--fl-text)] bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] border border-[var(--fl-stroke)] transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowDownUp size={13} />
            <span>{sortLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSummaryAll((v) => !v)}
            className={`fl-focus h-8 px-2.5 rounded-lg inline-flex items-center gap-1.5 text-xs border transition-colors cursor-pointer whitespace-nowrap ${
              showSummaryAll
                ? "bg-[var(--fl-accent-soft)] text-[var(--fl-accent)] border-[var(--fl-accent)]/30 font-medium"
                : "bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] text-[var(--fl-sub)] hover:text-[var(--fl-text)] border-[var(--fl-stroke)]"
            }`}
          >
            {showSummaryAll ? <Eye size={13} /> : <EyeOff size={13} />}
            <span>{showSummaryAll ? ex.detailed : ex.compact}</span>
          </button>

          {completedCount > 0 && p.onClearCompleted && (
            <button
              type="button"
              onClick={p.onClearCompleted}
              className="fl-focus h-8 px-2.5 rounded-lg inline-flex items-center gap-1.5 text-xs text-[var(--fl-sub)] hover:text-rose-500 bg-[var(--fl-card)] hover:bg-[var(--fl-card-hover)] border border-[var(--fl-stroke)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Trash2 size={13} />
              <span>{ex.clearDone}</span>
            </button>
          )}
        </div>
      </div>

      {sortedTasks.length === 0 && (
        <motion.button
          type="button"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          onClick={p.onOpenAddUrl}
          className="mx-auto mt-20 flex flex-col items-center gap-3 text-sm text-[var(--fl-sub)] hover:text-[var(--fl-accent)] transition cursor-pointer"
        >
          <Inbox size={52} strokeWidth={1.25} />
          <span>{l.empty}</span>
        </motion.button>
      )}

      <ul className="space-y-2">
        <AnimatePresence initial={false}>
          {sortedTasks.map((task: DownloadTask) => {
            const open = p.expandedId === task._id;
            const pct = task.totalBytes > 0 ? Math.min(100, (task.downloadedBytes / task.totalBytes) * 100) : 0;
            const Icon = CAT_ICON[task.category];
            const color = ST_COLOR[task.status];
            const running = task.status === "downloading";

            return (
              <motion.li
                layout="position"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                key={task._id}
                className={`rounded-xl border transition-colors ${
                  open
                    ? "bg-[var(--fl-card-hover)] border-[var(--fl-accent)]/35 shadow-sm"
                    : "bg-[var(--fl-card)]/70 hover:bg-[var(--fl-card)] border-[var(--fl-stroke)]"
                }`}
              >
                {/* Clean Minimal Row: File Icon + Name + Progress Bar + Play/Pause + Percentage + Expand Arrow */}
                <div className="flex items-center gap-3 px-3.5 py-2.5">
                  <div
                    className="w-9 h-9 rounded-lg grid place-items-center shrink-0"
                    style={{ background: `${color}18`, color }}
                  >
                    <Icon size={17.5} />
                  </div>

                  <div
                    role="button"
                    tabIndex={0}
                    aria-expanded={open}
                    onClick={() => p.onExpand(open ? null : task._id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        p.onExpand(open ? null : task._id);
                      }
                    }}
                    className="fl-focus flex-1 min-w-0 cursor-pointer rounded-md py-0.5"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-[13.5px] font-medium truncate text-[var(--fl-text)]" dir="auto">
                        {task.fileName}
                      </span>
                    </div>

                    <div className="mt-2 relative h-[3.5px] rounded-full bg-[var(--fl-stroke)] overflow-hidden">
                      <motion.div
                        className="h-full rounded-full relative overflow-hidden"
                        style={{ background: color }}
                        animate={{ width: `${pct}%` }}
                        transition={{ duration: 0.38, ease: "easeOut" }}
                      >
                        {running && (
                          <span
                            aria-hidden="true"
                            className="mx-shimmer absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/45 to-transparent"
                          />
                        )}
                      </motion.div>
                    </div>

                    {/* Optional inline summary ONLY when user explicitly toggles Detailed Mode, or error */}
                    {task.errorMessage && !open && (
                      <div className="mt-1 text-[11px] text-rose-500 truncate" dir="auto">
                        {task.errorMessage}
                      </div>
                    )}
                    <AnimatePresence initial={false}>
                      {showSummaryAll && !open && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.16 }}
                          className="overflow-hidden"
                        >
                          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 text-[11px] text-[var(--fl-sub)] tabular-nums">
                            <span style={{ color }}>{l.st[task.status]}</span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {formatBytes(task.downloadedBytes)} / {formatBytes(task.totalBytes)}
                            </span>
                            {running && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{formatSpeed(task.speedBps)}</span>
                                <span aria-hidden="true">·</span>
                                <span>
                                  {l.eta} {formatEta(task.etaSeconds)}
                                </span>
                              </>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Uniform 3-button action bar:
                      - Complete: Open File + Show in Folder + Delete
                      - Incomplete: Pause/Resume + Show in Folder + Delete */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    {task.status === "complete" ? (
                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.08 }}
                        whileTap={{ scale: 0.9 }}
                        title={l.openFile}
                        aria-label={l.openFile}
                        onClick={(e) => {
                          e.stopPropagation();
                          p.onSaveFile(task);
                        }}
                        className="fl-focus w-8 h-8 rounded-full grid place-items-center bg-[var(--fl-bg)] border border-[var(--fl-stroke)] text-[var(--fl-text)] hover:border-[var(--fl-accent)] hover:text-[var(--fl-accent)] transition-colors cursor-pointer shrink-0"
                      >
                        <FileOutput size={14.5} />
                      </motion.button>
                    ) : (
                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.08 }}
                        whileTap={{ scale: 0.9 }}
                        title={running ? l.pause : l.resume}
                        aria-label={running ? l.pause : l.resume}
                        onClick={(e) => {
                          e.stopPropagation();
                          running ? p.onPauseTask(task) : p.onResumeTask(task);
                        }}
                        className={`fl-focus w-8 h-8 rounded-full grid place-items-center transition-colors cursor-pointer shrink-0 ${
                          running
                            ? "bg-[var(--fl-accent-soft)] text-[var(--fl-accent)] hover:bg-[var(--fl-accent)] hover:text-white"
                            : "bg-[var(--fl-bg)] border border-[var(--fl-stroke)] text-[var(--fl-text)] hover:border-[var(--fl-accent)] hover:text-[var(--fl-accent)]"
                        }`}
                      >
                        {running ? <Pause size={14} /> : <Play size={14} className="ms-0.5" />}
                      </motion.button>
                    )}

                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.08 }}
                      whileTap={{ scale: 0.9 }}
                      title={l.showInFolder}
                      aria-label={l.showInFolder}
                      onClick={(e) => {
                        e.stopPropagation();
                        p.onOpenFolder?.(task);
                      }}
                      className="fl-focus w-8 h-8 rounded-full grid place-items-center bg-[var(--fl-bg)] border border-[var(--fl-stroke)] text-[var(--fl-text)] hover:border-[var(--fl-accent)] hover:text-[var(--fl-accent)] transition-colors cursor-pointer shrink-0"
                    >
                      <FolderSearch size={14.5} />
                    </motion.button>

                    <motion.button
                      type="button"
                      whileHover={{ scale: 1.08 }}
                      whileTap={{ scale: 0.9 }}
                      title={l.del}
                      aria-label={l.del}
                      onClick={(e) => {
                        e.stopPropagation();
                        p.onDeleteTask(task);
                      }}
                      className="fl-focus w-8 h-8 rounded-full grid place-items-center bg-[var(--fl-bg)] border border-[var(--fl-stroke)] text-[var(--fl-sub)] hover:border-rose-500/60 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 size={14.5} />
                    </motion.button>
                  </div>

                  {/* Percentage */}
                  <span className="w-10 text-end text-xs font-semibold tabular-nums shrink-0" style={{ color }}>
                    {pct.toFixed(0)}%
                  </span>

                  {/* Show More / Hide Details Arrow Button */}
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.08 }}
                    whileTap={{ scale: 0.9 }}
                    aria-expanded={open}
                    aria-label={open ? l.showLess : l.showMore}
                    title={open ? l.showLess : l.showMore}
                    onClick={(e) => {
                      e.stopPropagation();
                      p.onExpand(open ? null : task._id);
                    }}
                    className={`fl-focus w-8 h-8 rounded-full grid place-items-center transition-colors cursor-pointer shrink-0 ${
                      open
                        ? "bg-[var(--fl-accent-soft)] text-[var(--fl-accent)]"
                        : "hover:bg-[var(--fl-stroke)] text-[var(--fl-sub)] hover:text-[var(--fl-text)]"
                    }`}
                  >
                    <ChevronDown
                      size={16}
                      className={`transition-transform duration-200 ${open ? "rotate-180" : ""}`}
                    />
                  </motion.button>
                </div>

                {/* Expandable Details Drawer */}
                <AnimatePresence initial={false}>
                  {open && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ type: "spring", stiffness: 400, damping: 36 }}
                      className="overflow-hidden border-t border-[var(--fl-stroke)]"
                    >
                      <Expanded task={task} p={p} l={l} />
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>

      <AnimatePresence>
        {dragging && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-3 rounded-2xl border-2 border-dashed border-[var(--fl-accent)] bg-[var(--fl-accent-soft)] grid place-items-center pointer-events-none"
          >
            <div className="flex items-center gap-2 text-[var(--fl-accent)] font-medium">
              <Link2 size={18} />
              <span>{l.drop}</span>
              <Sparkles size={15} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
```

### `src/db/realmDatabase.ts`

```typescript
import {
  AppSettings,
  DownloadCategory,
  DownloadTask,
  ExclusionRule,
  InterfaceTrafficStat,
  NetworkInterfaceInfo,
  ScheduleJob,
  SegmentProgress,
} from "../types/app";

export type SchemaName = "DownloadTask" | "AppSettings" | "ExclusionRule" | "ScheduleJob";

export interface RealmSchemaDefinition {
  name: SchemaName;
  primaryKey: string;
  properties: Record<string, string>;
}

export const REALM_SCHEMAS: RealmSchemaDefinition[] = [
  {
    name: "DownloadTask",
    primaryKey: "_id",
    properties: {
      _id: "string",
      fileName: "string",
      url: "string",
      category: "string",
      status: "string",
      totalBytes: "int",
      downloadedBytes: "int",
      speedBps: "int",
      etaSeconds: "int",
      connections: "int",
      bandwidthLimitKbps: "int",
      lastTryAt: "int",
      createdAt: "int",
      savePath: "string",
      tempPath: "string",
      referer: "string?",
      cookiesJson: "string?",
      headersJson: "string?",
      segmentsJson: "string",
      interfaceStatsJson: "string?",
      isHls: "bool",
      convertToMp4: "bool",
      errorMessage: "string?",
      scheduledAt: "int?",
      mode: "string?",
      sha256: "string?",
      isTorrent: "bool?",
      torrentInfoHash: "string?",
      torrentTrackersJson: "string?",
      torrentFilesJson: "string?",
      torrentSelectedFilesJson: "string?",
      torrentBase64: "string?",
      peersCount: "int?",
      acceptRanges: "bool?",
      startedBySchedule: "bool?",
      formatId: "string?",
      isAudioOnly: "bool?",
      allowOverwrite: "bool?",
    },
  },
  {
    name: "AppSettings",
    primaryKey: "_id",
    properties: {
      _id: "string",
      maxConnections: "int",
      downloadDir: "string",
      tempDir: "string",
      globalBandwidthLimitKbps: "int",
      theme: "string",
      language: "string",
      uiVariant: "string?",
      proxyEnabled: "bool",
      proxyType: "string",
      proxyHost: "string",
      proxyPort: "int",
      proxyAuthEnabled: "bool",
      proxyAuthMethod: "string",
      proxyUsername: "string",
      proxyPassword: "string",
      systemProxyPac: "bool",
      pacUrl: "string",
      autoConvertMp4: "bool",
      minFileSizeKb: "int",
      organizeByCategory: "bool?",
      developerMode: "bool?",
      multiWanEnabled: "bool?",
      enabledInterfaceIpsJson: "string?",
      maxConcurrentDownloads: "int?",
      schedulerEnabled: "bool?",
      clipboardMonitorEnabled: "bool?",
      postDownloadAction: "string?",
      showIdmStartDialog: "bool?",
      showIdmProgressDialog: "bool?",
      showIdmCompleteDialog: "bool?",
    },
  },
  {
    name: "ExclusionRule",
    primaryKey: "_id",
    properties: {
      _id: "string",
      ruleType: "string",
      pattern: "string",
      enabled: "bool",
      createdAt: "int",
    },
  },
  {
    name: "ScheduleJob",
    primaryKey: "_id",
    properties: {
      _id: "string",
      name: "string",
      startTime: "string",
      stopTime: "string",
      bandwidthCapKbps: "int",
      repeat: "string",
      enabled: "bool",
      taskIdsJson: "string",
      createdAt: "int",
    },
  },
];

declare global {
  interface Window {
    electronRealm?: {
      isElectron: boolean;
      queryAll: <T>(schemaName: SchemaName) => Promise<T[]>;
      upsert: <T>(schemaName: SchemaName, doc: T) => Promise<T>;
      remove: (schemaName: SchemaName, id: string) => Promise<boolean>;
      clearSchema: (schemaName: SchemaName) => Promise<boolean>;
      exportSnapshot: () => Promise<Record<string, unknown[]>>;
      onIncomingWebSocketTask: (cb: (payload: unknown) => void) => () => void;
      onBridgeStatus?: (cb: (payload: { localPort10007Active: boolean }) => void) => () => void;
      onTrayPauseAll?: (cb: () => void) => () => void;
      getBridgeStatus?: () => Promise<{ localPort10007Active: boolean }>;
      consumePendingIncomingTasks?: () => Promise<unknown[]>;
      syncBridgeState?: (state: {
        interceptionPaused?: boolean;
        excludedDomains?: string[];
        excludedExtensions?: string[];
        minSizeKb?: number;
      }) => Promise<boolean>;
      getDefaultPaths?: () => Promise<{ downloadDir: string; tempDir: string; extensionDir: string }>;
      presentWindow?: () => Promise<boolean>;
      quitApp?: () => Promise<boolean>;
      openExtensionFolder?: () => Promise<boolean>;
      notifyNative?: (payload: { title?: string; body?: string }) => Promise<boolean>;
      applyProxy?: (cfg: AppSettings) => Promise<boolean>;
      selectDirectory: (defaultPath?: string) => Promise<string | null>;
      extractVideoFormats?: (url: string) => Promise<{
        isPlaylist?: boolean;
        title?: string;
        entries?: Array<{
          id?: string;
          title?: string;
          url?: string;
          duration?: number;
        }>;
        formats?: Array<{
          format_id?: string;
          ext?: string;
          height?: number;
          filesize?: number;
          url?: string;
          hasVideo?: boolean;
          hasAudio?: boolean;
          isAudioOnly?: boolean;
          isHls?: boolean;
        }>;
      }>;
      getNetworkInterfaces?: () => Promise<NetworkInterfaceInfo[]>;
      probeUrl?: (params: { url: string; referer?: string }) => Promise<{
        ok: boolean;
        status: number;
        finalUrl?: string;
        totalBytes: number;
        acceptRanges: boolean;
        contentType: string;
        fileName: string;
        error?: string;
      }>;
      streamRange?: (params: {
        url: string;
        start: number;
        end: number;
        referer?: string;
        localAddress?: string;
      }) => Promise<{ ok: boolean; status: number; dataBase64?: string; error?: string }>;
      startNativeDownload?: (params: {
        taskId: string;
        url: string;
        fileName: string;
        savePath: string;
        tempDir: string;
        connections: number;
        bandwidthLimitKbps: number;
        globalBandwidthLimitKbps: number;
        totalBytes?: number;
        referer?: string;
        cookiesJson?: string;
        headersJson?: string;
        formatId?: string;
        isAudioOnly?: boolean;
        isHls?: boolean;
        convertToMp4?: boolean;
        segments?: SegmentProgress[];
        boundInterfaceIps?: string[];
        allowOverwrite?: boolean;
      }) => Promise<{ ok: boolean; engine?: string; error?: string }>;
      updateNativeDownloadParams?: (params: {
        taskId?: string;
        bandwidthLimitKbps?: number;
        globalBandwidthLimitKbps?: number;
      }) => Promise<boolean>;
      pauseNativeDownload?: (taskId: string) => Promise<boolean>;
      cancelNativeDownload?: (taskId: string) => Promise<boolean>;
      onNativeDownloadProgress?: (
        cb: (payload: {
          taskId: string;
          downloadedBytes?: number;
          totalBytes?: number;
          acceptRanges?: boolean;
          speedBps?: number;
          etaSeconds?: number;
          segments?: SegmentProgress[];
          interfaceStats?: InterfaceTrafficStat[];
          done?: boolean;
          savePath?: string;
          fileName?: string;
          sha256?: string;
          errorCode?: number;
          error?: string;
        }) => void
      ) => () => void;
      prepareTempFile?: (params: {
        taskId: string;
        tempDir: string;
        savePath: string;
      }) => Promise<{ ok: boolean; tempFilePath?: string; error?: string }>;
      writeChunkAt?: (params: {
        tempFilePath: string;
        offset: number;
        dataBase64: string;
      }) => Promise<{ ok: boolean; error?: string }>;
      finalizeDiskFile?: (params: {
        tempFilePath: string;
        savePath: string;
      }) => Promise<{ ok: boolean; savePath?: string; sha256?: string; error?: string }>;
      openDownloadedFile?: (filePath: string) => Promise<boolean>;
      openContainingFolder?: (filePath: string) => Promise<boolean>;
      deleteTaskFiles?: (params: {
        savePath: string;
        tempPath?: string;
        isTorrent?: boolean;
      }) => Promise<boolean>;
      checkFileExists?: (filePath: string) => Promise<{
        exists: boolean;
        isDir: boolean;
        sizeBytes: number;
        suggestedPath: string;
        suggestedFileName: string;
      }>;
      checkSimultaneousConnections?: () => Promise<{
        supported: boolean;
        isFixed: boolean;
        rawValue?: number | null;
      }>;
      fixSimultaneousConnections?: () => Promise<{
        ok: boolean;
        isFixed: boolean;
        error?: string;
      }>;
      disableSimultaneousConnections?: () => Promise<{
        ok: boolean;
        isFixed: boolean;
        error?: string;
      }>;
      getAppVersion?: () => Promise<string>;
      checkMagnetHandler?: () => Promise<{
        isDefault: boolean;
        currentHandler: string;
        hasUserChoiceLock: boolean;
      }>;
      registerMagnetHandler?: () => Promise<{
        ok: boolean;
        isDefault: boolean;
        currentHandler: string;
        hasUserChoiceLock: boolean;
        needsWindowsDefaultPick?: boolean;
      }>;
      openDefaultAppsSettings?: () => Promise<boolean>;
      runPostDownloadAction?: (action: string) => Promise<boolean>;
      readClipboardText?: () => Promise<string>;
      startTorrentDownload?: (params: {
        taskId: string;
        sourceUri: string;
        saveDir: string;
        parentDir?: string;
        torrentName?: string;
        torrentBase64?: string;
        bandwidthLimitKbps?: number;
        selectedFileIndexes?: number[];
      }) => Promise<{ ok: boolean; engine: "aria2c" | "fallback"; error?: string }>;
      stopTorrentDownload?: (taskId: string) => Promise<boolean>;
      fetchTorrentMetadata?: (sourceUri: string) => Promise<{
        ok: boolean;
        infoHash?: string;
        torrentBase64?: string;
        error?: string;
      }>;
      openPopupDialog?: (
        kind: "start" | "complete" | "progress",
        payload: unknown,
        width?: number,
        height?: number
      ) => Promise<boolean>;
      getPopupPayload?: <T = unknown>(
        kind: "start" | "complete" | "progress"
      ) => Promise<T | null>;
      syncPopupPayload?: (
        kind: "start" | "complete" | "progress",
        payload: unknown
      ) => Promise<boolean>;
      resizePopupDialog?: (
        kind: "start" | "complete" | "progress",
        width: number,
        height: number,
        dock?: boolean
      ) => Promise<boolean>;
      readyPopupDialog?: (kind: "start" | "complete" | "progress") => Promise<boolean>;
      hidePopupDialog?: (kind: "start" | "complete" | "progress", auto?: boolean) => Promise<boolean>;
      dispatchPopupAction?: (eventName: string, data: unknown) => Promise<boolean>;
      submitPopupAction?: (eventName: string, data: unknown) => Promise<boolean>;
      onPopupPayload?: <T = unknown>(
        cb: (ev: { kind: "start" | "complete" | "progress"; payload: T }) => void
      ) => () => void;
      onPopupAction?: <T = unknown>(eventName: string, cb: (data: T) => void) => () => void;
      closeCurrentWindow?: () => Promise<void>;
      isTauri?: boolean;
      minimizeWindow?: () => Promise<void>;
      toggleMaximizeWindow?: () => Promise<boolean>;
      isWindowMaximized?: () => Promise<boolean>;
      hideWindow?: () => Promise<void>;
      showWindow?: () => Promise<void>;
      startDragging?: () => Promise<void>;
      onWindowResized?: (cb: () => void) => () => void;
      setWindowTheme?: (dark: boolean) => Promise<boolean>;
      onTorrentProgress?: (
        cb: (payload: {
          taskId: string;
          downloadedBytes: number;
          totalBytes: number;
          speedBps: number;
          peersCount: number;
          done?: boolean;
          sha256?: string;
          error?: string;
        }) => void
      ) => () => void;
    };
  }
}

export function classifyFileCategory(fileName: string, mimeType?: string): DownloadCategory {
  const lower = fileName.toLowerCase();
  const mime = (mimeType || "").toLowerCase();

  if (
    /\.(mp4|mkv|webm|avi|mov|flv|ts|m3u8|m4v)$/.test(lower) ||
    mime.startsWith("video/")
  ) {
    return "Videos";
  }
  if (/\.(mp3|wav|flac|aac|ogg|m4a|opus)$/.test(lower) || mime.startsWith("audio/")) {
    return "Audio";
  }
  if (/\.(zip|rar|7z|tar|gz|bz2|xz|iso)$/.test(lower) || mime.includes("zip") || mime.includes("compressed")) {
    return "Compressed";
  }
  if (/\.(pdf|doc|docx|xls|xlsx|ppt|pptx|txt|csv|md|epub)$/.test(lower) || mime.includes("pdf") || mime.startsWith("text/")) {
    return "Documents";
  }
  if (/\.(exe|msi|dmg|pkg|deb|rpm|appimage|apk|bat|sh)$/.test(lower)) {
    return "Programs";
  }
  return "Other";
}

export const CATEGORY_FOLDERS: Record<DownloadCategory, string> = {
  Videos: "Videos",
  Audio: "Audio",
  Compressed: "Compressed",
  Documents: "Documents",
  Programs: "Programs",
  Other: "Other",
};

export function buildTaskSavePath(
  baseDir: string,
  category: DownloadCategory,
  fileName: string,
  organizeByCategory = true
): string {
  const sep = baseDir.includes("\\") ? "\\" : "/";
  const cleanBase = baseDir.replace(/[\\/]+$/, "");
  if (!organizeByCategory) {
    return `${cleanBase}${sep}${fileName}`;
  }
  const folder = CATEGORY_FOLDERS[category] || "Other";
  return `${cleanBase}${sep}${folder}${sep}${fileName}`;
}

export function buildInitialSegments(totalBytes: number, connections: number, completedRatio = 0): SegmentProgress[] {
  const count = Math.max(1, Math.min(32, connections));
  const safeTotal = Math.max(count * 1024, totalBytes || 1024 * 1024);
  const chunkSize = Math.floor(safeTotal / count);
  const segments: SegmentProgress[] = [];

  for (let i = 0; i < count; i++) {
    const startByte = i * chunkSize;
    const endByte = i === count - 1 ? safeTotal - 1 : (i + 1) * chunkSize - 1;
    const segLen = endByte - startByte + 1;
    const downloadedBytes = Math.floor(segLen * Math.max(0, Math.min(1, completedRatio)));
    segments.push({
      index: i,
      startByte,
      endByte,
      downloadedBytes,
      state: completedRatio >= 1 ? "done" : completedRatio > 0 ? "paused" : "idle",
    });
  }
  return segments;
}

export const DEFAULT_SETTINGS: AppSettings = {
  _id: "default",
  maxConnections: 16,
  downloadDir: "C:\\Users\\User\\Downloads",
  tempDir: "C:\\Users\\User\\AppData\\Roaming\\FluxGet",
  globalBandwidthLimitKbps: 0,
  theme: "light",
  language: "ar",
  uiVariant: "precision",
  proxyEnabled: false,
  proxyType: "None",
  proxyHost: "127.0.0.1",
  proxyPort: 8080,
  proxyAuthEnabled: false,
  proxyAuthMethod: "Basic",
  proxyUsername: "DOMAIN\\user",
  proxyPassword: "",
  systemProxyPac: false,
  pacUrl: "",
  autoConvertMp4: true,
  minFileSizeKb: 64,
  organizeByCategory: true,
  developerMode: false,
  multiWanEnabled: false,
  enabledInterfaceIpsJson: "[]",
  maxConcurrentDownloads: 2,
  schedulerEnabled: true,
  clipboardMonitorEnabled: false,
  postDownloadAction: "none",
  showIdmStartDialog: true,
  showIdmProgressDialog: true,
  showIdmCompleteDialog: true,
};

function createDefaultExclusions(): ExclusionRule[] {
  const now = Date.now();
  return [
    {
      _id: "rule-dat",
      ruleType: "extension",
      pattern: ".dat",
      enabled: true,
      createdAt: now,
    },
    {
      _id: "rule-json",
      ruleType: "extension",
      pattern: ".json",
      enabled: true,
      createdAt: now,
    },
  ];
}

const DB_NAME = "fluxget_realm_local_v1";
const DB_VERSION = 1;

class RealmLocalDatabase {
  private idb: IDBDatabase | null = null;
  private memoryFallback: Map<SchemaName, Map<string, unknown>> | null = null;
  private listeners = new Set<() => void>();
  private initPromise: Promise<void> | null = null;

  public get runtimeMode(): "electron-realm" | "browser-indexeddb-realm" {
    return typeof window !== "undefined" && window.electronRealm?.isElectron
      ? "electron-realm"
      : "browser-indexeddb-realm";
  }

  public async init(): Promise<void> {
    if (this.initPromise) return this.initPromise;
    this.initPromise = this._openAndSeed();
    return this.initPromise;
  }

  private rawIdbGetAll<T>(schemaName: SchemaName): Promise<T[]> {
    if (!this.idb) return Promise.resolve([]);
    return new Promise<T[]>((resolve, reject) => {
      const tx = this.idb!.transaction(schemaName, "readonly");
      const store = tx.objectStore(schemaName);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result || []) as T[]);
      req.onerror = () => reject(req.error);
    });
  }

  private rawIdbPut<T>(schemaName: SchemaName, doc: T): Promise<void> {
    if (!this.idb) return Promise.resolve();
    return new Promise<void>((resolve, reject) => {
      const tx = this.idb!.transaction(schemaName, "readwrite");
      tx.objectStore(schemaName).put(doc);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  private initMemoryFallback() {
    this.memoryFallback = new Map();
    for (const schema of REALM_SCHEMAS) {
      this.memoryFallback.set(schema.name, new Map());
    }
    this.memoryFallback.get("AppSettings")!.set(DEFAULT_SETTINGS._id, DEFAULT_SETTINGS);
    for (const rule of createDefaultExclusions()) {
      this.memoryFallback.get("ExclusionRule")!.set(rule._id, rule);
    }
  }

  private async _openAndSeed(): Promise<void> {
    if (this.runtimeMode === "electron-realm" && window.electronRealm) {
      let defaultDownloadDir = DEFAULT_SETTINGS.downloadDir;
      let defaultTempDir = DEFAULT_SETTINGS.tempDir;
      if (window.electronRealm.getDefaultPaths) {
        try {
          const osPaths = await window.electronRealm.getDefaultPaths();
          if (osPaths?.downloadDir) defaultDownloadDir = osPaths.downloadDir;
          if (osPaths?.tempDir) defaultTempDir = osPaths.tempDir;
        } catch {
          // ignore
        }
      }
      const existingSettings = await window.electronRealm.queryAll<AppSettings>("AppSettings");
      if (existingSettings.length === 0) {
        await window.electronRealm.upsert("AppSettings", {
          ...DEFAULT_SETTINGS,
          downloadDir: defaultDownloadDir,
          tempDir: defaultTempDir,
        });
      } else if (existingSettings[0].downloadDir === DEFAULT_SETTINGS.downloadDir) {
        await window.electronRealm.upsert("AppSettings", {
          ...existingSettings[0],
          downloadDir: defaultDownloadDir,
          tempDir: defaultTempDir,
        });
      }
      const existingExclusions = await window.electronRealm.queryAll<ExclusionRule>("ExclusionRule");
      if (existingExclusions.length === 0) {
        for (const rule of createDefaultExclusions()) {
          await window.electronRealm.upsert("ExclusionRule", rule);
        }
      }
      return;
    }

    try {
      this.idb = await new Promise<IDBDatabase>((resolve, reject) => {
        if (typeof indexedDB === "undefined") {
          reject(new Error("IndexedDB unavailable"));
          return;
        }
        const timer = window.setTimeout(() => reject(new Error("IndexedDB open timeout")), 2500);
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          for (const schema of REALM_SCHEMAS) {
            if (!db.objectStoreNames.contains(schema.name)) {
              db.createObjectStore(schema.name, { keyPath: schema.primaryKey });
            }
          }
        };
        req.onsuccess = () => {
          window.clearTimeout(timer);
          resolve(req.result);
        };
        req.onerror = () => {
          window.clearTimeout(timer);
          reject(req.error || new Error("IndexedDB error"));
        };
      });

      const settings = await this.rawIdbGetAll<AppSettings>("AppSettings");
      if (settings.length === 0) {
        await this.rawIdbPut("AppSettings", DEFAULT_SETTINGS);
        for (const rule of createDefaultExclusions()) {
          await this.rawIdbPut("ExclusionRule", rule);
        }
      }
    } catch {
      this.idb = null;
      this.initMemoryFallback();
    }
  }

  public subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private notify() {
    for (const fn of this.listeners) fn();
  }

  public async objects<T>(schemaName: SchemaName): Promise<T[]> {
    await this.init();
    if (this.runtimeMode === "electron-realm" && window.electronRealm) {
      return window.electronRealm.queryAll<T>(schemaName);
    }
    if (this.memoryFallback) {
      return Array.from(this.memoryFallback.get(schemaName)?.values() || []) as T[];
    }
    return this.rawIdbGetAll<T>(schemaName);
  }

  public async upsert<T>(schemaName: SchemaName, doc: T, silent = false): Promise<T> {
    await this.init();
    if (this.runtimeMode === "electron-realm" && window.electronRealm) {
      const res = await window.electronRealm.upsert<T>(schemaName, doc);
      if (!silent) this.notify();
      return res;
    }
    if (this.memoryFallback) {
      const key = String((doc as Record<string, unknown>)._id || "");
      this.memoryFallback.get(schemaName)?.set(key, doc);
      if (!silent) this.notify();
      return doc;
    }
    await this.rawIdbPut(schemaName, doc);
    if (!silent) this.notify();
    return doc;
  }

  public async remove(schemaName: SchemaName, id: string): Promise<void> {
    await this.init();
    if (this.runtimeMode === "electron-realm" && window.electronRealm) {
      await window.electronRealm.remove(schemaName, id);
      this.notify();
      return;
    }
    if (this.memoryFallback) {
      this.memoryFallback.get(schemaName)?.delete(id);
      this.notify();
      return;
    }
    await new Promise<void>((resolve, reject) => {
      const tx = this.idb!.transaction(schemaName, "readwrite");
      tx.objectStore(schemaName).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    this.notify();
  }

  public async clearSchema(schemaName: SchemaName): Promise<void> {
    await this.init();
    if (this.runtimeMode === "electron-realm" && window.electronRealm) {
      await window.electronRealm.clearSchema(schemaName);
      this.notify();
      return;
    }
    if (this.memoryFallback) {
      this.memoryFallback.get(schemaName)?.clear();
      this.notify();
      return;
    }
    await new Promise<void>((resolve, reject) => {
      const tx = this.idb!.transaction(schemaName, "readwrite");
      tx.objectStore(schemaName).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    this.notify();
  }

  public async exportSnapshot(): Promise<Record<string, unknown[]>> {
    await this.init();
    if (this.runtimeMode === "electron-realm" && window.electronRealm) {
      return window.electronRealm.exportSnapshot();
    }
    const snapshot: Record<string, unknown[]> = {};
    for (const schema of REALM_SCHEMAS) {
      snapshot[schema.name] = await this.objects(schema.name);
    }
    return snapshot;
  }

  public async resetDatabase(): Promise<void> {
    for (const schema of REALM_SCHEMAS) {
      await this.clearSchema(schema.name);
    }
    let nextSettings = { ...DEFAULT_SETTINGS };
    if (this.runtimeMode === "electron-realm" && window.electronRealm?.getDefaultPaths) {
      try {
        const osPaths = await window.electronRealm.getDefaultPaths();
        if (osPaths?.downloadDir) nextSettings.downloadDir = osPaths.downloadDir;
        if (osPaths?.tempDir) nextSettings.tempDir = osPaths.tempDir;
      } catch {
        // ignore
      }
    }
    await this.upsert("AppSettings", nextSettings, true);
    for (const rule of createDefaultExclusions()) {
      await this.upsert("ExclusionRule", rule, true);
    }
    this.notify();
  }
}

export const realmDb = new RealmLocalDatabase();
```

### `src/engine/downloadEngine.ts`

```typescript
import { buildInitialSegments, realmDb } from "../db/realmDatabase";
import { AppSettings, DownloadTask, InterfaceTrafficStat, NetworkInterfaceInfo, SegmentProgress } from "../types/app";

interface ActiveRunner {
  taskId: string;
  aborted: boolean;
  realBuffers: Map<number, Uint8Array>;
  unsubTorrent?: () => void;
  unsubNative?: () => void;
}

const activeRunners = new Map<string, ActiveRunner>();
const completedBlobs = new Map<string, Blob>();

const MAX_STREAM_CHUNK_BYTES = 6 * 1024 * 1024;
const BROWSER_RAM_REAL_LIMIT_BYTES = 80 * 1024 * 1024;

export function parseEnabledInterfaceIps(settings: AppSettings): string[] {
  if (!settings.enabledInterfaceIpsJson) return [];
  try {
    const parsed = JSON.parse(settings.enabledInterfaceIpsJson);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string" && item.trim().length > 0)
      : [];
  } catch {
    return [];
  }
}

export async function fetchNetworkInterfaces(): Promise<NetworkInterfaceInfo[]> {
  try {
    if (typeof window !== "undefined" && window.electronRealm?.getNetworkInterfaces) {
      const list = await window.electronRealm.getNetworkInterfaces();
      return Array.isArray(list) ? list : [];
    }
    const res = await fetch("/api/network-interfaces");
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.interfaces) ? data.interfaces : [];
  } catch {
    return [];
  }
}

async function resolveActiveSelectedInterfaces(settings: AppSettings): Promise<NetworkInterfaceInfo[]> {
  if (!settings.multiWanEnabled) return [];
  const selectedIps = new Set(parseEnabledInterfaceIps(settings));
  if (selectedIps.size === 0) return [];
  const available = await fetchNetworkInterfaces();
  return available.filter((iface) => selectedIps.has(iface.address));
}

async function computeBlobSha256(blob: Blob): Promise<string | undefined> {
  try {
    if (typeof crypto === "undefined" || !crypto.subtle) return undefined;
    const buf = await blob.arrayBuffer();
    const digest = await crypto.subtle.digest("SHA-256", buf);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  } catch {
    return undefined;
  }
}

async function fetchRangeSubChunk(params: {
  url: string;
  start: number;
  end: number;
  referer?: string;
  cookiesJson?: string;
  headersJson?: string;
  localAddress?: string;
}): Promise<{ ok: boolean; status: number; bytes?: Uint8Array; error?: string }> {
  const res = await fetch("/api/stream-range", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    let errText = `HTTP ${res.status}`;
    try {
      const json = await res.json();
      if (json?.error) errText = String(json.error);
    } catch {
      // ignore non-json error body
    }
    return { ok: false, status: res.status, error: errText };
  }
  return {
    ok: true,
    status: res.status,
    bytes: new Uint8Array(await res.arrayBuffer()),
  };
}

async function fetchFullStream(params: {
  url: string;
  referer?: string;
  cookiesJson?: string;
  headersJson?: string;
}): Promise<{ ok: boolean; status: number; bytes?: Uint8Array; error?: string }> {
  const res = await fetch("/api/stream-full", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    let errText = `HTTP ${res.status}`;
    try {
      const json = await res.json();
      if (json?.error) errText = String(json.error);
    } catch {
      // ignore non-json error body
    }
    return { ok: false, status: res.status, error: errText };
  }
  return {
    ok: true,
    status: res.status,
    bytes: new Uint8Array(await res.arrayBuffer()),
  };
}

export function getCompletedBlob(taskId: string): Blob | undefined {
  return completedBlobs.get(taskId);
}

export function triggerDiskSave(task: DownloadTask) {
  if (typeof window !== "undefined" && window.electronRealm?.openDownloadedFile && task.savePath) {
    window.electronRealm.openDownloadedFile(task.savePath);
    return;
  }
  const blob = completedBlobs.get(task._id);
  if (!blob) return;
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = task.isHls && task.convertToMp4
    ? task.fileName.replace(/\.ts$/i, ".mp4")
    : task.fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function probeRemoteUrl(
  url: string,
  referer?: string,
  cookiesJson?: string,
  headersJson?: string
): Promise<{
  ok: boolean;
  status: number;
  finalUrl?: string;
  totalBytes: number;
  acceptRanges: boolean;
  contentType: string;
  fileName: string;
  error?: string;
}> {
  try {
    if (typeof window !== "undefined" && window.electronRealm?.probeUrl) {
      return await window.electronRealm.probeUrl({ url, referer });
    }
    const res = await fetch("/api/probe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url, referer, cookiesJson, headersJson }),
    });
    return await res.json();
  } catch (err) {
    return {
      ok: false,
      status: 0,
      totalBytes: 0,
      acceptRanges: false,
      contentType: "application/octet-stream",
      fileName: url.split("/").pop()?.split("?")[0] || "download.bin",
      error: err instanceof Error ? err.message : "Probe unreachable",
    };
  }
}

export function rebalanceSegmentsForConnections(
  task: DownloadTask,
  newConnections: number
): SegmentProgress[] {
  const clamped = Math.max(1, Math.min(32, newConnections));
  let segments: SegmentProgress[] = [];
  try {
    segments = JSON.parse(task.segmentsJson);
  } catch {
    segments = [];
  }
  if (!segments.length) {
    const ratio = task.totalBytes > 0 ? task.downloadedBytes / task.totalBytes : 0;
    return buildInitialSegments(task.totalBytes, clamped, ratio);
  }
  if (segments.length === clamped) return segments;

  const ratio = task.totalBytes > 0 ? task.downloadedBytes / task.totalBytes : 0;
  return buildInitialSegments(task.totalBytes, clamped, ratio);
}

export function stopDownloadTask(taskId: string) {
  const runner = activeRunners.get(taskId);
  if (runner) {
    runner.aborted = true;
    runner.unsubTorrent?.();
    runner.unsubNative?.();
    activeRunners.delete(taskId);
  }
  if (typeof window !== "undefined") {
    window.electronRealm?.cancelNativeDownload?.(taskId).catch(() => {});
    window.electronRealm?.stopTorrentDownload?.(taskId).catch(() => {});
  }
}

export async function pauseDownloadTask(task: DownloadTask) {
  const runner = activeRunners.get(task._id);
  if (runner) {
    runner.aborted = true;
    runner.unsubTorrent?.();
    runner.unsubNative?.();
    activeRunners.delete(task._id);
  }
  if (typeof window !== "undefined") {
    await window.electronRealm?.pauseNativeDownload?.(task._id).catch(() => {});
    window.electronRealm?.stopTorrentDownload?.(task._id).catch(() => {});
  }
  const latestAll = await realmDb.objects<DownloadTask>("DownloadTask");
  const latest = latestAll.find((t) => t._id === task._id);
  const baseTask =
    latest && (latest.downloadedBytes || 0) >= (task.downloadedBytes || 0) ? latest : task;
  const segs: SegmentProgress[] = JSON.parse(baseTask.segmentsJson || "[]").map((s: SegmentProgress) => ({
    ...s,
    state: s.state === "done" ? "done" : "paused",
  }));
  await realmDb.upsert("DownloadTask", {
    ...baseTask,
    status: "paused",
    speedBps: 0,
    startedBySchedule: false,
    lastTryAt: Date.now(),
    segmentsJson: JSON.stringify(segs),
  });
}

export async function startOrResumeDownloadTask(
  initialTask: DownloadTask,
  getLatestSettings: () => AppSettings,
  onNtlmAutoThrottle?: (taskId: string) => void
) {
  if (activeRunners.has(initialTask._id)) return;

  const settings = getLatestSettings();
  let effectiveConnections = Math.max(1, Math.min(32, initialTask.connections));

  // Auto-throttle threads when NTLM proxy auth is active
  if (
    settings.proxyEnabled &&
    settings.proxyAuthEnabled &&
    settings.proxyAuthMethod === "NTLM" &&
    effectiveConnections > 16
  ) {
    effectiveConnections = 12;
    onNtlmAutoThrottle?.(initialTask._id);
  }

  const rebalanced = rebalanceSegmentsForConnections(initialTask, effectiveConnections);
  const workingTask: DownloadTask = {
    ...initialTask,
    connections: effectiveConnections,
    status: "downloading",
    mode: "real",
    errorMessage: undefined,
    lastTryAt: Date.now(),
    segmentsJson: JSON.stringify(rebalanced),
  };

  await realmDb.upsert("DownloadTask", workingTask);

  // 1. BitTorrent / Magnet handler
  if (workingTask.isTorrent) {
    if (
      typeof window !== "undefined" &&
      window.electronRealm?.startTorrentDownload &&
      window.electronRealm?.onTorrentProgress
    ) {
      const parentDir =
        workingTask.savePath.replace(/[\\/][^\\/]+$/, "") || settings.downloadDir;
      let selectedFileIndexes: number[] | undefined;
      if (workingTask.torrentSelectedFilesJson) {
        try {
          const parsed = JSON.parse(workingTask.torrentSelectedFilesJson);
          if (Array.isArray(parsed) && parsed.length > 0) {
            selectedFileIndexes = parsed.filter((n): n is number => typeof n === "number" && n > 0);
          }
        } catch {
          selectedFileIndexes = undefined;
        }
      }
      const started = await window.electronRealm.startTorrentDownload({
        taskId: workingTask._id,
        sourceUri: workingTask.url,
        saveDir: workingTask.savePath,
        parentDir,
        torrentName: workingTask.fileName,
        torrentBase64: workingTask.torrentBase64,
        bandwidthLimitKbps: workingTask.bandwidthLimitKbps,
        selectedFileIndexes,
      });
      if (started.ok && started.engine === "aria2c") {
        runElectronTorrentTracker(workingTask);
        return;
      }
      await realmDb.upsert("DownloadTask", {
        ...workingTask,
        status: "paused",
        speedBps: 0,
        errorMessage: started.error || "BitTorrent engine unavailable",
      });
      return;
    }

    await realmDb.upsert("DownloadTask", {
      ...workingTask,
      status: "paused",
      speedBps: 0,
      errorMessage:
        settings.language === "ar"
          ? "تنزيل التورنت المباشر متاح في نسخة سطح المكتب (Windows)"
          : "BitTorrent downloads require the Windows desktop app",
    });
    return;
  }

  const activeInterfaces = await resolveActiveSelectedInterfaces(settings);

  // 2. Electron Native Direct-to-Disk Downloader (Zero Renderer Buffer RAM)
  if (
    typeof window !== "undefined" &&
    window.electronRealm?.startNativeDownload &&
    window.electronRealm?.onNativeDownloadProgress
  ) {
    await runElectronNativeDownload(workingTask, settings, activeInterfaces);
    return;
  }

  // 3. Web Sandbox Mode: Probe first, then download real HTTP bytes via /api/stream-range
  await runWebRealDownload(workingTask, getLatestSettings, activeInterfaces);
}

async function runElectronNativeDownload(
  task: DownloadTask,
  settings: AppSettings,
  boundInterfaces: NetworkInterfaceInfo[]
) {
  if (!window.electronRealm?.startNativeDownload || !window.electronRealm?.onNativeDownloadProgress) {
    return;
  }

  const runner: ActiveRunner = {
    taskId: task._id,
    aborted: false,
    realBuffers: new Map(),
  };

  let existingSegments: SegmentProgress[] = [];
  try {
    existingSegments = JSON.parse(task.segmentsJson || "[]");
  } catch {
    existingSegments = [];
  }

  let updating = false;
  type NativeEv = Parameters<
    Parameters<
      NonNullable<NonNullable<typeof window.electronRealm>["onNativeDownloadProgress"]>
    >[0]
  >[0];
  let queuedProgress: NativeEv | null = null;
  let terminalEvent: NativeEv | null = null;

  const processNativeEvent = async (ev: NativeEv) => {
    if (runner.aborted) return;

    const allTasks = await realmDb.objects<DownloadTask>("DownloadTask");
    const latest = allTasks.find((t) => t._id === task._id) || task;

    if (ev.done) {
      runner.aborted = true;
      runner.unsubNative?.();
      activeRunners.delete(task._id);
      const finalSegs: SegmentProgress[] = (
        ev.segments || JSON.parse(latest.segmentsJson || "[]")
      ).map((s: SegmentProgress) => ({
        ...s,
        downloadedBytes: s.endByte - s.startByte + 1,
        state: "done" as const,
      }));
      await realmDb.upsert("DownloadTask", {
        ...latest,
        status: "complete",
        savePath: ev.savePath || latest.savePath,
        fileName: ev.fileName || latest.fileName,
        totalBytes: ev.totalBytes ?? latest.totalBytes,
        downloadedBytes: ev.downloadedBytes ?? ev.totalBytes ?? latest.totalBytes,
        speedBps: 0,
        etaSeconds: 0,
        sha256: ev.sha256 || latest.sha256,
        segmentsJson: JSON.stringify(finalSegs),
        interfaceStatsJson:
          ev.interfaceStats && ev.interfaceStats.length > 0
            ? JSON.stringify(ev.interfaceStats.map((s) => ({ ...s, speedBps: 0 })))
            : latest.interfaceStatsJson,
        lastTryAt: Date.now(),
      });
      return;
    }

    if (ev.errorCode === 410 || ev.error) {
      runner.aborted = true;
      runner.unsubNative?.();
      activeRunners.delete(task._id);
      await realmDb.upsert("DownloadTask", {
        ...latest,
        status: ev.errorCode === 410 ? "error_410" : "paused",
        speedBps: 0,
        errorMessage: ev.error || "Download failed",
        lastTryAt: Date.now(),
      });
      return;
    }

    await realmDb.upsert("DownloadTask", {
      ...latest,
      downloadedBytes: ev.downloadedBytes ?? latest.downloadedBytes,
      totalBytes: ev.totalBytes && ev.totalBytes > 0 ? ev.totalBytes : latest.totalBytes,
      acceptRanges: ev.acceptRanges ?? latest.acceptRanges,
      speedBps: ev.speedBps ?? 0,
      etaSeconds: ev.etaSeconds ?? 0,
      segmentsJson: ev.segments ? JSON.stringify(ev.segments) : latest.segmentsJson,
      interfaceStatsJson:
        ev.interfaceStats && ev.interfaceStats.length > 0
          ? JSON.stringify(ev.interfaceStats)
          : latest.interfaceStatsJson,
      lastTryAt: Date.now(),
    });
  };

  const unsub = window.electronRealm.onNativeDownloadProgress((ev) => {
    if (ev.taskId !== task._id || runner.aborted) return;
    const isTerminal = Boolean(ev.done || ev.errorCode === 410 || ev.error);
    if (updating) {
      if (isTerminal) {
        terminalEvent = ev;
        queuedProgress = null;
      } else if (!terminalEvent) {
        queuedProgress = ev;
      }
      return;
    }
    updating = true;
    void (async () => {
      try {
        await processNativeEvent(ev);
        while ((terminalEvent || queuedProgress) && !runner.aborted) {
          const nextEv = terminalEvent ?? queuedProgress!;
          if (terminalEvent) {
            terminalEvent = null;
            queuedProgress = null;
          } else {
            queuedProgress = null;
          }
          await processNativeEvent(nextEv);
        }
      } finally {
        updating = false;
      }
    })();
  });

  runner.unsubNative = unsub;
  activeRunners.set(task._id, runner);

  const res = await window.electronRealm.startNativeDownload({
    taskId: task._id,
    url: task.url,
    fileName: task.fileName,
    savePath: task.savePath,
    tempDir: settings.tempDir,
    connections: task.connections,
    bandwidthLimitKbps: task.bandwidthLimitKbps,
    globalBandwidthLimitKbps: settings.globalBandwidthLimitKbps,
    totalBytes: task.totalBytes,
    referer: task.referer,
    cookiesJson: task.cookiesJson,
    headersJson: task.headersJson,
    formatId: task.formatId,
    isAudioOnly: task.isAudioOnly,
    isHls: task.isHls,
    convertToMp4: task.convertToMp4,
    segments: existingSegments,
    boundInterfaceIps: boundInterfaces.map((i) => i.address),
    allowOverwrite: task.allowOverwrite,
  });

  if (!res.ok) {
    runner.aborted = true;
    runner.unsubNative?.();
    activeRunners.delete(task._id);
    await realmDb.upsert("DownloadTask", {
      ...task,
      status: "paused",
      speedBps: 0,
      errorMessage: res.error || "Failed to start native download",
      lastTryAt: Date.now(),
    });
  }
}

function runElectronTorrentTracker(task: DownloadTask) {
  if (!window.electronRealm?.onTorrentProgress) return;
  const runner: ActiveRunner = {
    taskId: task._id,
    aborted: false,
    realBuffers: new Map(),
  };

  let updatingTorrent = false;
  type TorrentEv = Parameters<
    Parameters<
      NonNullable<NonNullable<typeof window.electronRealm>["onTorrentProgress"]>
    >[0]
  >[0];
  let queuedTorrent: TorrentEv | null = null;
  let terminalTorrent: TorrentEv | null = null;

  const processTorrentEvent = async (ev: TorrentEv) => {
    if (runner.aborted) return;
    const allTasks = await realmDb.objects<DownloadTask>("DownloadTask");
    const latest = allTasks.find((t) => t._id === task._id) || task;

    if (ev.done) {
      runner.aborted = true;
      runner.unsubTorrent?.();
      activeRunners.delete(task._id);
      const segs: SegmentProgress[] = JSON.parse(latest.segmentsJson || "[]").map((s: SegmentProgress) => ({
        ...s,
        downloadedBytes: s.endByte - s.startByte + 1,
        state: "done" as const,
      }));
      await realmDb.upsert("DownloadTask", {
        ...latest,
        status: "complete",
        downloadedBytes: latest.totalBytes,
        speedBps: 0,
        etaSeconds: 0,
        sha256: ev.sha256 || latest.sha256,
        segmentsJson: JSON.stringify(segs),
        lastTryAt: Date.now(),
      });
      return;
    }

    if (ev.error) {
      runner.aborted = true;
      runner.unsubTorrent?.();
      activeRunners.delete(task._id);
      await realmDb.upsert("DownloadTask", {
        ...latest,
        status: "paused",
        speedBps: 0,
        errorMessage: ev.error,
        lastTryAt: Date.now(),
      });
      return;
    }

    const total = ev.totalBytes > 0 ? ev.totalBytes : latest.totalBytes;
    const ratio = total > 0 ? Math.min(1, ev.downloadedBytes / total) : 0;
    const segs = buildInitialSegments(total, latest.connections, ratio);
    const remaining = Math.max(0, total - ev.downloadedBytes);
    await realmDb.upsert("DownloadTask", {
      ...latest,
      totalBytes: total,
      downloadedBytes: Math.min(total, ev.downloadedBytes),
      speedBps: ev.speedBps,
      peersCount: ev.peersCount,
      etaSeconds: ev.speedBps > 0 ? Math.ceil(remaining / ev.speedBps) : 0,
      segmentsJson: JSON.stringify(segs),
      lastTryAt: Date.now(),
    });
  };

  const unsub = window.electronRealm.onTorrentProgress((ev) => {
    if (ev.taskId !== task._id || runner.aborted) return;
    const isTerminal = Boolean(ev.done || ev.error);
    if (updatingTorrent) {
      if (isTerminal) {
        terminalTorrent = ev;
        queuedTorrent = null;
      } else if (!terminalTorrent) {
        queuedTorrent = ev;
      }
      return;
    }
    updatingTorrent = true;
    void (async () => {
      try {
        await processTorrentEvent(ev);
        while ((terminalTorrent || queuedTorrent) && !runner.aborted) {
          const nextEv = terminalTorrent ?? queuedTorrent!;
          if (terminalTorrent) {
            terminalTorrent = null;
            queuedTorrent = null;
          } else {
            queuedTorrent = null;
          }
          await processTorrentEvent(nextEv);
        }
      } finally {
        updatingTorrent = false;
      }
    })();
  });

  runner.unsubTorrent = unsub;
  activeRunners.set(task._id, runner);
}

async function runWebHlsDownload(
  initialTask: DownloadTask,
  runner: ActiveRunner
) {
  const manifestRes = await fetch("/api/hls-manifest", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      url: initialTask.url,
      referer: initialTask.referer,
      cookiesJson: initialTask.cookiesJson,
      headersJson: initialTask.headersJson,
    }),
  });
  const manifest = await manifestRes.json();
  if (runner.aborted) return;
  if (!manifest?.ok || !Array.isArray(manifest.segments) || manifest.segments.length === 0) {
    throw new Error(manifest?.error || "No HLS segments found in playlist");
  }

  const allUrls: string[] = manifest.initSegment
    ? [manifest.initSegment, ...manifest.segments]
    : [...manifest.segments];

  const totalCount = allUrls.length;
  const segBuffers = new Array<Uint8Array | undefined>(totalCount);
  const segProgress: SegmentProgress[] = allUrls.map((_, idx) => ({
    index: idx,
    startByte: idx * 1000,
    endByte: (idx + 1) * 1000 - 1,
    downloadedBytes: 0,
    state: "idle",
  }));

  let task: DownloadTask = {
    ...initialTask,
    totalBytes: totalCount * 1000,
    downloadedBytes: 0,
    segmentsJson: JSON.stringify(segProgress.slice(0, 32)),
  };
  await realmDb.upsert("DownloadTask", task);

  let nextIdx = 0;
  let totalRealBytes = 0;
  let completedCount = 0;

  const worker = async () => {
    while (!runner.aborted && nextIdx < totalCount) {
      const idx = nextIdx++;
      segProgress[idx].state = "active";
      const t0 = performance.now();
      const res = await fetchFullStream({
        url: allUrls[idx],
        referer: task.referer,
        cookiesJson: task.cookiesJson,
        headersJson: task.headersJson,
      });
      if (runner.aborted) return;
      if (!res.ok || !res.bytes) {
        throw new Error(res.error || `Segment ${idx + 1} failed (HTTP ${res.status})`);
      }

      segBuffers[idx] = res.bytes;
      totalRealBytes += res.bytes.byteLength;
      if (totalRealBytes > BROWSER_RAM_REAL_LIMIT_BYTES) {
        throw new Error("HLS stream exceeds 80 MB browser limit; use desktop app for large streams");
      }

      completedCount++;
      segProgress[idx].downloadedBytes = 1000;
      segProgress[idx].state = "done";

      const elapsed = Math.max(0.05, (performance.now() - t0) / 1000);
      const speedBps = Math.round(res.bytes.byteLength / elapsed);
      const estTotal = Math.round((totalRealBytes / completedCount) * totalCount);
      const remainingBytes = Math.max(0, estTotal - totalRealBytes);

      const allTasks = await realmDb.objects<DownloadTask>("DownloadTask");
      const latest = allTasks.find((t) => t._id === task._id) || task;
      await realmDb.upsert("DownloadTask", {
        ...latest,
        totalBytes: estTotal,
        downloadedBytes: totalRealBytes,
        speedBps,
        etaSeconds: speedBps > 0 ? Math.ceil(remainingBytes / speedBps) : 0,
        segmentsJson: JSON.stringify(segProgress.slice(0, 32)),
        lastTryAt: Date.now(),
      });
    }
  };

  const workerCount = Math.min(Math.max(1, task.connections), Math.min(8, totalCount));
  await Promise.all(Array.from({ length: workerCount }, () => worker()));
  if (runner.aborted) return;

  const orderedParts: BlobPart[] = [];
  for (let i = 0; i < totalCount; i++) {
    const chunk = segBuffers[i];
    if (chunk) orderedParts.push(new Uint8Array(chunk));
  }
  const blob = new Blob(orderedParts, { type: "video/mp2t" });
  completedBlobs.set(task._id, blob);
  const sha256 = await computeBlobSha256(blob);

  const allTasks = await realmDb.objects<DownloadTask>("DownloadTask");
  const latest = allTasks.find((t) => t._id === task._id) || task;
  await realmDb.upsert("DownloadTask", {
    ...latest,
    status: "complete",
    downloadedBytes: blob.size,
    totalBytes: blob.size,
    speedBps: 0,
    etaSeconds: 0,
    sha256,
    segmentsJson: JSON.stringify(segProgress.slice(0, 32).map((s) => ({ ...s, state: "done", downloadedBytes: 1000 }))),
    lastTryAt: Date.now(),
  });
  activeRunners.delete(task._id);
}

async function runWebRealDownload(
  initialTask: DownloadTask,
  getLatestSettings: () => AppSettings,
  boundInterfaces: NetworkInterfaceInfo[]
) {
  const runner: ActiveRunner = {
    taskId: initialTask._id,
    aborted: false,
    realBuffers: new Map(),
  };
  activeRunners.set(initialTask._id, runner);

  let task = initialTask;
  try {
    if (task.isHls || /\.m3u8(\?|$)/i.test(task.url)) {
      await runWebHlsDownload(task, runner);
      return;
    }

    if (!task.totalBytes || task.totalBytes <= 0 || !task.acceptRanges) {
      const probe = await probeRemoteUrl(
        task.url,
        task.referer,
        task.cookiesJson,
        task.headersJson
      );
      if (runner.aborted) return;
      if (!probe.ok) {
        throw new Error(probe.error || `HTTP ${probe.status || "Connection failed"}`);
      }
      const total = probe.totalBytes > 0 ? probe.totalBytes : task.totalBytes;
      if (total > BROWSER_RAM_REAL_LIMIT_BYTES) {
        throw new Error(
          getLatestSettings().language === "ar"
            ? "الملف أكبر من 80 ميجابايت؛ استخدم تطبيق Windows للحفظ المباشر على القرص"
            : "File exceeds 80 MB browser limit; use Windows desktop app for direct disk download"
        );
      }
      const conns = probe.acceptRanges && total > 0 ? task.connections : 1;
      const segs = buildInitialSegments(total, conns, 0);
      task = {
        ...task,
        fileName: probe.fileName || task.fileName,
        totalBytes: total,
        acceptRanges: probe.acceptRanges,
        connections: conns,
        segmentsJson: JSON.stringify(segs),
      };
      await realmDb.upsert("DownloadTask", task);
    }

    // Fallback when server does not support Range or Content-Length is unknown
    if (!task.acceptRanges || !task.totalBytes || task.totalBytes <= 0) {
      const fullRes = await fetchFullStream({
        url: task.url,
        referer: task.referer,
        cookiesJson: task.cookiesJson,
        headersJson: task.headersJson,
      });
      if (runner.aborted) return;
      if (!fullRes.ok || !fullRes.bytes) {
        throw new Error(fullRes.error || `HTTP ${fullRes.status}`);
      }
      const blob = new Blob([new Uint8Array(fullRes.bytes)]);
      completedBlobs.set(task._id, blob);
      const sha256 = await computeBlobSha256(blob);
      const allTasks = await realmDb.objects<DownloadTask>("DownloadTask");
      const latest = allTasks.find((t) => t._id === task._id) || task;
      await realmDb.upsert("DownloadTask", {
        ...latest,
        status: "complete",
        downloadedBytes: blob.size,
        totalBytes: blob.size,
        speedBps: 0,
        etaSeconds: 0,
        sha256,
        segmentsJson: JSON.stringify(
          buildInitialSegments(blob.size, 1, 1)
        ),
        lastTryAt: Date.now(),
      });
      activeRunners.delete(task._id);
      return;
    }

    const segments: SegmentProgress[] = JSON.parse(task.segmentsJson);
    let nextSegIdx = 0;
    const ifaceSpeedMap = new Map<string, number>();

    const buildWebInterfaceStats = (resetSpeed = false): InterfaceTrafficStat[] => {
      if (boundInterfaces.length === 0) return [];
      const totalsByIp = new Map<string, number>();
      for (const iface of boundInterfaces) {
        totalsByIp.set(iface.address, 0);
      }
      for (const s of segments) {
        if (s.interfaceIp) {
          totalsByIp.set(s.interfaceIp, (totalsByIp.get(s.interfaceIp) || 0) + s.downloadedBytes);
        }
      }
      const grandTotal = Math.max(
        1,
        Array.from(totalsByIp.values()).reduce((sum, n) => sum + n, 0)
      );
      return boundInterfaces
        .map((iface) => {
          const downloadedBytes = totalsByIp.get(iface.address) || 0;
          return {
            ip: iface.address,
            name: iface.name,
            type: iface.type,
            speedBps: resetSpeed ? 0 : ifaceSpeedMap.get(iface.address) || 0,
            downloadedBytes,
            sharePct: Math.round((downloadedBytes / grandTotal) * 100),
          };
        })
        .sort((a, b) => b.downloadedBytes - a.downloadedBytes);
    };

    const fetchNextSegment = async (workerIdx: number): Promise<void> => {
      const primaryIface =
        boundInterfaces.length > 0 ? boundInterfaces[workerIdx % boundInterfaces.length] : undefined;

      while (!runner.aborted && nextSegIdx < segments.length) {
        const idx = nextSegIdx++;
        const seg = segments[idx];
        if (seg.state === "done") continue;

        let activeIface = primaryIface;
        seg.state = "active";
        seg.interfaceIp = activeIface?.address;
        seg.interfaceName = activeIface?.name;

        const t0 = performance.now();
        const subChunks: Uint8Array[] = [];
        const segLen = seg.endByte - seg.startByte + 1;
        let cursor = seg.startByte;
        let segTotalLen = 0;

        while (cursor <= seg.endByte && !runner.aborted) {
          const subEnd = Math.min(seg.endByte, cursor + MAX_STREAM_CHUNK_BYTES - 1);
          let res = await fetchRangeSubChunk({
            url: task.url,
            start: cursor,
            end: subEnd,
            referer: task.referer,
            cookiesJson: task.cookiesJson,
            headersJson: task.headersJson,
            localAddress: activeIface?.address,
          });

          if (!res.ok && res.status !== 410 && activeIface) {
            activeIface = boundInterfaces.find((i) => i.address !== activeIface?.address);
            seg.interfaceIp = activeIface?.address;
            seg.interfaceName = activeIface?.name;
            res = await fetchRangeSubChunk({
              url: task.url,
              start: cursor,
              end: subEnd,
              referer: task.referer,
              cookiesJson: task.cookiesJson,
              headersJson: task.headersJson,
              localAddress: activeIface?.address,
            });
          }

          if (res.status === 410) {
            runner.aborted = true;
            activeRunners.delete(task._id);
            await realmDb.upsert("DownloadTask", {
              ...task,
              status: "error_410",
              speedBps: 0,
              errorMessage: "HTTP 410 Gone — Link expired",
            });
            return;
          }

          if (!res.ok || !res.bytes) {
            throw new Error(res.error || `HTTP ${res.status}`);
          }

          subChunks.push(res.bytes);
          segTotalLen += res.bytes.byteLength;
          cursor = subEnd + 1;
          seg.downloadedBytes = Math.min(segLen, segTotalLen);
        }

        if (runner.aborted) return;

        const mergedSeg = new Uint8Array(segTotalLen);
        let offset = 0;
        for (const c of subChunks) {
          mergedSeg.set(c, offset);
          offset += c.byteLength;
        }
        runner.realBuffers.set(idx, mergedSeg);
        seg.downloadedBytes = segLen;
        seg.state = "done";

        const elapsedSec = Math.max(0.05, (performance.now() - t0) / 1000);
        const segSpeed = Math.round(segLen / elapsedSec);
        if (activeIface?.address) {
          ifaceSpeedMap.set(activeIface.address, segSpeed);
        }
        const totalLiveSpeed =
          ifaceSpeedMap.size > 0
            ? Array.from(ifaceSpeedMap.values()).reduce((sum, v) => sum + v, 0)
            : segSpeed;
        const settings = getLatestSettings();
        const allTasks = await realmDb.objects<DownloadTask>("DownloadTask");
        const latest = allTasks.find((t) => t._id === task._id) || task;
        const limitKbps =
          latest.bandwidthLimitKbps > 0 ? latest.bandwidthLimitKbps : settings.globalBandwidthLimitKbps;
        if (limitKbps > 0) {
          const targetSec = segLen / (limitKbps * 1024);
          if (targetSec > elapsedSec) {
            await new Promise((r) => setTimeout(r, Math.min(2000, (targetSec - elapsedSec) * 1000)));
          }
        }

        const totalDone = segments.reduce((acc, s) => acc + s.downloadedBytes, 0);
        const remaining = Math.max(0, latest.totalBytes - totalDone);
        const webIfaceStats = buildWebInterfaceStats(false);
        await realmDb.upsert("DownloadTask", {
          ...latest,
          downloadedBytes: Math.min(latest.totalBytes, totalDone),
          speedBps: totalLiveSpeed,
          etaSeconds: totalLiveSpeed > 0 ? Math.ceil(remaining / totalLiveSpeed) : 0,
          segmentsJson: JSON.stringify(segments),
          interfaceStatsJson:
            webIfaceStats.length > 0 ? JSON.stringify(webIfaceStats) : latest.interfaceStatsJson,
          lastTryAt: Date.now(),
        });
      }
    };

    const workerCount = Math.min(task.connections, segments.length);
    await Promise.all(Array.from({ length: workerCount }, (_, workerIdx) => fetchNextSegment(workerIdx)));

    if (runner.aborted) return;

    const orderedParts: BlobPart[] = [];
    for (let i = 0; i < segments.length; i++) {
      const chunk = runner.realBuffers.get(i);
      if (chunk) orderedParts.push(new Uint8Array(chunk));
    }
    const blob = new Blob(orderedParts);
    completedBlobs.set(task._id, blob);
    const sha256 = await computeBlobSha256(blob);

    const allTasks = await realmDb.objects<DownloadTask>("DownloadTask");
    const latest = allTasks.find((t) => t._id === task._id) || task;
    const finalWebIfaceStats = buildWebInterfaceStats(true);
    await realmDb.upsert("DownloadTask", {
      ...latest,
      status: "complete",
      downloadedBytes: blob.size || latest.totalBytes,
      totalBytes: blob.size || latest.totalBytes,
      speedBps: 0,
      etaSeconds: 0,
      sha256,
      segmentsJson: JSON.stringify(segments.map((s) => ({ ...s, state: "done" }))),
      interfaceStatsJson:
        finalWebIfaceStats.length > 0
          ? JSON.stringify(finalWebIfaceStats)
          : latest.interfaceStatsJson,
      lastTryAt: Date.now(),
    });
    activeRunners.delete(task._id);
  } catch (err) {
    activeRunners.delete(task._id);
    if (runner.aborted) return;
    const allTasks = await realmDb.objects<DownloadTask>("DownloadTask");
    const latest = allTasks.find((t) => t._id === task._id) || task;
    await realmDb.upsert("DownloadTask", {
      ...latest,
      status: "paused",
      speedBps: 0,
      errorMessage: err instanceof Error ? err.message : "Download failed",
      lastTryAt: Date.now(),
    });
  }
}
```

### `src/i18n/translations.ts`

```typescript
import { DownloadCategory, Locale } from "../types/app";

export const CATEGORY_LABELS: Record<DownloadCategory, { ar: string; en: string }> = {
  Videos: { ar: "الفيديوهات", en: "Videos" },
  Audio: { ar: "الصوتيات", en: "Audio" },
  Compressed: { ar: "الأرشيفات المضغوطة", en: "Compressed" },
  Documents: { ar: "المستندات", en: "Documents" },
  Programs: { ar: "التطبيقات", en: "Programs" },
  Other: { ar: "المتفرقات", en: "Other" },
};

export const UI_COPY: Record<
  Locale,
  {
    appName: string;
    addUrl: string;
    options: string;
    pause: string;
    resume: string;
    delete: string;
    browsers: string;
    allDownloads: string;
    complete: string;
    incomplete: string;
    toolsNav: string;
    downloadsNav: string;
    schedulerNav: string;
    exclusionsNav: string;
    electronNav: string;
    searchPlaceholder: string;
    dropHint: string;
    colName: string;
    colSize: string;
    colStatus: string;
    colSpeed: string;
    colTimeLeft: string;
    colLastTry: string;
    emptyTitle: string;
    emptySubtitle: string;
    statusDownloading: string;
    statusPaused: string;
    statusComplete: string;
    statusError410: string;
    statusQueued: string;
    statusMerging: string;
    properties: string;
    inspectStatus: string;
    saveToDisk: string;
    copyUrl: string;
    expiredLinkHint: string;
    replaceUrl: string;
    apply: string;
    ok: string;
    cancel: string;
    close: string;
    generalTab: string;
    proxyTab: string;
    exclusionsTab: string;
    maxConnections: string;
    downloadDir: string;
    tempDir: string;
    limitBandwidth: string;
    unlimitedHint: string;
    ntlmWarning: string;
    wsConnected: string;
    wsLocalReady: string;
    realmEngineLabel: string;
  }
> = {
  ar: {
    appName: "FluxGet",
    addUrl: "إضافة رابط",
    options: "الإعدادات",
    pause: "إيقاف مؤقت",
    resume: "استئناف",
    delete: "حذف",
    browsers: "المتصفحات",
    allDownloads: "كل التنزيلات",
    complete: "المكتملة",
    incomplete: "غير المكتملة",
    toolsNav: "الأدوات المتقدمة",
    downloadsNav: "إدارة التنزيلات",
    schedulerNav: "المجدول الزمني",
    exclusionsNav: "قواعد الاستبعاد",
    electronNav: "Realm DB و Electron",
    searchPlaceholder: "ابحث بالاسم أو الرابط...",
    dropHint: "أسقط أي رابط أو ملف هنا لبدء التنزيل بالتجزئة الديناميكية",
    colName: "الاسم",
    colSize: "الحجم",
    colStatus: "الحالة",
    colSpeed: "السرعة",
    colTimeLeft: "الوقت المتبقي",
    colLastTry: "آخر محاولة",
    emptyTitle: "لا توجد تنزيلات في هذا القسم",
    emptySubtitle: "أضف رابطاً جديداً أو أسقط ملفاً للبدء.",
    statusDownloading: "جاري التنزيل",
    statusPaused: "متوقف مؤقتاً",
    statusComplete: "مكتمل",
    statusError410: "انتهت صلاحية الرابط (410)",
    statusQueued: "في الانتظار",
    statusMerging: "دمج مقاطع .ts",
    properties: "الخصائص واستبدال الرابط",
    inspectStatus: "نافذة حالة التنزيل",
    saveToDisk: "حفظ الملف",
    copyUrl: "نسخ الرابط",
    expiredLinkHint: "عند انتهاء صلاحية الرابط (HTTP 410 Gone)، استبدله بالرابط الجديد دون فقدان الأجزاء المحفوظة.",
    replaceUrl: "الرابط المحدّث",
    apply: "تطبيق",
    ok: "موافق",
    cancel: "إلغاء",
    close: "إغلاق",
    generalTab: "عام",
    proxyTab: "الوكيل والمصادقة",
    exclusionsTab: "الاستبعاد والحجم",
    maxConnections: "أقصى عدد اتصالات (1–32)",
    downloadDir: "مجلد التنزيلات",
    tempDir: "مجلد التخزين المؤقت",
    limitBandwidth: "تقييد السرعة (KB/s)",
    unlimitedHint: "0 = غير محدود",
    ntlmWarning: "تم تفعيل مصادقة NTLM: خُفّضت الخيوط تلقائياً إلى 12 لتفادي اختناق المصافحة.",
    wsConnected: "جسر WebSocket نشط",
    wsLocalReady: "127.0.0.1:10007",
    realmEngineLabel: "Realm DB محلي",
  },
  en: {
    appName: "FluxGet",
    addUrl: "Add URL",
    options: "Options",
    pause: "Pause",
    resume: "Resume",
    delete: "Delete",
    browsers: "Browsers",
    allDownloads: "All Downloads",
    complete: "Complete",
    incomplete: "Incomplete",
    toolsNav: "Advanced Tools",
    downloadsNav: "Downloads",
    schedulerNav: "Scheduler",
    exclusionsNav: "Exclusion Rules",
    electronNav: "Realm DB & Electron",
    searchPlaceholder: "Filter by file name or URL...",
    dropHint: "Drop any URL or file here to queue with Dynamic Segmentation",
    colName: "Name",
    colSize: "Size",
    colStatus: "Status",
    colSpeed: "Speed",
    colTimeLeft: "Time left",
    colLastTry: "Last try",
    emptyTitle: "No downloads in this view",
    emptySubtitle: "Add a URL or drop a link to begin.",
    statusDownloading: "Downloading",
    statusPaused: "Paused",
    statusComplete: "Complete",
    statusError410: "Link Expired (410)",
    statusQueued: "Queued",
    statusMerging: "Merging .ts",
    properties: "Properties & Replace URL",
    inspectStatus: "Download Status Window",
    saveToDisk: "Save File",
    copyUrl: "Copy URL",
    expiredLinkHint: "When a link expires (HTTP 410 Gone), replace it with a fresh URL to resume without losing saved segments.",
    replaceUrl: "Updated URL",
    apply: "Apply",
    ok: "OK",
    cancel: "Cancel",
    close: "Close",
    generalTab: "General",
    proxyTab: "Proxy & Auth",
    exclusionsTab: "Exclusions & Size",
    maxConnections: "Max Connections per Download (1–32)",
    downloadDir: "Download Directory",
    tempDir: "Temporary Directory",
    limitBandwidth: "Limit Bandwidth (KB/s)",
    unlimitedHint: "0 = unlimited",
    ntlmWarning: "NTLM Auth active: threads automatically capped to 12 to prevent handshake bottleneck.",
    wsConnected: "WebSocket Bridge Ready",
    wsLocalReady: "127.0.0.1:10007",
    realmEngineLabel: "Local Realm DB",
  },
};
```

### `src/index.css`

```css
@import "tailwindcss";
@custom-variant dark (&:where(.dark, .dark *));

@layer base {
  :root {
    --font-sans: "Plus Jakarta Sans", "IBM Plex Sans Arabic", system-ui, -apple-system, sans-serif;
    --font-mono: "JetBrains Mono", ui-monospace, SFMono-Regular, monospace;
    color-scheme: light;
    --mx-backdrop:
      radial-gradient(1200px 620px at 12% 8%, rgba(99, 102, 241, 0.22), transparent 60%),
      radial-gradient(900px 540px at 88% 14%, rgba(56, 189, 248, 0.18), transparent 58%),
      radial-gradient(900px 600px at 78% 92%, rgba(168, 85, 247, 0.15), transparent 60%),
      linear-gradient(135deg, #e8edf8 0%, #eef2fb 50%, #e4eaf6 100%);
  }

  .dark {
    color-scheme: dark;
    --mx-backdrop:
      radial-gradient(1100px 620px at 14% 10%, rgba(99, 102, 241, 0.24), transparent 60%),
      radial-gradient(900px 540px at 88% 12%, rgba(14, 165, 233, 0.16), transparent 58%),
      radial-gradient(880px 580px at 76% 90%, rgba(139, 92, 246, 0.14), transparent 62%),
      linear-gradient(135deg, #0d101c 0%, #131626 52%, #0e111d 100%);
  }

  html,
  body,
  #root {
    height: 100%;
    margin: 0;
    padding: 0;
    font-family: var(--font-sans);
    overflow: hidden;
  }

  /* Tauri transparent window outer shell stays transparent so rounded corners & frameless rail edges stay clean */
  body.tauri-glass,
  html:has(body.tauri-glass),
  body.tauri-glass #root {
    background: transparent !important;
  }

  /* Browser preview atmospheric backdrop behind frosted glass panels */
  body:not(.tauri-glass),
  .dark body:not(.tauri-glass) {
    background: var(--mx-backdrop);
  }
}

.font-mono-tabular {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

/* Subtle custom scrollbars */
::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}

::-webkit-scrollbar-track {
  background: transparent;
}

::-webkit-scrollbar-thumb {
  background: rgba(123, 125, 142, 0.34);
  border-radius: 3px;
}

::-webkit-scrollbar-thumb:hover {
  background: rgba(123, 125, 142, 0.58);
}

/* ===== Unified Glassmorphic Tokens (Light & Dark) ===== */
:root {
  --fl-bg: rgba(248, 250, 255, 0.74);
  --fl-modal: rgba(250, 251, 255, 0.88);
  --fl-nav: rgba(238, 242, 252, 0.56);
  --fl-card: rgba(255, 255, 255, 0.62);
  --fl-card-hover: rgba(255, 255, 255, 0.86);
  --fl-input: rgba(255, 255, 255, 0.78);
  --fl-stroke: rgba(18, 24, 48, 0.1);
  --fl-glass-rim: rgba(255, 255, 255, 0.65);
  --fl-text: #141726;
  --fl-sub: #4f556e;
  --fl-accent: #5b5bd6;
  --fl-accent-hover: #4c4cc4;
  --fl-accent-soft: rgba(91, 91, 214, 0.13);
}

.dark {
  --fl-bg: rgba(18, 20, 32, 0.72);
  --fl-modal: rgba(22, 24, 38, 0.88);
  --fl-nav: rgba(24, 27, 43, 0.56);
  --fl-card: rgba(255, 255, 255, 0.055);
  --fl-card-hover: rgba(255, 255, 255, 0.095);
  --fl-input: rgba(14, 16, 28, 0.68);
  --fl-stroke: rgba(255, 255, 255, 0.11);
  --fl-glass-rim: rgba(255, 255, 255, 0.12);
  --fl-text: #f0f2fa;
  --fl-sub: #a3a8c2;
  --fl-accent: #7f7ff2;
  --fl-accent-hover: #9090f7;
  --fl-accent-soft: rgba(127, 127, 242, 0.18);
}

@layer components {
  .fl-root {
    background: var(--fl-bg);
    color: var(--fl-text);
    font-family: "Plus Jakarta Sans", "IBM Plex Sans Arabic", "Segoe UI Variable", "Segoe UI", system-ui, sans-serif;
  }

  .fl-acrylic {
    backdrop-filter: blur(22px) saturate(165%);
    -webkit-backdrop-filter: blur(22px) saturate(165%);
  }

  .fl-glass-shell {
    box-shadow: inset 0 1px 0 var(--fl-glass-rim);
  }

  .mx-nav-surface {
    background-color: transparent;
    background-image: linear-gradient(var(--fl-nav), var(--fl-nav)), var(--mx-backdrop);
    background-attachment: scroll, fixed;
    background-size: auto, 100vw 100vh;
    background-repeat: no-repeat;
  }

  .mx-main-surface {
    background-color: transparent;
    background-image: linear-gradient(var(--fl-bg), var(--fl-bg)), var(--mx-backdrop);
    background-attachment: scroll, fixed;
    background-size: auto, 100vw 100vh;
    background-repeat: no-repeat;
  }

  .mx-modal-surface {
    background-color: transparent;
    background-image: linear-gradient(var(--fl-modal), var(--fl-modal)), var(--mx-backdrop);
    background-attachment: scroll, fixed;
    background-size: auto, 100vw 100vh;
    background-repeat: no-repeat;
  }
}

.fl-focus:focus-visible {
  outline: 2px solid var(--fl-accent);
  outline-offset: 2px;
}

/* ===== Motrix-inspired Glassmorphic Palette ===== */
.mx-root {
  --mx-rail: #1f2235;
  --fl-bg: rgba(247, 249, 255, 0.72);
  --fl-modal: rgba(250, 251, 255, 0.88);
  --fl-nav: rgba(238, 242, 252, 0.54);
  --fl-card: rgba(255, 255, 255, 0.64);
  --fl-card-hover: rgba(255, 255, 255, 0.88);
  --fl-input: rgba(255, 255, 255, 0.78);
  --fl-stroke: rgba(20, 24, 48, 0.1);
  --fl-glass-rim: rgba(255, 255, 255, 0.72);
  --fl-text: #151828;
  --fl-sub: #515770;
  --fl-accent: #5b5bd6;
  --fl-accent-hover: #4c4cc4;
  --fl-accent-soft: rgba(91, 91, 214, 0.12);
}

.dark .mx-root {
  --mx-rail: #10121e;
  --fl-bg: rgba(18, 20, 32, 0.70);
  --fl-modal: rgba(22, 24, 38, 0.88);
  --fl-nav: rgba(25, 27, 43, 0.54);
  --fl-card: rgba(255, 255, 255, 0.055);
  --fl-card-hover: rgba(255, 255, 255, 0.095);
  --fl-input: rgba(13, 15, 26, 0.72);
  --fl-stroke: rgba(255, 255, 255, 0.11);
  --fl-glass-rim: rgba(255, 255, 255, 0.11);
  --fl-text: #f0f2fa;
  --fl-sub: #a3a8c2;
  --fl-accent: #7f7ff2;
  --fl-accent-hover: #9090f7;
  --fl-accent-soft: rgba(127, 127, 242, 0.18);
}

@keyframes mx-progress-shimmer {
  0% {
    transform: translateX(-100%);
  }
  100% {
    transform: translateX(220%);
  }
}

.mx-shimmer {
  animation: mx-progress-shimmer 1.6s cubic-bezier(0.4, 0, 0.2, 1) infinite;
}
```

### `src/main.tsx`

```tsx
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import { InstallerApp } from "./components/InstallerApp";
import { StandalonePopupApp } from "./components/StandalonePopupApp";
import { initDesktopBridge } from "./bridge/tauriAdapter";
import "./index.css";

const searchParams =
  typeof window !== "undefined"
    ? new URLSearchParams(window.location.search)
    : new URLSearchParams();
const isInstallerMode = searchParams.get("installer") === "1";
const popupParam = searchParams.get("popup");
const popupKind =
  popupParam === "start" || popupParam === "complete" || popupParam === "progress"
    ? popupParam
    : null;

if (isInstallerMode) {
  createRoot(document.getElementById("root")!).render(<InstallerApp />);
} else {
  initDesktopBridge()
    .catch(() => {})
    .finally(() => {
      createRoot(document.getElementById("root")!).render(
        popupKind ? <StandalonePopupApp kind={popupKind} /> : <App />
      );
    });
}
```

### `src/types/app.ts`

```typescript
export type DownloadCategory =
  | "Videos"
  | "Audio"
  | "Compressed"
  | "Documents"
  | "Programs"
  | "Other";

export type DownloadStatus =
  | "downloading"
  | "paused"
  | "complete"
  | "error_410"
  | "queued"
  | "merging";

export type StateFilter = "all" | "complete" | "incomplete";

export type ProxyType = "None" | "HTTP" | "SOCKS5" | "PAC";
export type AuthMethod = "Basic" | "Digest" | "NTLM";
export type Locale = "ar" | "en";
export type PostDownloadAction = "none" | "openFolder" | "sleep" | "shutdown";

export interface TorrentFileEntry {
  index?: number;
  path: string;
  length: number;
}

export type NetworkInterfaceType = "wifi" | "ethernet" | "usb" | "other";

export interface NetworkInterfaceInfo {
  id: string;
  name: string;
  address: string;
  netmask: string;
  family: "IPv4" | "IPv6";
  mac: string;
  type: NetworkInterfaceType;
  cidr?: string | null;
}

export interface SegmentProgress {
  index: number;
  startByte: number;
  endByte: number;
  downloadedBytes: number;
  state: "idle" | "active" | "done" | "paused" | "error";
  interfaceIp?: string;
  interfaceName?: string;
}

export interface InterfaceTrafficStat {
  ip: string;
  name: string;
  type: NetworkInterfaceType;
  speedBps: number;
  downloadedBytes: number;
  sharePct?: number;
}

export interface DownloadTask {
  _id: string;
  fileName: string;
  url: string;
  category: DownloadCategory;
  status: DownloadStatus;
  totalBytes: number;
  downloadedBytes: number;
  speedBps: number;
  etaSeconds: number;
  connections: number; // 1..32
  bandwidthLimitKbps: number; // 0 = unlimited
  lastTryAt: number;
  createdAt: number;
  savePath: string;
  tempPath: string;
  referer?: string;
  cookiesJson?: string;
  headersJson?: string;
  segmentsJson: string; // JSON.stringify(SegmentProgress[])
  interfaceStatsJson?: string; // JSON.stringify(InterfaceTrafficStat[])
  isHls: boolean;
  convertToMp4: boolean;
  errorMessage?: string;
  scheduledAt?: number;
  mode?: "real" | "simulated";
  sha256?: string;
  isTorrent?: boolean;
  torrentInfoHash?: string;
  torrentTrackersJson?: string;
  torrentFilesJson?: string;
  torrentSelectedFilesJson?: string;
  torrentBase64?: string;
  peersCount?: number;
  acceptRanges?: boolean;
  startedBySchedule?: boolean;
  formatId?: string;
  isAudioOnly?: boolean;
  allowOverwrite?: boolean;
}

export type UiVariant = "precision" | "split" | "fluent";

export interface AppSettings {
  _id: "default";
  maxConnections: number; // 1..32
  downloadDir: string;
  tempDir: string;
  globalBandwidthLimitKbps: number; // 0 = unlimited
  theme: "light" | "dark";
  language: Locale;
  uiVariant?: UiVariant;
  proxyEnabled: boolean;
  proxyType: ProxyType;
  proxyHost: string;
  proxyPort: number;
  proxyAuthEnabled: boolean;
  proxyAuthMethod: AuthMethod;
  proxyUsername: string;
  proxyPassword: string;
  systemProxyPac: boolean;
  pacUrl: string;
  autoConvertMp4: boolean;
  minFileSizeKb: number;
  organizeByCategory?: boolean;
  developerMode?: boolean;
  multiWanEnabled?: boolean;
  enabledInterfaceIpsJson?: string;
  maxConcurrentDownloads?: number;
  schedulerEnabled?: boolean;
  clipboardMonitorEnabled?: boolean;
  postDownloadAction?: PostDownloadAction;
  showIdmStartDialog?: boolean;
  showIdmProgressDialog?: boolean;
  showIdmCompleteDialog?: boolean;
}

export interface ExclusionRule {
  _id: string;
  ruleType: "domain" | "extension";
  pattern: string;
  enabled: boolean;
  createdAt: number;
}

export interface ScheduleJob {
  _id: string;
  name: string;
  startTime: string; // HH:mm
  stopTime: string;  // HH:mm
  bandwidthCapKbps: number;
  repeat: "once" | "daily" | "weekdays";
  enabled: boolean;
  taskIdsJson: string;
  createdAt: number;
}

export type WorkspaceView = "downloads" | "scheduler" | "exclusions" | "electron";
```

### `src/utils/formatters.ts`

```typescript
import { Locale } from "../types/app";

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const val = bytes / Math.pow(1024, idx);
  return `${val >= 100 ? val.toFixed(0) : val >= 10 ? val.toFixed(1) : val.toFixed(2)} ${units[idx]}`;
}

export function formatSpeed(bps: number): string {
  if (!Number.isFinite(bps) || bps <= 0) return "—";
  const kbps = bps / 1024;
  if (kbps >= 1024) {
    return `${(kbps / 1024).toFixed(2)} MB/s`;
  }
  return `${Math.round(kbps)} KB/s`;
}

export function formatEta(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "—";
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  if (hrs > 0) {
    return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function formatLastTry(timestamp: number, locale: Locale): string {
  if (!timestamp) return "—";
  const now = new Date();
  const date = new Date(timestamp);
  const isToday =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (isToday) {
    return locale === "ar"
      ? `اليوم ${date.toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" })}`
      : `Today ${date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false })}`;
  }

  return date.toLocaleDateString(locale === "ar" ? "ar-EG" : "en-US", {
    month: "short",
    day: "numeric",
  });
}

export function parseSegmentsSafely(segmentsJson: string) {
  try {
    const parsed = JSON.parse(segmentsJson);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function isHashOrGenericFilename(name?: string | null): boolean {
  const clean = (name || "").trim();
  if (!clean) return true;
  const low = clean.toLowerCase();
  if (["download", "download.bin", "file.bin", "blob", "index.html"].includes(low)) {
    return true;
  }
  const hasRealExt = /\.[a-z0-9]{1,8}$/i.test(clean);
  if (!hasRealExt) {
    if (/^[a-f0-9-]{20,}$/i.test(clean) || /^[a-z0-9_-]{24,}$/i.test(clean)) {
      return true;
    }
  }
  return false;
}

function parseDispName(disp: string): string {
  if (!disp) return "";
  const starMatch = disp.match(/filename\*\s*=\s*(?:UTF-8''|utf-8'')?["']?([^"';\r\n]+)["']?/i);
  if (starMatch?.[1]) {
    try {
      return decodeURIComponent(starMatch[1].trim()).split(/[\\/]/).pop() || "";
    } catch {
      return starMatch[1].trim().split(/[\\/]/).pop() || "";
    }
  }
  const plainMatch = disp.match(/filename\s*=\s*["']?([^"';\r\n]+)["']?/i);
  if (plainMatch?.[1]) {
    const raw = plainMatch[1].trim();
    try {
      return (raw.includes("%") ? decodeURIComponent(raw) : raw).split(/[\\/]/).pop() || "";
    } catch {
      return raw.split(/[\\/]/).pop() || "";
    }
  }
  return "";
}

export function extractReadableUrlFilename(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    for (const key of ["rscd", "response-content-disposition", "content-disposition"]) {
      const v = u.searchParams.get(key);
      if (v) {
        const parsed = parseDispName(v);
        if (parsed && !isHashOrGenericFilename(parsed)) return parsed;
      }
    }
    for (const key of ["filename", "file", "name", "download"]) {
      const v = u.searchParams.get(key);
      if (v && !isHashOrGenericFilename(v) && !/^https?:/i.test(v)) {
        return v.split(/[\\/]/).pop() || "";
      }
    }
    const seg = u.pathname.split("/").filter(Boolean).pop() || "";
    let decoded = seg;
    try {
      decoded = decodeURIComponent(seg);
    } catch {
      decoded = seg;
    }
    return decoded;
  } catch {
    return rawUrl.split("/").pop()?.split("?")[0] || "";
  }
}
```

### `src/utils/sound.ts`

```typescript
let sharedAudioCtx: AudioContext | null = null;
let lastPlayedAt = 0;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === "closed") {
    sharedAudioCtx = new Ctx();
  }
  return sharedAudioCtx;
}

export function primeNotificationAudio(): void {
  try {
    const ctx = getAudioContext();
    if (ctx && ctx.state === "suspended") {
      void ctx.resume().catch(() => {});
    }
  } catch {
    // Ignore audio context restriction errors
  }
}

/**
 * Plays a very short (~160ms), subtle two-note notification pop/chime
 * similar to modern chat/task-complete alerts.
 */
export function playDownloadCompleteSound(): void {
  try {
    const nowMs = Date.now();
    if (nowMs - lastPlayedAt < 500) return;
    lastPlayedAt = nowMs;

    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => {});
    }

    const t0 = ctx.currentTime + 0.01;

    // Note 1: soft crisp pop (B5 ~988 Hz, 55ms)
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = "sine";
    osc1.frequency.setValueAtTime(987.77, t0);
    gain1.gain.setValueAtTime(0.0001, t0);
    gain1.gain.exponentialRampToValueAtTime(0.14, t0 + 0.012);
    gain1.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.075);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(t0);
    osc1.stop(t0 + 0.08);

    // Note 2: bright short resolution (E6 ~1319 Hz, ~110ms)
    const t1 = t0 + 0.06;
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = "sine";
    osc2.frequency.setValueAtTime(1318.51, t1);
    gain2.gain.setValueAtTime(0.0001, t1);
    gain2.gain.exponentialRampToValueAtTime(0.16, t1 + 0.012);
    gain2.gain.exponentialRampToValueAtTime(0.0001, t1 + 0.13);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(t1);
    osc2.stop(t1 + 0.14);
  } catch {
    // Ignore playback errors in restricted environments
  }
}
```

### `src/utils/torrentParser.ts`

```typescript
import { TorrentFileEntry } from "../types/app";

export interface ParsedTorrentMetadata {
  infoHash: string;
  name: string;
  totalSize: number;
  pieceLength: number;
  piecesCount: number;
  trackers: string[];
  files: TorrentFileEntry[];
  sourceUri: string;
  torrentBase64?: string;
}

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function base64ToArrayBuffer(b64: string): ArrayBuffer {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

type BencodeValue =
  | number
  | Uint8Array
  | BencodeValue[]
  | { [key: string]: BencodeValue };

interface DecodeResult {
  value: BencodeValue;
  nextIndex: number;
  infoStart?: number;
  infoEnd?: number;
}

const utf8Decoder = new TextDecoder("utf-8", { fatal: false });

function bytesToUtf8(bytes: Uint8Array): string {
  return utf8Decoder.decode(bytes);
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function decodeBencode(buf: Uint8Array, start = 0): DecodeResult {
  if (start >= buf.length) {
    throw new Error("Unexpected end of bencode stream");
  }
  const ch = buf[start];

  // Integer: i<num>e
  if (ch === 0x69) {
    const endIdx = buf.indexOf(0x65, start + 1);
    if (endIdx < 0) throw new Error("Unterminated bencode integer");
    const numStr = bytesToUtf8(buf.subarray(start + 1, endIdx));
    return { value: Number(numStr), nextIndex: endIdx + 1 };
  }

  // List: l...e
  if (ch === 0x6c) {
    const arr: BencodeValue[] = [];
    let idx = start + 1;
    let infoStart: number | undefined;
    let infoEnd: number | undefined;
    while (idx < buf.length && buf[idx] !== 0x65) {
      const res = decodeBencode(buf, idx);
      arr.push(res.value);
      if (res.infoStart !== undefined) {
        infoStart = res.infoStart;
        infoEnd = res.infoEnd;
      }
      idx = res.nextIndex;
    }
    if (buf[idx] !== 0x65) throw new Error("Unterminated bencode list");
    return { value: arr, nextIndex: idx + 1, infoStart, infoEnd };
  }

  // Dictionary: d...e
  if (ch === 0x64) {
    const dict: { [key: string]: BencodeValue } = {};
    let idx = start + 1;
    let infoStart: number | undefined;
    let infoEnd: number | undefined;

    while (idx < buf.length && buf[idx] !== 0x65) {
      const keyRes = decodeBencode(buf, idx);
      if (!(keyRes.value instanceof Uint8Array)) {
        throw new Error("Bencode dictionary key must be bytes");
      }
      const key = bytesToUtf8(keyRes.value);
      const valStart = keyRes.nextIndex;
      const valRes = decodeBencode(buf, valStart);
      dict[key] = valRes.value;

      if (key === "info" && infoStart === undefined) {
        infoStart = valStart;
        infoEnd = valRes.nextIndex;
      } else if (valRes.infoStart !== undefined && infoStart === undefined) {
        infoStart = valRes.infoStart;
        infoEnd = valRes.infoEnd;
      }
      idx = valRes.nextIndex;
    }
    if (buf[idx] !== 0x65) throw new Error("Unterminated bencode dictionary");
    return { value: dict, nextIndex: idx + 1, infoStart, infoEnd };
  }

  // Byte string: <len>:<bytes>
  const colonIdx = buf.indexOf(0x3a, start);
  if (colonIdx < 0) throw new Error("Invalid bencode string length");
  const len = parseInt(bytesToUtf8(buf.subarray(start, colonIdx)), 10);
  if (!Number.isFinite(len) || len < 0) throw new Error("Invalid bencode string length value");
  const dataStart = colonIdx + 1;
  const dataEnd = dataStart + len;
  if (dataEnd > buf.length) throw new Error("Bencode byte string out of bounds");
  return { value: buf.subarray(dataStart, dataEnd), nextIndex: dataEnd };
}

function asString(v: BencodeValue | undefined): string {
  return v instanceof Uint8Array ? bytesToUtf8(v) : "";
}

function asDict(v: BencodeValue | undefined): { [key: string]: BencodeValue } | null {
  if (!v || typeof v !== "object" || Array.isArray(v) || v instanceof Uint8Array) return null;
  return v;
}

export async function parseTorrentBuffer(buffer: ArrayBuffer, fallbackName = "torrent_download"): Promise<ParsedTorrentMetadata> {
  const bytes = new Uint8Array(buffer);
  const decoded = decodeBencode(bytes, 0);
  const root = asDict(decoded.value);
  if (!root) throw new Error("Invalid .torrent root structure");

  const info = asDict(root.info);
  if (!info || decoded.infoStart === undefined || decoded.infoEnd === undefined) {
    throw new Error("Missing info dictionary in .torrent file");
  }

  const infoSlice = bytes.subarray(decoded.infoStart, decoded.infoEnd);
  const hashBuf = await crypto.subtle.digest("SHA-1", new Uint8Array(infoSlice));
  const infoHash = bytesToHex(new Uint8Array(hashBuf));

  const name = asString(info.name) || fallbackName.replace(/\.torrent$/i, "");
  const pieceLength = typeof info["piece length"] === "number" ? info["piece length"] : 262144;
  const piecesRaw = info.pieces instanceof Uint8Array ? info.pieces : new Uint8Array(0);
  const piecesCount = Math.floor(piecesRaw.length / 20);

  const files: TorrentFileEntry[] = [];
  let totalSize = 0;

  if (Array.isArray(info.files)) {
    let idx = 1;
    for (const f of info.files) {
      const fDict = asDict(f);
      if (!fDict) continue;
      const length = typeof fDict.length === "number" ? fDict.length : 0;
      const pathParts = Array.isArray(fDict.path) ? fDict.path.map(asString).filter(Boolean) : [];
      files.push({
        index: idx++,
        path: pathParts.join("/") || "file.bin",
        length,
      });
      totalSize += length;
    }
  } else {
    const length = typeof info.length === "number" ? info.length : 0;
    files.push({ index: 1, path: name, length });
    totalSize = length;
  }

  const trackerSet = new Set<string>();
  const primaryAnnounce = asString(root.announce);
  if (primaryAnnounce) trackerSet.add(primaryAnnounce);
  if (Array.isArray(root["announce-list"])) {
    for (const tier of root["announce-list"]) {
      if (Array.isArray(tier)) {
        for (const t of tier) {
          const s = asString(t);
          if (s) trackerSet.add(s);
        }
      }
    }
  }

  const trackers = Array.from(trackerSet);
  const trQuery = trackers.map((t) => `&tr=${encodeURIComponent(t)}`).join("");
  const sourceUri = `magnet:?xt=urn:btih:${infoHash}&dn=${encodeURIComponent(name)}${trQuery}`;

  return {
    infoHash,
    name,
    totalSize,
    pieceLength,
    piecesCount,
    trackers,
    files,
    sourceUri,
    torrentBase64: arrayBufferToBase64(buffer),
  };
}

export function parseMagnetUri(uri: string): ParsedTorrentMetadata {
  const trimmed = uri.trim();
  if (!/^magnet:\?/i.test(trimmed)) {
    throw new Error("Invalid magnet URI");
  }
  const queryStr = trimmed.slice(trimmed.indexOf("?") + 1);
  const params = new URLSearchParams(queryStr);
  const xts = params.getAll("xt");
  let infoHash = "";
  for (const xt of xts) {
    const match = xt.match(/^urn:btih:([a-zA-Z0-9]+)$/i);
    if (match) {
      infoHash = match[1].toLowerCase();
      break;
    }
  }
  if (!infoHash) {
    throw new Error("Magnet URI missing xt=urn:btih infohash");
  }

  const dn = params.get("dn")?.trim() || `torrent_${infoHash.slice(0, 8)}`;
  const xlRaw = Number(params.get("xl") || "0");
  const totalSize = Number.isFinite(xlRaw) && xlRaw > 0 ? xlRaw : 0;
  const trackers = params.getAll("tr").filter(Boolean);

  return {
    infoHash,
    name: dn,
    totalSize,
    pieceLength: 262144,
    piecesCount: totalSize > 0 ? Math.ceil(totalSize / 262144) : 0,
    trackers,
    files: totalSize > 0 ? [{ path: dn, length: totalSize }] : [],
    sourceUri: trimmed,
  };
}

export function isTorrentOrMagnetInput(value: string): boolean {
  const trimmed = value.trim();
  return /^magnet:\?xt=urn:btih:/i.test(trimmed) || /\.torrent(\?|$)/i.test(trimmed);
}
```

### `src/utils/updater.ts`

```typescript
export const APP_VERSION = "2.0.0";
export const GITHUB_REPO = "mosalah15/FluxGet";
export const GITHUB_RELEASES_PAGE = `https://github.com/${GITHUB_REPO}/releases`;

export interface UpdateCheckResult {
  ok: boolean;
  currentVersion: string;
  latestVersion: string;
  hasUpdate: boolean;
  releaseName?: string;
  releaseNotes?: string;
  publishedAt?: string;
  downloadUrl?: string;
  downloadFileName?: string;
  htmlUrl: string;
  error?: string;
}

export function normalizeVersion(raw: string): string {
  return (raw || "").trim().replace(/^v/i, "");
}

export function compareVersions(a: string, b: string): number {
  const pa = normalizeVersion(a)
    .split(".")
    .map((n) => parseInt(n.replace(/\D.*$/, ""), 10) || 0);
  const pb = normalizeVersion(b)
    .split(".")
    .map((n) => parseInt(n.replace(/\D.*$/, ""), 10) || 0);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i++) {
    const da = pa[i] ?? 0;
    const db = pb[i] ?? 0;
    if (da > db) return 1;
    if (da < db) return -1;
  }
  return 0;
}

export async function getRunningAppVersion(): Promise<string> {
  try {
    if (typeof window !== "undefined" && window.electronRealm?.getAppVersion) {
      const v = await window.electronRealm.getAppVersion();
      if (v && v.trim()) return normalizeVersion(v);
    }
  } catch {
    // ignore
  }
  return APP_VERSION;
}

interface GitHubAsset {
  name?: string;
  browser_download_url?: string;
}

export async function checkForFluxGetUpdate(
  explicitVersion?: string
): Promise<UpdateCheckResult> {
  const currentVersion = normalizeVersion(explicitVersion || (await getRunningAppVersion()));
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), 10000);

  try {
    const res = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/releases/latest`, {
      headers: { Accept: "application/vnd.github+json" },
      signal: ctrl.signal,
    });

    if (res.status === 404) {
      // Fallback to tags if no formal GitHub release is published yet
      const tagsRes = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/tags?per_page=1`, {
        headers: { Accept: "application/vnd.github+json" },
        signal: ctrl.signal,
      });
      if (tagsRes.ok) {
        const tags = (await tagsRes.json()) as Array<{ name?: string }>;
        const latestTag = normalizeVersion(tags?.[0]?.name || currentVersion);
        return {
          ok: true,
          currentVersion,
          latestVersion: latestTag,
          hasUpdate: compareVersions(latestTag, currentVersion) > 0,
          htmlUrl: GITHUB_RELEASES_PAGE,
        };
      }
    }

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const data = (await res.json()) as {
      tag_name?: string;
      name?: string;
      body?: string;
      published_at?: string;
      html_url?: string;
      assets?: GitHubAsset[];
    };

    const latestVersion = normalizeVersion(data.tag_name || data.name || currentVersion);
    const assets = Array.isArray(data.assets) ? data.assets : [];

    // Prefer our custom FluxGet-Setup-*-win64.exe, then any .exe/.msi, then portable zip
    const preferredAsset =
      assets.find((a) => /fluxget-setup.*\.exe$/i.test(a.name || "")) ||
      assets.find((a) => /\.exe$/i.test(a.name || "")) ||
      assets.find((a) => /\.msi$/i.test(a.name || "")) ||
      assets.find((a) => /portable.*\.zip$/i.test(a.name || ""));

    return {
      ok: true,
      currentVersion,
      latestVersion,
      hasUpdate: compareVersions(latestVersion, currentVersion) > 0,
      releaseName: data.name || `FluxGet v${latestVersion}`,
      releaseNotes: data.body || "",
      publishedAt: data.published_at,
      downloadUrl: preferredAsset?.browser_download_url,
      downloadFileName: preferredAsset?.name,
      htmlUrl: data.html_url || GITHUB_RELEASES_PAGE,
    };
  } catch (err) {
    return {
      ok: false,
      currentVersion,
      latestVersion: currentVersion,
      hasUpdate: false,
      htmlUrl: GITHUB_RELEASES_PAGE,
      error: err instanceof Error ? err.message : String(err),
    };
  } finally {
    window.clearTimeout(timer);
  }
}
```

### `.env.example`

```
# Environment variables for FluxGet
# Set GEMINI_API_KEY if using server-side @google/genai features
GEMINI_API_KEY=
```

### `.gitignore`

```
node_modules/
build/
dist/
coverage/
.DS_Store
*.log
.env*
!.env.example
```

### `README.md`

```markdown
<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/cc8f70f5-6fa1-46e6-90c5-4afae0a99719

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`
```

### `metadata.json`

```json
{
  "name": "FluxGet",
  "description": "FluxGet: a modern download manager built with Tauri v2 — dynamic HTTP segmentation, HLS merger, yt-dlp video extraction, local WebSocket bridge, Realm DB persistence and a Chrome companion extension.",
  "requestFramePermissions": [],
  "majorCapabilities": ["MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API"]
}
```

### `public/favicon.svg`

```xml
<svg width="64" height="64" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="fluxget-bg" x1="3" y1="2" x2="29" y2="30" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#7C7CFF" />
      <stop offset="52%" stop-color="#5B5BD6" />
      <stop offset="100%" stop-color="#3B3BA8" />
    </linearGradient>
    <linearGradient id="fluxget-arrow" x1="20" y1="13" x2="20" y2="24" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#A5F3FC" />
      <stop offset="100%" stop-color="#67E8F9" />
    </linearGradient>
  </defs>
  <rect x="2" y="2" width="28" height="28" rx="8.5" fill="url(#fluxget-bg)" />
  <rect x="2.6" y="2.6" width="26.8" height="26.8" rx="7.9" stroke="white" stroke-opacity="0.22" stroke-width="1.2" />
  <path
    d="M9.2 10.2C9.2 9.4268 9.8268 8.8 10.6 8.8H21.8C22.5732 8.8 23.2 9.4268 23.2 10.2C23.2 10.9732 22.5732 11.6 21.8 11.6H12.2V14.7H15.8C16.5732 14.7 17.2 15.3268 17.2 16.1C17.2 16.8732 16.5732 17.5 15.8 17.5H12.2V22.2C12.2 22.9732 11.5732 23.6 10.8 23.6H10.6C9.8268 23.6 9.2 22.9732 9.2 22.2V10.2Z"
    fill="white"
  />
  <path d="M20.1 14.3V21.7" stroke="url(#fluxget-arrow)" stroke-width="2.5" stroke-linecap="round" />
  <path d="M16.9 19.1L20.1 22.4L23.3 19.1" stroke="url(#fluxget-arrow)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
</svg>
```
