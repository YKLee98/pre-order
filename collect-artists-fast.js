const puppeteer = require('puppeteer');
const fs = require('fs').promises;

const artistIds = [
    2, 3, 5, 7, 10, 14, 23, 25, 27, 29, 31, 32, 34, 35, 37, 38, 40, 43, 
    50, 54, 55, 67, 69, 70, 72, 73, 75, 77, 80, 82, 84, 86, 88, 89, 91, 
    92, 98, 99, 101, 102, 105, 106, 107, 110, 111, 112, 113, 114, 115, 
    119, 120, 122, 124, 125, 126, 127, 128, 129, 130, 131, 132, 133, 134, 135, 136
];

async function collectArtistInfo() {
    const browser = await puppeteer.launch({ 
        headless: true, // Use headless for speed
        args: ['--no-sandbox', '--disable-setuid-sandbox']
    });
    
    const artistMap = {};
    const batchSize = 5; // Process 5 pages at once
    
    for (let i = 0; i < artistIds.length; i += batchSize) {
        const batch = artistIds.slice(i, i + batchSize);
        const promises = batch.map(async (id) => {
            const page = await browser.newPage();
            
            try {
                console.log(`Processing artist ID: ${id}`);
                const url = `https://shop.weverse.io/en/shop/USD/artists/${id}`;
                
                await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 15000 });
                await page.waitForTimeout(1000);
                
                // Get page title and extract artist name
                const pageTitle = await page.title();
                let artistName = null;
                
                // Extract artist name from title
                const titleMatch = pageTitle.match(/Weverse Shop \| (.+?) Artist Homepage/);
                if (titleMatch) {
                    artistName = titleMatch[1].trim();
                }
                
                if (artistName) {
                    artistMap[id] = {
                        id: id,
                        name: artistName,
                        url: url,
                        active: true
                    };
                    console.log(`✓ Artist ID ${id}: ${artistName}`);
                } else {
                    console.log(`✗ Artist ID ${id}: No artist page found`);
                    artistMap[id] = {
                        id: id,
                        name: null,
                        url: url,
                        active: false
                    };
                }
                
            } catch (error) {
                console.error(`Error processing artist ID ${id}:`, error.message);
                artistMap[id] = {
                    id: id,
                    name: null,
                    url: `https://shop.weverse.io/en/shop/USD/artists/${id}`,
                    active: false,
                    error: error.message
                };
            } finally {
                await page.close();
            }
        });
        
        await Promise.all(promises);
    }
    
    await browser.close();
    
    // Save the complete mapping
    await fs.writeFile(
        'weverse-artists-mapping.json',
        JSON.stringify(artistMap, null, 2)
    );
    
    // Create a simplified active artists list
    const activeArtists = Object.values(artistMap)
        .filter(artist => artist.active && artist.name)
        .map(artist => ({
            id: artist.id,
            name: artist.name,
            url: artist.url
        }))
        .sort((a, b) => a.name.localeCompare(b.name));
    
    await fs.writeFile(
        'active-artists.json',
        JSON.stringify(activeArtists, null, 2)
    );
    
    console.log('\n=== Summary ===');
    console.log(`Total artists checked: ${artistIds.length}`);
    console.log(`Active artists found: ${activeArtists.length}`);
    console.log('\nActive artists:');
    activeArtists.forEach(artist => {
        console.log(`- ${artist.name} (ID: ${artist.id})`);
    });
    
    return artistMap;
}

collectArtistInfo().catch(console.error);