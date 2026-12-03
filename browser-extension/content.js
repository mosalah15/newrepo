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
  /(?:youtube\.com|youtu\.be|vimeo\.com|dailymotion\.com|dai\.ly|twitch\.tv|tiktok\.com|facebook\.com|fb\.watch|instagram\.com|x\.com|twitter\.com|reddit\.com|rumble\.com|streamable\.com|bilibili\.com|ok\.ru|vk\.com|vkvideo\.ru|vk\.ru|rutube\.ru|my\.mail\.ru)/i;
const ON_PLATFORM = VIDEO_PLATFORM_REGEX.test(window.location.hostname);
const IS_YOUTUBE = /(?:^|\.)(?:youtube\.com|youtu\.be)$/i.test(window.location.hostname);
const IS_FACEBOOK = /(?:^|\.)(?:facebook\.com|fb\.watch)$/i.test(window.location.hostname);
const IS_TIKTOK = /(?:^|\.)tiktok\.com$/i.test(window.location.hostname);
const IS_DAILYMOTION = /(?:^|\.)(?:dailymotion\.com|dai\.ly)$/i.test(window.location.hostname);
const IS_RUSSIAN_SITE = /(?:^|\.)(?:ok\.ru|vk\.com|vkvideo\.ru|vk\.ru|rutube\.ru|my\.mail\.ru)$/i.test(
  window.location.hostname
);
const IN_IFRAME = (() => {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
})();

// Link patterns that point to ONE specific video (used to find the real video URL of a feed item)
const VIDEO_PERMALINK_REGEX =
  /(?:youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/|facebook\.com\/(?:[^?#]*\/)?(?:reel|reels|videos?)\/|facebook\.com\/watch\/?\?v=|fb\.watch\/|instagram\.com\/(?:reel|reels|p|tv)\/|tiktok\.com\/@[^/]+\/video\/\d+|(?:x|twitter)\.com\/[^/]+\/status\/\d+|dailymotion\.com\/(?:embed\/)?video\/|geo\.dailymotion\.com\/player|vimeo\.com\/\d+|twitch\.tv\/(?:videos|[^/]+\/clip)\/|reddit\.com\/r\/[^/]+\/comments\/|rumble\.com\/v|streamable\.com\/\w+|ok\.ru\/(?:video|videoembed|live)\/\d+|(?:vk\.com|vkvideo\.ru|vk\.ru)\/(?:video|clip)-?\d+_\d+|rutube\.ru\/video\/[a-z0-9]+)/i;

const DEDICATED_VIDEO_ROUTE_REGEX =
  /(?:youtube\.com\/(?:watch|shorts|live)|youtu\.be\/|vimeo\.com\/\d+|dailymotion\.com\/(?:embed\/)?video|geo\.dailymotion\.com\/player|twitch\.tv\/|tiktok\.com\/.*\/video\/\d+|facebook\.com\/.*(?:reel|videos|watch)|fb\.watch\/|instagram\.com\/(?:reel|reels|p|tv)\/|x\.com\/.*\/status|twitter\.com\/.*\/status|ok\.ru\/(?:video|videoembed|live)|(?:vk\.com|vkvideo\.ru|vk\.ru)\/(?:video|clip|video_ext\.php|.*z=video)|rutube\.ru\/(?:video|play\/embed)|my\.mail\.ru\/)/i;

const attachedBars = new WeakMap();
const containerBars = new WeakMap();
const videoStateMap = new WeakMap();
const watchedPlayerWrappers = new WeakSet();

let hoveredVideo = null;
let lastActiveVideo = null;
let hoverLeaveTimer = null;
let observedResizeVideo = null;
const videoResizeObserver =
  typeof ResizeObserver !== "undefined"
    ? new ResizeObserver(() => scheduleReposition())
    : null;

function sanitizeVideoFilenameTitle(raw) {
  return String(raw || "")
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^[.\s]+|[.\s]+$/g, "")
    .slice(0, 90)
    .trim();
}

function getVideoContainer(video) {
  if (!video) return null;
  if (IS_TIKTOK) {
    return (
      video.closest(
        '[data-e2e="recommend-list-item-container"], [data-e2e="browse-video"], [class*="DivItemContainer"], [class*="DivVideoWrapper"], [class*="DivPlayerContainer"], article'
      ) || video.parentElement
    );
  }
  return video.parentElement;
}

function isGenericPlatformCaption(text) {
  const clean = String(text || "").replace(/^\(\d+\)\s*/, "").trim();
  if (!clean) return true;
  if (/^\d{5,}$/.test(clean)) return true;
  if (/^(?:facebook|watch|reels?|videos?|tiktok|home|explore|following|for you|see more|like|comment|share|follow|audio|original sound)$/i.test(clean)) {
    return true;
  }
  if (/^[\d.,KMB\s]+(?:views?|reactions?|likes?|plays?|comments?|shares?)\b/i.test(clean)) {
    return true;
  }
  if (/^\d+\s*[smhdwy]$/i.test(clean)) return true;
  return false;
}

function extractFacebookCaptionFromDom(video) {
  if (!IS_FACEBOOK) return "";
  const candidates = [];
  let scope = video;
  for (let i = 0; i < 16 && scope && scope !== document.body; i++) {
    if (
      scope.getAttribute("role") === "article" ||
      scope.getAttribute("role") === "dialog" ||
      scope.querySelector?.('[data-ad-preview="message"], [data-ad-comet-preview="message"]')
    ) {
      break;
    }
    scope = scope.parentElement;
  }
  const roots = scope && scope !== document.body ? [scope, document] : [document];
  const selectors = [
    '[data-ad-preview="message"]',
    '[data-ad-comet-preview="message"]',
    '[data-ad-rendering-role="story_message"]',
    'div[dir="auto"]',
    'span[dir="auto"]',
    "h1",
    "h2",
  ];
  for (const root of roots) {
    for (const sel of selectors) {
      root.querySelectorAll?.(sel).forEach((el) => {
        if (el.closest(".fluxget-external-bar")) return;
        const txt = (el.innerText || el.textContent || "").replace(/\s+/g, " ").trim();
        if (txt.length >= 3 && txt.length <= 240 && !isGenericPlatformCaption(txt)) {
          candidates.push(txt);
        }
      });
      if (candidates.length > 0 && sel.includes("ad-")) break;
    }
    if (candidates.length > 0) break;
  }
  for (const metaSel of [
    'meta[property="og:title"]',
    'meta[property="og:description"]',
    'meta[name="description"]',
  ]) {
    const content = document.querySelector(metaSel)?.getAttribute("content") || "";
    const parts = content
      .replace(/^\(\d+\)\s*/, "")
      .split(/\s[|•]\s|\s-\s(?=Facebook$)/)
      .map((p) => p.trim())
      .filter((p) => p && !isGenericPlatformCaption(p));
    if (parts[0]) candidates.push(parts[0]);
  }
  const best = candidates.find((c) => c.length >= 6) || candidates[0] || "";
  return sanitizeVideoFilenameTitle(best);
}

function extractTikTokCaptionFromDom(video) {
  if (!IS_TIKTOK) return "";
  const container = getVideoContainer(video) || document;
  for (const sel of [
    '[data-e2e="browse-video-desc"]',
    '[data-e2e="video-desc"]',
    '[data-e2e="new-desc-span"]',
    '[class*="DivDescription"]',
  ]) {
    const el = container.querySelector?.(sel) || document.querySelector(sel);
    const txt = (el?.textContent || "").replace(/\s+/g, " ").trim();
    if (txt.length >= 2 && !isGenericPlatformCaption(txt)) {
      return sanitizeVideoFilenameTitle(txt);
    }
  }
  return "";
}

function extractRussianSiteTitle(video) {
  if (!IS_RUSSIAN_SITE) return "";
  const scope = getVideoContainer(video) || document;
  for (const sel of [
    '[data-testid="video_modal_title"]',
    ".mv_title",
    ".vp-title",
    ".vid-card_n",
    "h1",
  ]) {
    const el = scope.querySelector?.(sel) || document.querySelector(sel);
    const txt = (el?.textContent || "").replace(/\s+/g, " ").trim();
    if (txt.length >= 2) return sanitizeVideoFilenameTitle(txt);
  }
  const og = document.querySelector('meta[property="og:title"]')?.getAttribute("content") || "";
  if (og.trim()) return sanitizeVideoFilenameTitle(og);
  return "";
}

function inspectActiveVideoInPage(video) {
  if (!video || IS_YOUTUBE || !ON_PLATFORM) return Promise.resolve(null);
  return new Promise((resolve) => {
    const reqId = `fg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    let done = false;
    const cleanup = () => {
      try {
        delete video.dataset.fgInspect;
      } catch {}
      window.removeEventListener("message", onMsg);
    };
    const timer = setTimeout(() => {
      if (done) return;
      done = true;
      cleanup();
      resolve(null);
    }, 180);

    const onMsg = (ev) => {
      if (ev.source !== window || !ev.data || !ev.data.__fluxgetInspectResult) return;
      if (ev.data.reqId !== reqId) return;
      if (done) return;
      done = true;
      clearTimeout(timer);
      cleanup();
      resolve(ev.data.result || null);
    };

    window.addEventListener("message", onMsg);
    try {
      video.dataset.fgInspect = reqId;
      window.postMessage({ __fluxgetInspectActiveVideo: true, reqId }, "*");
    } catch {
      if (!done) {
        done = true;
        clearTimeout(timer);
        cleanup();
        resolve(null);
      }
    }
  });
}

function collectAllVideos() {
  const found = [];
  const seen = new Set();
  const visitRoot = (root) => {
    if (!root || !root.querySelectorAll) return;
    const vids = root.querySelectorAll("video");
    for (let i = 0; i < vids.length; i++) {
      if (!seen.has(vids[i])) {
        seen.add(vids[i]);
        found.push(vids[i]);
      }
    }
    const all = root.querySelectorAll("*");
    for (let i = 0; i < all.length; i++) {
      if (all[i].shadowRoot) {
        visitRoot(all[i].shadowRoot);
      }
    }
  };
  visitRoot(document);
  return found;
}

function hasCustomPlayerWrapper(video) {
  if (!video) return false;
  const knownSel =
    ".jwplayer, .jw-wrapper, .jw-media, .video-js, .vjs-tech, .plyr, .artplayer-app, .dplayer, .xgplayer, .flowplayer, .mejs__container, .fp-player, .dmp_Player, [data-player]";
  try {
    if (video.closest && video.closest(knownSel)) return true;
  } catch {
    // ignore
  }
  let p = video.parentElement;
  const vRect = video.getBoundingClientRect();
  for (let d = 0; d < 4 && p && p !== document.body && p !== document.documentElement; d++) {
    const pRect = p.getBoundingClientRect();
    if (pRect.width <= vRect.width + 160 && pRect.height <= vRect.height + 160) {
      if (
        p.querySelector?.(
          '.jw-overlays, .jw-controlbar, .vjs-control-bar, .plyr__controls, .art-controls, [class*="control-bar" i], [class*="controls" i]'
        )
      ) {
        return true;
      }
    }
    p = p.parentElement;
  }
  return false;
}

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
    // Only mark user-opened/active on non-muted playback, dedicated video routes, iframe embeds, or custom players
    if (
      IN_IFRAME ||
      !video.muted ||
      DEDICATED_VIDEO_ROUTE_REGEX.test(window.location.href) ||
      hasCustomPlayerWrapper(video)
    ) {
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
  video.addEventListener("canplay", scheduleReposition);
  video.addEventListener("ended", scheduleReposition);
  video.addEventListener("pause", scheduleReposition);

  const onEnter = () => {
    if (hoverLeaveTimer) {
      clearTimeout(hoverLeaveTimer);
      hoverLeaveTimer = null;
    }
    st.hovered = true;
    hoveredVideo = video;
    scheduleReposition();
  };

  const onLeave = () => {
    hoverLeaveTimer = setTimeout(() => {
      st.hovered = false;
      if (hoveredVideo === video) hoveredVideo = null;
      scheduleReposition();
    }, 450);
  };

  video.addEventListener("mouseenter", onEnter);
  video.addEventListener("mouseleave", onLeave);

  // Also watch compact player wrappers so click/hover shields (JWPlayer, Video.js, Plyr, embeds) trigger hover & interaction
  let wrapper = video.parentElement;
  const vRect = video.getBoundingClientRect();
  for (let d = 0; d < 4 && wrapper && wrapper !== document.body && wrapper !== document.documentElement; d++) {
    const wRect = wrapper.getBoundingClientRect();
    if (wRect.width <= Math.max(vRect.width, 200) + 160 && wRect.height <= Math.max(vRect.height, 120) + 160) {
      if (!watchedPlayerWrappers.has(wrapper)) {
        watchedPlayerWrappers.add(wrapper);
        wrapper.addEventListener("mouseenter", onEnter);
        wrapper.addEventListener("mouseleave", onLeave);
        wrapper.addEventListener("pointerdown", markInteracted, true);
      }
    }
    wrapper = wrapper.parentElement;
  }
}

function isDecorativeAnimation(video) {
  if (IN_IFRAME || hasCustomPlayerWrapper(video)) return false;

  const hasControls = video.controls || video.hasAttribute("controls");
  const isLoopingMuted = video.muted && (video.loop || video.hasAttribute("loop")) && !hasControls;
  const dur = Number.isFinite(video.duration) ? video.duration : 0;

  if (dur > 12) return false;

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
    if (dur === 0 || dur <= 12) {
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
  if (IN_IFRAME && metrics.visWidth >= 140 && metrics.visHeight >= 80) {
    return false;
  }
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
      if (pRect.width <= metrics.rect.width + 160 && pRect.height <= metrics.rect.height + 160) {
        return false;
      }
      break;
    }
    p = p.parentElement;
  }

  const st = getVideoState(video);
  if (hasCustomPlayerWrapper(video) && (st.hovered || st.userInteracted || (!video.paused && !video.ended))) {
    return false;
  }

  return true;
}

function isEligibleVideo(video) {
  if (!video || !video.isConnected) return false;
  if (video.dataset.fluxgetDismissed === "1") return false;
  if (document.fullscreenElement) return false;
  if (!ON_PLATFORM && !IN_IFRAME && (video.hasAttribute("aria-hidden") || video.closest("[aria-hidden='true']"))) {
    return false;
  }

  // Must actually have loaded a playable media frame & source
  const hasSrc = Boolean(
    video.currentSrc || video.src || video.srcObject || video.querySelector("source[src]")
  );
  // Platforms (Facebook, Instagram, TikTok...) and embed iframes stream via MSE/MediaSource, so be lenient
  if (!ON_PLATFORM && !IN_IFRAME && !hasSrc) return false;

  const isCustomPlayer = hasCustomPlayerWrapper(video);
  const isPlayingNow = !video.paused && !video.ended;
  const minReadyState = ON_PLATFORM || IN_IFRAME || isPlayingNow || isCustomPlayer ? 1 : 2;
  if (video.readyState < minReadyState) return false;

  const cs = window.getComputedStyle(video);
  if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity || "1") < 0.1) {
    return false;
  }

  const metrics = getVisibleRectMetrics(video);
  const minRectW = IN_IFRAME ? 160 : 220;
  const minRectH = IN_IFRAME ? 90 : 130;
  const minVisW = IN_IFRAME ? 140 : 180;
  const minVisH = IN_IFRAME ? 80 : 110;
  if (metrics.rect.width < minRectW || metrics.rect.height < minRectH) return false;
  if (metrics.visWidth < minVisW || metrics.visHeight < minVisH) return false;
  if (metrics.visWidth * metrics.visHeight < metrics.rect.width * metrics.rect.height * (IN_IFRAME ? 0.35 : 0.45)) {
    return false;
  }

  if (isDecorativeAnimation(video)) return false;
  const onDedicatedPlatformPage = ON_PLATFORM && DEDICATED_VIDEO_ROUTE_REGEX.test(window.location.href);
  if (!onDedicatedPlatformPage && !IS_TIKTOK && !IN_IFRAME && isVideoOccluded(video, metrics)) return false;

  const st = getVideoState(video);
  const bar = attachedBars.get(video);
  const menuOpen = bar && bar.querySelector(".fluxget-quality-menu")?.style.display === "block";

  if (menuOpen || st.hovered || hoveredVideo === video) {
    return true;
  }

  // On TikTok home/feed autoplay, videos often start muted and sit inside layered feed cards:
  // keep the bar persistently eligible for the active visible TikTok feed video.
  if (IS_TIKTOK) {
    return metrics.visWidth >= 180 && metrics.visHeight >= 140;
  }

  const isPlaying = isPlayingNow && video.readyState >= (IN_IFRAME || isCustomPlayer ? 1 : 2);
  const isDedicatedPage = DEDICATED_VIDEO_ROUTE_REGEX.test(window.location.href);

  // Inside video embed iframes (multi-server players), show persistently once loaded/playing
  if (IN_IFRAME) {
    return (
      isPlaying ||
      st.userInteracted ||
      isCustomPlayer ||
      (video.readyState >= 2 && metrics.visWidth >= 220 && metrics.visHeight >= 130)
    );
  }

  // On dedicated video/reel pages, show for the active playing video (or previously interacted paused video)
  if (isDedicatedPage) {
    return isPlaying || (st.userInteracted && lastActiveVideo === video);
  }

  // On general pages / feeds / reel shelves:
  // Only show if actively playing with sound/controls/custom player OR user interacted/clicked it
  if (isPlaying && (!video.muted || video.controls || isCustomPlayer || st.userInteracted)) {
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
  if (!video || !video.isConnected) {
    bar.remove();
    return false;
  }
  const metrics = getVisibleRectMetrics(video);
  const rect = metrics.rect;
  bar.style.display = "flex";
  const barWidth = bar.offsetWidth || 128;
  const menu = bar.querySelector(".fluxget-quality-menu");
  const scrollX = IN_IFRAME ? 0 : window.scrollX;
  const scrollY = IN_IFRAME ? 0 : window.scrollY;

  // Sit strictly ABOVE the video frame when there is room so it NEVER overlaps player buttons
  if (rect.top >= 34) {
    bar.style.top = `${Math.round(rect.top + scrollY - 28)}px`;
    bar.style.left = `${Math.max(4, Math.min(window.innerWidth - barWidth - 6, Math.round(rect.right + scrollX - barWidth)))}px`;
    if (menu) {
      menu.style.right = "0";
      menu.style.left = "auto";
    }
  } else {
    // If video touches top of viewport, place discreetly at top-left of the video frame
    bar.style.top = `${Math.round(Math.max(4, rect.top) + scrollY + 8)}px`;
    bar.style.left = `${Math.max(4, Math.min(window.innerWidth - barWidth - 6, Math.round(Math.max(0, rect.left) + scrollX + 10)))}px`;
    if (menu) {
      menu.style.left = "0";
      menu.style.right = "auto";
    }
  }
  return true;
}

function resolveVideoPageUrl(video, pageMeta) {
  const here = window.location.href;
  if (IS_YOUTUBE) return here;

  if (pageMeta && typeof pageMeta.permalink === "string" && /^https?:\/\//i.test(pageMeta.permalink)) {
    return pageMeta.permalink;
  }

  if (IS_DAILYMOTION) {
    if (pageMeta?.videoId) {
      return `https://www.dailymotion.com/video/${pageMeta.videoId}`;
    }
    try {
      const u = new URL(here);
      const qv = u.searchParams.get("video") || /video=([a-z0-9]{5,})/i.exec(u.hash || "")?.[1] || "";
      if (qv) return `https://www.dailymotion.com/video/${qv}`;
      const pm = /\/(?:embed\/)?video\/([a-z0-9]+)/i.exec(u.pathname);
      if (pm) return `https://www.dailymotion.com/video/${pm[1]}`;
      if (u.hostname.toLowerCase() === "dai.ly" && u.pathname.length > 1) {
        return `https://www.dailymotion.com/video/${u.pathname.slice(1).split("/")[0]}`;
      }
    } catch {
      // ignore
    }
  }

  // TikTok feed (/ , /following , /explore) often omits the video ID in location.href -> build exact permalink from active card/fiber
  if (IS_TIKTOK) {
    if (/\/video\/\d{10,}/i.test(here)) return here;
    let tikId = pageMeta?.videoId || "";
    let authorHandle = "";
    const container = getVideoContainer(video);
    if (container && container.querySelectorAll) {
      for (const a of container.querySelectorAll("a[href]")) {
        const href = a.href || "";
        if (/tiktok\.com\/@[^/]+\/video\/\d+/i.test(href)) return href;
        const authM = /tiktok\.com\/(@[A-Za-z0-9._-]+)/i.exec(href);
        if (authM && !authorHandle) authorHandle = authM[1];
      }
    }
    if (!tikId) {
      let cur = video;
      for (let d = 0; d < 12 && cur; d++) {
        const idMatch = (cur.id || "").match(/(\d{15,21})/);
        if (idMatch) {
          tikId = idMatch[1];
          break;
        }
        const attr =
          cur.getAttribute?.("data-vid") ||
          cur.getAttribute?.("data-video-id") ||
          cur.getAttribute?.("data-item-id") ||
          "";
        if (/^\d{15,21}$/.test(attr)) {
          tikId = attr;
          break;
        }
        cur = cur.parentElement;
      }
    }
    if (tikId) {
      return `https://www.tiktok.com/${authorHandle || "@_"}/video/${tikId}`;
    }
  }

  // Facebook /watch/ or home feed or reels wrapper without digits -> use active videoId or permalink
  const fbFeedWithoutId =
    IS_FACEBOOK &&
    !/(?:\/(?:reel|reels|videos?)\/(?:[^/?#]+\/)?\d{6,}|[?&]v=\d{6,})/i.test(here);
  if (IS_FACEBOOK && fbFeedWithoutId) {
    if (pageMeta?.videoId && /^\d{6,}$/.test(pageMeta.videoId)) {
      return `https://www.facebook.com/watch/?v=${pageMeta.videoId}`;
    }
  }

  if (!ON_PLATFORM || (DEDICATED_VIDEO_ROUTE_REGEX.test(here) && !fbFeedWithoutId)) return here;
  let node = video;
  for (let depth = 0; depth < 16 && node && node !== document.body; depth++) {
    node = node.parentElement;
    if (!node || !node.querySelectorAll) continue;
    for (const a of node.querySelectorAll("a[href]")) {
      const href = a.href || "";
      if (VIDEO_PERMALINK_REGEX.test(href)) return href;
    }
    if (IS_FACEBOOK) {
      const dv = node.getAttribute?.("data-video-id") || node.getAttribute?.("data-vid") || "";
      if (/^\d{6,}$/.test(dv)) return `https://www.facebook.com/watch/?v=${dv}`;
    }
  }
  return here;
}

// Largest on-screen video, with relaxed checks (used on dedicated video/reel pages & iframe embeds)
function pickLargestVisibleVideo(videos) {
  let best = null;
  let bestArea = 0;
  for (const v of videos) {
    if (!v || !v.isConnected || v.dataset.fluxgetDismissed === "1" || document.fullscreenElement) continue;
    if (IN_IFRAME && v.readyState < 1 && !v.currentSrc && !v.src && !v.srcObject) continue;
    const cs = window.getComputedStyle(v);
    if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity || "1") < 0.1) continue;
    const m = getVisibleRectMetrics(v);
    if (m.rect.width < (IN_IFRAME ? 160 : 200) || m.rect.height < (IN_IFRAME ? 90 : 120)) continue;
    const area = m.visWidth * m.visHeight;
    if (area < m.rect.width * m.rect.height * 0.3) continue;
    if (area > bestArea) {
      best = v;
      bestArea = area;
    }
  }
  return best;
}

function createNonIntrusiveVideoBar(initialVideo) {
  let currentVideo = initialVideo;
  const wrapper = document.createElement("div");
  wrapper.className = "fluxget-external-bar";
  const barPos = IN_IFRAME ? "fixed" : "absolute";
  const barZ = IN_IFRAME ? "2147483647" : "2147483646";
  wrapper.style.cssText =
    `position:${barPos};z-index:${barZ};display:none;align-items:center;gap:2px;font-family:system-ui,-apple-system,sans-serif;direction:ltr;opacity:0.9;transition:opacity 0.15s;`;
  wrapper.__setVideo = (v) => {
    currentVideo = v;
  };

  wrapper.onmouseenter = () => {
    if (hoverLeaveTimer) {
      clearTimeout(hoverLeaveTimer);
      hoverLeaveTimer = null;
    }
    const st = getVideoState(currentVideo);
    st.hovered = true;
    hoveredVideo = currentVideo;
    wrapper.style.opacity = "1";
  };
  wrapper.onmouseleave = () => {
    if (menu.style.display !== "block") {
      wrapper.style.opacity = "0.9";
      hoverLeaveTimer = setTimeout(() => {
        const st = getVideoState(currentVideo);
        st.hovered = false;
        if (hoveredVideo === currentVideo) hoveredVideo = null;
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
    currentVideo.dataset.fluxgetDismissed = "1";
    wrapper.remove();
  };

  const menu = document.createElement("div");
  menu.className = "fluxget-quality-menu";
  menu.style.cssText =
    "display:none;position:absolute;top:28px;right:0;min-width:255px;max-width:320px;background:#0f172a;color:#f8fafc;border:1px solid #334155;border-radius:8px;padding:4px;box-shadow:0 12px 28px rgba(0,0,0,0.48);font-size:12px;";

  const populateMenu = async () => {
    menu.textContent = "";
    const loadingEl = document.createElement("div");
    loadingEl.textContent = "Fetching real video streams...";
    loadingEl.style.cssText = "padding:8px 10px;font-size:11px;color:#94a3b8;";
    menu.appendChild(loadingEl);

    const { sourceUrls, metaUrls } = collectCandidateUrlsFromDom(currentVideo);
    const pageMeta = await inspectActiveVideoInPage(currentVideo);
    const resolvedPageUrl = resolveVideoPageUrl(currentVideo, pageMeta);
    const captionTitle =
      sanitizeVideoFilenameTitle(pageMeta?.caption || pageMeta?.title) ||
      (IS_FACEBOOK
        ? extractFacebookCaptionFromDom(currentVideo)
        : IS_TIKTOK
        ? extractTikTokCaptionFromDom(currentVideo)
        : IS_RUSSIAN_SITE
        ? extractRussianSiteTitle(currentVideo)
        : "");

    chrome.runtime.sendMessage(
      {
        type: "GET_VIDEO_FORMATS",
        pageUrl: resolvedPageUrl,
        rawPageUrl: window.location.href,
        directSrc: currentVideo.currentSrc || currentVideo.src || "",
        sourceUrls,
        metaUrls,
        pageTitle: document.title || "",
        captionTitle,
        activeVideoId: pageMeta?.videoId || "",
        pageStreams: Array.isArray(pageMeta?.streams) ? pageMeta.streams : [],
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
            const rawName = sanitizeVideoFilenameTitle(item.title || res?.title || captionTitle || document.title);
            const fallbackDocTitle = sanitizeVideoFilenameTitle(document.title || "");
            const safeName =
              rawName && !/^(?:manifest|master|playlist|index|chunklist)$/i.test(rawName)
                ? rawName
                : fallbackDocTitle && !/^(?:manifest|master|playlist|index|chunklist)$/i.test(fallbackDocTitle)
                ? fallbackDocTitle
                : "captured_video";
            const ext = item.isAudioOnly
              ? "m4a"
              : item.isHls
              ? "mp4"
              : (item.format || "mp4").toLowerCase();

            const streamHeaders =
              item.headers && typeof item.headers === "object" ? { ...item.headers } : {};
            if (item.isHls && !(IS_YOUTUBE || IS_FACEBOOK || IS_TIKTOK)) {
              if (!streamHeaders.Referer && !streamHeaders.referer) {
                streamHeaders.Referer = item.referer || window.location.href;
              }
              if (!streamHeaders.Origin && !streamHeaders.origin && /^https?:\/\//i.test(window.location.origin)) {
                streamHeaders.Origin = window.location.origin;
              }
              if (!streamHeaders["User-Agent"] && !streamHeaders["user-agent"] && navigator.userAgent) {
                streamHeaders["User-Agent"] = navigator.userAgent;
              }
            }

            opt.textContent = "Sending to FluxGet...";
            chrome.runtime.sendMessage(
              {
                type: "SNIFFED_MEDIA",
                payload: {
                  url: item.url,
                  referer: item.referer || window.location.href,
                  headers: Object.keys(streamHeaders).length > 0 ? streamHeaders : undefined,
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
                  opt.textContent = "FluxGet desktop app not reachable";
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
  const videos = collectAllVideos();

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
  // TikTok feed cards can reorder their autoplay/area scores every render. Keep the
  // user's interacted card selected while it remains visible; interaction updates
  // lastActiveVideo, so choosing another card remains possible.
  if (IS_TIKTOK && lastActiveVideo && eligible.some((entry) => entry.video === lastActiveVideo)) {
    chosenVideo = lastActiveVideo;
  }
  if (!chosenVideo && (IS_TIKTOK || IN_IFRAME || (ON_PLATFORM && DEDICATED_VIDEO_ROUTE_REGEX.test(window.location.href)))) {
    chosenVideo = pickLargestVisibleVideo(videos);
  }

  if (videoResizeObserver && chosenVideo !== observedResizeVideo) {
    if (observedResizeVideo) {
      try {
        videoResizeObserver.unobserve(observedResizeVideo);
      } catch {}
    }
    observedResizeVideo = chosenVideo;
    if (chosenVideo) {
      try {
        videoResizeObserver.observe(chosenVideo);
      } catch {}
    }
  }

  const activeContainer = chosenVideo ? getVideoContainer(chosenVideo) : null;
  const barHost = (IN_IFRAME ? document.documentElement : document.body) || document.documentElement || document.body;

  videos.forEach((video) => {
    const existingBar = attachedBars.get(video);
    if (video !== chosenVideo) {
      const vc = getVideoContainer(video);
      if (existingBar && (!activeContainer || vc !== activeContainer)) {
        existingBar.style.display = "none";
      }
      return;
    }

    let bar = existingBar || (activeContainer ? containerBars.get(activeContainer) : null);
    if (bar && !bar.isConnected && barHost) {
      barHost.appendChild(bar);
    }
    if (bar) {
      if (typeof bar.__setVideo === "function") bar.__setVideo(video);
      attachedBars.set(video, bar);
      if (activeContainer) containerBars.set(activeContainer, bar);
      positionBarOutsideVideo(video, bar);
      return;
    }

    bar = createNonIntrusiveVideoBar(video);
    if (barHost) barHost.appendChild(bar);
    attachedBars.set(video, bar);
    if (activeContainer) containerBars.set(activeContainer, bar);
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

    const activeStillVisible =
      IS_TIKTOK &&
      lastActiveVideo &&
      lastActiveVideo.isConnected &&
      getVisibleRectMetrics(lastActiveVideo).visHeight > 120;

    if (!activeStillVisible) {
      hoveredVideo = null;
      lastActiveVideo = null;
    }
    collectAllVideos().forEach((v) => {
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
window.addEventListener("scroll", scheduleReposition, { passive: true, capture: true });
window.addEventListener("resize", scheduleReposition, { passive: true });
window.addEventListener("yt-navigate-finish", handleSpaNavigation);
window.addEventListener("popstate", handleSpaNavigation);
document.addEventListener("fullscreenchange", scheduleReposition);
if (IS_TIKTOK) {
  setInterval(scheduleReposition, 500);
}
try {
  window.postMessage({ __fluxgetFlushManifests: true }, "*");
} catch {}
attachVideoSnifferButtons();
