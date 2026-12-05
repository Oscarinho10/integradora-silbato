Add-Type -AssemblyName System.Drawing

function New-SilbatoIcon([int]$size, [string]$path) {
  $bmp = New-Object System.Drawing.Bitmap($size, $size)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias

  $bg = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 11, 61, 46))
  $g.FillRectangle($bg, 0, 0, $size, $size)

  $lime = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 201, 242, 88), [float]($size * 0.075))
  $lime.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $lime.EndCap = [System.Drawing.Drawing2D.LineCap]::Round

  $cx = $size * 0.42
  $cy = $size * 0.53
  $r = $size * 0.17
  $g.DrawEllipse($lime, [float]($cx - $r), [float]($cy - $r), [float]($r * 2), [float]($r * 2))

  $g.DrawLine($lime, [float]($cx + $r * 0.72), [float]($cy - $r * 0.72), [float]($size * 0.79), [float]($size * 0.24))
  $g.DrawLine($lime, [float]($cx + $r), [float]$cy, [float]($size * 0.8), [float]$cy)
  $g.DrawLine($lime, [float]($cx + $r * 0.72), [float]($cy + $r * 0.72), [float]($size * 0.74), [float]($size * 0.75))

  $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose()
  $bmp.Dispose()
  $bg.Dispose()
  $lime.Dispose()
}

New-SilbatoIcon 192 "public/pwa-192x192.png"
New-SilbatoIcon 512 "public/pwa-512x512.png"
New-SilbatoIcon 180 "public/apple-touch-icon.png"
Write-Output "icons generated"
