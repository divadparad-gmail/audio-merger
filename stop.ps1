$root = $PSScriptRoot
$pidsFile = "$root\.pids"

if (-not (Test-Path $pidsFile)) {
    Write-Host "[!] Aucun serveur actif trouve (.pids introuvable)."
    Start-Sleep -Seconds 2
    exit
}

$savedPids = Get-Content $pidsFile

foreach ($procId in $savedPids) {
    Write-Host "Arret du processus $procId et tous ses enfants..."
    # /f = force  /t = kill l'arbre entier (cmd > npm > nodemon > ts-node > node)
    taskkill /f /t /pid $procId 2>$null
}

Remove-Item $pidsFile -Force
Write-Host ""
Write-Host "[OK] Serveurs arretes."
Start-Sleep -Seconds 2
