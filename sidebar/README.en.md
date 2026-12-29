# Codex Profile Dock 0.10.6 for Windows

[中文安装和使用说明](README.md)

Profile Dock is an unofficial sidebar plugin for Codex Desktop. It saves local ChatGPT sign-ins under aliases, switches between them, and shows remaining quota. It asks Codex to quit and reopen when switching accounts.

The panel follows the Codex interface language. It uses Simplified Chinese for any Chinese locale and English for every other locale.

## Install or upgrade

On Windows, you need the **official Codex desktop app** (now part of ChatGPT Desktop), **Codex CLI**, and **Node.js 22 or later**.

Tested with the **x64 Microsoft Store installation**. Installs from the official web installer, `winget`, or offline MSIX are expected to work if Windows registers the `OpenAI.Codex` package and its Start menu entry is available. Offline MSIX and Arm64 have yet to be tested end to end. The sidebar requires the desktop app as its host. [OpenAI Windows deployment guide](https://learn.chatgpt.com/docs/enterprise/windows-deployment)

1. Install the Codex desktop app and open it once. Install [Node.js](https://nodejs.org/en/download) 22 or later and confirm that `node --version` works in a new terminal.
2. If the terminal cannot find `codex`, run `npm install -g @openai/codex` to install the official CLI. Open a new terminal and check `codex --version`. The installer was tested with Codex CLI 0.155.1 and Node.js 24.
3. Extract the entire ZIP to a folder you plan to keep. Double-click `Install-Profile-Dock.cmd`. Use the same installer to upgrade a preview version.
4. Save your work, fully quit and reopen Codex, then open **Profile Dock** from the sidebar. Select **Test background** to check that the plugin can start its background task.

## Save and switch accounts

1. Sign in to your first account normally in Codex. In Profile Dock, enter an alias such as `Personal`, select **Save account**, and confirm. Codex will close and reopen.
2. Sign in to your second account normally and save it under a different alias, such as `Work`.
3. To switch, save your work and wait for running tasks to finish. Select **Switch** next to the target account and confirm. After Codex reopens, verify the active account.
4. Select **Refresh** to check quota and reset times. The ring shows the lowest remaining percentage across quota windows. Use the **⋯** menu to refresh one account, rename, move up/down, or delete its saved record.

Aliases can contain 1–32 ASCII letters, digits, hyphens, or underscores. Start with a letter or digit.

## Account management in 0.10.6

- The active account is labeled and its Switch button is disabled. After reopening, the panel checks the target sign-in and reports a mismatch.
- Deletion requires confirmation and removes the saved record, its migration copy, and quota cache. The active Codex sign-in and independent private backups stay intact.
- Ordering and the last successful quota result persist in the local panel state directory. Failed queries preserve earlier results; select **Retry failed** to retry them. Quotas show a reset countdown and last-checked time.
- Token-age hints cannot guarantee that an account or refresh token is still valid.

## Uninstall

Double-click `Uninstall-Profile-Dock.cmd`, then fully quit and reopen Codex. This removes the plugin and its marketplace source. Saved account records stay on your computer.

## Troubleshooting

- **Windows blocks the installer script.** Verify the ZIP’s source, then right-click the ZIP, open **Properties**, and select **Unblock** if available. Apply the change and extract to a new folder. On managed PCs, your administrator controls PowerShell execution policy. [Microsoft’s PowerShell execution policy guide](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_execution_policies)
- **The sidebar entry is missing.** Check that installation finished successfully, Codex fully quit before reopening, and both `node` and `codex` work in a new terminal. If Codex still cannot find Node.js after a new install, sign out of Windows and back in.
- **Saving cannot find `auth.json`.** Profile Dock supports ChatGPT sign-ins that Codex stores in a file. System credential stores and API key sign-ins are outside that scope.
- **A saved sign-in expired.** Sign in to that account normally in Codex, then save it again with its existing alias.
- **Codex did not reopen after switching.** Open Codex manually and check the active account.

## Account data

Saved sign-ins are encrypted by Windows DPAPI under `%LOCALAPPDATA%\CodexProfileDock` or the existing `LocalCodexSwitch` folder. Quota requests go to OpenAI through Codex App Server. The panel receives quota data only. Keep `auth.json`, `.dpapi` files, and account backups private.

[macOS guide](README.macOS.md) · [Security update / 安全更新](SECURITY.md)

Every account menu shows **Renew sign-in**. For an inactive account, switch to it first to enable renewal. After you confirm, Codex closes, renews and saves the sign-in, then reopens. If the refresh token has been revoked, sign in again and save the account under the same alias.

Opening the sidebar checks each account’s access-token expiry. The banner lists tokens expiring within 48 or 24 hours and tokens that have already expired.
