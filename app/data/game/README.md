# Game data tables (snapshot)

`vendor-prices.json` lists what every vendor and syndicate sells and what the game asks for it, by store item (written
as `/Lotus/Types/...`, the way `app/js/engine/purchases.js` writes ids). Each offer has `at` (the vendor's list or the
syndicate), and its price: `credits`, `platinum`, `items` (game id and count), `standing` (`tag`, `cost`), or `random`
(the vendor picks `pick` of `from` every `hours`: Loid's commissions); `limit`, `hours`, `weekly` and `rank` when the
game sets them. An amount the vendor rolls is `{ min, max }`. Purchases from the game's log are priced from it first;
the wiki's shop table (`app/data/wiki/shops.json`) stands in for what it does not have.

- Source: warframe-public-export-plus (https://github.com/calamity-inc/warframe-public-export-plus), which reads the
  game's own files. MIT licence; its notice is `LICENSE-public-export-plus.txt` here. `source.commit` in the file
  says which version was read.
- Pantheon never fetches this while it runs. A developer refreshes it after a game update with
  `powershell.exe -NoProfile -ExecutionPolicy Bypass -File tools\Build-VendorPrices.ps1` and commits it.
