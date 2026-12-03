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
use std::time::{Duration, Instant};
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
    run_ytdlp_extract_with_auth, start_native_download_cmd, start_torrent_download_cmd,
    stop_torrent_download_cmd, torrent_fetch_metadata_cmd, unique_non_colliding_path,
    update_download_params_cmd, StartNativeDownloadParams, StartTorrentParams, UpdateDownloadParams,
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
    if h == "127.0.0.1" || h == "localhost" {
        return true;
    }
    if let Some((ip_part, port_part)) = h.split_once(':') {
        if (ip_part == "127.0.0.1" || ip_part == "localhost")
            && port_part
                .parse::<u16>()
                .map(|p| crate::state::BRIDGE_PORTS.contains(&p))
                .unwrap_or(false)
        {
            return true;
        }
    }
    false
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
    let active_port = ctx.state.active_bridge_port.load(Ordering::Relaxed);
    Json(json!({
        "app": "FluxGet",
        "ok": true,
        "connected": true,
        "port": if active_port > 0 { json!(active_port) } else { Value::Null },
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

#[derive(Deserialize)]
struct ExtractPostBody {
    url: String,
    cookies: Option<String>,
    referer: Option<String>,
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

async fn bridge_extract_post(
    State(ctx): State<BridgeCtx>,
    Json(body): Json<ExtractPostBody>,
) -> Json<Value> {
    let app = ctx.app.clone();
    let state = ctx.state.clone();
    let task = tauri::async_runtime::spawn(async move {
        run_ytdlp_extract_with_auth(
            &app,
            &state,
            &body.url,
            body.cookies.as_deref(),
            body.referer.as_deref(),
        )
        .await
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
            .route("/extract", get(bridge_extract).post(bridge_extract_post))
            .route("/prefetch", get(bridge_prefetch))
            .route("/download", post(bridge_post_download).get(bridge_ws_download))
            .layer(middleware::from_fn(cors_middleware))
            .layer(middleware::from_fn(bridge_guard_middleware))
            .with_state(ctx);

        let mut bound_listener: Option<(u16, tokio::net::TcpListener)> = None;
        for port in crate::state::BRIDGE_PORTS {
            if let Ok(listener) = tokio::net::TcpListener::bind(("127.0.0.1", port)).await {
                bound_listener = Some((port, listener));
                break;
            }
        }

        match bound_listener {
            Some((port, listener)) => {
                state.active_bridge_port.store(port, Ordering::Relaxed);
                state
                    .local_port_10007_active
                    .store(true, Ordering::Relaxed);
                let _ = app.emit(
                    "bridge:status",
                    json!({ "localPort10007Active": true, "port": port }),
                );
                let _ = axum::serve(listener, router).await;
                state.active_bridge_port.store(0, Ordering::Relaxed);
                state
                    .local_port_10007_active
                    .store(false, Ordering::Relaxed);
            }
            None => {
                state.active_bridge_port.store(0, Ordering::Relaxed);
                state
                    .local_port_10007_active
                    .store(false, Ordering::Relaxed);
                let _ = app.emit(
                    "bridge:status",
                    json!({ "localPort10007Active": false, "port": 0 }),
                );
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
    let port = state.active_bridge_port.load(Ordering::Relaxed);
    json!({
        "localPort10007Active": state.local_port_10007_active.load(Ordering::Relaxed),
        "port": if port > 0 { json!(port) } else { Value::Null },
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
    cookies_json: Option<String>,
    headers_json: Option<String>,
) -> Result<Value, String> {
    let state = app.state::<Arc<AppState>>().inner().clone();
    Ok(
        match probe_url_internal(
            &state,
            &url,
            referer.as_deref(),
            cookies_json.as_deref(),
            headers_json.as_deref(),
        )
        .await
        {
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
fn window_set_theme(
    app: AppHandle,
    state: TauriState<'_, Arc<AppState>>,
    dark: bool,
    language: Option<String>,
) -> bool {
    state.popup_theme_dark.store(dark, Ordering::Relaxed);
    let mut updated = false;
    for label in ["main", "popup-mini"] {
        if let Some(window) = app.get_webview_window(label) {
            apply_window_vibrancy(&window, dark);
            updated = true;
        }
    }
    let _ = app.emit(
        "app:theme-changed",
        json!({
            "dark": dark,
            "theme": if dark { "dark" } else { "light" },
            "language": language,
        }),
    );
    updated
}

#[tauri::command]
fn window_get_theme(state: TauriState<'_, Arc<AppState>>) -> Value {
    let dark = state.popup_theme_dark.load(Ordering::Relaxed);
    json!({
        "dark": dark,
        "theme": if dark { "dark" } else { "light" },
    })
}

fn resolve_popup_label(kind: &str) -> Option<&'static str> {
    match kind {
        "mini" | "start" | "complete" | "progress" => Some("popup-mini"),
        _ => None,
    }
}

fn popup_phase_from<'a>(kind: &'a str, payload: &'a Value) -> &'a str {
    payload
        .get("phase")
        .and_then(|v| v.as_str())
        .unwrap_or(kind)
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

fn position_mini_popup(app: &AppHandle, win: &WebviewWindow, _kind: &str, w: f64, h: f64) {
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

pub fn push_live_progress_to_mini_popup(app: &AppHandle, state: &Arc<AppState>, force: bool) {
    let focus_id: Option<String> = {
        let Ok(guard) = state.popup_payloads.lock() else {
            return;
        };
        let Some(cur) = guard.get("mini") else {
            return;
        };
        let phase = cur.get("phase").and_then(|v| v.as_str()).unwrap_or("");
        if phase != "progress" {
            return;
        }
        cur.get("focusedTaskId")
            .and_then(|v| v.as_str())
            .map(|s| s.to_string())
    };

    if !force {
        if let Ok(mut ts_guard) = state.last_mini_progress_emit.lock() {
            if let Some(prev) = *ts_guard {
                if prev.elapsed() < Duration::from_millis(230) {
                    return;
                }
            }
            *ts_guard = Some(Instant::now());
        }
    } else if let Ok(mut ts_guard) = state.last_mini_progress_emit.lock() {
        *ts_guard = Some(Instant::now());
    }

    let relevant = state.build_mini_progress_tasks_from_store(focus_id.as_deref());
    if relevant.is_empty() {
        return;
    }

    let new_payload = json!({
        "phase": "progress",
        "focusedTaskId": focus_id,
        "tasks": relevant,
    });

    {
        if let Ok(mut guard) = state.popup_payloads.lock() {
            let cur_phase = guard
                .get("mini")
                .and_then(|v| v.get("phase"))
                .and_then(|p| p.as_str())
                .unwrap_or("");
            if cur_phase != "progress" {
                return;
            }
            guard.insert("mini".to_string(), new_payload.clone());
        }
    }

    if let Some(win) = app.get_webview_window("popup-mini") {
        let _ = win.emit(
            "popup:payload",
            json!({
                "kind": "mini",
                "payload": new_payload,
            }),
        );
    }
}

pub fn notify_task_progress_event(
    app: &AppHandle,
    state: &Arc<AppState>,
    event_name: &str,
    payload: Value,
    is_torrent: bool,
) {
    let _ = app.emit(event_name, payload.clone());
    let (done, is_err, completed_task_opt) = state.apply_task_event_to_store(&payload, is_torrent);

    if done {
        let task_id = payload
            .get("taskId")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();
        if state.should_show_complete_dialog_from_store() {
            if let Some(completed_task) = completed_task_opt {
                if !task_id.is_empty() {
                    if let Ok(mut set) = state.handled_complete_ids.lock() {
                        set.insert(task_id);
                    }
                }
                let app_c = app.clone();
                let state_c = state.clone();
                tauri::async_runtime::spawn(async move {
                    let _ = popup_open_internal(
                        &app_c,
                        &state_c,
                        "mini".to_string(),
                        json!({
                            "phase": "complete",
                            "explicit": true,
                            "completeTask": completed_task,
                        }),
                        Some(388.0),
                        Some(268.0),
                        false,
                    )
                    .await;
                });
            }
        } else {
            let remaining_active = state
                .build_mini_progress_tasks_from_store(None)
                .into_iter()
                .any(|t| {
                    let st = t.get("status").and_then(|v| v.as_str()).unwrap_or("");
                    st == "downloading" || st == "merging"
                });
            if !remaining_active {
                let is_progress_now = state
                    .popup_payloads
                    .lock()
                    .ok()
                    .and_then(|g| {
                        g.get("mini")
                            .and_then(|v| v.get("phase"))
                            .and_then(|p| p.as_str())
                            .map(|s| s == "progress")
                    })
                    .unwrap_or(false);
                if is_progress_now {
                    state.progress_popup_desired.store(false, Ordering::Relaxed);
                    state
                        .progress_hidden_by_fullscreen
                        .store(false, Ordering::Relaxed);
                    state.progress_auto_hidden.store(true, Ordering::Relaxed);
                    if let Some(win) = app.get_webview_window("popup-mini") {
                        let _ = win.hide();
                    }
                }
            } else {
                push_live_progress_to_mini_popup(app, state, true);
            }
        }
    } else {
        push_live_progress_to_mini_popup(app, state, is_err);
    }
}

async fn popup_open_internal(
    app: &AppHandle,
    state: &Arc<AppState>,
    kind: String,
    payload: Value,
    width: Option<f64>,
    height: Option<f64>,
    dedupe_complete_from_main: bool,
) -> Result<bool, String> {
    let Some(label) = resolve_popup_label(&kind) else {
        return Err("Invalid popup kind".to_string());
    };

    let phase = popup_phase_from(&kind, &payload).to_string();
    if dedupe_complete_from_main && phase == "complete" {
        if let Some(cid) = payload
            .get("completeTask")
            .and_then(|t| t.get("_id"))
            .and_then(|v| v.as_str())
        {
            if state
                .handled_complete_ids
                .lock()
                .map(|g| g.contains(cid))
                .unwrap_or(false)
            {
                return Ok(true);
            }
        }
    }

    if let Ok(mut guard) = state.popup_payloads.lock() {
        guard.insert("mini".to_string(), payload.clone());
    }

    let w = width.unwrap_or(388.0);
    let h = height.unwrap_or(match phase.as_str() {
        "start" => 390.0,
        "complete" => 268.0,
        _ => 210.0,
    });
    let dark = state.popup_theme_dark.load(Ordering::Relaxed);
    let is_progress_phase = phase == "progress";
    let suppress_progress = is_progress_phase && is_windows_fullscreen_active();
    if is_progress_phase {
        state.progress_popup_desired.store(true, Ordering::Relaxed);
        state.progress_auto_hidden.store(false, Ordering::Relaxed);
        state
            .progress_hidden_by_fullscreen
            .store(suppress_progress, Ordering::Relaxed);
    } else {
        state.progress_popup_desired.store(false, Ordering::Relaxed);
        state.progress_auto_hidden.store(false, Ordering::Relaxed);
        state
            .progress_hidden_by_fullscreen
            .store(false, Ordering::Relaxed);
    }

    if let Some(existing) = app.get_webview_window(label) {
        let _ = existing.set_size(LogicalSize::new(w, h));
        position_mini_popup(app, &existing, &phase, w, h);
        let _ = existing.emit(
            "popup:payload",
            json!({
                "kind": "mini",
                "payload": payload,
            }),
        );
        if !suppress_progress {
            let _ = existing.set_always_on_top(true);
            let _ = existing.unminimize();
            let _ = existing.show();
            if !is_progress_phase {
                let _ = existing.set_focus();
            }
        } else {
            let _ = existing.hide();
        }
        apply_window_vibrancy(&existing, dark);
        return Ok(true);
    }

    let builder = WebviewWindowBuilder::new(app, label, WebviewUrl::App("index.html?popup=mini".into()))
        .title("FluxGet")
        .inner_size(w, h)
        .decorations(false)
        .transparent(true)
        .shadow(true)
        .resizable(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .visible(false)
        .focused(!is_progress_phase);

    let win = builder.build().map_err(|e| e.to_string())?;
    position_mini_popup(app, &win, &phase, w, h);
    apply_window_vibrancy(&win, dark);

    Ok(true)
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
    popup_open_internal(&app, &state, kind, payload, width, height, true).await
}

#[tauri::command]
async fn popup_ready(app: AppHandle, kind: String) -> Result<bool, String> {
    let state = app.state::<Arc<AppState>>().inner().clone();
    let Some(label) = resolve_popup_label(&kind) else {
        return Ok(false);
    };
    let payload_opt = state
        .popup_payloads
        .lock()
        .ok()
        .and_then(|g| g.get("mini").cloned());
    let current_phase = payload_opt
        .as_ref()
        .and_then(|v| v.get("phase").and_then(|p| p.as_str()).map(|s| s.to_string()))
        .unwrap_or(kind);
    if current_phase == "progress"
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
        if let Some(latest_payload) = payload_opt {
            let _ = win.emit(
                "popup:payload",
                json!({
                    "kind": "mini",
                    "payload": latest_payload,
                }),
            );
        }
        let _ = win.unminimize();
        let _ = win.show();
        if current_phase != "progress" {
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
    let is_auto = auto.unwrap_or(false);
    state.progress_popup_desired.store(false, Ordering::Relaxed);
    state
        .progress_hidden_by_fullscreen
        .store(false, Ordering::Relaxed);
    state.progress_auto_hidden.store(is_auto, Ordering::Relaxed);
    if !is_auto {
        if let Ok(mut guard) = state.popup_payloads.lock() {
            guard.remove("mini");
        }
        if let Some(main_win) = app.get_webview_window("main") {
            let _ = main_win.emit("popup:closed", json!({ "kind": kind }));
        }
    }
    if let Some(win) = app.get_webview_window(label) {
        let _ = win.hide();
        return Ok(true);
    }
    Ok(false)
}

#[tauri::command]
fn popup_get_payload(state: TauriState<'_, Arc<AppState>>, kind: String) -> Option<Value> {
    let guard = state.popup_payloads.lock().ok()?;
    guard.get("mini").cloned().or_else(|| guard.get(&kind).cloned())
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
    let phase = popup_phase_from(&kind, &payload).to_string();
    if let Ok(mut guard) = state.popup_payloads.lock() {
        let current_phase = guard
            .get("mini")
            .and_then(|v| v.get("phase").and_then(|p| p.as_str()))
            .unwrap_or("");
        if phase == "progress" && (current_phase == "start" || current_phase == "complete") {
            return Ok(false);
        }
        guard.insert("mini".to_string(), payload.clone());
    }
    if let Some(win) = app.get_webview_window(label) {
        let _ = win.emit(
            "popup:payload",
            json!({
                "kind": "mini",
                "payload": payload,
            }),
        );
        if phase == "progress" {
            let has_tasks = payload
                .get("tasks")
                .and_then(|t| t.as_array())
                .map(|a| !a.is_empty())
                .unwrap_or(false);
            if has_tasks && state.progress_auto_hidden.swap(false, Ordering::Relaxed) {
                state.progress_popup_desired.store(true, Ordering::Relaxed);
                if is_windows_fullscreen_active() {
                    state
                        .progress_hidden_by_fullscreen
                        .store(true, Ordering::Relaxed);
                } else {
                    if let (Ok(sz), Ok(sf)) = (win.inner_size(), win.scale_factor()) {
                        let sf_safe = sf.max(1.0);
                        position_mini_popup(
                            &app,
                            &win,
                            &phase,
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
    _dock: Option<bool>,
) -> Result<bool, String> {
    let Some(label) = resolve_popup_label(&kind) else {
        return Ok(false);
    };
    let clamped_w = width.clamp(280.0, 560.0);
    let clamped_h = height.clamp(44.0, 620.0);
    if let Some(win) = app.get_webview_window(label) {
        let _ = win.set_size(LogicalSize::new(clamped_w, clamped_h));
        position_mini_popup(&app, &win, &kind, clamped_w, clamped_h);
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
    let state = app.state::<Arc<AppState>>();
    state.progress_popup_desired.store(false, Ordering::Relaxed);
    state.progress_auto_hidden.store(false, Ordering::Relaxed);
    if let Ok(mut guard) = state.popup_payloads.lock() {
        guard.remove("mini");
    }
    let _ = window.hide();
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
                    let Some(win) = fs_app.get_webview_window("popup-mini") else {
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
                            position_mini_popup(
                                &fs_app,
                                &win,
                                "progress",
                                (sz.width as f64) / sf_safe,
                                (sz.height as f64) / sf_safe,
                            );
                        }
                        let _ = win.show();
                    }
                }
            });

            let prog_app = app.handle().clone();
            let prog_state = app_state.clone();
            tauri::async_runtime::spawn(async move {
                let mut interval = tokio::time::interval(Duration::from_millis(250));
                loop {
                    interval.tick().await;
                    if prog_state.is_quitting.load(Ordering::Relaxed) {
                        break;
                    }
                    let has_active = prog_state
                        .active_downloads
                        .lock()
                        .map(|g| !g.is_empty())
                        .unwrap_or(false)
                        || prog_state
                            .torrent_processes
                            .lock()
                            .map(|g| !g.is_empty())
                            .unwrap_or(false);
                    if has_active {
                        push_live_progress_to_mini_popup(&prog_app, &prog_state, false);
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
                } else if window.label() == "popup-mini"
                    && !state.is_quitting.load(Ordering::Relaxed)
                {
                    api.prevent_close();
                    state.progress_popup_desired.store(false, Ordering::Relaxed);
                    state.progress_auto_hidden.store(false, Ordering::Relaxed);
                    state
                        .progress_hidden_by_fullscreen
                        .store(false, Ordering::Relaxed);
                    if let Ok(mut guard) = state.popup_payloads.lock() {
                        guard.remove("mini");
                    }
                    if let Some(main_win) = window.app_handle().get_webview_window("main") {
                        let _ = main_win.emit("popup:closed", json!({ "kind": "mini" }));
                    }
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
            window_get_theme,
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
