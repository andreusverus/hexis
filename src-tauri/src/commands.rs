use std::sync::Mutex;
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager, State};

use crate::win32::{
    compute_drawer_rect, compute_pill_rect, enumerate_monitors, resolve_monitor, EdgeSide,
    MonitorInfo, PlacementConfig, WorkArea,
};

pub const BLUR_DEBOUNCE: Duration = Duration::from_millis(120);

#[derive(Debug)]
pub struct DrawerState {
    pub is_open: bool,
    pub is_closing: bool,
    pub is_pinned: bool,
    pub placement: PlacementConfig,
    opened_at: Option<Instant>,
    pub prev_foreground_hwnd: Option<isize>,
}

impl Default for DrawerState {
    fn default() -> Self {
        Self {
            is_open: false,
            is_closing: false,
            is_pinned: false,
            placement: PlacementConfig::default(),
            opened_at: None,
            prev_foreground_hwnd: None,
        }
    }
}

impl DrawerState {
    pub fn open(&mut self) -> bool {
        self.is_open = true;
        self.is_closing = false;
        self.opened_at = Some(Instant::now());
        true
    }
    pub fn begin_close(&mut self) -> bool {
        if self.is_open && !self.is_closing {
            self.is_closing = true;
            true
        } else {
            false
        }
    }
    /// Returns false for a stale callback after the drawer was reopened.
    pub fn hide(&mut self) -> bool {
        if self.is_closing {
            self.is_open = false;
            self.is_closing = false;
            self.opened_at = None;
            true
        } else {
            false
        }
    }
    pub fn should_close_on_blur(&self, elapsed_since_open: Duration) -> bool {
        self.is_open
            && !self.is_closing
            && !self.is_pinned
            && elapsed_since_open >= BLUR_DEBOUNCE
    }
    pub fn elapsed_since_open(&self) -> Duration {
        self.opened_at
            .map(|t| t.elapsed())
            .unwrap_or(Duration::from_secs(3600))
    }
    pub fn set_placement(&mut self, config: PlacementConfig) {
        self.placement = config.clamped();
    }
    pub fn reset_placement(&mut self) {
        self.placement = PlacementConfig::default();
    }
}

pub struct AppState(pub Mutex<DrawerState>);

impl Default for AppState {
    fn default() -> Self {
        Self(Mutex::new(DrawerState::default()))
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DrawerOpenPayload {
    pub edge: EdgeSide,
    pub is_pinned: bool,
}

fn lock(state: &AppState) -> Result<std::sync::MutexGuard<'_, DrawerState>, String> {
    state.0.lock().map_err(|e| e.to_string())
}

pub fn apply_placement(app: &AppHandle, state: &AppState) -> Result<(), String> {
    let placement = lock(state)?.placement.clamped();
    let monitors = enumerate_monitors();
    let Some(monitor) = resolve_monitor(&monitors, placement.monitor_index) else {
        return Ok(());
    };
    let work: WorkArea = monitor.work_area;
    for (label, is_drawer) in [("pill", false), ("drawer", true)] {
        let Some(window) = app.get_webview_window(label) else {
            continue;
        };
        let scale = window.scale_factor().unwrap_or(1.0);
        let rect = if is_drawer {
            compute_drawer_rect(&work, &placement, scale)
        } else {
            compute_pill_rect(&work, &placement, scale)
        };
        let target_size =
            tauri::PhysicalSize { width: rect.width as u32, height: rect.height as u32 };
        let target_pos = tauri::PhysicalPosition { x: rect.x, y: rect.y };
        if window.outer_size().ok() != Some(target_size) {
            window.set_size(target_size).map_err(|e| e.to_string())?;
        }
        if window.outer_position().ok() != Some(target_pos) {
            window.set_position(target_pos).map_err(|e| e.to_string())?;
        }
    }
    let _ = app.emit("placement:updated", placement);
    Ok(())
}

pub fn open_drawer_inner(app: &AppHandle, state: &AppState) -> Result<(), String> {
    let drawer_hwnd = app
        .get_webview_window("drawer")
        .and_then(|w| w.hwnd().ok().map(|h| h.0 as isize));
    let fg_hwnd = crate::win32::current_foreground_hwnd().filter(|&h| Some(h) != drawer_hwnd);
    let payload = {
        let mut s = lock(state)?;
        if !s.is_open {
            s.prev_foreground_hwnd = fg_hwnd;
        }
        s.open();
        DrawerOpenPayload { edge: s.placement.edge, is_pinned: s.is_pinned }
    };
    apply_placement(app, state)?;
    if let Some(pill) = app.get_webview_window("pill") {
        let _ = pill.hide();
    }
    if let Some(drawer) = app.get_webview_window("drawer") {
        let _ = drawer.set_ignore_cursor_events(false);
        drawer.show().map_err(|e| e.to_string())?;
        let _ = drawer.set_focus();
        let _ = drawer.emit("drawer:open", payload);
    }
    Ok(())
}

pub fn close_drawer_inner(app: &AppHandle, state: &AppState) -> Result<(), String> {
    let should_close = lock(state)?.begin_close();
    if should_close {
        if let Some(drawer) = app.get_webview_window("drawer") {
            let _ = drawer.emit("drawer:close", serde_json::json!({}));
        }
    }
    Ok(())
}

pub fn hide_drawer_inner(app: &AppHandle, state: &AppState) -> Result<(), String> {
    let prev_hwnd = {
        let mut s = lock(state)?;
        if !s.hide() {
            return Ok(());
        }
        s.prev_foreground_hwnd.take()
    };
    if let Some(drawer) = app.get_webview_window("drawer") {
        let _ = drawer.set_ignore_cursor_events(true);
        let drawer_hwnd = drawer.hwnd().ok().map(|h| h.0 as isize);
        if let Some(prev) = prev_hwnd {
            if crate::win32::current_foreground_hwnd() == drawer_hwnd {
                crate::win32::restore_foreground_hwnd(prev);
            }
        }
    }
    apply_placement(app, state)?;
    if let Some(pill) = app.get_webview_window("pill") {
        let _ = pill.show();
    }
    Ok(())
}

pub fn toggle_drawer_inner(app: &AppHandle, state: &AppState) -> Result<(), String> {
    if lock(state)?.is_open {
        close_drawer_inner(app, state)
    } else {
        open_drawer_inner(app, state)
    }
}

#[tauri::command]
pub fn open_drawer(app: AppHandle, state: State<'_, AppState>) -> Result<(), String> {
    open_drawer_inner(&app, &state)
}

#[tauri::command]
pub fn close_drawer(app: AppHandle, state: State<'_, AppState>) -> Result<(), String> {
    close_drawer_inner(&app, &state)
}

#[tauri::command]
pub fn hide_drawer(app: AppHandle, state: State<'_, AppState>) -> Result<(), String> {
    hide_drawer_inner(&app, &state)
}

#[tauri::command]
pub fn toggle_drawer(app: AppHandle, state: State<'_, AppState>) -> Result<(), String> {
    toggle_drawer_inner(&app, &state)
}

#[tauri::command]
pub fn set_pinned(state: State<'_, AppState>, pinned: bool) -> Result<(), String> {
    lock(&state)?.is_pinned = pinned;
    Ok(())
}

#[tauri::command]
pub fn update_placement(
    app: AppHandle,
    state: State<'_, AppState>,
    config: PlacementConfig,
) -> Result<(), String> {
    lock(&state)?.set_placement(config);
    apply_placement(&app, &state)
}

#[tauri::command]
pub fn get_monitors() -> Result<Vec<MonitorInfo>, String> {
    let monitors = enumerate_monitors();
    if monitors.is_empty() {
        Ok(vec![MonitorInfo {
            index: 0,
            name: String::new(),
            work_area: WorkArea { left: 0, top: 0, right: 1920, bottom: 1040 },
            is_primary: true,
        }])
    } else {
        Ok(monitors)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::Duration;

    #[test]
    fn open_close_state_machine() {
        let mut s = DrawerState::default();
        assert!(!s.is_open && !s.is_closing && !s.is_pinned);
        assert!(s.open());
        assert!(s.is_open && !s.is_closing);
        assert!(s.begin_close());
        assert!(s.is_closing);
        assert!(!s.begin_close());
        assert!(s.hide());
        assert!(!s.is_open && !s.is_closing);
        assert!(!s.hide());
    }

    #[test]
    fn stale_hide_after_reopen_is_ignored() {
        let mut s = DrawerState::default();
        s.open();
        assert!(s.begin_close());
        s.open();
        assert!(!s.hide());
        assert!(s.is_open);
    }

    #[test]
    fn blur_rules() {
        let mut s = DrawerState::default();
        assert!(!s.should_close_on_blur(Duration::from_millis(500)));
        s.open();
        assert!(!s.should_close_on_blur(Duration::from_millis(119)));
        assert!(s.should_close_on_blur(Duration::from_millis(120)));
        s.is_pinned = true;
        assert!(!s.should_close_on_blur(Duration::from_millis(500)));
        s.is_pinned = false;
        s.begin_close();
        assert!(!s.should_close_on_blur(Duration::from_millis(500)));
    }

    #[test]
    fn reset_placement_defaults() {
        let mut s = DrawerState::default();
        s.set_placement(PlacementConfig {
            monitor_index: 3,
            edge: EdgeSide::Left,
            offset_y_percent: 10.0,
        });
        s.reset_placement();
        assert_eq!(s.placement, PlacementConfig::default());
    }
}
