//! Desktop notifications (macOS / Linux / Windows), matching Python `watch.py`.

use std::io;
use std::process::Command;

fn json_str(value: &str) -> String {
    serde_json::to_string(value).expect("json string")
}

pub fn notify(title: &str, body: &str) -> io::Result<()> {
    if cfg!(target_os = "macos") {
        let script = format!(
            "display notification {} with title {} sound name \"Glass\"",
            json_str(body),
            json_str(title)
        );
        Command::new("osascript").args(["-e", &script]).status()?;
        return Ok(());
    }

    if cfg!(target_os = "linux") {
        let status = Command::new("notify-send")
            .args(["--app-name=kino-seat-watch", title, body])
            .status()?;
        if status.success() {
            return Ok(());
        }
        return Err(io::Error::other("notify-send failed (install libnotify)"));
    }

    if cfg!(target_os = "windows") {
        let ps = format!(
            r#"
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
$n = New-Object System.Windows.Forms.NotifyIcon
$n.Icon = [System.Drawing.SystemIcons]::Information
$n.Visible = $true
$n.ShowBalloonTip(
  8000,
  {},
  {},
  [System.Windows.Forms.ToolTipIcon]::Info
)
Start-Sleep -Seconds 9
$n.Dispose()
"#,
            json_str(title),
            json_str(body)
        );
        Command::new("powershell")
            .args(["-NoProfile", "-NonInteractive", "-Command", &ps])
            .status()?;
        return Ok(());
    }

    Err(io::Error::other("notifications not supported on this OS"))
}
