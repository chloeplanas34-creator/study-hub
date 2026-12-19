# Serveur local STUDY HUB : fichiers statiques + proxy IA (les clés restent ici, jamais dans le navigateur).
# Usage : powershell -ExecutionPolicy Bypass -File server\server.ps1 [-Port 8080]
param([int]$Port = 8080)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$envFile = Join-Path $root '.env'

function Read-Env {
  $h = @{}
  if (Test-Path $envFile) {
    Get-Content $envFile -Encoding UTF8 | ForEach-Object {
      if ($_ -match '^\s*([A-Za-z0-9_]+)\s*=\s*(.*?)\s*$' -and -not $_.TrimStart().StartsWith('#')) { $h[$Matches[1]] = $Matches[2].Trim('"').Trim("'") }
    }
  }
  return $h
}
$mime = @{ '.html'='text/html; charset=utf-8'; '.js'='text/javascript; charset=utf-8'; '.mjs'='text/javascript; charset=utf-8'; '.css'='text/css; charset=utf-8'; '.json'='application/json; charset=utf-8';
  '.svg'='image/svg+xml'; '.png'='image/png'; '.jpg'='image/jpeg'; '.glb'='model/gltf-binary'; '.gltf'='model/gltf+json'; '.wasm'='application/wasm'; '.ico'='image/x-icon'; '.txt'='text/plain; charset=utf-8'; '.md'='text/plain; charset=utf-8' }

function Send-Json($ctx, $obj, [int]$code = 200) {
  $bytes = [Text.Encoding]::UTF8.GetBytes(($obj | ConvertTo-Json -Depth 8 -Compress))
  $ctx.Response.StatusCode = $code; $ctx.Response.ContentType = 'application/json; charset=utf-8'
  $ctx.Response.ContentLength64 = $bytes.Length; $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
}
function Read-Body($ctx) { $r = New-Object IO.StreamReader($ctx.Request.InputStream, [Text.Encoding]::UTF8); $r.ReadToEnd() }

$listener = New-Object Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()
Write-Host "STUDY HUB : http://localhost:$Port/   (Ctrl+C pour arrêter)"
$cfg = Read-Env
Write-Host ("IA conversation : " + $(if ($cfg['ANTHROPIC_API_KEY']) { 'configurée' } else { 'non configurée' }) + " | Images IA : " + $(if ($cfg['IMAGE_API_KEY']) { 'configurées' } else { 'non configurées' }))

try {
  while ($listener.IsListening) {
    $ctx = $listener.GetContext()
    try {
      $path = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath)
      if ($path.StartsWith('/api/')) {
        $cfg = Read-Env   # relu à chaque appel : pas besoin de relancer après modification du .env
        $ctx.Response.Headers.Add('Cache-Control', 'no-store')
        switch ($path) {
          '/api/status' { Send-Json $ctx @{ chat = [bool]$cfg['ANTHROPIC_API_KEY']; image = [bool]$cfg['IMAGE_API_KEY']; version = 1 } }
          '/api/image' {
            if ($ctx.Request.HttpMethod -ne 'POST') { Send-Json $ctx @{ error = 'POST requis' } 405 }
            elseif (-not $cfg['IMAGE_API_KEY']) { Send-Json $ctx @{ error = "Génération d'images non configurée (IMAGE_API_KEY manquante dans .env)." } 503 }
            else {
              $req = (Read-Body $ctx) | ConvertFrom-Json
              $prompt = [string]$req.prompt; if ($prompt.Length -gt 1000) { $prompt = $prompt.Substring(0, 1000) }
              if (-not $prompt.Trim()) { Send-Json $ctx @{ error = 'Prompt vide' } 400 }
              else {
                $url = if ($cfg['IMAGE_API_URL']) { $cfg['IMAGE_API_URL'] } else { 'https://api.openai.com/v1/images/generations' }
                $model = if ($cfg['IMAGE_MODEL']) { $cfg['IMAGE_MODEL'] } else { 'gpt-image-1' }
                $body = @{ model = $model; prompt = $prompt; n = 1; size = '1024x1024' } | ConvertTo-Json -Compress
                try {
                  $res = Invoke-RestMethod -Uri $url -Method Post -Headers @{ Authorization = "Bearer $($cfg['IMAGE_API_KEY'])" } -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($body)) -TimeoutSec 120
                  $d = $res.data[0]
                  if ($d.b64_json) { Send-Json $ctx @{ b64 = $d.b64_json } } elseif ($d.url) { Send-Json $ctx @{ url = $d.url } } else { Send-Json $ctx @{ error = 'Réponse inattendue du service' } 502 }
                } catch { Send-Json $ctx @{ error = "Le service d'images a refusé la demande : " + $_.Exception.Message } 502 }
              }
            }
          }
          default { Send-Json $ctx @{ error = 'Route inconnue' } 404 }
        }
      } else {
        if ($path -eq '/') { $path = '/index.html' }
        $full = [IO.Path]::GetFullPath((Join-Path $root $path.TrimStart('/')))
        # sécurité : rien en dehors du projet, ni .env, ni dossier serveur
        $rel = $full.Substring([Math]::Min($root.Length, $full.Length)).TrimStart('\')
        if (-not $full.StartsWith($root) -or $rel -match '^(\.env|server|\.git)' -or -not (Test-Path $full -PathType Leaf)) {
          $ctx.Response.StatusCode = 404; $b = [Text.Encoding]::UTF8.GetBytes('404'); $ctx.Response.OutputStream.Write($b, 0, $b.Length)
        } else {
          $bytes = [IO.File]::ReadAllBytes($full); $ext = [IO.Path]::GetExtension($full).ToLower()
          $ctx.Response.ContentType = if ($mime[$ext]) { $mime[$ext] } else { 'application/octet-stream' }
          $ctx.Response.Headers.Add('Cache-Control', 'no-cache')
          $ctx.Response.ContentLength64 = $bytes.Length; $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
        }
      }
    } catch { try { $ctx.Response.StatusCode = 500 } catch {} }
    finally { try { $ctx.Response.OutputStream.Close() } catch {} }
  }
} finally { $listener.Stop() }
