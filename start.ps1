param(
  [int]$Port = 8080,
  [switch]$NoOpen
)

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$SelectedPort = $Port
$Listener = $null

# すでに同じポートで QUIZ ARENA が起動中か確認
try {
  $Check = Invoke-WebRequest -Uri "http://localhost:$Port/" -UseBasicParsing -TimeoutSec 2 -ErrorAction Stop
  if ($Check.Content -match "QUIZ ARENA") {
    Write-Host "QUIZ ARENA はすでに http://localhost:$Port/ で起動中です。" -ForegroundColor Green
    if (-not $NoOpen) {
      Start-Process "http://localhost:$Port/"
    }
    exit 0
  }
} catch {}

# 空きポートを探して TcpListener で起動（トンネル経由の任意 Host ヘッダーに対応）
for ($i = 0; $i -lt 10; $i++) {
  $TryPort = $Port + $i
  try {
    $Candidate = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, $TryPort)
    $Candidate.Start()
    $Listener = $Candidate
    $SelectedPort = $TryPort
    break
  } catch {
    if ($Candidate) { try { $Candidate.Stop() } catch {} }
  }
}

if (-not $Listener) {
  Write-Host "ポート $Port 〜 $($Port + 9) で起動できませんでした。別のポートを指定してください（例: .\start.ps1 -Port 9000）。" -ForegroundColor Red
  exit 1
}

$Prefix = "http://localhost:$SelectedPort/"
Write-Host "==============================================" -ForegroundColor Cyan
Write-Host "  QUIZ ARENA ローカルサーバー起動中" -ForegroundColor Cyan
Write-Host "  URL: $Prefix" -ForegroundColor Green
Write-Host "  終了するには Ctrl + C を押してください" -ForegroundColor Yellow
Write-Host "==============================================" -ForegroundColor Cyan

if (-not $NoOpen) {
  Start-Process $Prefix
}

$MimeTypes = @{
  ".html" = "text/html; charset=utf-8"
  ".css"  = "text/css; charset=utf-8"
  ".js"   = "application/javascript; charset=utf-8"
  ".json" = "application/json; charset=utf-8"
  ".svg"  = "image/svg+xml"
  ".png"  = "image/png"
  ".ico"  = "image/x-icon"
}

function Send-HttpResponse {
  param(
    [System.IO.Stream]$Stream,
    [int]$StatusCode,
    [string]$StatusText,
    [string]$ContentType,
    [byte[]]$Body,
    [bool]$HeadOnly = $false
  )
  $Header = "HTTP/1.1 $StatusCode $StatusText`r`n" +
            "Content-Type: $ContentType`r`n" +
            "Content-Length: $($Body.Length)`r`n" +
            "Cache-Control: no-cache`r`n" +
            "Connection: close`r`n`r`n"
  $HeaderBytes = [System.Text.Encoding]::ASCII.GetBytes($Header)
  $Stream.Write($HeaderBytes, 0, $HeaderBytes.Length)
  if (-not $HeadOnly -and $Body.Length -gt 0) {
    $Stream.Write($Body, 0, $Body.Length)
  }
  $Stream.Flush()
}

try {
  while ($true) {
    $Client = $Listener.AcceptTcpClient()
    try {
      $Client.ReceiveTimeout = 5000
      $Stream = $Client.GetStream()
      $Reader = New-Object System.IO.StreamReader($Stream, [System.Text.Encoding]::ASCII, $false, 1024, $true)
      $RequestLine = $Reader.ReadLine()
      if ([string]::IsNullOrWhiteSpace($RequestLine)) { continue }

      # 残りのヘッダーを読み飛ばす
      while ($true) {
        $Line = $Reader.ReadLine()
        if ([string]::IsNullOrEmpty($Line)) { break }
      }

      $Parts = $RequestLine.Split(' ')
      if ($Parts.Length -lt 2) { continue }
      $Method = $Parts[0].ToUpper()
      $RawUrl = $Parts[1]
      $PathOnly = ($RawUrl.Split('?')[0])
      $RelPath = [System.Uri]::UnescapeDataString($PathOnly.TrimStart('/'))
      if ([string]::IsNullOrEmpty($RelPath)) { $RelPath = "index.html" }
      $RelPath = $RelPath.Replace('/', '\')
      $FullPath = [System.IO.Path]::GetFullPath((Join-Path $Root $RelPath))

      if (-not $FullPath.StartsWith($Root, [System.StringComparison]::OrdinalIgnoreCase)) {
        $Bytes = [System.Text.Encoding]::UTF8.GetBytes("403 Forbidden")
        Send-HttpResponse -Stream $Stream -StatusCode 403 -StatusText "Forbidden" -ContentType "text/plain; charset=utf-8" -Body $Bytes
        continue
      }

      if (Test-Path $FullPath -PathType Leaf) {
        $Ext = [System.IO.Path]::GetExtension($FullPath).ToLower()
        $ContentType = if ($MimeTypes.ContainsKey($Ext)) { $MimeTypes[$Ext] } else { "application/octet-stream" }
        $Bytes = [System.IO.File]::ReadAllBytes($FullPath)
        Send-HttpResponse -Stream $Stream -StatusCode 200 -StatusText "OK" -ContentType $ContentType -Body $Bytes -HeadOnly ($Method -eq "HEAD")
      } else {
        $Bytes = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found")
        Send-HttpResponse -Stream $Stream -StatusCode 404 -StatusText "Not Found" -ContentType "text/plain; charset=utf-8" -Body $Bytes
      }
    } catch {
      # クライアント切断などの一時エラーは無視
    } finally {
      try { $Client.Close() } catch {}
    }
  }
} finally {
  $Listener.Stop()
}
