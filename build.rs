use std::{env, path::PathBuf, process::Command};

fn main() {
    println!("cargo:rerun-if-changed=assets/tubelite.ico");
    println!("cargo:rerun-if-changed=assets/tubelite.rc");
    let out = PathBuf::from(env::var_os("OUT_DIR").unwrap());
    let msvc = env::var("CARGO_CFG_TARGET_ENV").unwrap() == "msvc";
    let object = out.join(if msvc { "icon.res" } else { "icon.o" });
    let compiler = if msvc { "rc.exe" } else { "windres" };
    let mut command = Command::new(compiler);
    if msvc {
        command
            .args(["/nologo", "/fo"])
            .arg(&object)
            .arg("assets/tubelite.rc");
    } else {
        command
            .args(["-i", "assets/tubelite.rc", "-O", "coff", "-o"])
            .arg(&object);
    }
    let status = command
        .status()
        .unwrap_or_else(|e| panic!("Cannot start {compiler}: {e}"));
    assert!(status.success(), "{compiler} failed: {status}");
    println!("cargo:rustc-link-arg-bin=tubelite={}", object.display());
}
