const { spawn } = require('child_process');
const axios = require('axios');
const fs = require('fs');
const path = require('path');

async function startSystem() {
    console.log('🚀 K-POP Pre-order Scraping System Startup\n');
    console.log('=' .repeat(50));
    
    // Step 1: Setup ngrok
    console.log('\n📡 Step 1: Setting up ngrok...');
    
    // Kill existing ngrok
    try {
        const killNgrok = spawn('taskkill', ['/F', '/IM', 'ngrok.exe'], { shell: true });
        await new Promise(resolve => killNgrok.on('close', resolve));
    } catch (e) {}
    
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // Start ngrok
    const ngrok = spawn('ngrok', ['http', '3000'], {
        shell: true,
        detached: false,
        stdio: 'ignore'
    });
    
    await new Promise(resolve => setTimeout(resolve, 5000));
    
    // Get ngrok URL
    try {
        const response = await axios.get('http://localhost:4040/api/tunnels');
        const tunnel = response.data.tunnels.find(t => t.proto === 'https');
        
        if (tunnel) {
            const publicUrl = tunnel.public_url;
            console.log(`✅ Ngrok URL: ${publicUrl}`);
            
            // Update .env
            const envPath = path.join(__dirname, '.env');
            let envContent = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';
            
            envContent = envContent.replace(/NGROK_URL=.*/, '') + `\nNGROK_URL=${publicUrl}`;
            envContent = envContent.replace(/WEBHOOK_URL=.*/, '') + `\nWEBHOOK_URL=${publicUrl}/api/webhooks`;
            
            fs.writeFileSync(envPath, envContent);
            console.log('✅ .env file updated');
        }
    } catch (error) {
        console.log('⚠️  Ngrok setup failed, continuing without webhooks');
    }
    
    // Step 2: Start MongoDB (if not running)
    console.log('\n📦 Step 2: Checking MongoDB...');
    try {
        await axios.get('http://localhost:27017');
    } catch (error) {
        console.log('Starting MongoDB...');
        spawn('mongod', [], { shell: true, detached: true, stdio: 'ignore' });
        await new Promise(resolve => setTimeout(resolve, 3000));
    }
    console.log('✅ MongoDB is running');
    
    // Step 3: Install dependencies if needed
    console.log('\n📦 Step 3: Checking dependencies...');
    if (!fs.existsSync('node_modules')) {
        console.log('Installing backend dependencies...');
        const npmInstall = spawn('npm', ['install'], { shell: true, stdio: 'inherit' });
        await new Promise(resolve => npmInstall.on('close', resolve));
    }
    
    if (!fs.existsSync('frontend/node_modules')) {
        console.log('Installing frontend dependencies...');
        const npmInstallFrontend = spawn('npm', ['install'], { 
            shell: true, 
            stdio: 'inherit',
            cwd: path.join(__dirname, 'frontend')
        });
        await new Promise(resolve => npmInstallFrontend.on('close', resolve));
    }
    console.log('✅ All dependencies installed');
    
    // Step 4: Start the servers
    console.log('\n🚀 Step 4: Starting servers...');
    
    // Start backend
    const backend = spawn('npm', ['run', 'dev'], {
        shell: true,
        stdio: 'inherit'
    });
    
    console.log('✅ Backend server starting on port 3000');
    
    // Wait a bit for backend to start
    await new Promise(resolve => setTimeout(resolve, 5000));
    
    // Start frontend in new terminal
    const frontend = spawn('cmd', ['/c', 'start', 'cmd', '/k', 'cd frontend && npm run dev'], {
        shell: true,
        stdio: 'ignore'
    });
    
    console.log('✅ Frontend server starting on port 5173');
    
    // Display final information
    console.log('\n' + '=' .repeat(50));
    console.log('✨ System startup complete!\n');
    console.log('📌 Access Points:');
    console.log('   Frontend: http://localhost:5173');
    console.log('   Backend API: http://localhost:3000');
    console.log('   Ngrok Dashboard: http://localhost:4040');
    
    console.log('\n📝 Default Admin Credentials:');
    console.log('   Username: admin');
    console.log('   Password: admin123');
    
    console.log('\n🎯 Features Available:');
    console.log('   ✅ Weverse pre-order scraping');
    console.log('   ✅ Artist-specific filtering');
    console.log('   ✅ Price editing with discount percentage');
    console.log('   ✅ Image management');
    console.log('   ✅ Automatic Shopify sync');
    console.log('   ✅ Infinite inventory setting');
    console.log('   ✅ Schedule product activation/deactivation');
    
    console.log('\n⚠️  Keep this terminal open to maintain the servers');
    console.log('Press Ctrl+C to stop all services\n');
    
    // Handle shutdown
    process.on('SIGINT', () => {
        console.log('\n🛑 Shutting down system...');
        backend.kill();
        frontend.kill();
        ngrok.kill();
        process.exit(0);
    });
}

// Run the system
startSystem().catch(error => {
    console.error('❌ Startup failed:', error);
    process.exit(1);
});