# Servidor local minimo para o Taco & Giz (o player do YouTube exige http://).
param([int]$Porta = 8642, [switch]$SemAbrir)
$raiz = Split-Path -Parent $MyInvocation.MyCommand.Path
$tipos = @{ '.html'='text/html; charset=utf-8'; '.js'='text/javascript; charset=utf-8'; '.css'='text/css; charset=utf-8'; '.png'='image/png'; '.svg'='image/svg+xml'; '.json'='application/json'; '.ico'='image/x-icon'; '.md'='text/plain; charset=utf-8' }
$http = New-Object System.Net.HttpListener
$http.Prefixes.Add("http://localhost:$Porta/")
try { $http.Start() } catch { Write-Host "Nao consegui abrir a porta $Porta. Talvez o jogo ja esteja aberto em outra janela."; Start-Process "http://localhost:$Porta/"; exit }
Write-Host "Taco & Giz rodando em http://localhost:$Porta/  (feche esta janela para desligar)"
if (-not $SemAbrir) { Start-Process "http://localhost:$Porta/" }
while ($http.IsListening) {
  $ctx = $http.GetContext()
  $caminho = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath.TrimStart('/'))
  if ($caminho -eq '') { $caminho = 'index.html' }
  $arquivo = [IO.Path]::GetFullPath((Join-Path $raiz $caminho))
  $res = $ctx.Response
  if ($arquivo.StartsWith($raiz) -and (Test-Path $arquivo -PathType Leaf)) {
    $ext = [IO.Path]::GetExtension($arquivo).ToLower()
    $res.ContentType = $(if ($tipos[$ext]) { $tipos[$ext] } else { 'application/octet-stream' })
    $res.Headers.Add('Referrer-Policy', 'strict-origin-when-cross-origin')
    $bytes = [IO.File]::ReadAllBytes($arquivo)
    $res.ContentLength64 = $bytes.Length
    $res.OutputStream.Write($bytes, 0, $bytes.Length)
  } else { $res.StatusCode = 404 }
  $res.Close()
}
