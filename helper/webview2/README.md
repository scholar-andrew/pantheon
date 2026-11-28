# Microsoft WebView2 files (for Pantheon's own window, plan 25)

These files are Microsoft's, unchanged, from the NuGet package **Microsoft.Web.WebView2 1.0.4370.26**
(`https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.4370.26`), added 2026-11-27 on the owner's word.

| File | From (inside the package) | SHA-256 |
|---|---|---|
| `Microsoft.Web.WebView2.Core.dll` | `lib/net462/` | `43319abb99f77a74cc7e05c987e8e3dc9029bfd95bb2bbb9eef61c4976998313` |
| `WebView2Loader.dll` (64-bit) | `runtimes/win-x64/native/` | `37996d81f0f3a13e93549f74f722fce25d70b00e93e4a470c34b75d7231bfd1d` |
| `LICENSE.txt`, `NOTICE.txt` | package root | Microsoft's licence (redistribution allowed with the notice kept) |

- Both DLLs carry a valid Microsoft Corporation signature (checked with `Get-AuthenticodeSignature`).
- They need the WebView2 runtime on the PC (it comes with Edge) and .NET Framework 4.6.2 or later.
- Only the 64-bit loader is kept. A 32-bit or ARM PC would need the matching loader from the same package.
- `helper/Pantheon.Window.psm1` loads them for Pantheon's own window (plan 25, `docs/planning/25-own-window.md`). The release
  ships exactly these four files from this folder (`tools/Pantheon.Release.psm1`, `$script:ShipExact`).
- To update: take the same two files from a newer release of the same package, check the signatures, and replace
  the version and hashes here.
