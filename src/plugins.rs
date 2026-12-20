use crate::filter;
use std::{
    fs, io,
    path::{Path, PathBuf},
};
use windows::{core::BOOL, Win32::Graphics::Dwm::DwmGetColorizationColor};

#[derive(Default)]
pub struct Plugins {
    pub scripts: Vec<String>,
    pub patterns: Vec<String>,
}

fn files(dir: &Path, packages: bool) -> io::Result<Vec<PathBuf>> {
    let mut list = Vec::new();
    for entry in fs::read_dir(dir)? {
        let entry = entry?;
        let kind = entry.file_type()?;
        let path = entry.path();
        if kind.is_file() {
            list.push(path);
        } else if packages && kind.is_dir() && path.extension().is_none() {
            list.extend(files(&path, false)?);
        }
    }
    list.sort();
    Ok(list)
}

fn accent() -> String {
    let mut argb = 0;
    let mut opaque = BOOL::default();
    if unsafe { DwmGetColorizationColor(&mut argb, &mut opaque) }.is_ok() {
        format!("#{:06x}", argb & 0x00ff_ffff)
    } else {
        "#6750a4".into()
    }
}

pub fn load(dir: &Path) -> io::Result<Plugins> {
    let mut plugins = Plugins::default();
    if !dir.try_exists()? {
        return Ok(plugins);
    }
    let color = accent();
    for path in files(dir, true)? {
        let ext = path.extension().and_then(|s| s.to_str()).unwrap_or("");
        if !matches!(ext, "css" | "js" | "rules") {
            continue;
        }
        let text = fs::read_to_string(&path)
            .map_err(|e| io::Error::new(e.kind(), format!("{}: {e}", path.display())))?;
        let text = text.trim_start_matches('\u{feff}');
        if ext == "rules" {
            for line in text
                .lines()
                .map(str::trim)
                .filter(|s| !s.is_empty() && !s.starts_with('#'))
            {
                let pattern = filter::pattern(line).ok_or_else(|| {
                    io::Error::new(
                        io::ErrorKind::InvalidData,
                        format!("{}: invalid filter {line}", path.display()),
                    )
                })?;
                plugins.patterns.push(pattern);
            }
            continue;
        }
        let body = if ext == "css" {
            format!("const style=document.createElement('style'); style.textContent={}; document.head.append(style);",
                serde_json::to_string(text)?)
        } else {
            text.to_owned()
        };
        // One WebView initialization script per file isolates syntax errors in custom plugins.
        plugins.scripts.push(format!(
            "if(window===top && location.origin==='https://www.youtube.com') document.addEventListener('DOMContentLoaded',()=>{{try{{((tubeAccent)=>{{\n{body}\n}})('{}')}}catch(error){{console.error(error)}}}},{{once:true}});",
            color
        ));
    }
    plugins.patterns.sort();
    plugins.patterns.dedup();
    Ok(plugins)
}

#[test]
fn samples() {
    let dir = std::env::temp_dir().join(format!("tubelite-{}", std::process::id()));
    fs::create_dir(&dir).unwrap();
    fs::write(dir.join("ignored.js.off"), "disabled").unwrap();
    fs::create_dir(dir.join("ignored.off")).unwrap();
    fs::write(dir.join("ignored.off/test.rules"), "disabled.test").unwrap();
    assert!(load(&dir).unwrap().scripts.is_empty());
    fs::write(dir.join("a.css"), "html { color: red }").unwrap();
    fs::create_dir(dir.join("b")).unwrap();
    fs::write(dir.join("b/b.js"), "window.test=true").unwrap();
    fs::write(
        dir.join("b/filter.rules"),
        "\u{feff}# comment\nads.example.org\nads.example.org\n",
    )
    .unwrap();
    let p = load(&dir).unwrap();
    assert_eq!(p.scripts.len(), 2);
    assert_eq!(p.patterns, ["https://ads.example.org/*"]);
    assert!(p
        .scripts
        .iter()
        .all(|s| s.contains("window===top") && s.contains("location.origin===")));
    assert!(p.scripts[0].contains("color: red"));
    assert!(p.scripts[1].contains("window.test"));
    for name in [
        "ignored.js.off",
        "ignored.off/test.rules",
        "a.css",
        "b/b.js",
        "b/filter.rules",
    ] {
        fs::remove_file(dir.join(name)).unwrap();
    }
    for name in ["ignored.off", "b"] {
        fs::remove_dir(dir.join(name)).unwrap();
    }
    fs::remove_dir(dir).unwrap();
}
