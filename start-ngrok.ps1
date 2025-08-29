# PowerShell script to setup ngrok and update .env

Write-Host "🚀 Starting ngrok setup for port 3000..." -ForegroundColor Green

# Kill existing ngrok processes
Write-Host "🔄 Cleaning up existing ngrok processes..." -ForegroundColor Yellow
Get-Process ngrok -ErrorAction SilentlyContinue | Stop-Process -Force

Start-Sleep -Seconds 2

# Start ngrok in background
Write-Host "📡 Starting ngrok on port 3000..." -ForegroundColor Cyan
$ngrok = Start-Process ngrok -ArgumentList "http 3000" -PassThru -WindowStyle Hidden

Start-Sleep -Seconds 5

# Get ngrok URL from API
Write-Host "🔍 Fetching ngrok public URL..." -ForegroundColor Cyan

try {
    $response = Invoke-RestMethod -Uri "http://localhost:4040/api/tunnels" -Method Get
    $httpsUrl = ($response.tunnels | Where-Object { $_.proto -eq "https" }).public_url
    
    if ($httpsUrl) {
        Write-Host "✅ Ngrok public URL: $httpsUrl" -ForegroundColor Green
        
        # Update .env file
        $envPath = Join-Path $PSScriptRoot ".env"
        $envContent = ""
        
        if (Test-Path $envPath) {
            $envContent = Get-Content $envPath -Raw
        }
        
        # Update NGROK_URL
        if ($envContent -match "NGROK_URL=.*") {
            $envContent = $envContent -replace "NGROK_URL=.*", "NGROK_URL=$httpsUrl"
        } else {
            $envContent += "`n# Ngrok public URL`nNGROK_URL=$httpsUrl`n"
        }
        
        # Update WEBHOOK_URL
        $webhookUrl = "$httpsUrl/api/webhooks"
        if ($envContent -match "WEBHOOK_URL=.*") {
            $envContent = $envContent -replace "WEBHOOK_URL=.*", "WEBHOOK_URL=$webhookUrl"
        } else {
            $envContent += "WEBHOOK_URL=$webhookUrl`n"
        }
        
        # Save .env file
        Set-Content -Path $envPath -Value $envContent -NoNewline
        Write-Host "✅ .env file updated successfully" -ForegroundColor Green
        
        # Display webhook info
        Write-Host "`n📌 Webhook Configuration:" -ForegroundColor Magenta
        Write-Host "   Webhook URL: $webhookUrl" -ForegroundColor White
        Write-Host "`n🔧 Add these webhook URLs to your Shopify admin:" -ForegroundColor Yellow
        Write-Host "   Order Creation: $webhookUrl/order-created" -ForegroundColor White
        Write-Host "   Order Update: $webhookUrl/order-updated" -ForegroundColor White
        Write-Host "   Product Create: $webhookUrl/product-created" -ForegroundColor White
        Write-Host "   Product Update: $webhookUrl/product-updated" -ForegroundColor White
        
        Write-Host "`n✨ Ngrok setup complete!" -ForegroundColor Green
        Write-Host "📝 Note: This window will stay open to maintain the tunnel." -ForegroundColor Yellow
        Write-Host "   Press Ctrl+C to stop ngrok." -ForegroundColor Yellow
        
        # Keep ngrok running
        Wait-Process -Id $ngrok.Id
    } else {
        Write-Host "❌ Failed to get ngrok URL" -ForegroundColor Red
        exit 1
    }
} catch {
    Write-Host "❌ Error: $_" -ForegroundColor Red
    Write-Host "`n📝 Troubleshooting:" -ForegroundColor Yellow
    Write-Host "1. Make sure ngrok is installed" -ForegroundColor White
    Write-Host "2. Download from: https://ngrok.com/download" -ForegroundColor White
    Write-Host "3. Add ngrok.exe to your PATH" -ForegroundColor White
    exit 1
}