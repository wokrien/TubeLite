use webview2_com::{
    ExecuteScriptCompletedHandler,
    Microsoft::Web::WebView2::Win32::{ICoreWebView2_3, ICoreWebView2_8},
    TrySuspendCompletedHandler,
};
use windows::core::{w, Interface, BOOL};
use wry::{MemoryUsageLevel, WebView, WebViewExtWindows};

pub const BROWSER_ARGS: &str = concat!(
    "--js-flags=--optimize-for-size ",
    "--disable-features=BackForwardCache,Prerender2,msWebOOUI,msPdfOOUI ",
    "--autoplay-policy=no-user-gesture-required"
);

pub fn minimize(view: &WebView, minimized: std::rc::Rc<std::cell::Cell<bool>>) {
    let _ = view.set_memory_usage_level(MemoryUsageLevel::Low);
    let web = view.webview();
    let controller = view.controller();
    let (Ok(suspend), Ok(audio)) = (web.cast::<ICoreWebView2_3>(), web.cast::<ICoreWebView2_8>())
    else {
        return;
    };

    // Re-check the minimized state after the asynchronous media query.
    let check = w!("location.origin === 'https://www.youtube.com' && document.readyState === 'complete' && !document.pictureInPictureElement && Array.from(document.querySelectorAll('video,audio')).every(m => m.paused || m.ended)");
    unsafe {
        let _ = web.ExecuteScript(
            check,
            &ExecuteScriptCompletedHandler::create(Box::new(move |result, idle| {
                if result.is_err() || idle != "true" {
                    return Ok(());
                }
                let mut audible = BOOL::default();
                audio.IsDocumentPlayingAudio(&mut audible)?;
                if audible.as_bool() {
                    return Ok(());
                }
                let mut visible = BOOL::default();
                controller.IsVisible(&mut visible)?;
                if !minimized.get() || !visible.as_bool() {
                    return Ok(());
                }
                controller.SetIsVisible(false)?;
                suspend.TrySuspend(&TrySuspendCompletedHandler::create(Box::new(|_, _| Ok(()))))
            })),
        );
    }
}

pub fn restore(view: &WebView) {
    if let Ok(suspend) = view.webview().cast::<ICoreWebView2_3>() {
        unsafe {
            let _ = suspend.Resume();
        }
    }
    let _ = view.set_visible(true);
}
