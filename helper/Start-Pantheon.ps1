# Starts the Pantheon helper. Run by Start-Pantheon.cmd; see helper\Pantheon.Helper.psm1.
Import-Module (Join-Path $PSScriptRoot 'Pantheon.Helper.psm1') -Force
exit (Start-PantheonHelper)
