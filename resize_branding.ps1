Add-Type -AssemblyName System.Drawing

$sourcePath = 'C:\Users\tnjok\Downloads\ChatGPT Image Sep 6, 2026, 10_37_51 AM.png'
if (-not (Test-Path $sourcePath)) {
    Write-Error "Source image does not exist at $sourcePath"
    exit 1
}

$destAssets = 'c:\Users\tnjok\.gemini\antigravity-ide\scratch\aurora-audio-player\assets'
$destWwwAssets = 'c:\Users\tnjok\.gemini\antigravity-ide\scratch\aurora-audio-player\www\assets'

if (-not (Test-Path $destAssets)) { New-Item -ItemType Directory -Path $destAssets -Force }
if (-not (Test-Path $destWwwAssets)) { New-Item -ItemType Directory -Path $destWwwAssets -Force }

# Copy exact source image
Copy-Item -Path $sourcePath -Destination "$destAssets\tj_logo.png" -Force
Copy-Item -Path $sourcePath -Destination "$destWwwAssets\tj_logo.png" -Force

Write-Host "Copied exact logo source to $destAssets\tj_logo.png and $destWwwAssets\tj_logo.png"

# Helper function to high-quality resize
function Resize-Image {
    param (
        [string]$InputFile,
        [string]$OutputFile,
        [int]$Width,
        [int]$Height
    )
    $img = [System.Drawing.Image]::FromFile($InputFile)
    $bmp = New-Object System.Drawing.Bitmap($Width, $Height)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
    $g.DrawImage($img, 0, 0, $Width, $Height)
    
    $dir = [System.IO.Path]::GetDirectoryName($OutputFile)
    if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force }
    
    $bmp.Save($OutputFile, [System.Drawing.Imaging.ImageFormat]::Png)
    $g.Dispose()
    $bmp.Dispose()
    $img.Dispose()
    Write-Host "Created: $OutputFile ($Width x $Height)"
}

$resBase = 'c:\Users\tnjok\.gemini\antigravity-ide\scratch\aurora-audio-player\android\app\src\main\res'

# Define mipmap sizes
$sizes = @(
    @{ Folder = 'mipmap-mdpi'; Launcher = 48; Foreground = 108 },
    @{ Folder = 'mipmap-hdpi'; Launcher = 72; Foreground = 162 },
    @{ Folder = 'mipmap-xhdpi'; Launcher = 96; Foreground = 216 },
    @{ Folder = 'mipmap-xxhdpi'; Launcher = 144; Foreground = 324 },
    @{ Folder = 'mipmap-xxxhdpi'; Launcher = 192; Foreground = 432 }
)

foreach ($s in $sizes) {
    $folder = Join-Path $resBase $s.Folder
    Resize-Image -InputFile $sourcePath -OutputFile "$folder\ic_launcher.png" -Width $s.Launcher -Height $s.Launcher
    Resize-Image -InputFile $sourcePath -OutputFile "$folder\ic_launcher_round.png" -Width $s.Launcher -Height $s.Launcher
    Resize-Image -InputFile $sourcePath -OutputFile "$folder\ic_launcher_foreground.png" -Width $s.Foreground -Height $s.Foreground
}

# Update splash images as well preserving logo
$splashFolders = Get-ChildItem -Path $resBase -Directory -Filter 'drawable-*'
foreach ($sf in $splashFolders) {
    $splashFile = Join-Path $sf.FullName "splash.png"
    if (Test-Path $splashFile) {
        # Keep dimensions of existing splash file
        $exImg = [System.Drawing.Image]::FromFile($splashFile)
        $w = $exImg.Width
        $h = $exImg.Height
        $exImg.Dispose()
        Resize-Image -InputFile $sourcePath -OutputFile $splashFile -Width $w -Height $h
    }
}
