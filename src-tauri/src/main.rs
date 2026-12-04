// Prevents additional console window on Windows in release
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::thread;
use std::time::Duration;
use tauri::{Emitter, Manager, RunEvent};
use tauri_plugin_shell::process::CommandChild;
use tauri_plugin_shell::ShellExt;

struct SidecarState(Mutex<Option<CommandChild>>);

fn sanitize_filename(raw: &str, fallback: &str) -> String {
    let base = Path::new(raw.trim())
        .file_name()
        .and_then(|s| s.to_str())
        .unwrap_or("")
        .trim()
        .trim_matches('"');

    let cleaned: String = base
        .chars()
        .map(|c| match c {
            '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*' => '_',
            c if c.is_control() => '_',
            other => other,
        })
        .collect();

    let trimmed = cleaned.trim().trim_matches('.');
    if trimmed.is_empty() {
        fallback.to_string()
    } else {
        trimmed.to_string()
    }
}

fn extract_filename_from_header(header_value: &str) -> Option<String> {
    for part in header_value.split(';') {
        let trimmed = part.trim();
        let lower = trimmed.to_ascii_lowercase();
        if let Some(rest) = lower.strip_prefix("filename=") {
            let offset = trimmed.len() - rest.len();
            let raw_val = trimmed[offset..].trim().trim_matches('"').trim_matches('\'');
            if !raw_val.is_empty() {
                return Some(raw_val.to_string());
            }
        } else if let Some(rest) = lower.strip_prefix("filename*=") {
            let offset = trimmed.len() - rest.len();
            let raw_val = trimmed[offset..].trim();
            if let Some((_, encoded)) = raw_val.split_once("''") {
                let decoded = encoded.replace("%20", " ");
                if !decoded.is_empty() {
                    return Some(decoded);
                }
            }
        }
    }
    None
}

fn resolve_downloads_dir(app: &tauri::AppHandle) -> PathBuf {
    if let Ok(dir) = app.path().download_dir() {
        return dir;
    }
    if let Ok(dir) = app.path().document_dir() {
        return dir;
    }
    std::env::temp_dir()
}

fn resolve_unique_path(dir: &Path, filename: &str) -> PathBuf {
    let candidate = dir.join(filename);
    if !candidate.exists() {
        return candidate;
    }
    let path = Path::new(filename);
    let stem = path.file_stem().and_then(|s| s.to_str()).unwrap_or("export");
    let ext = path.extension().and_then(|s| s.to_str());

    for idx in 1..1000 {
        let numbered = match ext {
            Some(e) if !e.is_empty() => format!("{stem} ({idx}).{e}"),
            _ => format!("{stem} ({idx})"),
        };
        let next = dir.join(numbered);
        if !next.exists() {
            return next;
        }
    }
    candidate
}

fn write_and_optionally_open(
    app: &tauri::AppHandle,
    filename: &str,
    bytes: &[u8],
    open_after_save: bool,
) -> Result<String, String> {
    let downloads_dir = resolve_downloads_dir(app);
    fs::create_dir_all(&downloads_dir)
        .map_err(|e| format!("Failed to prepare Downloads directory: {e}"))?;

    let target_path = resolve_unique_path(&downloads_dir, filename);
    fs::write(&target_path, bytes)
        .map_err(|e| format!("Failed to write file to {}: {e}", target_path.display()))?;

    let path_str = target_path.to_string_lossy().to_string();
    if open_after_save {
        #[allow(deprecated)]
        if let Err(err) = app.shell().open(&path_str, None) {
            eprintln!("[!] Warning: Saved file to {path_str}, but failed to open it: {err}");
        }
    }
    Ok(path_str)
}

#[tauri::command]
async fn download_url_to_downloads(
    app: tauri::AppHandle,
    url: String,
    fallback_filename: String,
    open_after_save: bool,
) -> Result<String, String> {
    let lower_url = url.to_ascii_lowercase();
    if !(lower_url.starts_with("http://127.0.0.1:") || lower_url.starts_with("http://localhost:")) {
        return Err("Blocked download URL: only local backend URLs are permitted.".to_string());
    }

    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(30))
        .build()
        .map_err(|e| format!("Failed to initialize HTTP client: {e}"))?;

    let response = client
        .get(&url)
        .send()
        .await
        .map_err(|e| format!("Failed to fetch file from local backend: {e}"))?;

    let status = response.status();
    if !status.is_success() {
        let body = response.text().await.unwrap_or_default();
        return Err(format!("Backend returned HTTP {status}: {body}"));
    }

    let header_filename = response
        .headers()
        .get(reqwest::header::CONTENT_DISPOSITION)
        .and_then(|v| v.to_str().ok())
        .and_then(extract_filename_from_header);

    let safe_fallback = sanitize_filename(&fallback_filename, "NetPulse_Report.pdf");
    let final_filename = match header_filename {
        Some(name) => sanitize_filename(&name, &safe_fallback),
        None => safe_fallback,
    };

    let bytes = response
        .bytes()
        .await
        .map_err(|e| format!("Failed to read response bytes: {e}"))?;

    write_and_optionally_open(&app, &final_filename, &bytes, open_after_save)
}

#[tauri::command]
fn save_exported_file(
    app: tauri::AppHandle,
    filename: String,
    data: Vec<u8>,
    open_after_save: bool,
) -> Result<String, String> {
    let safe_filename = sanitize_filename(&filename, "NetPulse_Export.bin");
    write_and_optionally_open(&app, &safe_filename, &data, open_after_save)
}

fn wait_for_backend_health(app_handle: tauri::AppHandle) {
    let client = reqwest::blocking::Client::builder()
        .timeout(Duration::from_millis(500))
        .build()
        .unwrap();

    let health_url = "http://127.0.0.1:8000/api/v1/health";
    for _ in 0..80 {
        if let Ok(resp) = client.get(health_url).send() {
            if resp.status().is_success() {
                println!("[+] Python FastAPI sidecar is healthy and accepting traffic!");
                let _ = app_handle.emit("backend-ready", ());
                return;
            }
        }
        thread::sleep(Duration::from_millis(250));
    }
    eprintln!("[!] Warning: Python FastAPI sidecar health check timed out.");
}

fn main() {
    tauri::Builder::default()
        .manage(SidecarState(Mutex::new(None)))
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_process::init())
        .invoke_handler(tauri::generate_handler![
            download_url_to_downloads,
            save_exported_file,
        ])
        .setup(|app| {
            let handle = app.handle().clone();

            // Spawn the frozen FastAPI sidecar binary
            match handle.shell().sidecar("backend") {
                Ok(sidecar_command) => {
                    match sidecar_command.spawn() {
                        Ok((_rx, child)) => {
                            println!("[+] Launched backend sidecar with PID: {}", child.pid());
                            if let Ok(mut guard) = app.state::<SidecarState>().0.lock() {
                                *guard = Some(child);
                            }
                        }
                        Err(err) => {
                            eprintln!("[!] Warning: Failed to spawn backend sidecar process: {}", err);
                        }
                    }
                }
                Err(err) => {
                    eprintln!("[!] Warning: Failed to locate backend sidecar binary: {}", err);
                }
            }

            // Poll health endpoint in background thread and notify frontend when ready
            let health_handle = app.handle().clone();
            thread::spawn(move || {
                wait_for_backend_health(health_handle);
            });

            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("Error while running Tauri application")
        .run(|app_handle, event| {
            match event {
                RunEvent::ExitRequested { .. } => {
                    // Graceful sidecar termination
                    let client = reqwest::blocking::Client::new();
                    let _ = client
                        .post("http://127.0.0.1:8000/api/v1/system/shutdown")
                        .timeout(Duration::from_millis(500))
                        .send();
                }
                RunEvent::Exit => {
                    // Guarantee full sidecar process-tree cleanup (PyInstaller --onefile spawns a child process)
                    if let Ok(mut guard) = app_handle.state::<SidecarState>().0.lock() {
                        if let Some(child) = guard.take() {
                            let pid = child.pid();
                            let _ = child.kill();
                            #[cfg(target_os = "windows")]
                            {
                                use std::os::windows::process::CommandExt;
                                const CREATE_NO_WINDOW: u32 = 0x0800_0000;
                                let _ = std::process::Command::new("taskkill")
                                    .args(["/F", "/T", "/PID", &pid.to_string()])
                                    .creation_flags(CREATE_NO_WINDOW)
                                    .output();
                            }
                        }
                    }
                }
                _ => {}
            }
        });
}
