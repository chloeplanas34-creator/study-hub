# Pilote Edge headless via le protocole DevTools (temps réel : IndexedDB, Workers, clics, captures).
# Usage : powershell -File tools\cdp.ps1 -Url http://localhost:8080/#/ -Script tools\steps\x.js [-Shot out.png] [-W 1280 -H 800] [-Profile nom] [-Fresh]
#   Le script JS est le corps d'une fonction async exécutée dans la page ; sa valeur de retour est affichée.
#   Pratique : window.sleep(ms), window.click(sel|texte), window.waitFor(fn, ms)
param([string]$Url, [string]$Script = '', [string]$Shot = '', [int]$W = 1280, [int]$H = 800, [string]$Profile = 'default', [switch]$Fresh, [int]$TimeoutSec = 90, [int]$Port = 9333, [switch]$Mobile, [string]$Dark = '')
$ErrorActionPreference = 'Stop'
$edge = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
$prof = Join-Path $env:TEMP "sh-edge-$Profile"
if ($Fresh -and (Test-Path $prof)) { Remove-Item $prof -Recurse -Force -ErrorAction SilentlyContinue }
$proc = Start-Process $edge -ArgumentList @('--headless=new', '--disable-gpu', '--no-first-run', "--remote-debugging-port=$Port", "--user-data-dir=$prof", '--remote-allow-origins=*', 'about:blank') -PassThru -WindowStyle Hidden
try {
  $ws = $null; $targets = $null
  for ($i = 0; $i -lt 40; $i++) { try { $targets = Invoke-RestMethod "http://127.0.0.1:$Port/json" -TimeoutSec 2; if ($targets) { break } } catch { Start-Sleep -Milliseconds 300 } }
  $page = $targets | Where-Object { $_.type -eq 'page' } | Select-Object -First 1
  $ws = New-Object Net.WebSockets.ClientWebSocket
  $ws.ConnectAsync([Uri]$page.webSocketDebuggerUrl, [Threading.CancellationToken]::None).Wait()
  $script:id = 0
  function Send-Cdp($method, $params = @{}) {
    $script:id++; $msg = @{ id = $script:id; method = $method; params = $params } | ConvertTo-Json -Depth 20 -Compress
    $bytes = [Text.Encoding]::UTF8.GetBytes($msg)
    $ws.SendAsync([ArraySegment[byte]]$bytes, 'Text', $true, [Threading.CancellationToken]::None).Wait()
    $myid = $script:id; $deadline = (Get-Date).AddSeconds($TimeoutSec)
    while ((Get-Date) -lt $deadline) {
      $buf = New-Object byte[] 65536; $sb = New-Object Text.StringBuilder
      do { $seg = [ArraySegment[byte]]$buf; $r = $ws.ReceiveAsync($seg, [Threading.CancellationToken]::None); $r.Wait(($deadline - (Get-Date)).TotalMilliseconds) | Out-Null
           if (-not $r.IsCompleted) { throw 'Délai dépassé (CDP)' }
           [void]$sb.Append([Text.Encoding]::UTF8.GetString($buf, 0, $r.Result.Count)) } until ($r.Result.EndOfMessage)
      $o = $sb.ToString() | ConvertFrom-Json
      if ($o.id -eq $myid) { if ($o.error) { throw ("CDP " + $o.error.message) } return $o.result }
    }
    throw 'Délai dépassé'
  }
  Send-Cdp 'Page.enable' | Out-Null
  $dpr = 1; if ($Mobile) { $dpr = 2 }
  Send-Cdp 'Emulation.setDeviceMetricsOverride' @{ width = $W; height = $H; deviceScaleFactor = $dpr; mobile = [bool]$Mobile } | Out-Null
  if ($Dark) { Send-Cdp 'Emulation.setEmulatedMedia' @{ features = @(@{ name = 'prefers-color-scheme'; value = $Dark }) } | Out-Null }
  Send-Cdp 'Page.navigate' @{ url = $Url } | Out-Null
  Start-Sleep -Milliseconds 1500
  $helpers = @'
window.sleep = ms => new Promise(r => setTimeout(r, ms));
window.waitFor = async (fn, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { try { const v = await fn(); if (v) return v; } catch (e) {} await sleep(100); } throw new Error('waitFor timeout: ' + fn); };
window.$q = s => document.querySelector(s);
window.click = async t => { const el = typeof t === 'string' && !/^[#.\[]|^[a-z]+[.\[#]|^[a-z]+$/.test(t) ? [...document.querySelectorAll('button,a,[role=button],.opt,.pill,.type-btn,label')].find(e => e.textContent.trim().includes(t) && e.offsetParent !== null) : document.querySelector(t); if (!el) throw new Error('click: introuvable ' + t); el.click(); await sleep(250); };
window.setVal = (sel, v) => { const el = document.querySelector(sel); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
'@
  if ($Script) {
    $code = Get-Content $Script -Raw -Encoding UTF8
    $expr = "(async () => { $helpers`n try { return String(await (async () => { $code })()); } catch (e) { return 'ERREUR: ' + (e && e.stack || e); } })()"
    $res = Send-Cdp 'Runtime.evaluate' @{ expression = $expr; awaitPromise = $true; returnByValue = $true; timeout = ($TimeoutSec * 1000) }
    if ($res.exceptionDetails) { Write-Output ("EXCEPTION: " + ($res.exceptionDetails | ConvertTo-Json -Depth 5 -Compress)) } else { [Console]::OutputEncoding = [Text.Encoding]::UTF8; Write-Output $res.result.value }
  }
  if ($Shot) {
    $s = Send-Cdp 'Page.captureScreenshot' @{ format = 'png'; captureBeyondViewport = $false }
    [IO.File]::WriteAllBytes($Shot, [Convert]::FromBase64String($s.data)); Write-Output "capture: $Shot"
  }
} finally {
  try { $ws.Dispose() } catch {}
  Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" | Where-Object { $_.CommandLine -match [regex]::Escape("sh-edge-$Profile") } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
}
