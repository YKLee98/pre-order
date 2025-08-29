const puppeteer = require('puppeteer');
const fs = require('fs').promises;

const remainingArtistIds = [124, 125, 126, 127, 128, 129, 130, 131, 132, 133, 134, 135, 136];

async function collectRemainingArtists() {
    const browser = await puppeteer.launch({ 
        headless: false,
        args: ['--no-sandbox', '--disable-setuid-sandbox']
    });
    
    // Load existing mapping
    let existingMap = {};
    try {
        const existingData = await fs.readFile('weverse-artists-mapping.json', 'utf8');
        existingMap = JSON.parse(existingData);
    } catch (e) {
        console.log('No existing mapping found, creating new one');
    }
    
    for (const id of remainingArtistIds) {
        const page = await browser.newPage();
        
        try {
            console.log(`Processing artist ID: ${id}`);
            const url = `https://shop.weverse.io/en/shop/USD/artists/${id}`;
            
            await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });
            await page.waitForTimeout(2000);
            
            // Get page title and extract artist name
            const pageTitle = await page.title();
            let artistName = null;
            
            // Extract artist name from title
            const titleMatch = pageTitle.match(/Weverse Shop \| (.+?) Artist Homepage/);
            if (titleMatch) {
                artistName = titleMatch[1].trim();
            }
            
            if (artistName) {
                existingMap[id] = {
                    id: id,
                    name: artistName,
                    active: true
                };
                console.log(`✓ Artist ID ${id}: ${artistName}`);
            } else {
                console.log(`✗ Artist ID ${id}: No artist page found`);
                existingMap[id] = {
                    id: id,
                    name: null,
                    active: false
                };
            }
            
        } catch (error) {
            console.error(`Error processing artist ID ${id}:`, error.message);
            existingMap[id] = {
                id: id,
                name: null,
                active: false,
                error: error.message
            };
        } finally {
            await page.close();
        }
        
        // Save after each artist to prevent data loss
        await fs.writeFile(
            'weverse-artists-mapping.json',
            JSON.stringify(existingMap, null, 2)
        );
        
        await new Promise(resolve => setTimeout(resolve, 1000));
    }
    
    await browser.close();
    
    // Create final active artists list
    const activeArtists = Object.values(existingMap)
        .filter(artist => artist.active && artist.name)
        .map(artist => ({
            id: artist.id,
            name: artist.name
        }))
        .sort((a, b) => a.name.localeCompare(b.name));
    
    await fs.writeFile(
        'active-artists.json',
        JSON.stringify(activeArtists, null, 2)
    );
    
    console.log('\n=== Summary ===');
    console.log(`Total active artists: ${activeArtists.length}`);
    console.log('\nActive artists:');
    activeArtists.forEach(artist => {
        console.log(`- ${artist.name} (ID: ${artist.id})`);
    });
}

collectRemainingArtists().catch(console.error);