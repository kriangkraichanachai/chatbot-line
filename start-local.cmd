@echo off
setlocal
cd /d "%~dp0"
set "OLLAMA_HOST=127.0.0.1:11434"
py -3 -V >nul 2>&1
if not errorlevel 1 (
    py -3 chatline.py
    goto done
)
python -V >nul 2>&1
if not errorlevel 1 (
    python chatline.py
    goto done
)
echo Local chat. Type /bye to exit.
powershell.exe -NoProfile -Command "$ErrorActionPreference='Stop'; $prompt=((Get-Content chatline.py -Encoding UTF8 | Where-Object {$_ -match 'system'}) -split [char]34)[7]; while ($true) { $q=Read-Host 'You'; if ($null -eq $q -or $q -eq '/bye') {break}; if (!$q.Trim()) {continue}; $body=@{model='qwen3:1.7b';think=$false;stream=$false;messages=@(@{role='system';content=$prompt},@{role='user';content=$q})} | ConvertTo-Json -Depth 5; try { (Invoke-RestMethod http://127.0.0.1:11434/api/chat -Method Post -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($body)) -TimeoutSec 180).message.content } catch { Write-Host $_.Exception.Message; exit 1 } }"
:done
if errorlevel 1 pause