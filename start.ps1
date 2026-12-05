$root = $PSScriptRoot

Write-Host "Demarrage du backend  (port 3001)..."
$b = Start-Process cmd -ArgumentList "/k", "cd /d `"$root`" && npm run start:server" -WindowStyle Minimized -PassThru

Write-Host "Demarrage du frontend (port 5173)..."
$f = Start-Process cmd -ArgumentList "/k", "cd /d `"$root`" && npm run start:client" -WindowStyle Minimized -PassThru

# Sauvegarde des PIDs pour que stop.ps1 puisse killer l'arbre complet
"$($b.Id)`n$($f.Id)" | Set-Content "$root\.pids"

Write-Host "Attente de demarrage des serveurs..."
Start-Sleep -Seconds 7

Write-Host "Ouverture du navigateur..."
Start-Process "http://localhost:5173"

Write-Host ""
Write-Host "[OK] Audio Merger lance !"
Write-Host "Pour arreter : double-cliquer sur STOP.bat"
