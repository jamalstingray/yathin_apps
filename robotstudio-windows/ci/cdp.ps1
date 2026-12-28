# Tiny Chrome DevTools Protocol client for the CI test: runs JavaScript in the Robot Studio window.
#   pwsh cdp.ps1 -Port 9333 -Js "1+1" [-Gesture] [-NoAwait]
param([int]$Port = 9333, [string]$Js, [string]$JsFile, [switch]$Gesture, [switch]$NoAwait, [int]$WaitSec = 60)
$ErrorActionPreference = 'Stop'
if ($JsFile) { $Js = Get-Content -Raw $JsFile }
$t = $null
for ($i = 0; $i -lt $WaitSec; $i++) {
  try { $t = (Invoke-RestMethod "http://127.0.0.1:$Port/json" -TimeoutSec 3) | Where-Object { $_.type -eq 'page' -and $_.url -match 'robot/studio' } | Select-Object -First 1 } catch { }
  if ($t) { break }; Start-Sleep 1
}
if (-not $t) { throw "no Robot Studio page on port $Port" }
$ws = New-Object System.Net.WebSockets.ClientWebSocket
$ct = [Threading.CancellationToken]::None
$ws.ConnectAsync([Uri]$t.webSocketDebuggerUrl, $ct).Wait()
$msg = @{ id = 1; method = 'Runtime.evaluate'; params = @{ expression = $Js; awaitPromise = (-not $NoAwait.IsPresent); returnByValue = $true; userGesture = $Gesture.IsPresent } } | ConvertTo-Json -Depth 6 -Compress
$b = [Text.Encoding]::UTF8.GetBytes($msg)
$ws.SendAsync([ArraySegment[byte]]$b, 'Text', $true, $ct).Wait()
$buf = New-Object byte[] 1048576; $sb = New-Object Text.StringBuilder
while ($true) {
  $r = $ws.ReceiveAsync([ArraySegment[byte]]$buf, $ct); if (-not $r.Wait(30000)) { throw "no answer" }
  [void]$sb.Append([Text.Encoding]::UTF8.GetString($buf, 0, $r.Result.Count))
  if ($r.Result.EndOfMessage) { $o = $sb.ToString() | ConvertFrom-Json; if ($o.id -eq 1) { break }; [void]$sb.Clear() }
}
try { $ws.CloseAsync('NormalClosure', '', $ct).Wait(3000) | Out-Null } catch { }
if ($o.result.exceptionDetails) { "EXCEPTION: " + ($o.result.exceptionDetails | ConvertTo-Json -Depth 5 -Compress) }
else { [string]$o.result.result.value }
