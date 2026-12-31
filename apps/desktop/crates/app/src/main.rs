// Milestone 36 · Mesh Desktop App — the Tauri v2 shell (ADR-001).
//
// This bin crate is the glue between the cargo-tested pure core (`mesh_desktop_core`)
// and the real OS: it loads `ui/` (the WebView HTML/CSS/JS, ADR-001), builds the tray
// from the CORE's pure `tray_menu()`/`icon_state()` selectors, opens the frameless
// node/work window, and drives the LIVE supervisor engine (`supervisor.rs`) — the real
// `mesh status --json` poll, the role-driven `tokio::process` watchdog with
// restart/backoff, and the Windows Job-Object kill-on-close reap.
//
// It makes NO decisions of its own: icon state, menu shape, view-model rows, render
// state, the read-only affordance set, the supervised set, the backoff curve, and the
// crash-vs-clean-exit classification are ALL computed by the already-`cargo test`-covered
// core; this file (and `supervisor.rs`) only turn those decisions into Tauri plumbing +
// real process effects.
//
// READ-ONLY OVER THE FLEET (ADR-004 d3): the only `aof mesh` verbs this shell ever
// spawns are `status` (the poll), `serve` (local supervision), and `ui` (local
// supervision), via the core's `resolve`/`supervision` seams; the one `work` verb is
// `work loop` — a supplied declaration (126/ADR-006) and, since 130/ADR-004, its own
// `--stop`. No fleet-mutating verb is reachable from any surface
// (acd-desktop-read-only-fleet). "Open web UI" launches a browser at the running UI's
// local URL — not an `aof` spawn.

// A windowed program, so Windows opens no console beside it: closing that console would end the app.
// A debug build keeps its console for its output.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod cpu_sample;
mod supervisor;

use mesh_desktop_core::icon::{icon_state, AppSupervisionState, FleetSummary, ServerProcessState};
use mesh_desktop_core::launch::{opens_window, SHOW_WINDOW_MARKER};
use mesh_desktop_core::read_only_inventory::{window_affordance_inventory, ALLOWED_MESH_VERBS};
use mesh_desktop_core::tray_menu::{
    menu_needs_replacing, tray_menu, FleetHeaderSummary, GatewayState, MenuItem as CoreMenuItem, MenuItemId,
    MenuItemKind, Role, ServerState, UiState, WindowVisibility,
};
use mesh_desktop_core::view_model::node_rows;
use serde::Serialize;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use mesh_desktop_core::supervision::{AGENT_GATEWAY_ID, MESH_SERVE_ID, MESH_UI_ID};
use supervisor::{Reaper, SharedState, SupervisorCommand, SupervisorState};
use tauri::menu::{Menu, MenuItem as TauriMenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Manager, RunEvent, State, WindowEvent};
use tokio::sync::mpsc::UnboundedSender;

/// The Tauri-managed app state: the shared supervisor state (read by the view/tray) and
/// the command channel into the running engine (driven by the tray/window controls).
struct AppState {
    shared: SharedState,
    tx: UnboundedSender<SupervisorCommand>,
    /// What `RunEvent::Exit` takes the supervised tree down through (175/ADR-001 §4).
    reaper: Reaper,
}

/// One node row handed to the WebView over IPC — a thin serialization of the core's
/// already-computed `node_rows()`, never a re-derivation in JS.
#[derive(Serialize)]
struct IpcNodeRow {
    name: String,
    node_id: String,
    this_node: bool,
    role: &'static str,
    version: String,
    health_dot: &'static str,
    current_work: String,
    work_state: &'static str,
}

/// One supervised declaration as the window lists it (130/ADR-004 §1) — EXACTLY the
/// DESIGN's three keys: the row names itself by `label` alone (`loop <scope>`, the
/// producer's own), and `signal` is the same local-process ramp word the daemons
/// carry, plus the one word this milestone added to it (`stopping`). No argv, cwd,
/// scope, level or cap: the window renders a name and a state, and stops by id.
#[derive(Serialize)]
struct IpcLoopRow {
    id: String,
    label: String,
    signal: &'static str,
}

/// The full IPC view-model: the fleet rows + the four-state render selection (FLEET
/// ramp) AND the local-process signals for the control bar (LOCAL ramp) — the two
/// DESIGN ramps carried as distinct fields so the view never conflates them.
#[derive(Serialize)]
struct IpcViewModel {
    is_control_node: bool,
    nodes: Vec<IpcNodeRow>,
    render_state: &'static str,
    server_state: &'static str,
    ui_state: &'static str,
    gateway_state: &'static str,
    ui_url: String,
    /// The last named clean-exit-1 reason surfaced to the operator (ui-build-missing /
    /// EADDRINUSE / launcher-already-running), or `None` — so the "surface the message"
    /// half of ADR-002 d2 is observable, not just captured. Cleared on a successful
    /// (re)start.
    notice: Option<String>,
    /// The declarations this app supervises, one row per non-reserved id in the signals
    /// map (130/ADR-004 §1) — the LOCAL ramp again, never fleet presence. Empty when
    /// there are none, and `app.js` renders no bar for an empty list.
    loops: Vec<IpcLoopRow>,
    /// Whether the window is shown: a page loaded for a hidden window learns here not to draw.
    window_visible: bool,
}

/// IPC command: the WebView's ONLY way to obtain fleet data — reads the last-polled
/// `mesh status` result the engine holds (populated by the single poll cadence, never a
/// fresh spawn from the IPC handler; the single-data-path invariant).
#[tauri::command]
fn get_view_model(state: State<AppState>) -> IpcViewModel {
    let g = state.shared.lock().expect("supervisor state mutex poisoned");
    let nodes = match &g.last_good_status {
        Some(status) => node_rows(status)
            .into_iter()
            .map(|row| IpcNodeRow {
                name: row.name.clone(),
                node_id: row.node_id.clone(),
                this_node: row.this_node,
                role: row.role_badge.label(),
                version: row.version_cell(),
                health_dot: row.health_dot.label(),
                current_work: row.current_work.display(),
                work_state: row.current_work.state_str(),
            })
            .collect(),
        None => vec![],
    };
    let loops = g
        .loops()
        .into_iter()
        .map(|(id, label, signal)| IpcLoopRow { id, label, signal })
        .collect();
    IpcViewModel {
        is_control_node: g.is_control_node,
        nodes,
        render_state: g.render_state.as_str(),
        server_state: g.server_signal(),
        ui_state: g.ui_signal(),
        gateway_state: g.gateway_signal(),
        ui_url: g.ui_url.clone(),
        notice: g.notice(),
        loops,
        window_visible: g.window_visible,
    }
}

/// IPC command: stop ONE supervised declaration by its id (130/ADR-004 §2) — the same
/// `SupervisorCommand::Stop` the daemon controls send, and no new variant: the engine
/// branches on `is_reserved_id`, so a declaration takes the ladder (the `--stop`
/// request first, the tree kill last) while a reserved id keeps the daemons' immediate
/// stop. An id no controller holds changes nothing. Local supervision only — the verb
/// the ladder spawns is `work loop --stop`, on the admitted roster.
#[tauri::command]
fn stop_loop(state: State<AppState>, id: String) {
    let _ = state.tx.send(SupervisorCommand::Stop(id));
}

/// IPC command: start the LOCAL Mesh server (`aof mesh serve --serve`) on THIS machine
/// — routed to the engine's real spawn. Local supervision only ({status, serve, ui, gateway}
/// allow-list, ADR-004 d3); never a fleet mutation.
#[tauri::command]
fn start_mesh_server(state: State<AppState>) {
    debug_assert!(ALLOWED_MESH_VERBS.contains(&"serve"));
    let _ = state.tx.send(SupervisorCommand::Start(MESH_SERVE_ID.to_string()));
}

/// IPC command: stop the LOCAL Mesh server — local supervision only.
#[tauri::command]
fn stop_mesh_server(state: State<AppState>) {
    let _ = state.tx.send(SupervisorCommand::Stop(MESH_SERVE_ID.to_string()));
}

/// IPC command: start the LOCAL Mesh web UI (`aof mesh ui`) — local supervision only.
#[tauri::command]
fn start_mesh_ui(state: State<AppState>) {
    debug_assert!(ALLOWED_MESH_VERBS.contains(&"ui"));
    let _ = state.tx.send(SupervisorCommand::Start(MESH_UI_ID.to_string()));
}

/// IPC command: stop the LOCAL Mesh web UI — local supervision only.
#[tauri::command]
fn stop_mesh_ui(state: State<AppState>) {
    let _ = state.tx.send(SupervisorCommand::Stop(MESH_UI_ID.to_string()));
}

/// IPC command: start the LOCAL agent gateway (`aof mesh gateway --serve`) — local supervision only.
#[tauri::command]
fn start_agent_gateway(state: State<AppState>) {
    debug_assert!(ALLOWED_MESH_VERBS.contains(&"gateway"));
    let _ = state.tx.send(SupervisorCommand::Start(AGENT_GATEWAY_ID.to_string()));
}

/// IPC command: stop the LOCAL agent gateway, and with it the sessions it started.
#[tauri::command]
fn stop_agent_gateway(state: State<AppState>) {
    let _ = state.tx.send(SupervisorCommand::Stop(AGENT_GATEWAY_ID.to_string()));
}

/// IPC command: open the RUNNING `aof mesh ui` at its real local URL in the default
/// browser (DESIGN §Surface 2 region 3). Inert when the UI child is not running — there
/// is nothing to open. Launches a browser (`opener`), not an `aof` spawn — no fleet
/// state is mutated.
#[tauri::command]
fn open_web_ui(state: State<AppState>) {
    let (running, url) = {
        let g = state.shared.lock().expect("supervisor state mutex poisoned");
        (g.ui_signal() == "running", g.ui_url.clone())
    };
    if running {
        let _ = opener::open_browser(&url);
    }
}

/// IPC command: toggle the main window's visibility (Show/Hide — DESIGN §Surface 2
/// region 4). Never a full exit — only Quit exits (DESIGN "UI BEHAVIOUR").
#[tauri::command]
fn toggle_window(app: AppHandle, state: State<AppState>) {
    do_toggle_window(&app, &state.shared);
}

/// IPC command: minimize the frameless main window (the custom titlebar's `–`
/// control — a frameless window has no native caption buttons, so the WebView chrome
/// drives them through this narrow IPC rather than exposing the whole Tauri API).
#[tauri::command]
fn minimize_window(app: AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.minimize();
    }
}

/// IPC command: toggle maximize/restore of the main window (the custom titlebar's
/// `▢` control).
#[tauri::command]
fn toggle_maximize_window(app: AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        if window.is_maximized().unwrap_or(false) {
            let _ = window.unmaximize();
        } else {
            let _ = window.maximize();
        }
    }
}

/// IPC command: the custom titlebar's `✕` control — HIDES the window to the tray
/// (ambient residency), mirroring the native `CloseRequested` handler. Never a full
/// exit; only Quit exits (DESIGN §Surface 1 region 1 "Closing the window hides to
/// tray", DESIGN "UI BEHAVIOUR").
#[tauri::command]
fn hide_to_tray(app: AppHandle, state: State<AppState>) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.hide();
        note_window_visible(&window, &state.shared, false);
        supervisor::refresh_tray(&app, &state.shared);
    }
}

/// Record whether the window is shown, and tell what depends on it: the page stops drawing while it is
/// hidden, because the web view keeps running its animations and timers there, and the poll slows down
/// until it is shown again (167/ADR-011).
fn note_window_visible(window: &tauri::WebviewWindow, shared: &SharedState, visible: bool) {
    let wake = {
        let mut g = shared.lock().expect("supervisor state mutex poisoned");
        g.window_visible = visible;
        g.poll_wake.clone()
    };
    if visible {
        wake.notify_one();
    }
    let _ = window.eval(if visible { "window.MeshView?.setShown(true)" } else { "window.MeshView?.setShown(false)" });
}

/// Bring the main window back: a second start, a click on the tray icon or on the app itself.
fn show_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
        if let Some(state) = app.try_state::<AppState>() {
            note_window_visible(&window, &state.shared, true);
            supervisor::refresh_tray(app, &state.shared);
        }
    }
}

/// Show/Hide the main window and reflect the new visibility in the state + tray label.
fn do_toggle_window(app: &AppHandle, shared: &SharedState) {
    if let Some(window) = app.get_webview_window("main") {
        let shown = shared.lock().expect("supervisor state mutex poisoned").window_visible;
        if shown {
            let _ = window.hide();
        } else {
            let _ = window.show();
            let _ = window.set_focus();
        }
        note_window_visible(&window, shared, !shown);
        supervisor::refresh_tray(app, shared);
    }
}

/// The core's PURE `tray_menu()` descriptor for the current supervisor state.
fn tray_menu_items(s: &SupervisorState) -> Vec<CoreMenuItem> {
    let role = if s.is_control_node { Role::Control } else { Role::Worker };
    // A non-stopped local server ("running"/"restarting") shows the "Stop mesh" control.
    let server = if s.server_signal() == "stopped" { ServerState::Stopped } else { ServerState::Running };
    let ui = if s.ui_signal() == "running" { UiState::Running } else { UiState::Stopped };
    let window = if s.window_visible { WindowVisibility::Visible } else { WindowVisibility::Hidden };
    let fleet = match &s.last_good_status {
        Some(status) => {
            let online = status.nodes.iter().filter(|n| n.has_presence() && !n.stale).count() as u32;
            let stale = status.nodes.iter().filter(|n| n.stale).count() as u32;
            FleetHeaderSummary::Populated { online, stale }
        }
        None => FleetHeaderSummary::Loading,
    };

    tray_menu(role, server, ui, GatewayState::from_signal(s.gateway_signal()), window, fleet)
}

/// Build the native tray menu from the core's descriptor — this function only translates
/// it into `tauri::menu` items; it makes NO menu-shape decisions of its own (those live in
/// `mesh_desktop_core::tray_menu`).
fn build_tray_menu(app: &AppHandle, items: &[CoreMenuItem]) -> tauri::Result<Menu<tauri::Wry>> {
    let builder = Menu::new(app)?;
    for item in items {
        match item.kind {
            MenuItemKind::Header => {
                // A disabled line (DESIGN §Surface 2 region 1 "quiet"): the fleet's, then the gateway's.
                let id = if item.id == MenuItemId::GatewayStatus { "gateway-status" } else { "header" };
                let header = TauriMenuItem::with_id(app, id, &item.label, false, None::<&str>)?;
                builder.append(&header)?;
            }
            MenuItemKind::Action => {
                let id = match item.id {
                    MenuItemId::ServerControl => "server-control",
                    MenuItemId::OpenWebUi => "open-web-ui",
                    MenuItemId::WindowToggle => "window-toggle",
                    MenuItemId::Quit => "quit",
                    _ => "action",
                };
                let action = TauriMenuItem::with_id(app, id, &item.label, item.enabled, None::<&str>)?;
                builder.append(&action)?;
            }
            MenuItemKind::Separator => {
                builder.append(&PredefinedMenuItem::separator(app)?)?;
            }
        }
    }
    Ok(builder)
}

/// Pick WHICH icon asset the tray shows from the core's PURE `icon_state()` selector.
/// The local-process input is the role-relevant child: the Mesh server on a control
/// node, the Mesh web UI on a worker (which has no server) — so a healthy worker isn't
/// perpetually "stopped" for lack of a server it never runs.
// The three tray-state glyphs are EMBEDDED in the binary (not loaded from a relative
// `icons/…` path) — a packaged app runs from `$HOME/.aof/bin`, where a relative path
// would miss and the tray would silently fall back to the default window icon. Embedding
// makes the ambient health glyph travel inside the exe, resolvable from any cwd.
const TRAY_HEALTHY: &[u8] = include_bytes!("../icons/tray-healthy.png");
const TRAY_DEGRADED: &[u8] = include_bytes!("../icons/tray-degraded.png");
const TRAY_STOPPED: &[u8] = include_bytes!("../icons/tray-stopped.png");

fn tray_icon_bytes(s: &SupervisorState) -> &'static [u8] {
    let fleet = match &s.last_good_status {
        Some(status) => {
            if status.nodes.iter().any(|n| n.stale) {
                FleetSummary::SomeStale
            } else if status.nodes.is_empty() {
                FleetSummary::NoNodes
            } else {
                FleetSummary::AllOnline
            }
        }
        None => FleetSummary::NoNodes,
    };
    let local_signal = if s.is_control_node { s.server_signal() } else { s.ui_signal() };
    let server = match local_signal {
        "running" => ServerProcessState::Running,
        "restarting" => ServerProcessState::Restarting,
        _ => ServerProcessState::Stopped,
    };
    let icon = icon_state(fleet, server, AppSupervisionState::Running, s.daemon_overrun);
    match icon.state_str() {
        "healthy" => TRAY_HEALTHY,
        "degraded" => TRAY_DEGRADED,
        _ => TRAY_STOPPED,
    }
}

/// What the native tray last showed: the menu descriptor and the glyph. Touched only on
/// the main thread, inside `rebuild_tray`.
static APPLIED_TRAY: Mutex<(Option<Vec<CoreMenuItem>>, Option<&'static [u8]>)> = Mutex::new((None, None));

/// Refresh the tray menu + icon from the current supervisor state, replacing each only when
/// it changed (175/F-04): on macOS a replaced menu closes while the operator has it open.
/// MUST run on the main thread (the only thread that may touch the native tray on
/// Windows) — `supervisor::refresh_tray` marshals here via `run_on_main_thread`.
pub fn rebuild_tray(app: &AppHandle, shared: &SharedState) {
    if let Some(tray) = app.tray_by_id("main-tray") {
        let (items, icon_bytes) = {
            let g = shared.lock().expect("supervisor state mutex poisoned");
            (tray_menu_items(&g), tray_icon_bytes(&g))
        };
        let mut applied = APPLIED_TRAY.lock().expect("applied tray mutex poisoned");
        if menu_needs_replacing(applied.0.as_deref(), &items) {
            if let Ok(menu) = build_tray_menu(app, &items) {
                let _ = tray.set_menu(Some(menu));
                applied.0 = Some(items);
            }
        }
        if !applied.1.is_some_and(|shown| std::ptr::eq(shown, icon_bytes)) {
            if let Ok(img) = tauri::image::Image::from_bytes(icon_bytes) {
                let _ = tray.set_icon(Some(img));
                applied.1 = Some(icon_bytes);
            }
        }
    }
}

fn main() {
    tauri::Builder::default()
        // Single-instance guard (registered FIRST, per the plugin's ordering rule): a
        // second `aof app run` fires this callback IN THE FIRST instance
        // (then exits) instead of standing up a duplicate tray + a duplicate
        // supervisor tree. The first instance responds by un-hiding + focusing its
        // window — the ambient-tray "there is only ever one of me" contract.
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            show_window(app);
        }))
        .invoke_handler(tauri::generate_handler![
            get_view_model,
            start_mesh_server,
            stop_mesh_server,
            start_mesh_ui,
            stop_mesh_ui,
            start_agent_gateway,
            stop_agent_gateway,
            stop_loop,
            open_web_ui,
            toggle_window,
            minimize_window,
            toggle_maximize_window,
            hide_to_tray,
        ])
        .on_window_event(|window, event| {
            // Ambient residency (ADR-001 / RESEARCH §1 / story 01 task 02): closing the
            // window HIDES it to the tray instead of quitting — the supervisor outlives
            // the window. `prevent_close` stops the destroy; `hide` sends it to the tray.
            if let WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                let _ = window.hide();
                let app = window.app_handle();
                if let (Some(state), Some(webview)) = (app.try_state::<AppState>(), app.get_webview_window(window.label())) {
                    note_window_visible(&webview, &state.shared, false);
                    supervisor::refresh_tray(app, &state.shared);
                }
            }
        })
        .setup(|app| {
            let handle = app.handle().clone();

            // The trusted co-located install dir the poll/supervision spawns resolve
            // their sibling `aof` from ($HOME/.aof/bin, ADR-003/004 d4) — never bare-PATH.
            let install_dir = app
                .path()
                .home_dir()
                .map(|h| h.join(".aof").join("bin"))
                .unwrap_or_else(|_| PathBuf::from("."));

            let shared: SharedState = Arc::new(Mutex::new(SupervisorState::default()));
            if let Some(window) = app.get_webview_window("main") {
                // The window is created hidden, so a login start never flashes it.
                let asked_for = std::fs::remove_file(install_dir.join(SHOW_WINDOW_MARKER)).is_ok();
                let opens = opens_window(std::env::args_os().map(|arg| arg.to_string_lossy().into_owned()), asked_for);
                if opens {
                    let _ = window.show();
                    let _ = window.set_focus();
                }
                shared
                    .lock()
                    .expect("supervisor state mutex poisoned")
                    .window_visible = opens;
            }

            // Start the LIVE supervisor engine: the `mesh status --json` poll, the
            // role-driven `tokio::process` watchdog with restart/backoff, and the
            // Windows Job-Object kill-on-close reap (supervisor.rs).
            let (tx, reaper) = supervisor::spawn_engine(handle.clone(), install_dir, shared.clone());
            app.manage(AppState { shared: shared.clone(), tx, reaper });

            // A terminate request is a Quit (175/ADR-001 §4): `aof app stop` sends
            // SIGTERM, and it takes the same `app.exit(0)` the tray's Quit takes, so the reap
            // runs on `RunEvent::Exit` either way.
            #[cfg(unix)]
            {
                let quit = handle.clone();
                tauri::async_runtime::spawn(async move {
                    use tokio::signal::unix::{signal, SignalKind};
                    if let Ok(mut terminate) = signal(SignalKind::terminate()) {
                        if terminate.recv().await.is_some() {
                            let app = quit.clone();
                            let _ = quit.run_on_main_thread(move || app.exit(0));
                        }
                    }
                });
            }

            let (menu, icon_bytes) = {
                let g = shared.lock().expect("supervisor state mutex poisoned");
                let items = tray_menu_items(&g);
                let menu = build_tray_menu(&handle, &items)?;
                let icon_bytes = tray_icon_bytes(&g);
                *APPLIED_TRAY.lock().expect("applied tray mutex poisoned") = (Some(items), Some(icon_bytes));
                (menu, icon_bytes)
            };

            let _tray = TrayIconBuilder::with_id("main-tray")
                .menu(&menu)
                .icon(tauri::image::Image::from_bytes(icon_bytes).unwrap_or_else(|_| {
                    // A decode failure degrades to the app's default icon rather than
                    // panicking the setup hook (the embedded PNGs make this unreachable).
                    app.default_window_icon().cloned().expect("a default window icon exists")
                }))
                .tooltip("aof mesh")
                .on_menu_event(move |app, event| {
                    let state = app.state::<AppState>();
                    match event.id().as_ref() {
                        "server-control" => {
                            // A single state-labelled control (DESIGN §Surface 2 region 2):
                            // Stop when running/restarting, Start when stopped.
                            let running = {
                                state
                                    .shared
                                    .lock()
                                    .expect("supervisor state mutex poisoned")
                                    .server_signal()
                                    != "stopped"
                            };
                            let cmd = if running {
                                SupervisorCommand::Stop(MESH_SERVE_ID.to_string())
                            } else {
                                SupervisorCommand::Start(MESH_SERVE_ID.to_string())
                            };
                            let _ = state.tx.send(cmd);
                        }
                        "open-web-ui" => {
                            let (running, url) = {
                                let g = state.shared.lock().expect("supervisor state mutex poisoned");
                                (g.ui_signal() == "running", g.ui_url.clone())
                            };
                            if running {
                                let _ = opener::open_browser(&url);
                            }
                        }
                        "window-toggle" => {
                            do_toggle_window(app, &state.shared);
                        }
                        "quit" => {
                            // Quit is the ONLY full exit (DESIGN §Surface 2 region 5). It
                            // ends the process, closing the Job Object handle so the OS
                            // reaps the whole supervised child tree (ADR-002 d3); off
                            // Windows `RunEvent::Exit` reaps the process groups (175/ADR-001).
                            app.exit(0);
                        }
                        _ => {}
                    }
                })
                // Windows: the menu opens on RIGHT-click only, freeing left-click for the
                // Windows convention below (left shows the window, right opens the menu).
                // macOS: a left-click opens the menu, the Mac convention, and the window is
                // its Show window item (175/00 Q2, 175/DESIGN Surface M2).
                .show_menu_on_left_click(cfg!(target_os = "macos"))
                .on_tray_icon_event(|tray, event| {
                    // Left-click the tray icon → show + focus the window (restore from the
                    // ambient hidden-to-tray state). DESIGN §Surface 2: the icon is the
                    // ambient presence; clicking it brings the fleet view back. Not on
                    // macOS, where that click is the menu's.
                    if cfg!(target_os = "macos") {
                        return;
                    }
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        show_window(tray.app_handle());
                    }
                })
                .build(app)?;

            // Belt-and-braces runtime echo of `acd-desktop-read-only-fleet` (debug
            // builds): the shell's OWN affordance inventory carries no mutating verb —
            // never a substitute for the arch-test, a startup self-check.
            debug_assert!(window_affordance_inventory()
                .iter()
                .all(|a| a.spawns_verb.map(|v| ALLOWED_MESH_VERBS.contains(&v)).unwrap_or(true)));

            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building the AOF desktop app")
        .run(|app, event| match event {
            // Ambient residency, the exit half (RESEARCH §1): an IMPLICIT exit (all
            // windows gone) is prevented so the app stays resident in the tray. An
            // EXPLICIT exit (Quit → `app.exit(code)`, `code` is Some) is honoured — the
            // one path that truly quits.
            //
            // Not on macOS (175/ADR-001 §4): the window's close only ever hides it, so no
            // implicit exit can arise there, and an OS quit must never be prevented. As
            // measured (175/00 Notes), a logout or a `quit` Apple Event does not ask here at
            // all: tao's `applicationWillTerminate` arrives as `RunEvent::Exit` directly.
            #[cfg(not(target_os = "macos"))]
            RunEvent::ExitRequested { code: None, api, .. } => api.prevent_exit(),
            // Opening the running app from Finder or Spotlight, or by `aof app run`, shows its window.
            #[cfg(target_os = "macos")]
            RunEvent::Reopen { .. } => show_window(app),
            // Every exit path ends here — Quit, a SIGTERM, an OS quit — so the reap runs here:
            // the supervised process groups are taken down before the process goes (ADR-001).
            RunEvent::Exit => {
                if let Some(state) = app.try_state::<AppState>() {
                    state.reaper.reap();
                }
            }
            _ => {}
        });
}
