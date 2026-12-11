// Pantheon: what the wake task starts (plan 32; s59). Windows Script Host runs this (wscript.exe //B, JScript), and
// it runs Wake-Pantheon.ps1 beside it with no window at all. Started by Task Scheduler as powershell.exe, even with
// -WindowStyle Hidden, PowerShell's console window shows for a moment before it hides, every 30 minutes through an
// update's window (the owner saw it flash, 2026-12-09). Argument: Pantheon's data folder.
var shell = new ActiveXObject('WScript.Shell');
var files = new ActiveXObject('Scripting.FileSystemObject');
var here = files.GetParentFolderName(WScript.ScriptFullName);
var dataRoot = WScript.Arguments.length > 0 ? WScript.Arguments(0) : '';
// 0: no window; false: do not wait for it
shell.Run('powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "' + here + '\\Wake-Pantheon.ps1" -DataRoot "' + dataRoot + '"', 0, false);
