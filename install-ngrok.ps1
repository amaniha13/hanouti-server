# Script to download and setup ngrok for Windows

# Create ngrok directory
$ngrokDir = "$env:USERPROFILE\ngrok"
if (-not (Test-Path $ngrokDir)) {
    New-Item -ItemType Directory -Path $ngrokDir -Force
}

# Download ngrok
Write-Host "Downloading ngrok..." -ForegroundColor Green
$downloadUrl = "https://bin.equinox.io/c/bNyj1mQVY4c/ngrok-v3-stable-windows-amd64.zip"
$zipFile = "$ngrokDir\ngrok.zip"

try {
    Invoke-WebRequest -Uri $downloadUrl -OutFile $zipFile -UseBasicParsing
    Write-Host "Download completed!" -ForegroundColor Green
    
    # Extract ngrok
    Write-Host "Extracting ngrok..." -ForegroundColor Green
    Expand-Archive -Path $zipFile -DestinationPath $ngrokDir -Force
    Remove-Item $zipFile
    
    Write-Host "ngrok installed successfully at: $ngrokDir" -ForegroundColor Green
    Write-Host ""
    Write-Host "To use ngrok, run:" -ForegroundColor Yellow
    Write-Host "  cd $ngrokDir" -ForegroundColor Cyan
    Write-Host "  .\ngrok http 3000" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "Or add ngrok to PATH to use it from anywhere." -ForegroundColor Yellow
    
} catch {
    Write-Host "Error downloading ngrok: $_" -ForegroundColor Red
}
