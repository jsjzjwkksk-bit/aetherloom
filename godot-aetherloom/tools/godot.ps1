param(
  [ValidateSet('check', 'import', 'run', 'editor', 'version', 'script-check')]
  [string]$Action = 'check',
  [string]$ScriptPath = ''
)

$GodotExe = 'E:\New folder (2)\Godot_v4.7.2-stable_win64.exe'
$ProjectDir = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$LogDir = Join-Path $ProjectDir 'logs'
New-Item -ItemType Directory -Force -Path $LogDir | Out-Null
$LogFile = Join-Path $LogDir "godot_$Action.log"
if (Test-Path $LogFile) { Remove-Item $LogFile -Force }

if (-not (Test-Path $GodotExe)) {
  Write-Error "Godot executable not found at: $GodotExe"
  exit 1
}

$qProj = "`"$ProjectDir`""
$qLog = "`"$LogFile`""

switch ($Action) {
  'version' {
    $p = Start-Process -FilePath $GodotExe -ArgumentList "--headless --version --log-file $qLog" -Wait -PassThru -WindowStyle Hidden
    if (Test-Path $LogFile) { Get-Content $LogFile }
    exit $p.ExitCode
  }
  'import' {
    $p = Start-Process -FilePath $GodotExe -ArgumentList "--headless --editor --quit --path $qProj --log-file $qLog" -Wait -PassThru -WindowStyle Hidden
    if (Test-Path $LogFile) { Get-Content $LogFile }
    exit $p.ExitCode
  }
  'check' {
    $p = Start-Process -FilePath $GodotExe -ArgumentList "--headless --path $qProj --quit-after 10 --log-file $qLog" -Wait -PassThru -WindowStyle Hidden
    if (Test-Path $LogFile) { Get-Content $LogFile }
    exit $p.ExitCode
  }
  'script-check' {
    if (-not $ScriptPath) { Write-Error 'Pass -ScriptPath res://scripts/...'; exit 1 }
    $p = Start-Process -FilePath $GodotExe -ArgumentList "--headless --path $qProj --check-only --script `"$ScriptPath`" --log-file $qLog" -Wait -PassThru -WindowStyle Hidden
    if (Test-Path $LogFile) { Get-Content $LogFile }
    exit $p.ExitCode
  }
  'run' {
    Start-Process -FilePath $GodotExe -ArgumentList "--path $qProj"
    Write-Output "Launched Godot runtime for $ProjectDir"
  }
  'editor' {
    Start-Process -FilePath $GodotExe -ArgumentList "--editor --path $qProj"
    Write-Output "Launched Godot Editor for $ProjectDir"
  }
}
