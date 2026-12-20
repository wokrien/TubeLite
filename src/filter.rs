use webview2_com::{Microsoft::Web::WebView2::Win32::*, WebResourceRequestedEventHandler};
use windows::core::{w, Interface, HSTRING};
use wry::{WebView, WebViewExtWindows};

pub fn pattern(line: &str) -> Option<String> {
    let (host, path) = line.split_once('/').unwrap_or((line, ""));
    if !host.contains('.')
        || host.split('.').any(|label| {
            label.is_empty()
                || label.starts_with('-')
                || label.ends_with('-')
                || !label
                    .bytes()
                    .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == b'-')
        })
        || !path
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || b"/_-.".contains(&c))
    {
        return None;
    }
    Some(format!("https://{host}/{path}*"))
}

pub fn install(view: &WebView, patterns: &[String]) -> windows::core::Result<()> {
    if patterns.is_empty() {
        return Ok(());
    }
    let web = view.webview();
    let env = view.environment();
    let modern = web.cast::<ICoreWebView2_22>().ok();
    // Only matched HTTPS URLs cross the browser/host boundary.
    unsafe {
        for pattern in patterns {
            let filter = HSTRING::from(pattern);
            if let Some(api) = &modern {
                api.AddWebResourceRequestedFilterWithRequestSourceKinds(
                    &filter,
                    COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL,
                    COREWEBVIEW2_WEB_RESOURCE_REQUEST_SOURCE_KINDS_ALL,
                )?;
            } else {
                web.AddWebResourceRequestedFilter(&filter, COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL)?;
            }
        }
        let mut token = 0;
        web.add_WebResourceRequested(
            &WebResourceRequestedEventHandler::create(Box::new(move |_, args| {
                if let Some(args) = args {
                    let response = env.CreateWebResourceResponse(
                        None,
                        204,
                        w!("No Content"),
                        w!("Cache-Control: no-store\r\n"),
                    )?;
                    args.SetResponse(&response)?;
                }
                Ok(())
            })),
            &mut token,
        )?;
    }
    Ok(())
}

#[test]
fn narrow_filters() {
    assert_eq!(
        pattern("ads.example.org").unwrap(),
        "https://ads.example.org/*"
    );
    assert_eq!(
        pattern("www.youtube.com/pagead/").unwrap(),
        "https://www.youtube.com/pagead/*"
    );
    for name in [
        "",
        "*.org",
        "https://a.b",
        "a..b",
        "a.b/?*",
        "a.b:80",
        "a.b/path?x",
    ] {
        assert!(pattern(name).is_none());
    }
}
