[CmdletBinding(SupportsShouldProcess)]
param(
    [Parameter(Mandatory)][string] $Source,
    [switch] $Publish,
    [switch] $Run
)
$ErrorActionPreference = 'Stop'
$sourcePath = (Resolve-Path -LiteralPath $Source).Path
if (-not (Test-Path -LiteralPath (Join-Path $sourcePath 'data\footprints.sqlite') -PathType Leaf)) {
    throw 'Select the Cyber Footprints project directory.'
}
$taskName = 'Jiayi Cyber Footprints Sync'
$account = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
$node = (Get-Command node.exe -CommandType Application).Source
$watch = Join-Path $PSScriptRoot 'watch-footprints.cjs'
$preview = Join-Path $PSScriptRoot 'preview-footprints.cjs'
if ($Run) {
    $localTools = Join-Path (Split-Path (Split-Path $PSScriptRoot)) '.site-tools'
    New-Item -ItemType Directory -Path $localTools -Force | Out-Null
    $log = Join-Path $localTools 'footprints-sync.log'
    $watchArguments = @($watch, $sourcePath, '--preview', $preview)
    if ($Publish) { $watchArguments += '--publish' }
    & $node @watchArguments >> $log 2>&1
    exit $LASTEXITCODE
}
$arguments = '-NoLogo -NoProfile -NonInteractive -WindowStyle Hidden -File "{0}" -Run -Source "{1}"' -f $PSCommandPath, $sourcePath
if ($Publish) { $arguments += ' -Publish' }
$mode = if ($Publish) { 'local preview and GitHub publishing' } else { 'local preview only' }
if ($PSCmdlet.ShouldProcess($account, "Enable $mode at sign-in")) {
    $shell = (Get-Process -Id $PID).Path
    $action = New-ScheduledTaskAction -Execute $shell -Argument $arguments -WorkingDirectory (Split-Path $PSScriptRoot)
    $trigger = New-ScheduledTaskTrigger -AtLogOn -User $account
    $principal = New-ScheduledTaskPrincipal -UserId $account -LogonType Interactive -RunLevel Limited
    $settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit ([TimeSpan]::Zero) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -RestartCount 5 -RestartInterval (New-TimeSpan -Minutes 1)
    if (Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue) {
        Stop-ScheduledTask -TaskName $taskName
    }
    Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Principal $principal -Settings $settings -Force | Out-Null
    Start-ScheduledTask -TaskName $taskName
    Write-Output "Enabled $mode."
}
