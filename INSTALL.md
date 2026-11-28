# Installing Pantheon

Pantheon needs no installer and no administrator rights. It runs with Windows' own PowerShell and opens in a window of its own (drawn by Microsoft's WebView2, which comes with Microsoft Edge), or in your web browser where that is missing.

## Install
1. You get two files: **Pantheon-<version>.zip** and **Pantheon-<version>.zip.sha256.txt**.
2. Check the zip is exactly what was sent. Open PowerShell in the folder with the files and run:
   ```powershell
   Get-FileHash .\Pantheon-<version>.zip -Algorithm SHA256
   ```
   The long code it prints must match the code in the `.sha256.txt` file. If it doesn't, don't use the zip; ask for it again.
3. Right-click the zip, choose **Properties**, tick **Unblock** if it's there, then **OK**. (Windows marks downloaded files; unblocking stops it asking about every script.)
4. Right-click the zip, **Extract All…**, and pick a folder you'll keep, for example `Documents\Pantheon`.
5. In that folder, double-click **Start-Pantheon.cmd**. If Windows SmartScreen asks, choose **More info**, then **Run anyway**.
6. A small console window opens for a moment (that is the helper; it puts itself away) and Pantheon opens in its own window. The first start downloads the game data, which takes a few seconds.

To stop Pantheon, close its window. (If you switched on "Keep Pantheon running in the background" in Settings, or Pantheon is open in your browser, choose **Quit Pantheon** at its icon near the clock.) Pantheon only listens on your own PC (`127.0.0.1`); nothing on your network can reach it.

## Check your copy
**Settings → About Pantheon → Check Pantheon's files** compares every file with the package's manifest and lists anything missing or changed.

## Update
Close Pantheon, then replace the Pantheon folder with the new version's folder (repeat steps 1–4). Your settings, game data and account snapshots are kept: they live in `%APPDATA%\Pantheon` and `%LOCALAPPDATA%\Pantheon`, not in the Pantheon folder. (Automatic updates come later, once Pantheon is published.)

## Uninstall
Close Pantheon and delete the Pantheon folder. To remove your data too, delete `%APPDATA%\Pantheon` and `%LOCALAPPDATA%\Pantheon`.

## AlecaFrame
If you use AlecaFrame, Pantheon reads its inventory file automatically (read only). Without AlecaFrame, import an inventory JSON in **Muninn**. See `docs/security.md` for exactly what Pantheon reads and sends.

## Tested on
| System | Version | Hardware | What was tried |
|---|---|---|---|
| Windows 10 Home | 22H2 (19045) | Desktop PC | Development copy and an extracted release zip, stand-in tests only (not yet on a friend's PC) |
