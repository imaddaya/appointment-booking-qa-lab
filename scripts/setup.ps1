$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
if (-not (Test-Path -LiteralPath '.env')) {
    $slotdeskBytes = New-Object byte[] 12
    $slotdeskRandom = [Security.Cryptography.RandomNumberGenerator]::Create()
    $slotdeskRandom.GetBytes($slotdeskBytes)
    $slotdeskRandom.Dispose()
    $slotdeskPassword = 'SlotDesk-' + [BitConverter]::ToString($slotdeskBytes).Replace('-', '')
    Set-Content -LiteralPath '.env' -Encoding ascii -Value ('DEMO_PASSWORD=' + $slotdeskPassword)
}
Write-Output 'Local .env ready. Read DEMO_PASSWORD there to sign in; do not commit it.'
