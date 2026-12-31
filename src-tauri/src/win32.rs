use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum EdgeSide {
    Left,
    Right,
}

impl Default for EdgeSide {
    fn default() -> Self {
        EdgeSide::Right
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "lowercase")]
pub enum DrawerSize {
    #[default]
    Compact,
    Large,
}

#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PlacementConfig {
    pub monitor_index: usize,
    pub edge: EdgeSide,
    pub offset_y_percent: f64,
    #[serde(default)]
    pub drawer_size: DrawerSize,
}

impl Default for PlacementConfig {
    fn default() -> Self {
        Self {
            monitor_index: 0,
            edge: EdgeSide::Right,
            offset_y_percent: 50.0,
            drawer_size: DrawerSize::Compact,
        }
    }
}

impl PlacementConfig {
    pub fn clamped(&self) -> Self {
        Self {
            monitor_index: self.monitor_index,
            edge: self.edge,
            offset_y_percent: if self.offset_y_percent.is_nan() {
                50.0
            } else {
                self.offset_y_percent.clamp(0.0, 100.0)
            },
            drawer_size: self.drawer_size,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkArea {
    pub left: i32,
    pub top: i32,
    pub right: i32,
    pub bottom: i32,
}

impl WorkArea {
    pub fn width(&self) -> i32 {
        (self.right - self.left).max(0)
    }

    pub fn height(&self) -> i32 {
        (self.bottom - self.top).max(0)
    }
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MonitorInfo {
    pub index: usize,
    pub name: String,
    pub work_area: WorkArea,
    pub is_primary: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct WindowRect {
    pub x: i32,
    pub y: i32,
    pub width: i32,
    pub height: i32,
}

pub fn resolve_monitor(monitors: &[MonitorInfo], index: usize) -> Option<&MonitorInfo> {
    monitors
        .iter()
        .find(|m| m.index == index)
        .or_else(|| monitors.iter().find(|m| m.is_primary))
        .or_else(|| monitors.first())
}

fn scale_or_one(scale: f64) -> f64 {
    if scale.is_finite() && scale > 0.0 {
        scale
    } else {
        1.0
    }
}

fn rect(work: &WorkArea, placement: &PlacementConfig, scale: f64, logical_w: f64, logical_h: f64) -> WindowRect {
    let scale = scale_or_one(scale);
    let width = (logical_w * scale).round() as i32;
    let height = (logical_h * scale).round() as i32;
    let x = match placement.edge {
        EdgeSide::Right => work.right - width,
        EdgeSide::Left => work.left,
    };
    let available = (work.height() - height).max(0);
    let percent = placement.clamped().offset_y_percent;
    let y = work.top + (available as f64 * percent / 100.0).round() as i32;
    WindowRect { x, y: y.clamp(work.top, (work.bottom - height).max(work.top)), width, height }
}

pub fn compute_pill_rect(work: &WorkArea, placement: &PlacementConfig, scale: f64) -> WindowRect {
    rect(work, placement, scale, 36.0, 84.0)
}

pub fn compute_drawer_rect(work: &WorkArea, placement: &PlacementConfig, scale: f64) -> WindowRect {
    let scale = scale_or_one(scale);
    let work_w_logical = work.width() as f64 / scale;
    let work_h_logical = work.height() as f64 / scale;
    let max_w = (work_w_logical - 24.0).max(0.0);
    let max_h = (work_h_logical - 24.0).max(0.0);
    let (target_w, height_ratio, min_h, max_cap_h): (f64, f64, f64, f64) = match placement.drawer_size {
        DrawerSize::Compact => (364.0, 0.65, 460.0, 720.0),
        DrawerSize::Large => (680.0, 0.80, 520.0, 920.0),
    };
    let logical_w = target_w.min(max_w);
    let logical_h = (work_h_logical * height_ratio).clamp(min_h, max_cap_h).min(max_h);
    rect(work, placement, scale, logical_w, logical_h)
}

pub fn snap_placement_for_rect(
    monitors: &[MonitorInfo],
    window_x: i32,
    window_y: i32,
    window_w: i32,
    window_h: i32,
) -> Option<PlacementConfig> {
    if monitors.is_empty() {
        return None;
    }
    let cx = window_x + window_w / 2;
    let cy = window_y + window_h / 2;
    let monitor = monitors
        .iter()
        .find(|m| {
            cx >= m.work_area.left
                && cx < m.work_area.right
                && cy >= m.work_area.top
                && cy < m.work_area.bottom
        })
        .or_else(|| {
            monitors.iter().min_by_key(|m| {
                let mx = (m.work_area.left + m.work_area.right) / 2;
                let my = (m.work_area.top + m.work_area.bottom) / 2;
                let dx = (cx - mx) as i64;
                let dy = (cy - my) as i64;
                dx * dx + dy * dy
            })
        })?;
    let work = monitor.work_area;
    let mid_x = (work.left + work.right) / 2;
    let edge = if cx < mid_x { EdgeSide::Left } else { EdgeSide::Right };
    Some(PlacementConfig {
        monitor_index: monitor.index,
        edge,
        offset_y_percent: 50.0,
        drawer_size: DrawerSize::Compact,
    }
    .clamped())
}

#[cfg(target_os = "windows")]
pub fn apply_tool_window_style(hwnd: isize, no_activate: bool) {
    use windows::Win32::Foundation::HWND;
    use windows::Win32::Graphics::Dwm::{
        DwmSetWindowAttribute, DWMWA_BORDER_COLOR, DWMWA_COLOR_NONE,
        DWMWA_WINDOW_CORNER_PREFERENCE, DWMWCP_DONOTROUND,
    };
    use windows::Win32::UI::WindowsAndMessaging::{
        GetWindowLongPtrW, SetWindowLongPtrW, SetWindowPos, GWL_EXSTYLE, GWL_STYLE,
        SWP_FRAMECHANGED, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE, SWP_NOZORDER, WS_EX_APPWINDOW,
        WS_EX_NOACTIVATE, WS_EX_TOOLWINDOW, WS_MAXIMIZEBOX, WS_MINIMIZEBOX, WS_SYSMENU,
    };
    let hwnd = HWND(hwnd as *mut std::ffi::c_void);
    unsafe {
        let style = GetWindowLongPtrW(hwnd, GWL_EXSTYLE) as u32;
        let mut new_style = (style | WS_EX_TOOLWINDOW.0) & !WS_EX_APPWINDOW.0;
        if no_activate {
            new_style |= WS_EX_NOACTIVATE.0;
        }
        SetWindowLongPtrW(hwnd, GWL_EXSTYLE, new_style as isize);

        // Strip WS_SYSMENU so Alt+Space (or Alt then Space) never pops the Windows system menu.
        let base_style = GetWindowLongPtrW(hwnd, GWL_STYLE) as u32;
        let clean_style = base_style & !(WS_SYSMENU.0 | WS_MINIMIZEBOX.0 | WS_MAXIMIZEBOX.0);
        SetWindowLongPtrW(hwnd, GWL_STYLE, clean_style as isize);

        let no_round = DWMWCP_DONOTROUND.0 as u32;
        let _ = DwmSetWindowAttribute(
            hwnd,
            DWMWA_WINDOW_CORNER_PREFERENCE,
            &no_round as *const _ as *const _,
            std::mem::size_of::<u32>() as u32,
        );
        let no_border = DWMWA_COLOR_NONE;
        let _ = DwmSetWindowAttribute(
            hwnd,
            DWMWA_BORDER_COLOR,
            &no_border as *const _ as *const _,
            std::mem::size_of::<u32>() as u32,
        );
        // Flush cached non-client frame styles so DWM never draws a stale border on cold boot.
        let _ = SetWindowPos(
            hwnd,
            None,
            0,
            0,
            0,
            0,
            SWP_FRAMECHANGED | SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE,
        );
    }
}

#[cfg(not(target_os = "windows"))]
pub fn apply_tool_window_style(_hwnd: isize, _no_activate: bool) {}

#[cfg(target_os = "windows")]
pub fn current_foreground_hwnd() -> Option<isize> {
    use windows::Win32::UI::WindowsAndMessaging::GetForegroundWindow;
    let hwnd = unsafe { GetForegroundWindow() };
    if hwnd.0.is_null() { None } else { Some(hwnd.0 as isize) }
}

#[cfg(not(target_os = "windows"))]
pub fn current_foreground_hwnd() -> Option<isize> {
    None
}

#[cfg(target_os = "windows")]
pub fn restore_foreground_hwnd(hwnd: isize) {
    use windows::Win32::Foundation::HWND;
    use windows::Win32::UI::WindowsAndMessaging::{
        IsIconic, IsWindow, SetForegroundWindow, ShowWindow, SW_RESTORE,
    };
    let hwnd = HWND(hwnd as *mut std::ffi::c_void);
    if !hwnd.0.is_null() {
        unsafe {
            if !IsWindow(hwnd).as_bool() {
                return;
            }
            if IsIconic(hwnd).as_bool() {
                let _ = ShowWindow(hwnd, SW_RESTORE);
            }
            let _ = SetForegroundWindow(hwnd);
        }
    }
}

#[cfg(not(target_os = "windows"))]
pub fn restore_foreground_hwnd(_hwnd: isize) {}

#[cfg(target_os = "windows")]
pub fn enumerate_monitors() -> Vec<MonitorInfo> {
    use windows::Win32::Graphics::Gdi::{
        EnumDisplayMonitors, GetMonitorInfoW, HMONITOR, MONITORINFOEXW,
    };
    use windows::Win32::Foundation::{LPARAM, RECT};

    unsafe extern "system" fn collect(monitor: HMONITOR, _hdc: windows::Win32::Graphics::Gdi::HDC, _rect: *mut RECT, data: LPARAM) -> windows::Win32::Foundation::BOOL {
        let vec = &mut *(data.0 as *mut Vec<HMONITOR>);
        vec.push(monitor);
        true.into()
    }

    let mut handles: Vec<HMONITOR> = Vec::new();
    unsafe {
        let _ = EnumDisplayMonitors(
            None,
            None,
            Some(collect),
            LPARAM(&mut handles as *mut _ as isize),
        );
    }
    handles
        .iter()
        .enumerate()
        .map(|(index, &hmonitor)| unsafe {
            let mut info = MONITORINFOEXW::default();
            info.monitorInfo.cbSize = std::mem::size_of::<MONITORINFOEXW>() as u32;
            let ok = GetMonitorInfoW(hmonitor, &mut info.monitorInfo as *mut _);
            if ok.as_bool() {
                let end = info.szDevice.iter().position(|&c| c == 0).unwrap_or(info.szDevice.len());
                MonitorInfo {
                    index,
                    name: String::from_utf16_lossy(&info.szDevice[..end]),
                    work_area: WorkArea {
                        left: info.monitorInfo.rcWork.left,
                        top: info.monitorInfo.rcWork.top,
                        right: info.monitorInfo.rcWork.right,
                        bottom: info.monitorInfo.rcWork.bottom,
                    },
                    is_primary: info.monitorInfo.dwFlags & 1 != 0,
                }
            } else {
                MonitorInfo {
                    index,
                    name: String::new(),
                    work_area: WorkArea { left: 0, top: 0, right: 1920, bottom: 1040 },
                    is_primary: index == 0,
                }
            }
        })
        .collect()
}

#[cfg(not(target_os = "windows"))]
pub fn enumerate_monitors() -> Vec<MonitorInfo> {
    vec![MonitorInfo {
        index: 0,
        name: String::new(),
        work_area: WorkArea { left: 0, top: 0, right: 1920, bottom: 1040 },
        is_primary: true,
    }]
}

#[cfg(test)]
mod tests {
    use super::*;

    fn work() -> WorkArea {
        WorkArea { left: 0, top: 0, right: 1920, bottom: 1040 }
    }
    fn cfg(edge: EdgeSide, offset: f64) -> PlacementConfig {
        PlacementConfig { monitor_index: 0, edge, offset_y_percent: offset, drawer_size: DrawerSize::Compact }
    }

    #[test]
    fn pill_right_edge() {
        let r = compute_pill_rect(&work(), &cfg(EdgeSide::Right, 50.0), 1.0);
        assert_eq!(r.width, 36);
        assert_eq!(r.height, 84);
        assert_eq!(r.x, 1920 - 36);
        assert_eq!(r.y, (1040 - 84) / 2);
    }

    #[test]
    fn pill_left_edge() {
        let r = compute_pill_rect(&work(), &cfg(EdgeSide::Left, 0.0), 1.0);
        assert_eq!(r.x, 0);
        assert_eq!(r.y, 0);
    }

    #[test]
    fn offset_clamped() {
        assert_eq!(compute_pill_rect(&work(), &cfg(EdgeSide::Right, 150.0), 1.0).y, 1040 - 84);
        assert_eq!(compute_pill_rect(&work(), &cfg(EdgeSide::Right, -20.0), 1.0).y, 0);
        assert_eq!(cfg(EdgeSide::Right, 150.0).clamped().offset_y_percent, 100.0);
    }

    #[test]
    fn drawer_height_clamped() {
        let r = compute_drawer_rect(&work(), &cfg(EdgeSide::Right, 50.0), 1.0);
        assert_eq!((r.width, r.height), (364, 676));
        let large = PlacementConfig { drawer_size: DrawerSize::Large, ..cfg(EdgeSide::Right, 50.0) };
        let rl = compute_drawer_rect(&work(), &large, 1.0);
        assert_eq!((rl.width, rl.height), (680, 832));
        let small = WorkArea { left: 0, top: 0, right: 800, bottom: 500 };
        assert_eq!(compute_drawer_rect(&small, &cfg(EdgeSide::Right, 0.0), 1.0).height, 460);
        let tiny = WorkArea { left: 0, top: 0, right: 800, bottom: 400 };
        assert_eq!(compute_drawer_rect(&tiny, &cfg(EdgeSide::Right, 0.0), 1.0).height, 376);
    }

    #[test]
    fn dpi_scaling() {
        let r = compute_pill_rect(&work(), &cfg(EdgeSide::Right, 0.0), 2.0);
        assert_eq!((r.width, r.height, r.x), (72, 168, 1848));
        let tall = WorkArea { left: 0, top: 0, right: 3840, bottom: 2160 };
        let d = compute_drawer_rect(&tall, &cfg(EdgeSide::Left, 0.0), 2.0);
        assert_eq!((d.width, d.height), (728, 1404));
        assert_eq!(compute_pill_rect(&work(), &cfg(EdgeSide::Right, 0.0), 0.0).width, 36);
    }

    #[test]
    fn invalid_monitor_falls_back_to_primary() {
        let monitors = vec![
            MonitorInfo { index: 0, name: "A".into(), work_area: work(), is_primary: false },
            MonitorInfo { index: 1, name: "B".into(), work_area: work(), is_primary: true },
        ];
        assert_eq!(resolve_monitor(&monitors, 9).unwrap().index, 1);
        assert_eq!(resolve_monitor(&monitors, 0).unwrap().index, 0);
        assert!(resolve_monitor(&[], 0).is_none());
    }

    #[test]
    fn snap_placement_chooses_left_or_right_edge() {
        let monitors = vec![MonitorInfo {
            index: 0,
            name: "Primary".into(),
            work_area: work(),
            is_primary: true,
        }];
        let left = snap_placement_for_rect(&monitors, 100, 180, 364, 680).unwrap();
        assert_eq!(left.edge, EdgeSide::Left);
        assert_eq!(left.offset_y_percent, 50.0);

        let right = snap_placement_for_rect(&monitors, 1400, 0, 364, 680).unwrap();
        assert_eq!(right.edge, EdgeSide::Right);
        assert_eq!(right.offset_y_percent, 50.0);
    }
}
