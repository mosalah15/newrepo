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
const BRIDGE_PORTS = [10007, 10008, 10009, 10010, 10011, 10012, 10013, 10014, 10015, 10016];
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
          isHls: Boolean(parsed.isHls),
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

  let localPort10007Active = false;
  let activeBridgePort: number | null = null;

  uiWss.on("connection", (ws) => {
    uiSockets.add(ws);
    ws.send(
      JSON.stringify({
        type: "bridge-status",
        localPort10007Active,
        port: activeBridgePort,
        endpoint: `ws://127.0.0.1:${activeBridgePort || BRIDGE_PORTS[0]}/download`,
      })
    );
    ws.on("message", (data) => {
      handleIncomingDownloadMessage(data.toString("utf-8"), "web-extension-sim");
    });
    ws.on("close", () => {
      uiSockets.delete(ws);
    });
  });

  // Attempt to bind the local HTTP+WebSocket bridge across candidate ports 10007..10016
  const tryBindBridgePort = (candidatePort: number): Promise<boolean> =>
    new Promise((resolve) => {
      const bridgeHttpServer = http.createServer(async (req, res) => {
        res.setHeader("Access-Control-Allow-Origin", "*");
        res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
        res.setHeader("Access-Control-Allow-Headers", "Content-Type");
        if (req.method === "OPTIONS") {
          res.writeHead(204);
          res.end();
          return;
        }

        const reqUrl = new URL(req.url || "/", `http://127.0.0.1:${candidatePort}`);
        if (req.method === "GET" && reqUrl.pathname === "/status") {
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(
            JSON.stringify({
              app: "FluxGet",
              ok: true,
              connected: true,
              port: candidatePort,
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
            handleIncomingDownloadMessage(raw, `127.0.0.1:${candidatePort}`);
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
          handleIncomingDownloadMessage(data.toString("utf-8"), `127.0.0.1:${candidatePort}`);
        });
      });

      let settled = false;
      bridgeHttpServer.once("error", () => {
        if (settled) return;
        settled = true;
        try {
          bridgeWss.close();
          bridgeHttpServer.close();
        } catch {
          // ignore cleanup failure
        }
        resolve(false);
      });
      bridgeHttpServer.listen(candidatePort, "127.0.0.1", () => {
        if (settled) return;
        settled = true;
        resolve(true);
      });
    });

  for (const candidatePort of BRIDGE_PORTS) {
    if (await tryBindBridgePort(candidatePort)) {
      activeBridgePort = candidatePort;
      localPort10007Active = true;
      break;
    }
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

      let response: Response | null = null;
      let finalUrl = safeUrl;
      let headError: unknown = null;

      const headController = new AbortController();
      const headTimeout = setTimeout(() => headController.abort(), 5000);
      try {
        const headAttempt = await safeFetch(safeUrl, {
          method: "HEAD",
          headers,
          signal: headController.signal,
        });
        response = headAttempt.response;
        finalUrl = headAttempt.finalUrl;
      } catch (err) {
        headError = err;
      } finally {
        clearTimeout(headTimeout);
      }

      const headDisp = response?.headers.get("content-disposition") || "";
      const headLen = parseInt(response?.headers.get("content-length") || "0", 10) || 0;
      const headSeg = finalUrl.pathname.split("/").filter(Boolean).pop() || "";
      const needsRangeFallback =
        !response ||
        !response.ok ||
        response.status === 405 ||
        response.status === 501 ||
        response.status === 403 ||
        headLen <= 0 ||
        (!headDisp && isHashOrGenericName(headSeg));

      if (needsRangeFallback) {
        const rangeController = new AbortController();
        const rangeTimeout = setTimeout(() => rangeController.abort(), 6000);
        try {
          const rangeAttempt = await safeFetch(finalUrl, {
            method: "GET",
            headers: { ...headers, Range: "bytes=0-0" },
            signal: rangeController.signal,
          });
          if (!response || rangeAttempt.response.status === 206 || rangeAttempt.response.ok) {
            response = rangeAttempt.response;
            finalUrl = rangeAttempt.finalUrl;
          }
        } catch (rangeErr) {
          if (!response) {
            throw headError instanceof Error
              ? headError
              : rangeErr instanceof Error
              ? rangeErr
              : new Error("Probe failed");
          }
        } finally {
          clearTimeout(rangeTimeout);
        }
      }

      if (!response) {
        throw headError instanceof Error ? headError : new Error("Probe failed");
      }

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
              format: contentType.includes("mpegurl") || contentType.includes("dash+xml") ? "mp4" : contentType.startsWith("audio/") ? "m4a" : "mp4",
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
      const regex = /https?:\/\/[^\s"'<>\\]+?\.(?:mp4|webm|m3u8|mpd|mp3|m4a)(?:[?#][^\s"'<>\\]*)?/gi;
      let m: RegExpExecArray | null;
      while ((m = regex.exec(text)) !== null && foundUrls.size < 12) {
        foundUrls.add(m[0]);
      }

      const ogVideoMatch = text.match(/<meta[^>]+property=["']og:video(?::url)?["'][^>]+content=["']([^"']+)["']/i);
      if (ogVideoMatch?.[1] && /^https?:\/\//i.test(ogVideoMatch[1])) {
        foundUrls.add(ogVideoMatch[1]);
      }

      const streams = Array.from(foundUrls).map((streamUrl) => {
        const pathLow = streamUrl.split(/[?#]/)[0].toLowerCase();
        const lower = streamUrl.toLowerCase();
        const isHlsStream = pathLow.endsWith(".m3u8") || pathLow.endsWith(".mpd");
        const isAudio = pathLow.endsWith(".m4a") || pathLow.endsWith(".mp3");
        const format = isHlsStream ? "MP4" : pathLow.endsWith(".webm") ? "webm" : isAudio ? "m4a" : "mp4";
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
          mimeType: pathLow.endsWith(".mpd")
            ? "application/dash+xml"
            : isHlsStream
            ? "application/x-mpegURL"
            : isAudio
            ? "audio/mp4"
            : "video/mp4",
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
