mod commands;
mod win32;

use commands::AppState;
use tauri::menu::{MenuBuilder, MenuItemBuilder};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{Manager, WindowEvent};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let mut builder = tauri::Builder::default()
        .plugin(tauri_plugin_sql::Builder::default().build())
        .plugin(tauri_plugin_store::Builder::default().build())
        .manage(AppState::default())
        .invoke_handler(tauri::generate_handler![
            commands::open_drawer,
            commands::close_drawer,
            commands::hide_drawer,
            commands::toggle_drawer,
            commands::set_pinned,
            commands::update_placement,
            commands::drag_drawer,
            commands::snap_drawer,
            commands::set_global_shortcut,
            commands::set_launch_on_boot,
            commands::get_launch_on_boot,
            commands::get_monitors,
        ]);

    #[cfg(desktop)]
    {
        use tauri_plugin_global_shortcut::ShortcutState;
        builder = builder.plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, _shortcut, event| {
                    if event.state() == ShortcutState::Pressed {
                        let state = app.state::<AppState>();
                        if let Err(e) = commands::toggle_drawer_inner(app, &state) {
                            eprintln!("Alt+Q toggle failed: {e}");
                        }
                    }
                })
                .build(),
        );
        builder = builder.plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            None,
        ));
    }

    builder
        .setup(|app| {
            let handle = app.handle().clone();

            for label in ["pill", "drawer"] {
                if let Some(window) = app.get_webview_window(label) {
                    let _ = window.set_shadow(false);
                    let _ = window.set_background_color(Some(tauri::window::Color(0, 0, 0, 0)));
                    #[cfg(target_os = "windows")]
                    match window.hwnd() {
                        Ok(hwnd) => win32::apply_tool_window_style(hwnd.0 as isize, label == "pill"),
                        Err(e) => eprintln!("Failed to get HWND for {label}: {e}"),
                    }
                }
            }

            let initial_shortcut = {
                use tauri_plugin_store::StoreExt;
                let mut shortcut = "Alt+Q".to_string();
                if let Ok(store) = handle.store("settings.json") {
                    if let Some(val) = store.get("settings") {
                        let edge = match val.get("edge").and_then(|v| v.as_str()) {
                            Some("left") => win32::EdgeSide::Left,
                            _ => win32::EdgeSide::Right,
                        };
                        let monitor_index = val
                            .get("monitorIndex")
                            .and_then(|v| v.as_u64())
                            .unwrap_or(0) as usize;
                        let offset_y_percent = val
                            .get("offsetYPercent")
                            .and_then(|v| v.as_f64())
                            .unwrap_or(50.0);
                        let drawer_size = match val.get("drawerSize").and_then(|v| v.as_str()) {
                            Some("large") => win32::DrawerSize::Large,
                            _ => win32::DrawerSize::Compact,
                        };
                        if let Some(s_val) = val.get("globalShortcut").and_then(|v| v.as_str()) {
                            let trimmed = s_val.trim();
                            if !trimmed.is_empty() {
                                shortcut = trimmed.to_string();
                            }
                        }
                        let state = handle.state::<AppState>();
                        if let Ok(mut guard) = state.0.lock() {
                            guard.set_placement(win32::PlacementConfig {
                                monitor_index,
                                edge,
                                offset_y_percent,
                                drawer_size,
                            });
                            let _ = guard.set_global_shortcut_name(shortcut.clone());
                        };
                    }
                }
                shortcut
            };

            {
                let state = handle.state::<AppState>();
                if let Err(e) = commands::apply_placement(&handle, &state) {
                    eprintln!("Initial placement failed: {e}");
                }
            }

            if let Some(drawer) = app.get_webview_window("drawer") {
                let _ = drawer.set_ignore_cursor_events(true);
                #[cfg(target_os = "windows")]
                if let Ok(hwnd) = drawer.hwnd() {
                    win32::apply_tool_window_style(hwnd.0 as isize, false);
                }
                let _ = drawer.show();
                #[cfg(target_os = "windows")]
                if let Ok(hwnd) = drawer.hwnd() {
                    win32::apply_tool_window_style(hwnd.0 as isize, false);
                }
                let blur_handle = handle.clone();
                drawer.on_window_event(move |event| {
                    if let WindowEvent::Focused(false) = event {
                        let state = blur_handle.state::<AppState>();
                        let should_close = {
                            let s = state.0.lock().expect("drawer state poisoned");
                            s.should_close_on_blur(s.elapsed_since_open())
                        };
                        if should_close {
                            if let Err(e) = commands::close_drawer_inner(&blur_handle, &state) {
                                eprintln!("Blur auto-collapse failed: {e}");
                            }
                        }
                    }
                });
            }

            #[cfg(desktop)]
            {
                use tauri_plugin_global_shortcut::GlobalShortcutExt;
                if let Err(e) = handle.global_shortcut().register(initial_shortcut.as_str()) {
                    eprintln!("Failed to register {initial_shortcut}: {e}");
                }
            }

            let open_item =
                MenuItemBuilder::with_id("open", "Open Hexis").build(app)?;
            let reset_item =
                MenuItemBuilder::with_id("reset", "Reset Position").build(app)?;
            let quit_item = MenuItemBuilder::with_id("quit", "Quit").build(app)?;
            let menu = MenuBuilder::new(app)
                .items(&[&open_item, &reset_item, &quit_item])
                .build()?;

            let mut tray_builder = TrayIconBuilder::new()
                .menu(&menu)
                .on_menu_event(|app, event| match event.id().as_ref() {
                    "open" => {
                        let state = app.state::<AppState>();
                        if let Err(e) = commands::open_drawer_inner(app, &state) {
                            eprintln!("Tray open failed: {e}");
                        }
                    }
                    "reset" => {
                        let state = app.state::<AppState>();
                        {
                            let mut s = state.0.lock().expect("drawer state poisoned");
                            s.reset_placement();
                        }
                        if let Err(e) = commands::apply_placement(app, &state) {
                            eprintln!("Tray reset failed: {e}");
                        }
                    }
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        let app = tray.app_handle();
                        let state = app.state::<AppState>();
                        if let Err(e) = commands::toggle_drawer_inner(app, &state) {
                            eprintln!("Tray toggle failed: {e}");
                        }
                    }
                });
            if let Some(icon) = app.default_window_icon() {
                tray_builder = tray_builder.icon(icon.clone());
            }
            if let Err(e) = tray_builder.build(app) {
                eprintln!("Failed to build tray icon: {e}");
            }

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Hexis application");
}
