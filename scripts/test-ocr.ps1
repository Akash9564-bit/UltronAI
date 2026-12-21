$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
$bitmap=[System.Drawing.Bitmap]::new(760,150)
$graphics=[System.Drawing.Graphics]::FromImage($bitmap)
$graphics.Clear([System.Drawing.Color]::White)
$font=[System.Drawing.Font]::new('Segoe UI',36)
$graphics.DrawString('Ultron test window',$font,[System.Drawing.Brushes]::Black,30,20)
$stream=[IO.MemoryStream]::new()
$bitmap.Save($stream,[System.Drawing.Imaging.ImageFormat]::Jpeg)
[Convert]::ToBase64String($stream.ToArray()) | node -e "let s='';process.stdin.on('data',c=>s+=c).on('end',async()=>{const result=await require('./src/vision').localScreen('data:image/jpeg;base64,'+s.trim(),'find test window',new AbortController().signal); console.log(result);if(!result.point)process.exitCode=1})"
$stream.Dispose()
$bitmap.Dispose()
$graphics.Dispose()
$font.Dispose()
exit $LASTEXITCODE
