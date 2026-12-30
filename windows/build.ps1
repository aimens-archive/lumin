$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
$png = [IO.File]::ReadAllBytes((Resolve-Path ..\docs\touch.png))
$writer = [IO.BinaryWriter]::new([IO.File]::Create("$PWD\app.ico"))
try {
  $writer.Write([byte[]]@(0,0,1,0,1,0,180,180,0,0,1,0,32,0))
  $writer.Write([int]$png.Length)
  $writer.Write([int]22)
  $writer.Write($png)
} finally { $writer.Dispose() }
dotnet build Lumin.csproj -c Release -o out
if ($LASTEXITCODE) { throw "Compilation failed" }
foreach ($item in 'Lumin.exe','Studio\index.html','Studio\vendor\ade20k.bin','Studio\repair.js','Microsoft.Web.WebView2.Core.dll') {
  if (!(Test-Path "out\$item")) { throw "Missing $item" }
}
Copy-Item Readme.txt out
Compress-Archive -Path out -DestinationPath Lumin-Windows.zip -Force
