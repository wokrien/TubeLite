#![windows_subsystem = "windows"]
mod filter;
mod memory;
mod plugins;

use std::{cell::Cell, rc::Rc};
use tao::{
    event::{Event, WindowEvent},
    event_loop::{ControlFlow, EventLoop},
    platform::windows::{IconExtWindows, WindowExtWindows},
    window::{BadIcon, Icon, Window, WindowBuilder},
};
use wry::{
    MemoryUsageLevel, WebContext, WebViewBuilder, WebViewBuilderExtWindows, WebViewExtWindows,
};

const HOME: &str = "https://www.youtube.com/";

fn set_icons(window: &Window, scale: f64) -> Result<(), BadIcon> {
    const APP_ICON: u16 = 101;
    let load = |logical: f64| {
        let pixels = (logical * scale).round() as u32;
        Icon::from_resource(APP_ICON, Some(tao::dpi::PhysicalSize::new(pixels, pixels)))
    };
    let small = load(16.)?;
    let large = load(32.)?;
    window.set_window_icon(Some(small));
    window.set_taskbar_icon(Some(large));
    Ok(())
}

fn main() -> std::process::ExitCode {
    use windows::core::{w, HSTRING};
    use windows::Win32::UI::WindowsAndMessaging::{MessageBoxW, MB_ICONERROR, MB_OK};
    if let Err(error) = run() {
        let message = HSTRING::from(format!("Не удалось запустить TubeLite.\n\n{error}"));
        unsafe {
            let _ = MessageBoxW(None, &message, w!("TubeLite"), MB_ICONERROR | MB_OK);
        }
        return std::process::ExitCode::FAILURE;
    }
    std::process::ExitCode::SUCCESS
}

fn run() -> Result<(), Box<dyn std::error::Error>> {
    let base = std::env::current_exe()?.parent().unwrap().to_owned();
    let plugins = plugins::load(&base.join("plugins"))?;
    let events = EventLoop::new();
    let window = Rc::new(
        WindowBuilder::new()
            .with_title("TubeLite")
            .with_inner_size(tao::dpi::LogicalSize::new(1152., 720.))
            .build(&events)?,
    );
    set_icons(&window, window.scale_factor())?;
    let title_window = window.clone();
    let mut context = WebContext::new(Some(base.join("profile")));
    let mut builder = WebViewBuilder::new_with_web_context(&mut context)
        .with_additional_browser_args(memory::BROWSER_ARGS)
        .with_document_title_changed_handler(move |title| {
            title_window.set_title(&format!("{} — TubeLite", title))
        })
        .with_navigation_handler(|url| {
            url.starts_with(HOME)
                || url.starts_with("https://accounts.google.com/")
                || url.starts_with("https://accounts.youtube.com/")
                || url.starts_with("https://consent.youtube.com/")
        });
    for script in plugins.scripts {
        builder = builder.with_initialization_script(script);
    }
    let view = builder.build(window.as_ref())?;
    filter::install(&view, &plugins.patterns)?;
    view.set_memory_usage_level(MemoryUsageLevel::Low)?;
    view.load_url(HOME)?;
    let minimized = Rc::new(Cell::new(false));
    events.run(move |event, _, flow| {
        *flow = ControlFlow::Wait;
        if let Event::WindowEvent { event, .. } = event {
            match event {
                WindowEvent::Focused(active) => {
                    let _ = view.set_memory_usage_level(if active && !minimized.get() {
                        MemoryUsageLevel::Normal
                    } else {
                        MemoryUsageLevel::Low
                    });
                }
                WindowEvent::ScaleFactorChanged { scale_factor, .. } => {
                    let _ = set_icons(&window, scale_factor);
                }
                WindowEvent::Resized(_) => {
                    let now = window.is_minimized();
                    if now != minimized.replace(now) {
                        if now {
                            memory::minimize(&view, minimized.clone());
                        } else {
                            memory::restore(&view);
                        }
                    }
                }
                WindowEvent::CloseRequested => *flow = ControlFlow::Exit,
                _ => {}
            }
        }
    })
}
