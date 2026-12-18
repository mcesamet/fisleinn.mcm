use std::{process::Stdio, time::Duration};
use tauri::Manager;
use tokio::{io::AsyncWriteExt, process::Command};

#[tauri::command]
pub async fn private_chat<R: tauri::Runtime>(window: tauri::WebviewWindow<R>, host: tauri::State<'_, crate::identity::IdentityHost>, request: String) -> Result<serde_json::Value, String> {
    if window.label() != "main" || request.len() > 256 * 1024 {
        return Err("Invalid request".into());
    }
    let input: serde_json::Value = serde_json::from_str(&request).map_err(|_| "Invalid request")?;
    if let Some(viewer) = input.get("viewer") {
        if viewer.as_str() != Some(host.viewer().await?.as_str()) {
            return Err("Identity changed".into());
        }
    }
    let mut output = tokio::time::timeout(Duration::from_secs(35), run(window, request))
        .await.map_err(|_| "Request timed out".to_string())?
        .map_err(|_| "Private operation failed".to_string())?;
    if input["action"] == "card" {
        let fingerprint = output["fingerprint"].as_str().ok_or("Missing fingerprint")?;
        let (viewer, signature, bound) = host.bind_signal_card(fingerprint.to_owned()).await?;
        output["card"] = serde_json::Value::String(serde_json::json!({
            "card": output["card"], "viewer": viewer, "signature": signature
        }).to_string());
        output["viewer"] = viewer.into();
        output["fingerprint"] = bound.into();
    }
    Ok(output)
}

async fn run<R: tauri::Runtime>(window: tauri::WebviewWindow<R>, request: String) -> Result<serde_json::Value, Box<dyn std::error::Error + Send + Sync>> {
    let resources = window.path().resource_dir()?.join("fisleinn");
    let data = window.path().app_local_data_dir()?.join("sessions");
    tokio::fs::create_dir_all(&data).await?;
    let binary = if cfg!(windows) { "node.exe" } else { "node" };
    let mut cmd = Command::new(resources.join(binary));
    cmd.env_clear();
    // Only the local launcher can select the packet host. Never accept a URL
    // from a community event or the webview along with a bearer credential.
    if let Some(origin) = std::env::var_os("FISLEINN_PACKET_ORIGIN") {
        cmd.env("FISLEINN_PACKET_ORIGIN", origin);
    }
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
