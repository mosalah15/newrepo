(() => {
  if (window.__fluxgetHooked) return;
  window.__fluxgetHooked = true;

  const MAX_TEXT_BYTES = 1500000;
  const MANIFEST_URL_HINT = /\.(m3u8|mpd)(?:$|[?#])|playlist|manifest|master|chunklist/i;
  const SKIP_MIME_HINT = /^(image|font|video|audio)\//i;
  const HOST_LOW = (window.location.hostname || "").toLowerCase();
  const IS_TIKTOK = HOST_LOW === "tiktok.com" || HOST_LOW.endsWith(".tiktok.com");
  const IS_FACEBOOK = HOST_LOW === "facebook.com" || HOST_LOW.endsWith(".facebook.com") || HOST_LOW === "fb.watch";
  const IS_OKRU = HOST_LOW === "ok.ru" || HOST_LOW.endsWith(".ok.ru");
  const IS_VK =
    HOST_LOW === "vk.com" ||
    HOST_LOW.endsWith(".vk.com") ||
    HOST_LOW === "vkvideo.ru" ||
    HOST_LOW.endsWith(".vkvideo.ru") ||
    HOST_LOW === "vk.ru" ||
    HOST_LOW.endsWith(".vk.ru");
  const IS_DM = HOST_LOW.includes("dailymotion.com") || HOST_LOW === "dai.ly";

  const manifestBuffer = [];
  const tiktokItemsById = new Map();
  const dmItemsById = new Map();

  function emitManifest(payload) {
    manifestBuffer.push(payload);
    if (manifestBuffer.length > 40) manifestBuffer.shift();
    try {
      window.postMessage(payload, "*");
    } catch {
      // ignore
    }
  }

  function rememberTikTokItem(item) {
    if (!item || typeof item !== "object") return;
    const id = String(item.id || item.aweme_id || "").trim();
    if (!/^\d{10,}$/.test(id)) return;
    const video = item.video || {};
    const author =
      (item.author && (item.author.uniqueId || item.author.unique_id || item.author.nickname)) || "";
    const desc = String(item.desc || "").trim();
    const urls = [];
    const pushAddr = (addrObj, heightHint, bitrateHint) => {
      if (!addrObj) return;
      const list = Array.isArray(addrObj.url_list)
        ? addrObj.url_list
        : Array.isArray(addrObj.UrlList)
        ? addrObj.UrlList
        : typeof addrObj === "string"
        ? [addrObj]
        : [];
      for (const u of list) {
        if (typeof u === "string" && /^https?:\/\//i.test(u)) {
          urls.push({
            url: u,
            height: Number(heightHint || video.height || 0),
            bitrateBps: Number(bitrateHint || 0),
          });
        }
      }
    };
    if (Array.isArray(video.bitrateInfo)) {
      for (const b of video.bitrateInfo) {
        const pa = b.PlayAddr || b.play_addr || {};
        pushAddr(pa, pa.Height || b.Height || video.height, b.Bitrate || 0);
      }
    }
    pushAddr(video.downloadAddr || video.download_addr, video.height, video.bitrate);
    pushAddr(video.playAddr || video.play_addr, video.height, video.bitrate);

    if (urls.length > 0 || author || desc) {
      tiktokItemsById.set(id, { id, author, desc, urls });
      if (tiktokItemsById.size > 120) {
        const first = tiktokItemsById.keys().next().value;
        tiktokItemsById.delete(first);
      }
    }
  }

  function inspectTikTokJson(text) {
    if (!IS_TIKTOK || !text || text.length > 2500000) return;
    if (!text.includes("playAddr") && !text.includes("play_addr") && !text.includes("bitrateInfo")) return;
    try {
      const data = JSON.parse(text);
      const lists = [
        data?.itemList,
        data?.aweme_list,
        data?.data?.itemList,
        data?.itemInfo?.itemStruct ? [data.itemInfo.itemStruct] : null,
      ];
      for (const arr of lists) {
        if (Array.isArray(arr)) {
          for (const it of arr) rememberTikTokItem(it);
        }
      }
    } catch {
      // ignore non-json
    }
  }

  function inspectDailymotionJson(url, text) {
    if (!IS_DM || !text || text.length > 1500000) return;
    if (!/player\/metadata\/video/i.test(String(url || "")) && !text.includes('"qualities"')) return;
    try {
      const data = JSON.parse(text);
      const vid = String(data?.id || "").trim();
      const qualities = data?.qualities;
      if (!qualities || typeof qualities !== "object") return;
      const title = String(data?.title || "").trim();
      const streams = [];
      for (const [qKey, arr] of Object.entries(qualities)) {
        if (!Array.isArray(arr)) continue;
        for (const entry of arr) {
          const u = entry?.url || "";
          const type = String(entry?.type || "").toLowerCase();
          if (!/^https?:\/\//i.test(u)) continue;
          if (type.includes("mpegurl") || /\.m3u8(?:$|[?#])/i.test(u)) {
            streams.push({
              url: u,
              format: "MP4",
              mimeType: "application/x-mpegURL",
              height: parseInt(qKey, 10) || 0,
              bitrateBps: 0,
              isHls: true,
              isAudioOnly: false,
              label: parseInt(qKey, 10) ? `${parseInt(qKey, 10)}p HLS` : "HLS Stream",
            });
          }
        }
      }
      if (vid && (streams.length > 0 || title)) {
        dmItemsById.set(vid, { id: vid, title, streams });
        if (dmItemsById.size > 40) {
          const first = dmItemsById.keys().next().value;
          dmItemsById.delete(first);
        }
      }
    } catch {
      // ignore non-json
    }
  }

  function inspectTextPayload(url, text, contentType) {
    if (!text || text.length > MAX_TEXT_BYTES) return;
    const ctLow = (contentType || "").toLowerCase();
    if (IS_TIKTOK && (ctLow.includes("json") || String(url).includes("/api/"))) {
      inspectTikTokJson(text);
    }
    if (IS_DM && (ctLow.includes("json") || /\/player\/metadata\//i.test(String(url || "")))) {
      inspectDailymotionJson(url, text);
    }
    const head = text.slice(0, 512).replace(/^\uFEFF/, "").trimStart();
    if (head.startsWith("#EXTM3U")) {
      emitManifest({
        __fluxgetManifest: true,
        kind: "m3u8",
        url: String(url || ""),
        body: text,
      });
    } else if (/<MPD[\s>]/i.test(head)) {
      emitManifest({
        __fluxgetManifest: true,
        kind: "mpd",
        url: String(url || ""),
        body: text,
      });
    }
  }

  function shouldInspectResponse(url, contentType) {
    const ct = (contentType || "").split(";")[0].trim().toLowerCase();
    if (SKIP_MIME_HINT.test(ct)) return false;
    if (IS_TIKTOK && (ct === "application/json" || /\/api\/(?:recommend|post|item|related|search)/i.test(url || ""))) {
      return true;
    }
    if (IS_DM && (ct === "application/json" || /\/player\/metadata\//i.test(url || ""))) {
      return true;
    }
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

  function readReactPropsChain(startEl, predicate, maxDepth = 16) {
    let el = startEl;
    for (let d = 0; d < maxDepth && el; d++) {
      try {
        const fiberKey = Object.keys(el).find(
          (k) => k.startsWith("__reactFiber$") || k.startsWith("__reactProps$") || k.startsWith("__reactInternalInstance$")
        );
        if (fiberKey) {
          let node = el[fiberKey];
          for (let f = 0; f < 18 && node; f++) {
            const props = node.memoizedProps || node.pendingProps || node;
            const hit = predicate(props);
            if (hit) return hit;
            node = node.return;
          }
        }
      } catch {
        // ignore cross-origin or frozen objects
      }
      el = el.parentElement;
    }
    return null;
  }

  function inspectTikTokVideo(video) {
    let videoId = "";
    let author = "";
    let caption = "";
    const streams = [];

    // 1. Check DOM container IDs like xgwrapper-0-7412345678901234567
    let el = video;
    for (let i = 0; i < 12 && el; i++) {
      const idStr = el.id || "";
      const xgMatch = idStr.match(/(\d{15,21})/);
      if (xgMatch) {
        videoId = xgMatch[1];
        break;
      }
      const attrId =
        el.getAttribute?.("data-vid") ||
        el.getAttribute?.("data-video-id") ||
        el.getAttribute?.("data-item-id") ||
        "";
      if (/^\d{15,21}$/.test(attrId)) {
        videoId = attrId;
        break;
      }
      el = el.parentElement;
    }

    // 2. Check React fiber around the <video> for exact item/aweme/videoData
    const fiberHit = readReactPropsChain(video, (props) => {
      if (!props || typeof props !== "object") return null;
      const cand = props.item || props.itemStruct || props.videoData || props.aweme || props.data;
      if (cand && typeof cand === "object") {
        const cid = String(cand.id || cand.aweme_id || cand.video?.id || "").trim();
        if (/^\d{15,21}$/.test(cid)) {
          rememberTikTokItem(cand);
          return cand;
        }
      }
      if (typeof props.videoId === "string" && /^\d{15,21}$/.test(props.videoId)) {
        return { id: props.videoId, author: props.author, desc: props.desc };
      }
      return null;
    });

    if (fiberHit) {
      videoId = videoId || String(fiberHit.id || fiberHit.aweme_id || "");
      author =
        (fiberHit.author && (fiberHit.author.uniqueId || fiberHit.author.unique_id)) ||
        (typeof fiberHit.author === "string" ? fiberHit.author : "") ||
        author;
      caption = String(fiberHit.desc || caption || "").trim();
    }

    if (videoId && tiktokItemsById.has(videoId)) {
      const cached = tiktokItemsById.get(videoId);
      author = author || cached.author || "";
      caption = caption || cached.desc || "";
      for (const u of cached.urls || []) {
        streams.push({
          url: u.url,
          format: "MP4",
          mimeType: "video/mp4",
          height: u.height || 0,
          bitrateBps: u.bitrateBps || 0,
          isHls: /\.m3u8(\?|$)/i.test(u.url),
          isAudioOnly: false,
          label: u.height ? `${u.height}p MP4` : "MP4",
        });
      }
    }

    // 3. Fallback: scan TikTok SIGI/REHYDRATION script if open on a single item
    if (videoId && streams.length === 0) {
      try {
        const sigi = document.getElementById("__UNIVERSAL_DATA_FOR_REHYDRATION__") || document.getElementById("SIGI_STATE");
        if (sigi && sigi.textContent) {
          const parsed = JSON.parse(sigi.textContent);
          const itemModule = parsed?.ItemModule || parsed?.__DEFAULT_SCOPE__?.["webapp.video-detail"]?.itemInfo;
          if (itemModule) {
            const entry = itemModule[videoId] || itemModule.itemStruct;
            if (entry && (!entry.id || String(entry.id) === videoId)) {
              rememberTikTokItem(entry);
              const cached = tiktokItemsById.get(videoId);
              if (cached) {
                author = author || cached.author || "";
                caption = caption || cached.desc || "";
                for (const u of cached.urls || []) {
                  streams.push({
                    url: u.url,
                    format: "MP4",
                    mimeType: "video/mp4",
                    height: u.height || 0,
                    bitrateBps: u.bitrateBps || 0,
                    isHls: /\.m3u8(\?|$)/i.test(u.url),
                    isAudioOnly: false,
                    label: u.height ? `${u.height}p MP4` : "MP4",
                  });
                }
              }
            }
          }
        }
      } catch {
        // ignore
      }
    }

    const permalink = videoId
      ? author
        ? `https://www.tiktok.com/@${author.replace(/^@/, "")}/video/${videoId}`
        : `https://www.tiktok.com/@_/video/${videoId}`
      : "";

    return { videoId, permalink, caption, streams };
  }

  function inspectFacebookVideo(video) {
    let videoId = "";
    const streams = [];
    let caption = "";

    const fiberHit = readReactPropsChain(video, (props) => {
      if (!props || typeof props !== "object") return null;
      const vid = String(props.videoID || props.videoId || props.id || "").trim();
      const hd = props.hdSrc || props.hd_src || props.playableUrlQualityHd || props.browser_native_hd_url || "";
      const sd = props.sdSrc || props.sd_src || props.playableUrl || props.browser_native_sd_url || "";
      const dash = props.dashManifest || props.dash_manifest || "";
      if (/^\d{6,}$/.test(vid) || hd || sd || dash) {
        return { vid, hd, sd, dash };
      }
      return null;
    });

    if (fiberHit) {
      if (/^\d{6,}$/.test(fiberHit.vid || "")) videoId = fiberHit.vid;
      if (fiberHit.hd) {
        streams.push({
          url: fiberHit.hd,
          format: "MP4",
          mimeType: "video/mp4",
          height: 720,
          bitrateBps: 0,
          isHls: false,
          isAudioOnly: false,
          hasAudio: true,
          label: "720p HD",
        });
      }
      if (fiberHit.sd && fiberHit.sd !== fiberHit.hd) {
        streams.push({
          url: fiberHit.sd,
          format: "MP4",
          mimeType: "video/mp4",
          height: 360,
          bitrateBps: 0,
          isHls: false,
          isAudioOnly: false,
          hasAudio: true,
          label: "360p SD",
        });
      }
    }

    return { videoId, caption, streams };
  }

  function inspectOkRuVideo() {
    const streams = [];
    let title = "";
    try {
      const players = document.querySelectorAll('[data-module="OKVideo"][data-options], [data-options*="flashvars"]');
      for (const el of players) {
        const raw = el.getAttribute("data-options") || "";
        if (!raw) continue;
        const opts = JSON.parse(raw);
        const metaRaw = opts?.flashvars?.metadata;
        const meta = typeof metaRaw === "string" ? JSON.parse(metaRaw) : metaRaw;
        if (!meta) continue;
        if (meta.movie?.title) title = String(meta.movie.title);
        if (meta.hlsManifestUrl) {
          streams.push({
            url: meta.hlsManifestUrl,
            format: "MP4",
            mimeType: "application/x-mpegURL",
            height: 0,
            bitrateBps: 0,
            isHls: true,
            isAudioOnly: false,
            label: "HLS Stream",
          });
        }
        if (meta.hlsMasterPlaylistUrl && meta.hlsMasterPlaylistUrl !== meta.hlsManifestUrl) {
          streams.push({
            url: meta.hlsMasterPlaylistUrl,
            format: "MP4",
            mimeType: "application/x-mpegURL",
            height: 0,
            bitrateBps: 0,
            isHls: true,
            isAudioOnly: false,
            label: "HLS Master",
          });
        }
        const qMap = { ultra: 2160, quad: 1440, full: 1080, hd: 720, sd: 480, low: 360, lowest: 240, mobile: 144 };
        if (Array.isArray(meta.videos)) {
          for (const v of meta.videos) {
            if (!v?.url || !/^https?:\/\//i.test(v.url)) continue;
            const h = qMap[String(v.name || "").toLowerCase()] || 0;
            streams.push({
              url: v.url,
              format: "MP4",
              mimeType: "video/mp4",
              height: h,
              bitrateBps: 0,
              isHls: false,
              isAudioOnly: false,
              label: h ? `${h}p MP4` : `${v.name || "MP4"}`,
            });
          }
        }
        if (streams.length > 0) break;
      }
    } catch {
      // ignore
    }
    return { title, streams };
  }

  function inspectVkVideo(video) {
    const streams = [];
    let title = "";
    try {
      const candidates = [];
      if (window.mvcur?.player?.vars) candidates.push(window.mvcur.player.vars);
      if (window.cur?.videoPlayer?.vars) candidates.push(window.cur.videoPlayer.vars);
      if (window.playerParams?.params?.[0]) candidates.push(window.playerParams.params[0]);
      const fiberVars = readReactPropsChain(video, (props) => props?.vars || props?.playerVars || null);
      if (fiberVars) candidates.push(fiberVars);

      for (const vars of candidates) {
        if (!vars || typeof vars !== "object") continue;
        if (vars.md_title && !title) title = String(vars.md_title);
        for (const [k, v] of Object.entries(vars)) {
          if (typeof v !== "string" || !/^https?:\/\//i.test(v)) continue;
          const m = /^url(\d{3,4})$/i.exec(k);
          if (m) {
            const h = parseInt(m[1], 10);
            streams.push({
              url: v,
              format: "MP4",
              mimeType: "video/mp4",
              height: h,
              bitrateBps: 0,
              isHls: false,
              isAudioOnly: false,
              label: `${h}p MP4`,
            });
          } else if (k === "hls" || k === "hls_ondemand" || k === "hls_live") {
            streams.push({
              url: v,
              format: "MP4",
              mimeType: "application/x-mpegURL",
              height: 0,
              bitrateBps: 0,
              isHls: true,
              isAudioOnly: false,
              label: "HLS Stream",
            });
          }
        }
        if (streams.length > 0) break;
      }
    } catch {
      // ignore
    }
    return { title, streams };
  }

  function inspectDailymotionVideo(video) {
    let videoId = "";
    try {
      const u = new URL(window.location.href);
      const pm = /\/(?:embed\/)?video\/([a-z0-9]+)/i.exec(u.pathname);
      if (pm) videoId = pm[1];
      if (!videoId && HOST_LOW === "dai.ly" && u.pathname.length > 1) {
        videoId = u.pathname.slice(1).split("/")[0];
      }
      if (!videoId) {
        const qv = u.searchParams.get("video") || "";
        if (/^[a-z0-9]{5,}$/i.test(qv)) videoId = qv;
      }
      if (!videoId && u.hash) {
        const hm = /video=([a-z0-9]{5,})/i.exec(u.hash);
        if (hm) videoId = hm[1];
      }
    } catch {
      // ignore
    }

    if (!videoId) {
      let cur = video;
      for (let d = 0; d < 10 && cur; d++) {
        const attr =
          cur.getAttribute?.("data-video") ||
          cur.getAttribute?.("data-video-id") ||
          cur.getAttribute?.("data-xid") ||
          "";
        if (/^x[a-z0-9]{4,}$/i.test(attr)) {
          videoId = attr;
          break;
        }
        cur = cur.parentElement;
      }
    }

    if (!videoId && dmItemsById.size === 1) {
      videoId = dmItemsById.keys().next().value || "";
    }

    const cached = videoId ? dmItemsById.get(videoId) : null;
    const permalink = videoId ? `https://www.dailymotion.com/video/${videoId}` : "";
    return {
      videoId,
      permalink,
      title: cached?.title || "",
      streams: cached?.streams || [],
    };
  }

  function findInspectVideo(reqId) {
    const direct = document.querySelector(`video[data-fg-inspect="${reqId}"]`);
    if (direct) return direct;
    const stack = [document.documentElement];
    while (stack.length > 0) {
      const node = stack.pop();
      if (!node || !node.querySelectorAll) continue;
      if (node.shadowRoot) {
        const hit = node.shadowRoot.querySelector(`video[data-fg-inspect="${reqId}"]`);
        if (hit) return hit;
        node.shadowRoot.querySelectorAll("*").forEach((c) => {
          if (c.shadowRoot) stack.push(c);
        });
      }
      const all = node.querySelectorAll("*");
      for (let i = 0; i < all.length; i++) {
        if (all[i].shadowRoot) stack.push(all[i]);
      }
    }
    return null;
  }

  window.addEventListener("message", (event) => {
    if (event.source !== window || !event.data) return;
    if (event.data.__fluxgetFlushManifests) {
      for (const item of manifestBuffer) {
        try {
          window.postMessage(item, "*");
        } catch {
          // ignore
        }
      }
      return;
    }
    if (event.data.__fluxgetInspectActiveVideo && event.data.reqId) {
      const reqId = String(event.data.reqId);
      const video = findInspectVideo(reqId);
      let result = {};
      if (video) {
        if (IS_TIKTOK) result = inspectTikTokVideo(video);
        else if (IS_FACEBOOK) result = inspectFacebookVideo(video);
        else if (IS_OKRU) result = inspectOkRuVideo();
        else if (IS_VK) result = inspectVkVideo(video);
        else if (IS_DM) result = inspectDailymotionVideo(video);
      }
      window.postMessage(
        {
          __fluxgetInspectResult: true,
          reqId,
          result,
        },
        "*"
      );
    }
  });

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
            .then((txt) => inspectTextPayload(finalUrl, txt, ct))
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
            const ct = this.getResponseHeader("content-type") || "";
            const finalUrl = this.responseURL || this.__fgUrl || "";
            if (!shouldInspectResponse(finalUrl, ct)) return;
            if (!this.responseType || this.responseType === "text") {
              const txt = this.responseText;
              if (typeof txt === "string") {
                inspectTextPayload(finalUrl, txt, ct);
              }
            } else if (
              this.responseType === "arraybuffer" &&
              this.response instanceof ArrayBuffer &&
              this.response.byteLength > 0 &&
              this.response.byteLength <= 512000 &&
              typeof TextDecoder === "function"
            ) {
              const txt = new TextDecoder().decode(this.response);
              inspectTextPayload(finalUrl, txt, ct);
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
