$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /out:bridge.exe Bridge.cs
if ($LASTEXITCODE) { throw "Bridge compilation failed" }
.\node_modules\.bin\vsce.cmd package
if ($LASTEXITCODE) { throw "VSIX packaging failed" }
