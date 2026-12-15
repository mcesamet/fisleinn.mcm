use std::{process::Stdio, time::Duration};
use tauri::Manager;
use tokio::{io::AsyncWriteExt, process::Command};

#[tauri::command]
pub async fn private_chat<R: tauri::Runtime>(window: tauri::WebviewWindow<R>, request: String) -> Result<serde_json::Value, String> {
    if window.label() != "main" || request.len() > 256 * 1024 {
        return Err("Invalid request".into());
    }
    tokio::time::timeout(Duration::from_secs(35), run(window, request))
        .await.map_err(|_| "Request timed out".to_string())?
        .map_err(|_| "Private operation failed".to_string())
}

async fn run<R: tauri::Runtime>(window: tauri::WebviewWindow<R>, request: String) -> Result<serde_json::Value, Box<dyn std::error::Error + Send + Sync>> {
    let resources = window.path().resource_dir()?.join("fisleinn");
    let data = window.path().app_local_data_dir()?.join("sessions");
    tokio::fs::create_dir_all(&data).await?;
    let binary = if cfg!(windows) { "node.exe" } else { "node" };
    let mut cmd = Command::new(resources.join(binary));
    cmd.env_clear();
    #[cfg(windows)]
    {
        cmd.creation_flags(0x08000000);
        if let Some(root) = std::env::var_os("SystemRoot") {
            cmd.env("SystemRoot", root);
        }
    }
    let mut child = cmd.arg(resources.join("bridge.mjs")).current_dir(data)
        .stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::null())
        .kill_on_drop(true).spawn()?;
    child.stdin.take().ok_or("missing pipe")?.write_all(request.as_bytes()).await?;
    let output = child.wait_with_output().await?;
    if !output.status.success() { return Err("operation failed".into()); }
    Ok(serde_json::from_slice(&output.stdout)?)
}
