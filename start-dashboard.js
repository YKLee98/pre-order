const { spawn, exec } = require('child_process');
const fs = require('fs');
const path = require('path');
const axios = require('axios');

// Colors for console output
const colors = {
    reset: '\x1b[0m',
    bright: '\x1b[1m',
    dim: '\x1b[2m',
    red: '\x1b[31m',
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    magenta: '\x1b[35m',
    cyan: '\x1b[36m',
    white: '\x1b[37m',
};

function log(message, color = 'white') {
    console.log(`${colors[color]}${message}${colors.reset}`);
}

function logSection(title) {
    console.log('');
    log('━'.repeat(60), 'cyan');
    log(`  ${title}`, 'bright');
    log('━'.repeat(60), 'cyan');
}

// Kill existing processes
async function killExistingProcesses() {
    logSection('🔧 Cleaning up existing processes...');
    
    return new Promise((resolve) => {
        // Kill Node.js processes
        exec('taskkill /F /IM node.exe /T 2>nul', (err) => {
            if (!err) log('✅ Killed existing Node.js processes', 'green');
        });
        
        // Kill ngrok processes
        exec('taskkill /F /IM ngrok.exe /T 2>nul', (err) => {
            if (!err) log('✅ Killed existing ngrok processes', 'green');
            setTimeout(resolve, 2000); // Wait for processes to fully terminate
        });
    });
}

// Start backend server
function startBackend() {
    return new Promise((resolve, reject) => {
        logSection('🚀 Starting Backend Server...');
        
        const backend = spawn('npm', ['start'], {
            cwd: process.cwd(),
            shell: true,
            detached: false,
            stdio: 'pipe'
        });

        backend.stdout.on('data', (data) => {
            const output = data.toString();
            if (output.includes('Server running on port 3000')) {
                log('✅ Backend server started on port 3000', 'green');
                resolve(backend);
            }
            // Show important logs
            if (output.includes('error') || output.includes('Error')) {
                log(`Backend: ${output.trim()}`, 'red');
            }
        });

        backend.stderr.on('data', (data) => {
            const error = data.toString();
            if (!error.includes('Warning') && !error.includes('deprecated')) {
                log(`Backend Error: ${error}`, 'red');
            }
        });

        backend.on('error', (err) => {
            log(`Failed to start backend: ${err.message}`, 'red');
            reject(err);
        });

        // Timeout after 10 seconds
        setTimeout(() => {
            reject(new Error('Backend startup timeout'));
        }, 10000);
    });
}

// Start frontend server
function startFrontend() {
    return new Promise((resolve, reject) => {
        logSection('🎨 Starting Frontend Server...');
        
        const frontend = spawn('npm', ['run', 'dev'], {
            cwd: path.join(process.cwd(), 'frontend'),
            shell: true,
            detached: false,
            stdio: 'pipe'
        });

        frontend.stdout.on('data', (data) => {
            const output = data.toString();
            if (output.includes('Local:') && output.includes('8080')) {
                log('✅ Frontend server started on port 8080', 'green');
                resolve(frontend);
            }
            // Show important logs
            if (output.includes('error') || output.includes('Error')) {
                log(`Frontend: ${output.trim()}`, 'red');
            }
        });

        frontend.stderr.on('data', (data) => {
            const error = data.toString();
            if (!error.includes('CJS build') && !error.includes('deprecated')) {
                log(`Frontend Error: ${error}`, 'red');
            }
        });

        frontend.on('error', (err) => {
            log(`Failed to start frontend: ${err.message}`, 'red');
            reject(err);
        });

        // Timeout after 10 seconds
        setTimeout(() => {
            reject(new Error('Frontend startup timeout'));
        }, 10000);
    });
}

// Start ngrok and get URL
function startNgrok() {
    return new Promise((resolve, reject) => {
        logSection('🌐 Starting ngrok tunnel...');
        
        const ngrok = spawn('ngrok', ['http', '8080'], {
            shell: true,
            detached: false,
            stdio: 'pipe'
        });

        ngrok.on('error', (err) => {
            log(`Failed to start ngrok: ${err.message}`, 'red');
            reject(err);
        });

        // Wait for ngrok to start
        setTimeout(async () => {
            try {
                // Get tunnel URL from ngrok API
                const response = await axios.get('http://localhost:4040/api/tunnels');
                const tunnel = response.data.tunnels[0];
                
                if (tunnel && tunnel.public_url) {
                    const url = tunnel.public_url;
                    log(`✅ ngrok tunnel created: ${url}`, 'green');
                    resolve({ process: ngrok, url });
                } else {
                    reject(new Error('No tunnel URL found'));
                }
            } catch (err) {
                log('Failed to get ngrok URL. Trying again...', 'yellow');
                // Retry once
                setTimeout(async () => {
                    try {
                        const response = await axios.get('http://localhost:4040/api/tunnels');
                        const tunnel = response.data.tunnels[0];
                        if (tunnel && tunnel.public_url) {
                            const url = tunnel.public_url;
                            log(`✅ ngrok tunnel created: ${url}`, 'green');
                            resolve({ process: ngrok, url });
                        } else {
                            reject(new Error('No tunnel URL found after retry'));
                        }
                    } catch (err) {
                        reject(err);
                    }
                }, 3000);
            }
        }, 3000);
    });
}

// Update .env file with ngrok URL
function updateEnvFile(ngrokUrl) {
    logSection('📝 Updating .env file...');
    
    const envPath = path.join(process.cwd(), '.env');
    let envContent = '';
    
    // Read existing .env or create new content
    if (fs.existsSync(envPath)) {
        envContent = fs.readFileSync(envPath, 'utf8');
    }
    
    // Update or add FRONTEND_URL
    const frontendUrlRegex = /^FRONTEND_URL=.*/m;
    const newFrontendUrl = `FRONTEND_URL=${ngrokUrl}`;
    
    if (frontendUrlRegex.test(envContent)) {
        envContent = envContent.replace(frontendUrlRegex, newFrontendUrl);
    } else {
        envContent += `\n${newFrontendUrl}`;
    }
    
    // Ensure other required variables exist
    if (!envContent.includes('MONGODB_URI=')) {
        envContent += '\nMONGODB_URI=mongodb://localhost:27017/kpop-manager';
    }
    
    if (!envContent.includes('PORT=')) {
        envContent += '\nPORT=3000';
    }
    
    if (!envContent.includes('JWT_SECRET=')) {
        envContent += '\nJWT_SECRET=your-secret-key-here-change-in-production';
    }
    
    // Write updated content
    fs.writeFileSync(envPath, envContent.trim() + '\n');
    log(`✅ Updated .env file with FRONTEND_URL=${ngrokUrl}`, 'green');
}

// Main execution
async function main() {
    console.clear();
    log('╔══════════════════════════════════════════════════════════╗', 'cyan');
    log('║       K-POP Pre-order Manager Dashboard Launcher        ║', 'cyan');
    log('╚══════════════════════════════════════════════════════════╝', 'cyan');
    
    const processes = [];
    
    try {
        // Step 1: Kill existing processes
        await killExistingProcesses();
        
        // Step 2: Start backend
        const backend = await startBackend();
        processes.push(backend);
        
        // Step 3: Start frontend
        const frontend = await startFrontend();
        processes.push(frontend);
        
        // Wait a moment for servers to stabilize
        await new Promise(resolve => setTimeout(resolve, 2000));
        
        // Step 4: Start ngrok
        const { process: ngrokProcess, url: ngrokUrl } = await startNgrok();
        processes.push(ngrokProcess);
        
        // Step 5: Update .env file
        updateEnvFile(ngrokUrl);
        
        // Success message
        logSection('✨ Dashboard Ready!');
        console.log('');
        log('╔══════════════════════════════════════════════════════════╗', 'green');
        log('║                  ACCESS INFORMATION                     ║', 'green');
        log('╠══════════════════════════════════════════════════════════╣', 'green');
        log(`║  🌐 Public URL:  ${ngrokUrl.padEnd(37)}║`, 'bright');
        log(`║  🏠 Local URL:   http://localhost:8080                  ║`, 'bright');
        log(`║  👤 Username:    admin                                  ║`, 'bright');
        log(`║  🔑 Password:    admin123                               ║`, 'bright');
        log('╠══════════════════════════════════════════════════════════╣', 'green');
        log('║  📊 Backend API: http://localhost:3000                  ║', 'dim');
        log('║  🔧 ngrok Web:   http://localhost:4040                  ║', 'dim');
        log('╚══════════════════════════════════════════════════════════╝', 'green');
        console.log('');
        log('Press Ctrl+C to stop all services', 'yellow');
        console.log('');
        
        // Handle Ctrl+C
        process.on('SIGINT', () => {
            log('\n🛑 Shutting down services...', 'yellow');
            processes.forEach(p => {
                try {
                    process.kill(-p.pid);
                } catch (e) {
                    // Process might already be dead
                }
            });
            
            // Force kill any remaining processes
            exec('taskkill /F /IM node.exe /T 2>nul');
            exec('taskkill /F /IM ngrok.exe /T 2>nul');
            
            log('✅ All services stopped', 'green');
            process.exit(0);
        });
        
        // Keep the script running
        process.stdin.resume();
        
    } catch (error) {
        log(`\n❌ Error: ${error.message}`, 'red');
        
        // Clean up any started processes
        processes.forEach(p => {
            try {
                process.kill(-p.pid);
            } catch (e) {
                // Process might already be dead
            }
        });
        
        process.exit(1);
    }
}

// Run the script
main().catch(err => {
    log(`Fatal error: ${err.message}`, 'red');
    process.exit(1);
});