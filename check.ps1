param([Parameter(Mandatory)][ValidateSet('cursorTest','integration')][string]$Suite)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$profileDir = Join-Path $PSScriptRoot 'sandbox-tests'
New-Item -ItemType Directory -Force "$profileDir\User" | Out-Null
'{"workbench.colorTheme":"Light Modern"}' | Set-Content "$profileDir\User\settings.json" -Encoding Ascii
code --new-window --disable-extensions --disable-workspace-trust --user-data-dir="$profileDir" --extensions-dir="$PWD\sandbox-ext" --extensionDevelopmentPath="$PWD" --extensionTestsPath="$PWD\$Suite.js" --skip-welcome --skip-release-notes
