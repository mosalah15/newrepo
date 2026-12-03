use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::{HashMap, HashSet};
use std::net::{IpAddr, Ipv4Addr, Ipv6Addr, SocketAddr};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU16, AtomicU32, AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter, Manager};
use tokio::sync::watch;

pub const BRIDGE_PORTS: std::ops::RangeInclusive<u16> = 10007..=10016;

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
    pub active_bridge_port: AtomicU16,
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
    pub last_mini_progress_emit: Mutex<Option<Instant>>,
    pub handled_complete_ids: Mutex<HashSet<String>>,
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
                min_size_kb: 0,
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
            active_bridge_port: AtomicU16::new(0),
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
            last_mini_progress_emit: Mutex::new(None),
            handled_complete_ids: Mutex::new(HashSet::new()),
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

    pub fn apply_task_event_to_store(
        self: &Arc<Self>,
        payload: &Value,
        is_torrent: bool,
    ) -> (bool, bool, Option<Value>) {
        let Some(task_id) = payload.get("taskId").and_then(|v| v.as_str()) else {
            return (false, false, None);
        };
        if task_id.is_empty() {
            return (false, false, None);
        }

        let done = payload.get("done").and_then(|v| v.as_bool()).unwrap_or(false);
        let err_msg = payload
            .get("error")
            .and_then(|v| v.as_str())
            .map(|s| s.to_string())
            .filter(|s| !s.is_empty());
        let err_code = payload.get("errorCode").and_then(|v| v.as_u64());
        let has_error = err_msg.is_some() || err_code.is_some();

        let is_active = if is_torrent {
            self.torrent_processes
                .lock()
                .map(|g| g.contains_key(task_id))
                .unwrap_or(false)
        } else {
            self.active_downloads
                .lock()
                .map(|g| g.contains_key(task_id))
                .unwrap_or(false)
        };

        let now_ms = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_millis() as u64)
            .unwrap_or(0);

        let mut completed_task_opt: Option<Value> = None;
        let mut modified = false;

        if let Ok(mut guard) = self.store_data.lock() {
            if let Some(list) = guard.get_mut("DownloadTask") {
                if let Some(task_val) = list
                    .iter_mut()
                    .find(|item| item.get("_id").and_then(|v| v.as_str()) == Some(task_id))
                {
                    if let Some(obj) = task_val.as_object_mut() {
                        let prev_status = obj
                            .get("status")
                            .and_then(|v| v.as_str())
                            .unwrap_or("")
                            .to_string();

                        if let Some(dl) = payload.get("downloadedBytes").and_then(|v| v.as_u64()) {
                            obj.insert("downloadedBytes".into(), serde_json::json!(dl));
                        }
                        if let Some(tot) = payload.get("totalBytes").and_then(|v| v.as_u64()) {
                            if tot > 0 {
                                obj.insert("totalBytes".into(), serde_json::json!(tot));
                            }
                        }
                        if let Some(ar) = payload.get("acceptRanges").and_then(|v| v.as_bool()) {
                            obj.insert("acceptRanges".into(), serde_json::json!(ar));
                        }
                        if let Some(spd) = payload.get("speedBps").and_then(|v| v.as_u64()) {
                            obj.insert("speedBps".into(), serde_json::json!(spd));
                        }
                        if let Some(eta) = payload.get("etaSeconds").and_then(|v| v.as_u64()) {
                            obj.insert("etaSeconds".into(), serde_json::json!(eta));
                        }
                        if let Some(peers) = payload.get("peersCount").and_then(|v| v.as_u64()) {
                            obj.insert("peersCount".into(), serde_json::json!(peers));
                        }

                        if done {
                            obj.insert("status".into(), serde_json::json!("complete"));
                            obj.insert("speedBps".into(), serde_json::json!(0));
                            obj.insert("etaSeconds".into(), serde_json::json!(0));
                            obj.remove("errorMessage");
                            if let Some(sp) = payload.get("savePath").and_then(|v| v.as_str()) {
                                if !sp.is_empty() {
                                    obj.insert("savePath".into(), serde_json::json!(sp));
                                }
                            }
                            if let Some(fn_str) = payload.get("fileName").and_then(|v| v.as_str()) {
                                if !fn_str.is_empty() {
                                    obj.insert("fileName".into(), serde_json::json!(fn_str));
                                }
                            }
                            if let Some(sha) = payload.get("sha256").and_then(|v| v.as_str()) {
                                if !sha.is_empty() {
                                    obj.insert("sha256".into(), serde_json::json!(sha));
                                }
                            }
                            if let Some(segs) = payload.get("segments").and_then(|v| v.as_array()) {
                                if let Ok(s_json) = serde_json::to_string(segs) {
                                    obj.insert("segmentsJson".into(), serde_json::json!(s_json));
                                }
                            } else if let Some(existing_segs) =
                                obj.get("segmentsJson").and_then(|v| v.as_str()).map(|s| s.to_string())
                            {
                                if let Ok(mut parsed_segs) =
                                    serde_json::from_str::<Vec<Value>>(&existing_segs)
                                {
                                    for seg in &mut parsed_segs {
                                        if let Some(so) = seg.as_object_mut() {
                                            so.insert("state".into(), serde_json::json!("done"));
                                        }
                                    }
                                    if let Ok(s_json) = serde_json::to_string(&parsed_segs) {
                                        obj.insert("segmentsJson".into(), serde_json::json!(s_json));
                                    }
                                }
                            }
                            if let Some(ifaces) =
                                payload.get("interfaceStats").and_then(|v| v.as_array())
                            {
                                if let Ok(i_json) = serde_json::to_string(ifaces) {
                                    obj.insert("interfaceStatsJson".into(), serde_json::json!(i_json));
                                }
                            }
                            obj.insert("lastTryAt".into(), serde_json::json!(now_ms));
                            if prev_status != "complete" {
                                completed_task_opt = Some(Value::Object(obj.clone()));
                            }
                        } else if has_error {
                            let next_status = if err_code == Some(410) {
                                "error_410"
                            } else {
                                "paused"
                            };
                            obj.insert("status".into(), serde_json::json!(next_status));
                            obj.insert("speedBps".into(), serde_json::json!(0));
                            obj.insert("etaSeconds".into(), serde_json::json!(0));
                            if let Some(ref em) = err_msg {
                                obj.insert("errorMessage".into(), serde_json::json!(em));
                            }
                            obj.insert("lastTryAt".into(), serde_json::json!(now_ms));
                        } else {
                            if is_active
                                && prev_status != "complete"
                                && prev_status != "paused"
                                && prev_status != "error_410"
                            {
                                obj.insert("status".into(), serde_json::json!("downloading"));
                                obj.remove("errorMessage");
                            }
                            if let Some(segs) = payload.get("segments").and_then(|v| v.as_array()) {
                                if let Ok(s_json) = serde_json::to_string(segs) {
                                    obj.insert("segmentsJson".into(), serde_json::json!(s_json));
                                }
                            }
                            if let Some(ifaces) =
                                payload.get("interfaceStats").and_then(|v| v.as_array())
                            {
                                if let Ok(i_json) = serde_json::to_string(ifaces) {
                                    obj.insert("interfaceStatsJson".into(), serde_json::json!(i_json));
                                }
                            }
                            obj.insert("lastTryAt".into(), serde_json::json!(now_ms));
                        }

                        modified = true;
                    }
                }
            }
        }

        if modified && (done || has_error) {
            self.flush_store_async();
        }
        (done, has_error, completed_task_opt)
    }

    pub fn build_mini_progress_tasks_from_store(&self, focus_id: Option<&str>) -> Vec<Value> {
        let Ok(guard) = self.store_data.lock() else {
            return Vec::new();
        };
        let Some(list) = guard.get("DownloadTask") else {
            return Vec::new();
        };
        list.iter()
            .filter(|t| {
                let st = t.get("status").and_then(|v| v.as_str()).unwrap_or("");
                let id = t.get("_id").and_then(|v| v.as_str()).unwrap_or("");
                st == "downloading"
                    || st == "merging"
                    || (focus_id.map(|f| !f.is_empty() && f == id).unwrap_or(false)
                        && (st == "queued" || st == "paused"))
            })
            .cloned()
            .collect()
    }

    pub fn should_show_complete_dialog_from_store(&self) -> bool {
        let Ok(guard) = self.store_data.lock() else {
            return true;
        };
        let Some(list) = guard.get("AppSettings") else {
            return true;
        };
        list.first()
            .and_then(|s| s.get("showIdmCompleteDialog"))
            .and_then(|v| v.as_bool())
            != Some(false)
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
