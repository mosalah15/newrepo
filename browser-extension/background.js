const BRIDGE_PORTS = [10007, 10008, 10009, 10010, 10011, 10012, 10013, 10014, 10015, 10016];
let cachedBridgePort = 0;
let inFlightBridgeDiscovery = null;
let bypassActive = false;
let startupGraceUntil = 0;
const processedDownloadIds = new Set();

chrome.runtime.onStartup.addListener(() => {
  startupGraceUntil = Date.now() + 4500;
});

async function probeBridgePort(port, timeoutMs = 600) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`http://127.0.0.1:${port}/status`, {
      method: "GET",
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    if (!data || data.app !== "FluxGet") return null;
    return { port, data };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function invalidateBridgePort() {
  cachedBridgePort = 0;
  try {
    await chrome.storage.local.remove("bridgePort");
  } catch {
    // ignore storage errors
  }
}

async function discoverBridgePort(forceRefresh = false) {
  if (!forceRefresh && cachedBridgePort > 0) {
    return cachedBridgePort;
  }
  if (!forceRefresh) {
    try {
      const stored = await chrome.storage.local.get({ bridgePort: 0 });
      const candidate = Number(stored?.bridgePort || 0);
      if (BRIDGE_PORTS.includes(candidate)) {
        const hit = await probeBridgePort(candidate, 500);
        if (hit) {
          cachedBridgePort = candidate;
          return candidate;
        }
      }
    } catch {
      // ignore storage errors
    }
  }
  if (inFlightBridgeDiscovery) {
    return inFlightBridgeDiscovery;
  }
  inFlightBridgeDiscovery = (async () => {
    try {
      const firstHit = await Promise.any(
        BRIDGE_PORTS.map(async (port) => {
          const hit = await probeBridgePort(port, 600);
          if (!hit) throw new Error(`Port ${port} unavailable`);
          return hit;
        })
      );
      cachedBridgePort = firstHit.port;
      try {
        await chrome.storage.local.set({ bridgePort: firstHit.port });
      } catch {
        // ignore storage errors
      }
      return firstHit.port;
    } finally {
      inFlightBridgeDiscovery = null;
    }
  })();
  return inFlightBridgeDiscovery;
}

async function fetchBridge(path, init = {}, retryOnFailure = true) {
  let port;
  try {
    port = await discoverBridgePort(false);
  } catch {
    throw new Error("FluxGet app is not reachable");
  }
  try {
    const res = await fetch(`http://127.0.0.1:${port}${path}`, init);
    if (!res.ok && retryOnFailure) {
      await invalidateBridgePort();
      const nextPort = await discoverBridgePort(true);
      return await fetch(`http://127.0.0.1:${nextPort}${path}`, init);
    }
    return res;
  } catch (err) {
    if (retryOnFailure) {
      await invalidateBridgePort();
      const nextPort = await discoverBridgePort(true);
      return await fetch(`http://127.0.0.1:${nextPort}${path}`, init);
    }
    throw err;
  }
}

// Per-tab sniffed media formats map: tabId -> Map<key, MediaFormatItem>
const tabMediaMap = new Map();
const tabUrlMap = new Map();
// Request headers cache (requestId -> headersObj, tabId|url -> headersObj)
const requestHeadersById = new Map();
const requestHeadersByUrl = new Map();

const MEDIA_EXT_REGEX =
  /\.(mp4|webm|mkv|m4v|mov|flv|m3u8|mpd|mp3|m4a|aac|ogg)(?:$|[?#])/i;
const SEGMENT_CHUNK_REGEX =
  /\.(ts|m4s|m4f|f4f|f4s|vtt|srt)(?:$|[?#]|\/)|(?:^|[/_-])(?:seg|segment|chunk|frag|fragment|part)[_-]?\d+(?:[._/?-]|$)|[/_-]init(?:[_-]?\d+)?\.(?:mp4|m4s|m4v|m4a)(?:$|[?#])/i;
const MEDIA_MIME_REGEX =
  /^(video|audio)\/|application\/(vnd\.apple\.mpegurl|x-mpegurl|dash\+xml)/i;
const VIDEO_SITE_REGEX =
  /(?:youtube\.com\/(?:watch|shorts|live)|youtu\.be\/|vimeo\.com\/(?:.*\/)?\d+|(?:geo\.)?dailymotion\.com\/(?:embed\/)?(?:video|player)|dai\.ly\/|twitch\.tv\/|tiktok\.com\/(?:@[^/]+\/video\/\d+|video\/\d+|t\/\w+)|(?:vm|vt)\.tiktok\.com\/\w+|facebook\.com\/.*(?:video|reel|watch)|fb\.watch\/|instagram\.com\/(?:reel|reels|p|tv)\/|x\.com\/.*\/status|twitter\.com\/.*\/status|reddit\.com\/r\/.*\/comments|streamable\.com\/|rumble\.com\/|bilibili\.com\/video|ok\.ru\/(?:video|videoembed|live)|(?:vk\.com|vkvideo\.ru|vk\.ru)\/(?:video|clip|video_ext\.php|.*z=video)|rutube\.ru\/(?:video|play\/embed)|my\.mail\.ru\/)/i;

function getUrlPathnameLower(rawUrl) {
  try {
    return new URL(rawUrl).pathname.toLowerCase();
  } catch {
    return String(rawUrl || "").split(/[?#]/)[0].toLowerCase();
  }
}

function isHlsOrDashUrl(rawUrl, mime) {
  const pathLow = getUrlPathnameLower(rawUrl);
  const mimeLow = (mime || "").toLowerCase();
  return (
    pathLow.endsWith(".m3u8") ||
    pathLow.endsWith(".mpd") ||
    mimeLow.includes("mpegurl") ||
    mimeLow.includes("dash+xml")
  );
}

function isSegmentChunkUrl(rawUrl) {
  if (!rawUrl || isHlsOrDashUrl(rawUrl, "")) return false;
  const pathLow = getUrlPathnameLower(rawUrl);
  if (/\.(ts|m4s|m4f|f4f|f4s|vtt|srt)$/i.test(pathLow)) return true;
  return SEGMENT_CHUNK_REGEX.test(pathLow);
}

function isGenericManifestTitle(name) {
  const clean = String(name || "").trim().toLowerCase().replace(/\.[^./\\]+$/, "");
  return !clean || /^(?:manifest|master|playlist|index|chunklist|stream|video|captured_video)$/.test(clean);
}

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
    if (host === "vk.com" || host === "vkvideo.ru" || host === "vk.ru") {
      const z = u.searchParams.get("z") || "";
      const zm = /^video(-?\d+_\d+)/i.exec(z);
      if (zm) return `https://vkvideo.ru/video${zm[1]}`;
      if (u.pathname.includes("video_ext.php")) return raw;
      return `${u.origin}${u.pathname}`;
    }
    if (host === "ok.ru" && u.pathname.startsWith("/videoembed")) {
      return raw;
    }
    if (host.includes("dailymotion.com") || host === "dai.ly") {
      const dmId = dailymotionVideoId(raw);
      if (dmId) return `https://www.dailymotion.com/video/${dmId}`;
      return `${u.origin}${u.pathname}`;
    }
    if (
      /^(?:instagram\.com|tiktok\.com|x\.com|twitter\.com|dailymotion\.com|vimeo\.com|twitch\.tv|reddit\.com|streamable\.com|rumble\.com|fb\.watch|dai\.ly|ok\.ru|rutube\.ru)$/.test(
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

function sanitizeTitleForFilename(raw) {
  return String(raw || "")
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^[.\s]+|[.\s]+$/g, "")
    .slice(0, 100)
    .trim();
}

function isNumericOrGenericFbTitle(raw) {
  const clean = String(raw || "").replace(/^\(\d+\)\s*/, "").trim();
  if (!clean) return true;
  if (/^\d{5,}$/.test(clean)) return true;
  if (/^facebook(?:\s+video(?:\s+\d+)?)?$/i.test(clean)) return true;
  if (/^(?:reels?|watch|videos?|log in or sign up to view|see posts, photos and more on facebook)$/i.test(clean)) {
    return true;
  }
  if (/^[\d.,KMB\s]+(?:views?|reactions?|likes?|plays?|comments?|shares?)\b/i.test(clean)) {
    return true;
  }
  return false;
}

// og:title looks like "1.2M views · 45K reactions | Caption | Page" -> keep the caption only
function cleanFacebookTitle(raw) {
  let t = decodeHtmlEntities(raw).replace(/^\(\d+\)\s*/, "").replace(/\s+/g, " ").trim();
  const parts = t
    .split(/\s[|•]\s|\s-\s(?=Facebook$)/)
    .map((x) => x.trim())
    .filter((x) => !isNumericOrGenericFbTitle(x));
  t = (parts[0] || "").replace(/\s*(?:\||-)\s*Facebook$/i, "").trim();
  if (isNumericOrGenericFbTitle(t)) return "";
  return sanitizeTitleForFilename(t);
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

function extractMetaTagContent(html, keyName) {
  const esc = keyName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re1 = new RegExp(`<meta[^>]+(?:property|name)=["']${esc}["'][^>]+content=["']([^"']*)["']`, "i");
  const re2 = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${esc}["']`, "i");
  return (re1.exec(html) || re2.exec(html))?.[1] || "";
}

function extractFacebookMedia(html, id) {
  const hd = pickFacebookUrl(html, FB_HD_KEYS, id);
  let sd = pickFacebookUrl(html, FB_SD_KEYS, id);
  if (sd && sd === hd) sd = "";
  let title = "";

  for (const metaKey of ["og:title", "twitter:title", "og:description", "description"]) {
    const rawMeta = extractMetaTagContent(html, metaKey);
    const cleaned = cleanFacebookTitle(rawMeta);
    if (cleaned) {
      title = cleaned;
      break;
    }
  }

  if (!title) {
    const jsonPatterns = [
      /"message"\s*:\s*\{\s*"text"\s*:\s*"((?:[^"\\]|\\.)*)"/g,
      /"caption"\s*:\s*\{\s*"text"\s*:\s*"((?:[^"\\]|\\.)*)"/g,
      /"title"\s*:\s*\{\s*"text"\s*:\s*"((?:[^"\\]|\\.)*)"/g,
      /"description"\s*:\s*\{\s*"text"\s*:\s*"((?:[^"\\]|\\.)*)"/g,
      /"accessibility_caption"\s*:\s*"((?:[^"\\]|\\.)*)"/g,
    ];
    let fallbackTitle = "";
    for (const re of jsonPatterns) {
      let m;
      while ((m = re.exec(html))) {
        const cand = cleanFacebookTitle(unescapeJsonString(m[1]));
        if (!cand) continue;
        const near = id && html.slice(Math.max(0, m.index - 8000), m.index + 2000).includes(id);
        if (near) {
          title = cand;
          break;
        }
        if (!fallbackTitle) fallbackTitle = cand;
      }
      if (title) break;
    }
    if (!title && fallbackTitle) title = fallbackTitle;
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
async function resolveFacebookStreams(pageUrl, pageTitleHint, captionHint, activeVideoIdHint, pageStreams) {
  const id = activeVideoIdHint || facebookVideoId(pageUrl);
  if (!id && (!Array.isArray(pageStreams) || pageStreams.length === 0)) {
    return { items: [], title: "" };
  }
  const sources = [];
  if (/^https?:\/\//i.test(pageUrl) && id) {
    sources.push(pageUrl);
  }
  if (id) {
    sources.push(
      `https://www.facebook.com/video/embed?video_id=${id}`,
      `https://www.facebook.com/watch/?v=${id}`,
      `https://www.facebook.com/reel/${id}/`,
      `https://m.facebook.com/watch/?v=${id}`
    );
  }
  let media = { hd: "", sd: "", title: "" };
  for (const s of pageStreams || []) {
    if (!s?.url) continue;
    if ((s.height || 0) >= 720 && !media.hd) media.hd = s.url;
    else if (!media.sd && s.url !== media.hd) media.sd = s.url;
  }
  for (const src of Array.from(new Set(sources))) {
    const html = await fetchTextWithTimeout(src, 8000);
    if (!html) continue;
    const found = extractFacebookMedia(html, id || "");
    media = { hd: media.hd || found.hd, sd: media.sd || found.sd, title: media.title || found.title };
    if (media.hd && media.title) break;
  }
  const cleanCaption = cleanFacebookTitle(captionHint || "");
  const cleanPageHint = cleanFacebookTitle(pageTitleHint || "");
  const title = media.title || cleanCaption || cleanPageHint || "Facebook Video";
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

// Fallback (sniffed network streams): keep ONLY the active video; prefer progressive streams,
// falling back to DASH video/audio streams of the same video ID instead of returning nothing.
function filterFacebookSniffed(items, pageUrl, activeVideoId) {
  const id = activeVideoId || facebookVideoId(pageUrl);
  const info = items.map((it) => ({ it, efg: parseFbEfg(it.url) }));
  const progressive = info.filter(({ it, efg }) => {
    if (it.isAudioOnly) return false;
    const tag = efg ? efg.tag.toLowerCase() : "";
    if (tag && /dash/.test(tag) && !/progressive/.test(tag)) return false;
    if (efg && efg.assetId && id && efg.assetId !== id) return false;
    return true;
  });
  const ownedProg = progressive.filter(({ efg }) => efg && efg.assetId).map(({ it }) => it);
  const unknownProg = progressive.filter(({ efg }) => !(efg && efg.assetId)).map(({ it }) => it);
  if (ownedProg.length > 0) return ownedProg;
  if (unknownProg.length === 1) return unknownProg;

  // No progressive found -> include DASH streams matching this video (skip tiny junk)
  const dashOwned = info
    .filter(({ it, efg }) => {
      if (efg && efg.assetId && id && efg.assetId !== id) return false;
      return Boolean(efg && efg.assetId) || unknownProg.length <= 2;
    })
    .map(({ it }) => it);
  return dashOwned;
}

// ---- Dailymotion resolver (player metadata API -> real HLS qualities, never tiny bumper MP4) ----
function dailymotionVideoId(raw) {
  try {
    const u = new URL(raw);
    const mPath = /\/(?:embed\/)?video\/([a-z0-9]+)/i.exec(u.pathname);
    if (mPath) return mPath[1];
    if (u.hostname.replace(/^www\./i, "").toLowerCase() === "dai.ly" && u.pathname.length > 1) {
      return u.pathname.slice(1).split("/")[0];
    }
    const qVid = u.searchParams.get("video");
    if (qVid && /^[a-z0-9]{5,}$/i.test(qVid)) return qVid;
    if (u.hash) {
      const hm = /video=([a-z0-9]{5,})/i.exec(u.hash);
      if (hm) return hm[1];
    }
  } catch {
    // ignore
  }
  return "";
}

async function resolveDailymotionStreams(pageUrl, pageTitleHint, pageStreams) {
  const dmId = dailymotionVideoId(pageUrl);
  if (!dmId && (!Array.isArray(pageStreams) || pageStreams.length === 0)) {
    return { items: [], title: "" };
  }
  const canonicalDmUrl = dmId ? `https://www.dailymotion.com/video/${dmId}` : pageUrl;
  const dmHeaders = {
    Referer: "https://www.dailymotion.com/",
    Origin: "https://www.dailymotion.com",
  };
  try {
    let title = sanitizeTitleForFilename(pageTitleHint || "") || "Dailymotion Video";
    const m3u8Urls = new Set();
    const mp4Candidates = [];
    const unknownCandidates = [];

    for (const ps of pageStreams || []) {
      const u = ps?.url || "";
      if (!/^https?:\/\//i.test(u)) continue;
      if (/\/dailymotion\.mp4(?:$|[?#])/i.test(u)) continue;
      if (ps.isHls || /\.(m3u8|mpd)(?:$|[?#])/i.test(u)) {
        m3u8Urls.add(u);
      } else if (/\.mp4(?:$|[?#])/i.test(u)) {
        mp4Candidates.push({ url: u, height: ps.height || 0 });
      } else {
        unknownCandidates.push({ url: u, height: ps.height || 0 });
      }
    }

    if (dmId) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 9000);
        const metaUrl = `https://www.dailymotion.com/player/metadata/video/${dmId}?embedder=${encodeURIComponent(
          canonicalDmUrl
        )}`;
        const res = await fetch(metaUrl, { credentials: "include", signal: controller.signal });
        clearTimeout(timer);
        if (res.ok) {
          const data = await res.json();
          if (data?.title) {
            title = sanitizeTitleForFilename(data.title) || title;
          }
          const qualities = data?.qualities || {};
          for (const [qKey, arr] of Object.entries(qualities)) {
            if (!Array.isArray(arr)) continue;
            for (const entry of arr) {
              const u = entry?.url || "";
              const type = (entry?.type || "").toLowerCase();
              if (!/^https?:\/\//i.test(u)) continue;
              if (/\/dailymotion\.mp4(?:$|[?#])/i.test(u)) continue;
              if (type.includes("mpegurl") || /\.(m3u8|mpd)(?:$|[?#])/i.test(u)) {
                m3u8Urls.add(u);
              } else if (type.includes("mp4") || /\.mp4(?:$|[?#])/i.test(u)) {
                const h = parseInt(qKey, 10) || 0;
                mp4Candidates.push({ url: u, height: h });
              } else {
                unknownCandidates.push({ url: u, height: parseInt(qKey, 10) || 0 });
              }
            }
          }
        }
      } catch {
        // ignore metadata fetch failure; fall back to any pageStreams
      }
    }

    // Dailymotion/CDN manifests can use opaque URLs and generic MIME types. Inspect a
    // bounded byte range for the manifest signature before presenting such a URL as MP4.
    for (const candidate of unknownCandidates) {
      const kind = await sniffDailymotionResource(candidate.url);
      if (kind === "hls" || kind === "mpd") m3u8Urls.add(candidate.url);
      else if (kind === "video") mp4Candidates.push(candidate);
    }

    const items = [];
    const seen = new Set();
    for (const mUrl of Array.from(m3u8Urls).slice(0, 2)) {
      const variants = await expandManifestUrl(mUrl, "m3u8", null);
      for (const v of variants) {
        if (seen.has(v.url)) continue;
        seen.add(v.url);
        items.push({ ...v, referer: canonicalDmUrl, headers: dmHeaders, title, isHls: true });
      }
      if (variants.length === 0 && !seen.has(mUrl)) {
        seen.add(mUrl);
        items.push({
          url: mUrl,
          mimeType: "application/x-mpegURL",
          format: "MP4",
          fileSize: 0,
          bitrateBps: 0,
          height: 0,
          isAudioOnly: false,
          isHls: true,
          referer: canonicalDmUrl,
          headers: dmHeaders,
          label: "HLS Stream",
          title,
        });
      }
    }

    for (const mp4 of mp4Candidates) {
      if (seen.has(mp4.url)) continue;
      if (/\/dailymotion\.mp4(?:$|[?#])/i.test(mp4.url)) continue;
      const size = await probeRemoteSize(mp4.url);
      seen.add(mp4.url);
      const sizeText = formatMb(size);
      const qual = mp4.height > 0 ? `${mp4.height}p MP4` : "MP4";
      items.push({
        url: mp4.url,
        mimeType: "video/mp4",
        format: "MP4",
        fileSize: size,
        bitrateBps: 0,
        height: mp4.height,
        isAudioOnly: false,
        isHls: false,
        referer: canonicalDmUrl,
        headers: dmHeaders,
        label: sizeText ? `${qual} · ${sizeText}` : qual,
        title,
      });
    }

    return { items, title };
  } catch {
    return { items: [], title: "" };
  }
}

async function sniffDailymotionResource(url) {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const response = await fetch(url, {
      method: "GET",
      credentials: "include",
      headers: { Range: "bytes=0-511" },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!response.ok && response.status !== 206) return "unknown";
    const contentType = (response.headers.get("content-type") || "").toLowerCase();
    const reader = response.body?.getReader();
    let prefix = new Uint8Array();
    if (reader) {
      const first = await reader.read();
      prefix = first.value || prefix;
      await reader.cancel().catch(() => {});
    }
    const text = new TextDecoder().decode(prefix).replace(/^\uFEFF/, "").trimStart();
    if (text.startsWith("#EXTM3U") || contentType.includes("mpegurl")) return "hls";
    if (/<MPD[\s>]/i.test(text) || contentType.includes("dash+xml")) return "mpd";
    if (/^(?:<!doctype\s+html|<html|\{)/i.test(text)) return "unknown";
    if (contentType.startsWith("video/") || /\.mp4(?:$|[?#])/i.test(url)) return "video";
  } catch {
    // Keep the regular metadata/ytdlp paths available when the CDN blocks probing.
  }
  return "unknown";
}

// Ask yt-dlp (through the desktop app) for the REAL formats of a video page.
async function fetchYtdlpItems(pageUrl, pageTitle, cookiesTxt) {
  const items = [];
  let error = "";
  const isYt = /(?:^|\.)(?:youtube\.com|youtu\.be)$/i.test(
    (() => {
      try {
        return new URL(pageUrl).hostname;
      } catch {
        return "";
      }
    })()
  );
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 60000);
    const res =
      !isYt && cookiesTxt
        ? await fetchBridge(`/extract`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              url: pageUrl,
              cookies: cookiesTxt,
              referer: pageUrl,
            }),
            signal: controller.signal,
          })
        : await fetchBridge(`/extract?url=${encodeURIComponent(pageUrl)}`, {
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

// Ads / trackers are never the video the user wants.
const JUNK_MEDIA_URL_REGEX =
  /doubleclick|googlesyndication|imasdk|adservice|adsystem|moatads|\/vast\b|[?&/_-]ads?[?&/_.-]|preroll|thumbnail|storyboard|sprite|preview/i;
// ---- Capture rules (generic sites) -----------
// Only successful responses of media-like requests; never images/fonts/scripts.
const NON_MEDIA_REQUEST_TYPES = new Set(["image", "font", "stylesheet", "script", "ping", "csp_report", "websocket"]);
// Names that are never a downloadable video/audio (manifests, favicons, wasm, json, dictionaries...)
const IGNORED_MEDIA_NAME_REGEX = /^manif|^favicon\.ico$|^pem\.msg$|\.wasm$|\.json$|\.dict$/i;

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

function isJunkSniffed(item, tabPageUrl) {
  const url = item.url || "";
  if (JUNK_MEDIA_URL_REGEX.test(url)) return true;
  if (/\/dailymotion\.mp4(?:$|[?#])/i.test(url)) return true;
  if (isSegmentChunkUrl(url)) return true;
  const mime = (item.mimeType || "").toLowerCase();
  if (mime === "video/mp2t" || mime === "video/f4f" || mime === "application/mp2t" || mime === "text/vtt") {
    return true;
  }
  const onDm =
    /dailymotion\.com|dai\.ly|dmcdn\.net/i.test(url) ||
    /dailymotion\.com|dai\.ly/i.test(tabPageUrl || item.referer || "");
  if (onDm && !item.isHls && !item.isAudioOnly && item.fileSize === 0) {
    return true;
  }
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
  fetchBridge(`/prefetch?url=${encodeURIComponent(url)}`, {}, false).catch(() => {});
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

async function getNetscapeCookiesForUrl(pageUrl) {
  try {
    if (!chrome.cookies?.getAll || !pageUrl || !/^https?:\/\//i.test(pageUrl)) return "";
    if (/youtube\.com|youtu\.be/i.test(new URL(pageUrl).hostname)) return "";
    const cookies = await chrome.cookies.getAll({ url: pageUrl });
    if (!cookies || cookies.length === 0) return "";
    const lines = ["# Netscape HTTP Cookie File"];
    for (const c of cookies) {
      const domain = c.domain || "";
      if (!domain) continue;
      const flag = domain.startsWith(".") ? "TRUE" : "FALSE";
      const path = c.path || "/";
      const secure = c.secure ? "TRUE" : "FALSE";
      const exp = c.expirationDate ? Math.floor(c.expirationDate) : 0;
      const name = String(c.name || "").replace(/[\r\n\t]/g, "");
      const value = String(c.value || "").replace(/[\r\n\t]/g, "");
      lines.push(`${domain}\t${flag}\t${path}\t${secure}\t${exp}\t${name}\t${value}`);
    }
    return lines.length > 1 ? lines.join("\n") : "";
  } catch {
    return "";
  }
}

async function getConfig() {
  const localCfg = await chrome.storage.local.get({
    paused: false,
    excludedDomains: ["reddit.com"],
    excludedExtensions: [".dat", ".json", ".tmp"],
    minSizeKb: 0,
  });
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 700);
    const res = await fetchBridge(`/status`, { signal: controller.signal }, true);
    clearTimeout(timer);
    if (res.ok) {
      const desktop = await res.json();
      if (desktop && desktop.app === "FluxGet") {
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
    }
  } catch {
    // Desktop app may not be running
  }
  return localCfg;
}

function sendViaPort(port, payload) {
  return new Promise((resolve) => {
    try {
      const ws = new WebSocket(`ws://127.0.0.1:${port}/download`);
      const timer = setTimeout(() => {
        try {
          ws.close();
        } catch {}
        resolve(false);
      }, 1500);
      ws.onopen = () => {
        ws.send(JSON.stringify(payload));
        clearTimeout(timer);
        setTimeout(() => {
          try {
            ws.close();
          } catch {}
        }, 100);
        resolve(true);
      };
      ws.onerror = async () => {
        clearTimeout(timer);
        try {
          const res = await fetch(`http://127.0.0.1:${port}/download`, {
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

async function sendToDesktopApp(payload) {
  let port;
  try {
    port = await discoverBridgePort(false);
  } catch {
    return false;
  }
  const sent = await sendViaPort(port, payload);
  if (sent) return true;
  await invalidateBridgePort();
  try {
    const retryPort = await discoverBridgePort(true);
    return await sendViaPort(retryPort, payload);
  } catch {
    return false;
  }
}

async function probeDirectStream(url) {
  if (!url || !/^https?:\/\//i.test(url)) {
    return { ok: false, size: 0, mimeType: "" };
  }
  if (isSegmentChunkUrl(url) || isHlsOrDashUrl(url, "")) {
    return { ok: false, size: 0, mimeType: "" };
  }
  try {
    let res = null;
    try {
      const headCtrl = new AbortController();
      const headTimer = setTimeout(() => headCtrl.abort(), 3000);
      res = await fetch(url, {
        method: "HEAD",
        credentials: "include",
        signal: headCtrl.signal,
      });
      clearTimeout(headTimer);
    } catch {
      res = null;
    }

    const headLen = res && res.ok ? parseInt(res.headers.get("content-length") || "0", 10) : 0;
    let rangeRes = null;
    if (
      !res ||
      res.status === 405 ||
      res.status === 501 ||
      res.status === 403 ||
      res.status === 400 ||
      !res.headers.get("content-length") ||
      (headLen > 0 && headLen < 12 * 1024)
    ) {
      try {
        const rangeCtrl = new AbortController();
        const rangeTimer = setTimeout(() => rangeCtrl.abort(), 3500);
        rangeRes = await fetch(url, {
          method: "GET",
          headers: { Range: "bytes=0-63" },
          credentials: "include",
          signal: rangeCtrl.signal,
        });
        clearTimeout(rangeTimer);
        if (rangeRes.ok || rangeRes.status === 206) {
          res = rangeRes;
        }
      } catch {
        // keep HEAD response if any
      }
    }
    if (!res || (!res.ok && res.status !== 206)) {
      return { ok: false, size: 0, mimeType: "" };
    }
    const mimeType = (res.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    if (
      mimeType.startsWith("text/") ||
      mimeType.startsWith("image/") ||
      mimeType.startsWith("application/json") ||
      mimeType === "video/mp2t" ||
      mimeType === "video/f4f" ||
      mimeType === "application/mp2t" ||
      mimeType.includes("mpegurl") ||
      mimeType.includes("dash+xml")
    ) {
      return { ok: false, size: 0, mimeType };
    }
    if (rangeRes && (rangeRes.ok || rangeRes.status === 206)) {
      try {
        const headText = (await rangeRes.text()).slice(0, 64).trimStart().toLowerCase();
        if (
          headText.startsWith("#extm3u") ||
          headText.startsWith("<mpd") ||
          headText.startsWith("<!doctype") ||
          headText.startsWith("<html") ||
          headText.startsWith("{")
        ) {
          return { ok: false, size: 0, mimeType };
        }
      } catch {
        // ignore body peek failure
      }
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
    const hasSeparateAudioGroup = /#EXT-X-MEDIA:[^\r\n]*TYPE=AUDIO[^\r\n]*URI=/i.test(text);
    const lines = text.split(/\r?\n/).map((l) => l.trim());
    let maxHeight = 0;
    let maxWidth = 0;
    let maxBw = 0;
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
      if (height > maxHeight || (height === maxHeight && bwBps > maxBw)) {
        maxHeight = height;
        maxWidth = width;
        maxBw = bwBps;
      }
      if (hasSeparateAudioGroup) continue;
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
    if (hasSeparateAudioGroup) {
      const kbps = maxBw > 0 ? Math.round(maxBw / 1000) : 0;
      const label =
        maxHeight > 0
          ? `${maxHeight}p HLS (Video + Audio)${kbps ? ` · ${kbps} Kbps` : ""}`
          : "HLS Master (Video + Audio)";
      return [
        {
          url: m3u8Url,
          mimeType: "application/x-mpegURL",
          format: "MP4",
          fileSize: 0,
          bitrateBps: maxBw,
          isAudioOnly: false,
          isHls: true,
          height: maxHeight || maxWidth,
          label,
        },
      ];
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
        isDirectMp4 = /\.mp4(?:$|[?#])/i.test(targetUrl) || mime.includes("mp4");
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

function extractUsefulRequestHeaders(headersArray) {
  const out = {};
  if (!Array.isArray(headersArray)) return out;
  for (const h of headersArray) {
    const name = String(h?.name || "").trim();
    const val = String(h?.value || "");
    if (!name || !val) continue;
    const low = name.toLowerCase();
    if (
      low === "referer" ||
      low === "origin" ||
      low === "user-agent" ||
      low === "authorization" ||
      low === "cookie" ||
      low === "accept-language" ||
      low.startsWith("x-")
    ) {
      out[name] = val;
    }
  }
  return out;
}

function getCapturedRequestMeta(tabId, requestId, url) {
  const byId = requestId ? requestHeadersById.get(requestId) : null;
  const byUrl = tabId >= 0 && url ? requestHeadersByUrl.get(`${tabId}|${url}`) : null;
  const merged = { ...(byUrl || {}), ...(byId || {}) };
  let referer = "";
  for (const [k, v] of Object.entries(merged)) {
    if (k.toLowerCase() === "referer") {
      referer = v;
      break;
    }
  }
  return { headers: Object.keys(merged).length > 0 ? merged : null, referer };
}

function rememberRequestHeaders(details) {
  if (details.tabId < 0 || !details.url || NON_MEDIA_REQUEST_TYPES.has(details.type)) return;
  const extracted = extractUsefulRequestHeaders(details.requestHeaders);
  if (Object.keys(extracted).length === 0) return;
  if (details.requestId) {
    requestHeadersById.set(details.requestId, extracted);
    if (requestHeadersById.size > 800) {
      const first = requestHeadersById.keys().next().value;
      requestHeadersById.delete(first);
    }
  }
  const urlKey = `${details.tabId}|${details.url}`;
  requestHeadersByUrl.set(urlKey, extracted);
  if (requestHeadersByUrl.size > 800) {
    const first = requestHeadersByUrl.keys().next().value;
    requestHeadersByUrl.delete(first);
  }
}

try {
  chrome.webRequest.onSendHeaders.addListener(
    rememberRequestHeaders,
    { urls: ["<all_urls>"] },
    ["requestHeaders", "extraHeaders"]
  );
} catch {
  chrome.webRequest.onSendHeaders.addListener(
    rememberRequestHeaders,
    { urls: ["<all_urls>"] },
    ["requestHeaders"]
  );
}

function storeTabMediaItem(tabId, key, entry) {
  if (tabId < 0 || !entry?.url) return;
  if (!tabMediaMap.has(tabId)) {
    tabMediaMap.set(tabId, new Map());
  }
  const perTab = tabMediaMap.get(tabId);
  const existing = perTab.get(key);
  const existingHasRichQual = Boolean(existing && ((existing.height || 0) > 0 || (existing.bitrateBps || 0) > 0));
  const entryHasRichQual = Boolean((entry.height || 0) > 0 || (entry.bitrateBps || 0) > 0);
  perTab.set(key, {
    ...(existing || {}),
    ...entry,
    frameId:
      typeof entry.frameId === "number" && entry.frameId >= 0
        ? entry.frameId
        : typeof existing?.frameId === "number"
        ? existing.frameId
        : -1,
    height: entry.height || existing?.height || 0,
    bitrateBps: entry.bitrateBps || existing?.bitrateBps || 0,
    label:
      existingHasRichQual && !entryHasRichQual
        ? existing.label
        : entry.label || existing?.label,
    headers: entry.headers || existing?.headers,
    referer: entry.referer || existing?.referer,
    fileSize: Math.max(entry.fileSize || 0, existing?.fileSize || 0),
    capturedAt: Date.now(),
  });
}

async function expandManifestUrl(manifestUrl, kindHint, capturedHeaders) {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const safeFetchHeaders = {};
    if (capturedHeaders && typeof capturedHeaders === "object") {
      for (const [k, v] of Object.entries(capturedHeaders)) {
        const low = k.toLowerCase();
        if (low === "authorization" || low.startsWith("x-")) {
          safeFetchHeaders[k] = v;
        }
      }
    }
    const res = await fetch(manifestUrl, {
      method: "GET",
      credentials: "include",
      headers: Object.keys(safeFetchHeaders).length > 0 ? safeFetchHeaders : undefined,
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
    // When a server iframe navigates to a new document, drop stale sniffed media for that frameId
    if (details.type === "sub_frame" && typeof details.frameId === "number" && details.frameId > 0) {
      const perTab = tabMediaMap.get(details.tabId);
      if (perTab) {
        for (const [k, v] of perTab.entries()) {
          if (v && v.frameId === details.frameId) {
            perTab.delete(k);
          }
        }
      }
      return;
    }
    // Reference-downloader rules: successful responses only, never images/fonts/scripts
    if (details.statusCode !== 200 && details.statusCode !== 206) return;
    if (NON_MEDIA_REQUEST_TYPES.has(details.type)) return;

    const urlLow = details.url.toLowerCase();
    const pathLow = getUrlPathnameLower(details.url);
    // Skip individual HLS/DASH media chunks (.ts / .m4s / seg_1) when playlists exist
    if (isSegmentChunkUrl(details.url)) {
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
    const isHls = pathLow.endsWith(".m3u8") || mime.includes("mpegurl");
    const isMpd = pathLow.endsWith(".mpd") || mime.includes("dash+xml");
    const isMediaUrl =
      MEDIA_EXT_REGEX.test(details.url) ||
      MEDIA_MIME_REGEX.test(mime) ||
      isGoogleVideo ||
      isHls ||
      isMpd;

    if (!isMediaUrl) return;

    // Generic sites only (YouTube keeps its own rules): MPEG-TS style segments and ignored names
    if (!isGoogleVideo && !isHls && !isMpd) {
      if (
        mime === "video/mp2t" ||
        mime === "video/vnd.dlna.mpeg-tts" ||
        mime === "application/mp2t" ||
        mime === "video/f4f" ||
        mime === "text/vtt" ||
        mime === "application/ttml+xml"
      ) {
        return;
      }
      if (mime === "application/octet-stream" && !MEDIA_EXT_REGEX.test(details.url)) return;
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
    const reqMeta = getCapturedRequestMeta(details.tabId, details.requestId, details.url);
    const frameReferer =
      reqMeta.referer || details.initiator || details.documentUrl || tabUrlMap.get(details.tabId) || "";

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

    const dispositionName = fileNameFromContentDisposition(dispositionHeader?.value || "");

    if (!label) {
      format = isHls || isMpd
        ? "MP4"
        : pathLow.endsWith(".webm") || mime.includes("webm")
        ? "WebM"
        : mime.startsWith("audio/") || /\.(m4a|mp3|aac|ogg)(?:$|[?#])/i.test(details.url)
        ? "M4A"
        : "MP4";
      isAudioOnly = format === "M4A";
      label = isHls ? "HLS Stream" : isMpd ? "DASH Stream" : format;
    }

    const sizeText = formatMb(size);
    const storeKey = isHls || isMpd ? `manifest:${fullUrl}` : dedupeKey;
    const captureFrameId = typeof details.frameId === "number" ? details.frameId : -1;
    const safeDisposition =
      dispositionName && !(isHls || isMpd ? isGenericManifestTitle(dispositionName) : false)
        ? dispositionName
        : undefined;
    storeTabMediaItem(details.tabId, storeKey, {
      url: fullUrl,
      mimeType: isMpd ? "application/dash+xml" : isHls ? "application/x-mpegURL" : mime || (isAudioOnly ? "audio/mp4" : "video/mp4"),
      format,
      fileSize: size,
      bitrateBps: 0,
      height,
      isAudioOnly,
      isHls: isHls || isMpd,
      frameId: captureFrameId,
      referer: frameReferer,
      headers: reqMeta.headers || undefined,
      tabUrl: tabUrlMap.get(details.tabId) || "",
      fileName: safeDisposition,
      label: sizeText ? `${label} · ${sizeText}` : isHls || isMpd ? label : `${label} · Stream`,
    });

    // Proactively expand master .m3u8 / .mpd in background so all qualities are ready instantly
    if ((isHls || isMpd) && !expandedManifestCache.has(fullUrl)) {
      expandedManifestCache.add(fullUrl);
      if (expandedManifestCache.size > 300) {
        const first = expandedManifestCache.values().next().value;
        expandedManifestCache.delete(first);
      }
      expandManifestUrl(fullUrl, isMpd ? "mpd" : "m3u8", reqMeta.headers).then((variants) => {
        for (const v of variants) {
          storeTabMediaItem(details.tabId, `manifest:${v.url}`, {
            ...v,
            frameId: captureFrameId,
            referer: frameReferer,
            headers: reqMeta.headers || undefined,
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
  const prefix = `${tabId}|`;
  for (const k of requestHeadersByUrl.keys()) {
    if (k.startsWith(prefix)) requestHeadersByUrl.delete(k);
  }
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
  if (!targetUrl || isSegmentChunkUrl(targetUrl)) return;
  const isMagnet = /^magnet:\?/i.test(targetUrl);
  const isTorrent = isMagnet || getUrlPathnameLower(targetUrl).endsWith(".torrent");
  const isManifest = !isMagnet && isHlsOrDashUrl(targetUrl, "");
  const cookies = isMagnet ? "" : await getCookieHeaderForUrl(targetUrl, tab?.url || "");
  let filename = isMagnet ? "" : extractBestFilename(targetUrl, "");
  if (isManifest && isGenericManifestTitle(filename)) {
    const cleanTab = sanitizeTitleForFilename(tab?.title || "");
    filename = cleanTab ? `${cleanTab}.mp4` : "video_stream.mp4";
  }
  const pageOrigin = (() => {
    try {
      return tab?.url ? new URL(tab.url).origin : "";
    } catch {
      return "";
    }
  })();
  await sendToDesktopApp({
    url: targetUrl,
    referer: tab?.url || "",
    headers:
      isManifest && tab?.url
        ? {
            Referer: tab.url,
            ...(pageOrigin ? { Origin: pageOrigin } : {}),
            ...(navigator.userAgent ? { "User-Agent": navigator.userAgent } : {}),
          }
        : undefined,
    mimeType: isManifest
      ? getUrlPathnameLower(targetUrl).endsWith(".mpd")
        ? "application/dash+xml"
        : "application/x-mpegURL"
      : undefined,
    cookies,
    filename,
    isTorrent,
    isHls: isManifest,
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
    const captureFrameId = typeof sender.frameId === "number" ? sender.frameId : -1;
    if (tabId !== undefined && msg.url && msg.body) {
      const reqMeta = getCapturedRequestMeta(tabId, "", msg.url);
      const parsed =
        msg.kind === "mpd"
          ? parseMpdManifest(msg.url, msg.body)
          : parseM3u8Manifest(msg.url, msg.body);
      for (const item of parsed) {
        storeTabMediaItem(tabId, `manifest:${item.url}`, {
          ...item,
          frameId: captureFrameId,
          referer: reqMeta.referer || msg.pageUrl || sender.tab?.url || "",
          headers: reqMeta.headers || undefined,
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
      const rawPageUrl = msg.rawPageUrl || sender.tab?.url || pageUrl;
      const directSrc = msg.directSrc || "";
      const sourceUrls = Array.isArray(msg.sourceUrls) ? msg.sourceUrls : [];
      const metaUrls = Array.isArray(msg.metaUrls) ? msg.metaUrls : [];
      const pageStreams = Array.isArray(msg.pageStreams) ? msg.pageStreams : [];
      const activeVideoId = String(msg.activeVideoId || "").trim();
      const captionTitle = sanitizeTitleForFilename(msg.captionTitle || "");
      const pageTitle = captionTitle || sanitizeTitleForFilename(msg.pageTitle || "") || msg.pageTitle || "";

      const hostLow = (() => {
        try {
          return new URL(pageUrl || rawPageUrl).hostname.toLowerCase();
        } catch {
          return "";
        }
      })();
      const onYoutube = /(?:^|\.)(?:youtube\.com|youtu\.be)$/i.test(hostLow);
      const onFacebook = isFacebookUrl(pageUrl) || isFacebookUrl(rawPageUrl);
      const onDailymotion = hostLow.includes("dailymotion.com") || hostLow === "dai.ly";
      const onTikTok = hostLow === "tiktok.com" || hostLow.endsWith(".tiktok.com");
      const onRussianSite = /(?:^|\.)(?:ok\.ru|vk\.com|vkvideo\.ru|vk\.ru|rutube\.ru|my\.mail\.ru)$/i.test(hostLow);

      const cookiesTxt = !onYoutube ? await getNetscapeCookiesForUrl(pageUrl || rawPageUrl) : "";

      // 0a. Facebook: fiber + embed/watch/reel HTML + fallback to cookie-authenticated yt-dlp
      let ytdlpError = "";
      if (onFacebook) {
        const fbRes = await resolveFacebookStreams(
          pageUrl,
          msg.pageTitle || "",
          captionTitle,
          activeVideoId,
          pageStreams
        );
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

      // 0b. TikTok active card streams extracted directly from MAIN world (always matches visible card)
      if (onTikTok && pageStreams.length > 0) {
        const tkItems = [];
        const tkSeen = new Set();
        const tkTitle = captionTitle || pageTitle || (activeVideoId ? `TikTok ${activeVideoId}` : "TikTok Video");
        for (const s of pageStreams) {
          if (!s?.url || tkSeen.has(s.url)) continue;
          tkSeen.add(s.url);
          const sz = await probeRemoteSize(s.url);
          const sizeText = formatMb(sz);
          const qual = s.height ? `${s.height}p MP4` : "MP4";
          tkItems.push({
            url: s.url,
            format: "MP4",
            mimeType: "video/mp4",
            fileSize: sz,
            bitrateBps: s.bitrateBps || 0,
            height: s.height || 0,
            isAudioOnly: false,
            isHls: Boolean(s.isHls),
            referer: rawPageUrl,
            label: sizeText ? `${qual} · ${sizeText}` : qual,
            title: tkTitle,
          });
        }
        if (tkItems.length > 0) {
          sendResponse({
            ok: true,
            source: "tiktok-active",
            title: tkTitle,
            streams: sortStreams(tkItems).slice(0, 12),
          });
          return;
        }
      }

      // 0c. Known video platforms -> yt-dlp first (canonical Dailymotion URL matches YouTube/IG/X reliability)
      if (pageUrl && VIDEO_SITE_REGEX.test(pageUrl)) {
        const yt = await fetchYtdlpItems(pageUrl, pageTitle, cookiesTxt);
        const filteredYt = onDailymotion
          ? yt.items.filter((it) => !/\/dailymotion\.mp4(?:$|[?#])/i.test(it.url || ""))
          : yt.items;
        if (filteredYt.length > 0) {
          const cleanCap = onFacebook ? cleanFacebookTitle(captionTitle || msg.pageTitle || "") : "";
          const normalized = filteredYt.map((it) => {
            if (!onFacebook) {
              return captionTitle ? { ...it, title: captionTitle } : it;
            }
            const better =
              !isNumericOrGenericFbTitle(it.title)
                ? sanitizeTitleForFilename(it.title)
                : cleanCap || "Facebook Video";
            return { ...it, title: better };
          });
          sendResponse({
            ok: true,
            source: "yt-dlp",
            title: normalized[0].title || pageTitle,
            streams: sortStreams(normalized).slice(0, 12),
          });
          return;
        }
        ytdlpError = yt.error;
      }

      // 0d. Dailymotion fallback: player metadata API + captured pageStreams (HLS-first, never tiny dailymotion.mp4 bumpers)
      if (onDailymotion) {
        const dmRes = await resolveDailymotionStreams(pageUrl, pageTitle, pageStreams);
        if (dmRes.items.length > 0) {
          sendResponse({
            ok: true,
            source: "dailymotion",
            title: dmRes.title || pageTitle,
            streams: sortStreams(dmRes.items).slice(0, 12),
          });
          return;
        }
      }

      // 1. Sniffed streams + pageStreams (generic sites, multi-server iframes, Russian player vars, or fallback)
      const senderFrameId = typeof sender.frameId === "number" ? sender.frameId : -1;
      const allTabSniffed =
        tabId !== undefined && tabMediaMap.has(tabId)
          ? Array.from(tabMediaMap.get(tabId).values()).filter(
              (entry) => Date.now() - (entry.capturedAt || 0) < 30 * 60 * 1000
            )
          : [];
      const frameScopedSniffed =
        senderFrameId > 0
          ? allTabSniffed.filter((entry) => entry.frameId === senderFrameId)
          : [];
      const rawSniffed = frameScopedSniffed.length > 0 ? frameScopedSniffed : allTabSniffed;

      const candidateUrls = new Set();
      [directSrc, ...sourceUrls, ...metaUrls].forEach((u) => {
        if (typeof u === "string" && /^https?:\/\//i.test(u)) {
          candidateUrls.add(u);
        }
      });

      const resolvedItems = [];
      const seenUrls = new Set();

      // Integrate pageStreams extracted from player globals/React fiber (VK/OK.ru/FB)
      for (const ps of pageStreams) {
        if (!ps?.url || seenUrls.has(ps.url)) continue;
        if (ps.isHls || isHlsOrDashUrl(ps.url, ps.mimeType)) {
          const variants = await expandManifestUrl(
            ps.url,
            getUrlPathnameLower(ps.url).endsWith(".mpd") ? "mpd" : "m3u8",
            null
          );
          for (const v of variants) {
            if (!seenUrls.has(v.url)) {
              seenUrls.add(v.url);
              resolvedItems.push({ ...v, referer: rawPageUrl, title: pageTitle });
            }
          }
          if (variants.length > 0) continue;
        }
        seenUrls.add(ps.url);
        const sz = await probeRemoteSize(ps.url);
        const sizeText = formatMb(sz);
        const qual = ps.height ? `${ps.height}p ${ps.format || "MP4"}` : ps.label || ps.format || "MP4";
        resolvedItems.push({
          url: ps.url,
          format: ps.format || "MP4",
          mimeType: ps.mimeType || "video/mp4",
          fileSize: sz,
          bitrateBps: ps.bitrateBps || 0,
          height: ps.height || 0,
          isAudioOnly: Boolean(ps.isAudioOnly),
          isHls: Boolean(ps.isHls),
          referer: rawPageUrl,
          title: pageTitle,
          label: sizeText ? `${qual} · ${sizeText}` : qual,
        });
      }

      // Expand any DOM or sniffed manifest URLs that haven't expanded yet
      const manifestsToExpand = new Set();
      for (const u of candidateUrls) {
        if (isHlsOrDashUrl(u, "")) manifestsToExpand.add(u);
      }
      for (const s of rawSniffed) {
        if (
          (s.isHls || isHlsOrDashUrl(s.url, s.mimeType)) &&
          !s.bitrateBps &&
          !s.height &&
          !expandedManifestCache.has(s.url)
        ) {
          manifestsToExpand.add(s.url);
        }
      }

      for (const mUrl of Array.from(manifestsToExpand).slice(0, 4)) {
        expandedManifestCache.add(mUrl);
        const reqMeta = getCapturedRequestMeta(tabId ?? -1, "", mUrl);
        const expanded = await expandManifestUrl(
          mUrl,
          getUrlPathnameLower(mUrl).endsWith(".mpd") ? "mpd" : "m3u8",
          reqMeta.headers
        );
        for (const variant of expanded) {
          if (!seenUrls.has(variant.url)) {
            seenUrls.add(variant.url);
            resolvedItems.push({
              ...variant,
              referer: reqMeta.referer || rawPageUrl,
              headers: reqMeta.headers || undefined,
              title: pageTitle,
            });
          }
        }
      }

      const hasExpandedVariants =
        resolvedItems.some((i) => i.height > 0 || i.bitrateBps > 0) ||
        rawSniffed.some((i) => i.height > 0 || i.bitrateBps > 0);

      for (const item of rawSniffed) {
        if (seenUrls.has(item.url)) continue;
        // On TikTok homepage feeds, NEVER leak sniffed streams from OTHER cards/videos
        if (onTikTok) {
          const matchesActiveDirect = directSrc && item.url === directSrc;
          const matchesActiveId = activeVideoId && item.url.includes(activeVideoId);
          if (!matchesActiveDirect && !matchesActiveId) continue;
        }
        if (hasExpandedVariants && (item.label === "HLS Stream" || item.label === "DASH Stream")) {
          continue;
        }
        seenUrls.add(item.url);
        const rawFallbackTitle =
          (onRussianSite ? pageTitle : "") ||
          item.title ||
          (item.fileName ? item.fileName.replace(/\.[^./\\]+$/, "") : "") ||
          pageTitle;
        const safeTitle =
          onFacebook && isNumericOrGenericFbTitle(rawFallbackTitle)
            ? cleanFacebookTitle(captionTitle || msg.pageTitle || "") || "Facebook Video"
            : rawFallbackTitle;
        resolvedItems.push({
          ...item,
          referer: item.referer || rawPageUrl,
          title: safeTitle,
        });
      }

      // Probe direct DOM / meta candidate URLs (HEAD + Range 0-63)
      for (const candUrl of candidateUrls) {
        if (isHlsOrDashUrl(candUrl, "") || isSegmentChunkUrl(candUrl) || seenUrls.has(candUrl)) continue;
        const probe = await probeDirectStream(candUrl);
        if (!probe.ok) continue;
        seenUrls.add(candUrl);
        const reqMeta = getCapturedRequestMeta(tabId ?? -1, "", candUrl);
        const sizeText = formatMb(probe.size);
        const isAudio =
          probe.mimeType.startsWith("audio/") || /\.(m4a|mp3|aac|ogg)(?:$|[?#])/i.test(candUrl);
        const ext = isAudio
          ? "M4A"
          : probe.mimeType.includes("webm") || getUrlPathnameLower(candUrl).endsWith(".webm")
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
          referer: reqMeta.referer || rawPageUrl,
          headers: reqMeta.headers || undefined,
          title: pageTitle,
          label: sizeText ? `${ext} · ${sizeText}` : `${ext} · Direct`,
        });
      }

      // Remove ads / segments / unplayable URLs from the sniffed list
      for (let i = resolvedItems.length - 1; i >= 0; i--) {
        if (isJunkSniffed(resolvedItems[i], rawPageUrl)) resolvedItems.splice(i, 1);
      }
      if (onFacebook) {
        const only = filterFacebookSniffed(resolvedItems, pageUrl, activeVideoId);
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
      const tabId = sender.tab?.id ?? -1;
      const payload = { ...(msg.payload || {}) };
      if (payload.url && isSegmentChunkUrl(payload.url)) {
        sendResponse({ sent: false });
        return;
      }
      if (payload.url) {
        const reqMeta = getCapturedRequestMeta(tabId, "", payload.url);
        if (!payload.headers && reqMeta.headers) {
          payload.headers = { ...reqMeta.headers };
        }
        if (!payload.referer && reqMeta.referer) {
          payload.referer = reqMeta.referer;
        }
        if (isHlsOrDashUrl(payload.url, payload.mimeType)) {
          payload.isHls = true;
          const isMpd = getUrlPathnameLower(payload.url).endsWith(".mpd") ||
            (payload.mimeType || "").toLowerCase().includes("dash+xml");
          if (!payload.mimeType || payload.mimeType === "video/mp4") {
            payload.mimeType = isMpd ? "application/dash+xml" : "application/x-mpegURL";
          }
          const hdrs = payload.headers && typeof payload.headers === "object" ? { ...payload.headers } : {};
          const refUrl = payload.referer || sender.tab?.url || "";
          if (refUrl && !hdrs.Referer && !hdrs.referer) hdrs.Referer = refUrl;
          try {
            if (refUrl && !hdrs.Origin && !hdrs.origin) {
              hdrs.Origin = new URL(refUrl).origin;
            }
          } catch {}
          if (!hdrs["User-Agent"] && !hdrs["user-agent"] && navigator.userAgent) {
            hdrs["User-Agent"] = navigator.userAgent;
          }
          if (Object.keys(hdrs).length > 0) payload.headers = hdrs;
          if (isGenericManifestTitle(payload.filename)) {
            const cleanTab = sanitizeTitleForFilename(sender.tab?.title || "");
            payload.filename = cleanTab && !isGenericManifestTitle(cleanTab)
              ? `${cleanTab}.mp4`
              : "captured_video.mp4";
          }
        }
      }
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
    (async () => {
      try {
        const port = await discoverBridgePort(true);
        const hit = await probeBridgePort(port, 700);
        sendResponse({ connected: Boolean(hit), port: hit ? port : 0 });
      } catch {
        sendResponse({ connected: false, port: 0 });
      }
    })();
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

  processedDownloadIds.add(item.id);
  if (processedDownloadIds.size > 200) {
    const first = processedDownloadIds.values().next().value;
    processedDownloadIds.delete(first);
  }

  // Ignore media segment files triggered directly
  if (isSegmentChunkUrl(targetUrl)) return;

  const isManifest = isHlsOrDashUrl(targetUrl, mimeLow);
  const isTorrent = pathLow.endsWith(".torrent") || mimeLow === "application/x-bittorrent";
  let resolvedName = extractBestFilename(targetUrl, item.filename || "");
  if (isManifest && isGenericManifestTitle(resolvedName)) {
    resolvedName = `${hostLow.replace(/^www\./, "").split(".")[0] || "video"}_stream.mp4`;
  }
  const cookies = await getCookieHeaderForUrl(targetUrl, item.referrer || "");
  const headers = isManifest
    ? {
        ...(item.referrer ? { Referer: item.referrer } : {}),
        ...(navigator.userAgent ? { "User-Agent": navigator.userAgent } : {}),
      }
    : undefined;

  const sent = await sendToDesktopApp({
    url: targetUrl,
    filename: resolvedName,
    referer: item.referrer || "",
    headers,
    cookies,
    mimeType: isManifest
      ? pathLow.endsWith(".mpd")
        ? "application/dash+xml"
        : "application/x-mpegURL"
      : item.mime || "",
    fileSize: item.fileSize || 0,
    isTorrent,
    isHls: isManifest,
  });

  if (sent) {
    chrome.downloads.cancel(item.id);
  }
});
