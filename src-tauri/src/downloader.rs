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
use tauri::{AppHandle, Manager};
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
    let streaming_page_context = referer
        .map(is_video_page_url)
        .unwrap_or(false);

    for hop in 0..=6 {
        let (parsed, addr) = resolve_safe_target(&current_url, None).await?;
        let host = parsed.host_str().unwrap_or("");
        let client = build_http_client(&proxy_cfg, None, Some((host, addr)))?;

        let head_attempt = tokio::time::timeout(
            Duration::from_secs(5),
            client
                .request(Method::HEAD, parsed.clone())
                .headers(headers.clone())
                .send(),
        )
        .await;

        let mut status: u16 = 0;
        let mut resp_headers = HeaderMap::new();
        let mut need_range_fallback = true;

        if let Ok(Ok(resp)) = head_attempt {
            status = resp.status().as_u16();
            resp_headers = resp.headers().clone();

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

            need_range_fallback = matches!(status, 405 | 501 | 403 | 400)
                || streaming_page_context
                || ((200..300).contains(&status)
                    && (!head_has_ranges
                        || !head_len
                        || (!head_has_disp && is_hash_or_generic_filename(&head_candidate_name))));
        }

        if need_range_fallback {
            let mut range_headers = headers.clone();
            range_headers.insert(
                RANGE,
                HeaderValue::from_static(if streaming_page_context { "bytes=0-511" } else { "bytes=0-0" }),
            );
            match tokio::time::timeout(
                Duration::from_secs(6),
                client
                    .request(Method::GET, parsed.clone())
                    .headers(range_headers)
                    .send(),
            )
            .await
            {
                Ok(Ok(mut r_resp)) => {
                    let r_status = r_resp.status().as_u16();
                    let mut r_headers = r_resp.headers().clone();
                    if matches!(r_status, 400 | 416) {
                        // A few otherwise downloadable servers reject a byte-range probe.
                        // Retry once without Range and let the normal single-stream path handle it.
                        if let Ok(Ok(mut retry)) = tokio::time::timeout(
                            Duration::from_secs(6),
                            client
                                .request(Method::GET, parsed.clone())
                                .headers(headers.clone())
                                .send(),
                        )
                        .await
                        {
                            let retry_status = retry.status().as_u16();
                            let mut retry_headers = retry.headers().clone();
                            if is_redirect_status(retry_status) && hop < 6 {
                                if let Some(loc) = retry_headers
                                    .get(LOCATION)
                                    .and_then(|v| v.to_str().ok())
                                {
                                    if let Ok(next) = parsed.join(loc) {
                                        current_url = next.to_string();
                                        continue;
                                    }
                                }
                            }
                            if streaming_page_context && (200..300).contains(&retry_status) {
                                let ct = retry_headers
                                    .get(CONTENT_TYPE)
                                    .and_then(|v| v.to_str().ok())
                                    .unwrap_or("")
                                    .to_ascii_lowercase();
                                if !ct.contains("mpegurl") && !ct.contains("dash+xml") {
                                    let mut prefix = Vec::with_capacity(512);
                                    let mut stream = retry.bytes_stream();
                                    while prefix.len() < 512 {
                                        match stream.next().await {
                                            Some(Ok(chunk)) => {
                                                let remaining = 512 - prefix.len();
                                                prefix.extend_from_slice(&chunk[..chunk.len().min(remaining)]);
                                                if prefix.len() >= 512 { break; }
                                            }
                                            _ => break,
                                        }
                                    }
                                    let text = String::from_utf8_lossy(&prefix);
                                    let text = text.trim_start_matches('\u{feff}').trim_start();
                                    if text.starts_with("#EXTM3U") {
                                        retry_headers.insert(CONTENT_TYPE, HeaderValue::from_static("application/vnd.apple.mpegurl"));
                                    } else if text.starts_with("<MPD") || (text.starts_with("<?xml") && text.contains("<MPD")) {
                                        retry_headers.insert(CONTENT_TYPE, HeaderValue::from_static("application/dash+xml"));
                                    }
                                }
                            }
                            if (200..300).contains(&retry_status) || retry_status == 206 {
                                status = retry_status;
                                resp_headers = retry_headers;
                            }
                        }
                    }
                    if is_redirect_status(r_status) && hop < 6 {
                        if let Some(loc) = r_headers.get(LOCATION).and_then(|v| v.to_str().ok()) {
                            if let Ok(next) = parsed.join(loc) {
                                current_url = next.to_string();
                                continue;
                            }
                        }
                    }
                    let should_sniff = streaming_page_context;
                    if should_sniff && (r_status == 206 || (200..300).contains(&r_status)) {
                        let mut prefix = Vec::with_capacity(512);
                        let mut stream = r_resp.bytes_stream();
                        while prefix.len() < 512 {
                            match stream.next().await {
                                Some(Ok(chunk)) => {
                                    let remaining = 512 - prefix.len();
                                    prefix.extend_from_slice(&chunk[..chunk.len().min(remaining)]);
                                    if prefix.len() >= 512 { break; }
                                }
                                _ => break,
                            }
                        }
                        let prefix = String::from_utf8_lossy(&prefix);
                        let prefix = prefix.trim_start_matches('\u{feff}').trim_start();
                        if prefix.starts_with("#EXTM3U") {
                            r_headers.insert(CONTENT_TYPE, HeaderValue::from_static("application/vnd.apple.mpegurl"));
                        } else if prefix.starts_with("<MPD") || prefix.starts_with("<?xml") && prefix.contains("<MPD") {
                            r_headers.insert(CONTENT_TYPE, HeaderValue::from_static("application/dash+xml"));
                        }
                    }
                    if r_status == 206 || (200..300).contains(&r_status) || status == 0 {
                        status = r_status;
                        resp_headers = r_headers;
                    }
                }
                Ok(Err(e)) if status == 0 => return Err(e.to_string()),
                Err(_) if status == 0 => return Err("Probe timed out".to_string()),
                _ => {}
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
            content_type: content_type.clone(),
            file_name,
            error: if (200..300).contains(&status) || status == 206 {
                None
            } else {
                Some(format!(
                    "HTTP {} from {} ({})",
                    status,
                    parsed.host_str().unwrap_or("unknown host"),
                    content_type
                ))
            },
        });
    }

    Err("Too many redirects".to_string())
}

pub fn is_video_page_url(raw_url: &str) -> bool {
    let re = Regex::new(
        r"(?i)(?:youtube\.com/(?:watch|shorts|playlist)|youtu\.be/|vimeo\.com/(?:.*/)?\d+|(?:geo\.)?dailymotion\.com/(?:embed/)?(?:video|player)|dai\.ly/|twitch\.tv/|tiktok\.com/(?:@[^/]+/video/\d+|video/\d+|t/\w+)|(?:vm|vt)\.tiktok\.com/\w+|facebook\.com/.*(?:video|reel|watch)|fb\.watch/|instagram\.com/(?:reel|reels|p|tv)/|(?:x|twitter)\.com/.*/status|reddit\.com/r/.*/comments|streamable\.com/|rumble\.com/|bilibili\.com/video|ok\.ru/(?:video|videoembed|live)|(?:vk\.com|vkvideo\.ru|vk\.ru)/(?:video|clip|video_ext\.php|.*z=video)|rutube\.ru/(?:video|play/embed)|my\.mail\.ru/)",
    );
    re.map(|r| r.is_match(raw_url)).unwrap_or(false)
}

fn is_manifest_url_path(raw_url: &str) -> bool {
    let path_lower = url::Url::parse(raw_url)
        .map(|u| u.path().to_ascii_lowercase())
        .unwrap_or_else(|_| {
            raw_url
                .split(['?', '#'])
                .next()
                .unwrap_or("")
                .to_ascii_lowercase()
        });
    path_lower.ends_with(".m3u8") || path_lower.ends_with(".mpd")
}

async fn validate_media_file(app: &AppHandle, path: &Path) -> Result<(), String> {
    let meta = tokio::fs::metadata(path)
        .await
        .map_err(|e| format!("Output file missing: {}", e))?;
    if meta.len() == 0 {
        return Err("Downloaded file is empty (0 bytes)".to_string());
    }

    let path_str = path.to_string_lossy().to_string();
    let ffprobe_bin = resolve_bundled_binary(app, "ffprobe");
    let mut probe_cmd = Command::new(&ffprobe_bin);
    probe_cmd
        .args([
            "-v",
            "error",
            "-select_streams",
            "a:0,v:0",
            "-show_entries",
            "stream=codec_type",
            "-of",
            "csv=p=0",
            &path_str,
        ])
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    hide_tokio_cmd_window(&mut probe_cmd);

    if let Ok(out) = probe_cmd.output().await {
        if !out.status.success() {
            let err = String::from_utf8_lossy(&out.stderr).trim().to_string();
            return Err(if err.is_empty() {
                "Media container validation failed".to_string()
            } else {
                format!("Media container validation failed: {}", err)
            });
        }
        let streams = String::from_utf8_lossy(&out.stdout).to_ascii_lowercase();
        if !streams.contains("video") && !streams.contains("audio") {
            return Err("Downloaded file contains no valid audio or video streams".to_string());
        }
        return Ok(());
    }

    let ffmpeg_bin = resolve_bundled_binary(app, "ffmpeg");
    let mut dec_cmd = Command::new(&ffmpeg_bin);
    dec_cmd
        .args(["-v", "error", "-t", "2", "-i", &path_str, "-f", "null", "-"])
        .stdout(Stdio::null())
        .stderr(Stdio::piped());
    hide_tokio_cmd_window(&mut dec_cmd);
    if let Ok(out) = dec_cmd.output().await {
        if !out.status.success() {
            let err = String::from_utf8_lossy(&out.stderr).trim().to_string();
            return Err(if err.is_empty() {
                "Media container validation failed".to_string()
            } else {
                format!("Media container validation failed: {}", err)
            });
        }
    }
    Ok(())
}

async fn run_ffmpeg_hls_fallback(
    app: &AppHandle,
    state: &Arc<AppState>,
    ctrl: &Arc<DownloadCtrl>,
    cancel_rx: &mut watch::Receiver<bool>,
    params: &StartNativeDownloadParams,
    out_mp4: &Path,
) -> Result<PathBuf, String> {
    let ffmpeg_bin = resolve_bundled_binary(app, "ffmpeg");
    let mut header_lines: Vec<String> = Vec::new();
    let mut has_ua = false;
    let mut has_ref = false;
    let mut has_origin = false;
    let mut has_cookie = false;

    if let Some(raw_headers_json) = params.headers_json.as_ref() {
        if let Ok(parsed) = serde_json::from_str::<HashMap<String, Value>>(raw_headers_json) {
            for (k, v) in parsed {
                let low = k.to_lowercase();
                if low == "host" || low == "content-length" || low == "range" {
                    continue;
                }
                if let Some(val_str) = v.as_str() {
                    let trimmed = val_str.replace(['\r', '\n'], "").trim().to_string();
                    if trimmed.is_empty() {
                        continue;
                    }
                    if low == "user-agent" {
                        has_ua = true;
                    } else if low == "referer" {
                        has_ref = true;
                    } else if low == "origin" {
                        has_origin = true;
                    } else if low == "cookie" {
                        has_cookie = true;
                    }
                    header_lines.push(format!("{}: {}", k, trimmed));
                }
            }
        }
    }

    if !has_ua {
        header_lines.push(format!("User-Agent: {}", CHROME_UA));
    }
    if !has_ref {
        if let Some(ref_url) = params.referer.as_ref() {
            let trimmed_ref = ref_url.replace(['\r', '\n'], "").trim().to_string();
            if !trimmed_ref.is_empty() {
                header_lines.push(format!("Referer: {}", trimmed_ref));
                if !has_origin {
                    if let Ok(u) = url::Url::parse(&trimmed_ref) {
                        if let Some(host) = u.host_str() {
                            header_lines.push(format!("Origin: {}://{}", u.scheme(), host));
                        }
                    }
                }
            }
        }
    }
    if !has_cookie {
        if let Some(raw_c) = params.cookies_json.as_ref() {
            let trimmed_c = raw_c.replace(['\r', '\n'], "").trim().to_string();
            if !trimmed_c.is_empty() {
                header_lines.push(format!("Cookie: {}", trimmed_c));
            }
        }
    }

    let mut args: Vec<String> = vec!["-y".into()];
    if !header_lines.is_empty() {
        args.push("-headers".into());
        args.push(format!("{}\r\n", header_lines.join("\r\n")));
    }
    if let Ok(cfg) = state.proxy_config.lock() {
        if let Some(proxy_url) = get_proxy_url(&cfg) {
            if proxy_url.starts_with("http") {
                args.push("-http_proxy".into());
                args.push(proxy_url);
            }
        }
    }
    args.push("-i".into());
    args.push(params.url.clone());
    args.push("-c".into());
    args.push("copy".into());
    args.push("-movflags".into());
    args.push("+faststart".into());
    args.push(out_mp4.to_string_lossy().to_string());

    let mut cmd = Command::new(&ffmpeg_bin);
    cmd.args(&args)
        .stdout(Stdio::null())
        .stderr(Stdio::piped());
    hide_tokio_cmd_window(&mut cmd);

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("ffmpeg fallback failed to start: {}", e))?;
    if let Some(pid) = child.id() {
        ctrl.child_pid.store(pid, Ordering::Relaxed);
    }
    let stderr = child.stderr.take();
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
            let _ = stderr_task.await;
            return Err("Cancelled".to_string());
        }
    };
    let err_tail = stderr_task.await.unwrap_or_default();
    match status_res {
        Ok(st) if st.success() => Ok(out_mp4.to_path_buf()),
        Ok(st) => Err(if err_tail.is_empty() {
            format!("ffmpeg exited with code {}", st.code().unwrap_or(-1))
        } else {
            err_tail
        }),
        Err(e) => Err(e.to_string()),
    }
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
            } else if (name.starts_with("fluxget_ytcfg_") && name.ends_with(".conf"))
                || (name.starts_with("fluxget_ytcookies_") && name.ends_with(".txt"))
            {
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
    run_ytdlp_extract_with_auth(app, state, target_url, None, None).await
}

pub async fn run_ytdlp_extract_with_auth(
    app: &AppHandle,
    state: &Arc<AppState>,
    target_url: &str,
    cookies_txt: Option<&str>,
    referer: Option<&str>,
) -> Result<Value, String> {
    let lower = target_url.to_lowercase();
    if !lower.starts_with("http://") && !lower.starts_with("https://") {
        return Err("Only HTTP/HTTPS URLs are allowed".to_string());
    }

    purge_stale_ytdlp_temp_files();

    let is_youtube = lower.contains("youtube.com") || lower.contains("youtu.be");
    let effective_cookies = if is_youtube {
        None
    } else {
        cookies_txt.map(|s| s.trim()).filter(|s| !s.is_empty())
    };
    let effective_referer = if is_youtube {
        None
    } else {
        referer.map(|s| s.trim()).filter(|s| !s.is_empty())
    };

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

    if effective_cookies.is_none() {
        if let Ok(cache) = state.extract_cache.lock() {
            if let Some(entry) = cache.get(target_url) {
                if entry.saved_at.elapsed() < Duration::from_secs(300) {
                    return Ok(entry.data.clone());
                }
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

    let _cookie_temp = if let Some(cookies_body) = effective_cookies {
        let nanos = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_nanos())
            .unwrap_or(0);
        let cpath = std::env::temp_dir().join(format!("fluxget_ytcookies_{}.txt", nanos));
        if std::fs::write(&cpath, cookies_body).is_ok() {
            args.push("--cookies".into());
            args.push(cpath.to_string_lossy().to_string());
            TempSecretFile(Some(cpath))
        } else {
            TempSecretFile(None)
        }
    } else {
        TempSecretFile(None)
    };

    if let Some(ref_url) = effective_referer {
        args.push("--referer".into());
        args.push(ref_url.to_string());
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
        "bestvideo*+bestaudio/best".to_string()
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
            || params.is_hls.unwrap_or(false)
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
    let mut custom_ua_provided = false;
    let mut custom_referer_provided = false;
    let mut custom_origin_provided = false;
    let mut custom_cookie_provided = false;
    if let Some(raw_headers_json) = params.headers_json.as_ref().filter(|_| !is_youtube) {
        if let Ok(parsed_headers) = serde_json::from_str::<HashMap<String, Value>>(raw_headers_json) {
            for (k, v) in parsed_headers {
                let low = k.to_lowercase();
                if low == "host" || low == "content-length" || low == "range" {
                    continue;
                }
                if let Some(val_str) = v.as_str() {
                    let trimmed = val_str.trim();
                    if trimmed.is_empty() {
                        continue;
                    }
                    if low == "user-agent" {
                        custom_ua_provided = true;
                        args.push("--user-agent".into());
                        args.push(trimmed.to_string());
                    } else if low == "referer" {
                        custom_referer_provided = true;
                        args.push("--referer".into());
                        args.push(trimmed.to_string());
                    } else if low == "origin" {
                        custom_origin_provided = true;
                        args.push("--add-header".into());
                        args.push(format!("Origin:{}", trimmed));
                    } else if low == "cookie" {
                        custom_cookie_provided = true;
                        secret_args.push(("--add-header", format!("Cookie:{}", trimmed)));
                    } else if low == "authorization" || low.starts_with("x-") {
                        secret_args.push(("--add-header", format!("{}:{}", k, trimmed)));
                    } else {
                        args.push("--add-header".into());
                        args.push(format!("{}:{}", k, trimmed));
                    }
                }
            }
        }
    }
    if !is_youtube && !custom_ua_provided {
        args.push("--user-agent".into());
        args.push("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36".into());
    }
    if let Some(ref_url) = params.referer.as_ref().filter(|_| !is_youtube && !custom_referer_provided) {
        let trimmed_ref = ref_url.trim();
        if !trimmed_ref.is_empty() {
            args.push("--referer".into());
            args.push(trimmed_ref.to_string());
            if !custom_origin_provided {
                if let Ok(u) = url::Url::parse(trimmed_ref) {
                    if let Some(host) = u.host_str() {
                        let origin = format!("{}://{}", u.scheme(), host);
                        args.push("--add-header".into());
                        args.push(format!("Origin:{}", origin));
                    }
                }
            }
        }
    }
    if let Some(raw_cookies) = params.cookies_json.as_ref().filter(|_| !is_youtube && !custom_cookie_provided) {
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

    let can_ffmpeg_fallback = !is_youtube
        && !is_video_page_url(&params.url)
        && (params.is_hls.unwrap_or(false) || is_manifest_url_path(&params.url))
        && !params.is_audio_only.unwrap_or(false);

    let mut cmd = Command::new(&ytdlp_bin);
    cmd.args(&args)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    hide_tokio_cmd_window(&mut cmd);

    let detected_file = Arc::new(Mutex::new(resolved_save.clone()));
    let last_total = Arc::new(AtomicU64::new(params.total_bytes.unwrap_or(0)));
    let last_dl = Arc::new(AtomicU64::new(0));

    let mut ytdlp_ok = false;
    let mut ytdlp_err = String::new();

    match cmd.spawn() {
        Ok(mut child) => {
            if let Some(pid) = child.id() {
                ctrl.child_pid.store(pid, Ordering::Relaxed);
            }

            let stdout = child.stdout.take();
            let stderr = child.stderr.take();
            let det_clone = detected_file.clone();
            let app_clone = app.clone();
            let state_clone = state.clone();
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
                        crate::notify_task_progress_event(
                            &app_clone,
                            &state_clone,
                            "download:progress",
                            json!({
                                "taskId": tid_clone,
                                "downloadedBytes": downloaded,
                                "totalBytes": total,
                                "speedBps": speed,
                                "etaSeconds": eta,
                            }),
                            false,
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

            match status_res {
                Ok(st) if st.success() => ytdlp_ok = true,
                Ok(st) => {
                    ytdlp_err = if err_tail.is_empty() {
                        format!("yt-dlp exited with code {}", st.code().unwrap_or(-1))
                    } else {
                        err_tail
                    };
                }
                Err(e) => ytdlp_err = e.to_string(),
            }
        }
        Err(e) => {
            ytdlp_err = e.to_string();
        }
    }

    if !ytdlp_ok && can_ffmpeg_fallback && !ctrl.paused.load(Ordering::Relaxed) && !ctrl.cancelled.load(Ordering::Relaxed) {
        let fb_out = base_no_ext.with_extension("mp4");
        match run_ffmpeg_hls_fallback(&app, &state, &ctrl, &mut cancel_rx, &params, &fb_out).await {
            Ok(out_p) => {
                if let Ok(mut g) = detected_file.lock() {
                    *g = out_p;
                }
                ytdlp_ok = true;
            }
            Err(fb_err) => {
                if !ytdlp_err.is_empty() {
                    ytdlp_err = format!("{} (ffmpeg fallback: {})", ytdlp_err, fb_err);
                } else {
                    ytdlp_err = fb_err;
                }
            }
        }
    }

    if let Ok(mut g) = state.active_downloads.lock() {
        g.remove(&params.task_id);
    }

    if ctrl.paused.load(Ordering::Relaxed) || ctrl.cancelled.load(Ordering::Relaxed) {
        return;
    }

    if ytdlp_ok {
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

        if let Err(val_err) = validate_media_file(&app, &final_path).await {
            let _ = tokio::fs::remove_file(&final_path).await;
            crate::notify_task_progress_event(
                &app,
                &state,
                "download:progress",
                json!({ "taskId": params.task_id, "error": val_err }),
                false,
            );
            return;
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
        crate::notify_task_progress_event(
            &app,
            &state,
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
            false,
        );
    } else {
        crate::notify_task_progress_event(
            &app,
            &state,
            "download:progress",
            json!({ "taskId": params.task_id, "error": ytdlp_err }),
            false,
        );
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
    if let Ok(mut set) = state.handled_complete_ids.lock() {
        set.remove(&params.task_id);
    }

    let url_lower = params.url.to_lowercase();
    let is_manifest_stream = is_manifest_url_path(&params.url);
    if params.format_id.is_some()
        || params.is_hls.unwrap_or(false)
        || is_manifest_stream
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
                crate::notify_task_progress_event(
                    &app,
                    &state,
                    "download:progress",
                    json!({ "taskId": task_id, "error": err }),
                    false,
                );
                return;
            }
        };

        if probe.status == 410 {
            if let Ok(mut g) = state.active_downloads.lock() {
                g.remove(&task_id);
            }
            crate::notify_task_progress_event(
                &app,
                &state,
                "download:progress",
                json!({ "taskId": task_id, "errorCode": 410, "error": "HTTP 410 Gone" }),
                false,
            );
            return;
        }
        if !probe.ok {
            if let Ok(mut g) = state.active_downloads.lock() {
                g.remove(&task_id);
            }
            crate::notify_task_progress_event(
                &app,
                &state,
                "download:progress",
                json!({ "taskId": task_id, "error": probe.error.unwrap_or_else(|| format!("HTTP {} ({})", probe.status, probe.content_type)) }),
                false,
            );
            return;
        }

        // Guard against extensionless playlist/manifest URLs mistakenly saved as tiny .mp4 files
        let ct_low = probe.content_type.to_lowercase();
        if ct_low.contains("mpegurl")
            || ct_low.contains("dash+xml")
            || probe
                .final_url
                .as_deref()
                .map(is_manifest_url_path)
                .unwrap_or(false)
        {
            let mut hls_params = params;
            hls_params.is_hls = Some(true);
            run_native_ytdlp_download(app, state, ctrl, cancel_rx, hls_params).await;
            return;
        }
        if url_lower.contains("/dailymotion.mp4")
            || params.file_name.eq_ignore_ascii_case("dailymotion.mp4")
        {
            if let Ok(mut g) = state.active_downloads.lock() {
                g.remove(&task_id);
            }
            crate::notify_task_progress_event(
                &app,
                &state,
                "download:progress",
                json!({
                    "taskId": task_id,
                    "error": "Rejected tiny placeholder video response"
                }),
                false,
            );
            return;
        }
        let target_ext_low = params.file_name.to_lowercase();
        if (ct_low.starts_with("text/html") || ct_low.contains("xhtml"))
            && !target_ext_low.ends_with(".html")
            && !target_ext_low.ends_with(".htm")
        {
            if let Ok(mut g) = state.active_downloads.lock() {
                g.remove(&task_id);
            }
            crate::notify_task_progress_event(
                &app,
                &state,
                "download:progress",
                json!({
                    "taskId": task_id,
                    "error": "Target URL returned an HTML page instead of a media file"
                }),
                false,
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
                crate::notify_task_progress_event(
                    &app,
                    &state,
                    "download:progress",
                    json!({ "taskId": task_id, "error": e.to_string() }),
                    false,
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
                crate::notify_task_progress_event(
                    &app,
                    &state,
                    "download:progress",
                    json!({
                        "taskId": task_id,
                        "error": "Server does not support Range resume for this URL"
                    }),
                    false,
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
        let tick_state = state.clone();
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
                        crate::notify_task_progress_event(
                            &tick_app,
                            &tick_state,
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
                            false,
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

                let dest_ext = final_dest
                    .extension()
                    .and_then(|e| e.to_str())
                    .map(|s| s.to_ascii_lowercase())
                    .unwrap_or_default();
                let is_video_output = ct_low.starts_with("video/")
                    || matches!(dest_ext.as_str(), "mp4" | "mkv" | "webm" | "m4v" | "mov" | "ts");
                if is_video_output {
                    if let Err(val_err) = validate_media_file(&app, &final_dest).await {
                        let _ = tokio::fs::remove_file(&final_dest).await;
                        crate::notify_task_progress_event(
                            &app,
                            &state,
                            "download:progress",
                            json!({ "taskId": task_id, "error": val_err }),
                            false,
                        );
                        return;
                    }
                }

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

                crate::notify_task_progress_event(
                    &app,
                    &state,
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
                    false,
                );
            }
            Err((code_opt, err_msg)) => {
                let is_410 = code_opt == Some(410) || err_msg.contains("410");
                crate::notify_task_progress_event(
                    &app,
                    &state,
                    "download:progress",
                    json!({
                        "taskId": task_id,
                        "errorCode": if is_410 { Some(410) } else { code_opt },
                        "error": err_msg,
                    }),
                    false,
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
    if let Ok(mut set) = state.handled_complete_ids.lock() {
        set.remove(&params.task_id);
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
            let state_o = state_c.clone();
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

                        crate::notify_task_progress_event(
                            &app_o,
                            &state_o,
                            "torrent:progress",
                            json!({
                                "taskId": tid_o,
                                "downloadedBytes": dl_bytes,
                                "totalBytes": tot_bytes,
                                "speedBps": speed_bps,
                                "peersCount": peers,
                            }),
                            true,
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
            crate::notify_task_progress_event(
                &app_c,
                &state_c,
                "torrent:progress",
                json!({
                    "taskId": tid,
                    "done": code == 0,
                    "error": if code == 0 { Value::Null } else { json!(format!("aria2c exited with code {}", code)) },
                }),
                true,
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
