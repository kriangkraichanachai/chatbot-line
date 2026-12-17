param([string]$Prompt)
$ErrorActionPreference = 'Stop'
$source = Get-Content "$PSScriptRoot/../chatline.py" -Raw -Encoding UTF8
if ($source -notmatch 'MODEL = "([^"]+)"') { throw 'Missing MODEL' }
$model = $Matches[1]
if (!$Prompt) {
    if ($source -notmatch '"role": "system", "content": "([^"]+)"') { throw 'Missing system prompt' }
    $Prompt = $Matches[1]
}
$cases = Get-Content "$PSScriptRoot/cases.md" -Encoding UTF8 | Where-Object { $_ -match '^\| \d+ \|' }
if ($cases.Count -ne 10) { throw 'Expected 10 cases' }
foreach ($row in $cases) {
    $id, $question = ($row -split '\|')[1,2]
    $body = @{
        model = $model
        think = $false
        stream = $false
        messages = @(@{role='system'; content=$Prompt}, @{role='user'; content=$question.Trim()})
    } | ConvertTo-Json -Depth 5
    $timer = [Diagnostics.Stopwatch]::StartNew()
    try {
        $reply = Invoke-RestMethod http://127.0.0.1:11434/api/chat -Method Post -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($body)) -TimeoutSec 180
        $answer = $reply.message.content.Trim()
    } catch {
        $answer = "ERROR: $($_.Exception.Message)"
    }
    [pscustomobject]@{Case=[int]$id; Milliseconds=$timer.ElapsedMilliseconds; Answer=$answer}
}
