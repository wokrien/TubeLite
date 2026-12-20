$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if (!$env:CARGO_HOME) { $env:CARGO_HOME = Join-Path $HOME ".cargo" }
cargo build --release --locked
if ($LASTEXITCODE) { exit $LASTEXITCODE }
cargo test --release --locked
if ($LASTEXITCODE) { exit $LASTEXITCODE }
New-Item -ItemType Directory -Force dist\plugins | Out-Null
$targetDir = (cargo metadata --format-version 1 --no-deps --locked | ConvertFrom-Json).target_directory
Copy-Item (Join-Path $targetDir "release\tubelite.exe") dist
$loader = Get-ChildItem "$env:CARGO_HOME\registry\src\*\webview2-com-sys-0.38.2\x64\WebView2Loader.dll" | Select-Object -First 1
if (!$loader) { throw "WebView2Loader.dll not found in Cargo registry" }
Copy-Item -LiteralPath $loader.FullName -Destination dist
foreach ($sample in Get-ChildItem plugins\*.off) {
    if (!(Test-Path "dist\plugins\$($sample.Name)") -and !(Test-Path "dist\plugins\$($sample.BaseName)")) {
        Copy-Item $sample.FullName dist\plugins
    }
}

foreach ($package in Get-ChildItem -LiteralPath plugins -Directory) {
    $target = Join-Path "dist\plugins" $package.Name
    if (Test-Path -LiteralPath "$target.off") { continue }
    New-Item -ItemType Directory -Force -Path $target | Out-Null
    foreach ($file in Get-ChildItem -LiteralPath $package.FullName -File) {
        $dest = Join-Path $target $file.Name
        if (Test-Path -LiteralPath "$dest.off") { continue }
        if (Test-Path -LiteralPath $dest) {
            if ((Get-FileHash -LiteralPath $dest).Hash -ne (Get-FileHash -LiteralPath $file.FullName).Hash) {
                Write-Warning "Local plugin preserved: $dest"
            }
            continue
        }
        Copy-Item -LiteralPath $file.FullName -Destination $dest
    }
}


