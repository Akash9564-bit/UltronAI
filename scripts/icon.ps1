Add-Type -AssemblyName System.Drawing
$image = [System.Drawing.Bitmap]::new(256,256)
$draw = [System.Drawing.Graphics]::FromImage($image)
$draw.SmoothingMode = 'AntiAlias'
$draw.FillEllipse([System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(9,20,33)),1,1,254,254)
$shape = [System.Drawing.Point[]]@('47,60','87,80','87,157','128,181','169,157','169,80','209,60','209,177','128,224','47,177')
$draw.FillPolygon([System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(80,228,252)),$shape)
$draw.FillPolygon([System.Drawing.Brushes]::White,[System.Drawing.Point[]]@('108,37','128,51','148,37','148,138','128,151','108,138'))
$image.Save((Join-Path $PSScriptRoot '../ui/icon.png'),[System.Drawing.Imaging.ImageFormat]::Png)
$draw.Dispose()
$image.Dispose()
