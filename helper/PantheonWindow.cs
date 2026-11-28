// Shows or hides the helper's own console window (R143: with the tray icon up, the window is put away and the tray's
// "Show helper window" brings it back). Compiled at run time by the helper (Add-Type). Touches no other window.
using System;
using System.Runtime.InteropServices;

namespace Pantheon
{
    public static class HelperWindow
    {
        [DllImport("kernel32.dll")] static extern IntPtr GetConsoleWindow();
        [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr window, int command);
        [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr window);
        [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr window);

        [DllImport("shell32.dll")] static extern int SetCurrentProcessExplicitAppUserModelID([MarshalAs(UnmanagedType.LPWStr)] string id);

        // Plan 25: Pantheon's own window gets its own taskbar button (not grouped under Windows PowerShell).
        public static bool SetAppId(string id) { return SetCurrentProcessExplicitAppUserModelID(id) == 0; }

        public static bool Has() { return GetConsoleWindow() != IntPtr.Zero; }
        public static bool Visible() { IntPtr w = GetConsoleWindow(); return w != IntPtr.Zero && IsWindowVisible(w); }

        // shown: true = show it (restored, in front), false = put it away.
        public static bool Set(bool shown)
        {
            IntPtr w = GetConsoleWindow();
            if (w == IntPtr.Zero) return false;
            ShowWindow(w, shown ? 9 : 0);
            if (shown) SetForegroundWindow(w);
            return true;
        }
    }
}
