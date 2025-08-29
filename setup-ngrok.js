const { spawn } = require('child_process');
const axios = require('axios');
const fs = require('fs');
const path = require('path');

async function setupNgrok() {
    console.log('🚀 Starting ngrok setup for port 3000...\n');
    
    // Kill any existing ngrok processes
    console.log('🔄 Cleaning up existing ngrok processes...');
    try {
        const killProcess = spawn('taskkill', ['/F', '/IM', 'ngrok.exe'], { shell: true });
        await new Promise(resolve => {
            killProcess.on('close', resolve);
        });
    } catch (error) {
        // Ignore error if ngrok isn't running
    }
    
    // Wait a moment
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // Start ngrok
    console.log('📡 Starting ngrok on port 3000...');
    const ngrok = spawn('ngrok', ['http', '3000'], {
        shell: true,
        detached: false
    });
    
    // Wait for ngrok to start
    await new Promise(resolve => setTimeout(resolve, 5000));
    
    // Get the public URL from ngrok API
    try {
        console.log('🔍 Fetching ngrok public URL...');
        const response = await axios.get('http://localhost:4040/api/tunnels');
        const tunnels = response.data.tunnels;
        
        if (tunnels && tunnels.length > 0) {
            const httpsTunnel = tunnels.find(t => t.proto === 'https') || tunnels[0];
            const publicUrl = httpsTunnel.public_url;
            
            console.log(`✅ Ngrok public URL: ${publicUrl}`);
            
            // Update .env file
            const envPath = path.join(__dirname, '.env');
            let envContent = '';
            
            if (fs.existsSync(envPath)) {
                envContent = fs.readFileSync(envPath, 'utf8');
            }
            
            // Update or add NGROK_URL
            const ngrokUrlRegex = /NGROK_URL=.*/;
            if (ngrokUrlRegex.test(envContent)) {
                envContent = envContent.replace(ngrokUrlRegex, `NGROK_URL=${publicUrl}`);
            } else {
                envContent += `\n# Ngrok public URL\nNGROK_URL=${publicUrl}\n`;
            }
            
            // Update or add WEBHOOK_URL for Shopify
            const webhookUrlRegex = /WEBHOOK_URL=.*/;
            const webhookUrl = `${publicUrl}/api/webhooks`;
            if (webhookUrlRegex.test(envContent)) {
                envContent = envContent.replace(webhookUrlRegex, `WEBHOOK_URL=${webhookUrl}`);
            } else {
                envContent += `WEBHOOK_URL=${webhookUrl}\n`;
            }
            
            // Write updated .env file
            fs.writeFileSync(envPath, envContent);
            console.log('✅ .env file updated with ngrok URL');
            
            // Display webhook configuration info
            console.log('\n📌 Webhook Configuration:');
            console.log(`   Webhook URL: ${webhookUrl}`);
            console.log('\n🔧 Add these webhook URLs to your Shopify admin:');
            console.log(`   Order Creation: ${webhookUrl}/order-created`);
            console.log(`   Order Update: ${webhookUrl}/order-updated`);
            console.log(`   Product Create: ${webhookUrl}/product-created`);
            console.log(`   Product Update: ${webhookUrl}/product-updated`);
            
            console.log('\n✨ Ngrok setup complete!');
            console.log('📝 Note: Keep this terminal open to maintain the ngrok tunnel.');
            console.log('   Press Ctrl+C to stop ngrok.\n');
            
            // Keep the process running
            process.on('SIGINT', () => {
                console.log('\n🛑 Stopping ngrok...');
                ngrok.kill();
                process.exit(0);
            });
            
        } else {
            console.error('❌ No tunnels found. Make sure ngrok is installed and running.');
            process.exit(1);
        }
    } catch (error) {
        console.error('❌ Error getting ngrok URL:', error.message);
        console.log('\n📝 Troubleshooting:');
        console.log('1. Make sure ngrok is installed: npm install -g ngrok');
        console.log('2. Or download from: https://ngrok.com/download');
        console.log('3. Make sure no other ngrok instances are running');
        console.log('4. Try running manually: ngrok http 3000');
        process.exit(1);
    }
}

// Run the setup
setupNgrok().catch(error => {
    console.error('Fatal error:', error);
    process.exit(1);
});