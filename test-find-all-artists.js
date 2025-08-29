const puppeteer = require('puppeteer');

async function findAllArtists() {
    const browser = await puppeteer.launch({
        headless: false,
        executablePath: 'C:\\Users\\yukyu\\.cache\\puppeteer\\chrome\\win64-121.0.6167.85\\chrome-win64\\chrome.exe',
        args: ['--no-sandbox', '--disable-setuid-sandbox']
    });

    const page = await browser.newPage();
    console.log('Finding all Weverse artists with scrolling...\n');

    // Go to main page
    await page.goto('https://shop.weverse.io/en', { 
        waitUntil: 'networkidle2', 
        timeout: 60000 
    });

    await page.waitForTimeout(3000);

    // Scroll to load all artists
    let previousHeight = 0;
    let currentHeight = await page.evaluate(() => document.body.scrollHeight);
    
    while (previousHeight !== currentHeight) {
        previousHeight = currentHeight;
        await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
        await page.waitForTimeout(2000);
        currentHeight = await page.evaluate(() => document.body.scrollHeight);
    }

    // Now get all artist links
    const artistData = await page.evaluate(() => {
        const artists = {};
        
        // Find all artist links
        document.querySelectorAll('a[href*="/artists/"]').forEach(link => {
            const href = link.href;
            const match = href.match(/artists\/(\d+)/);
            
            if (match) {
                const id = match[1];
                if (!artists[id]) {
                    // Try to get artist name from various sources
                    const text = link.textContent || '';
                    const img = link.querySelector('img');
                    const imgAlt = img ? img.alt : '';
                    const parent = link.parentElement;
                    const parentText = parent ? parent.textContent : '';
                    
                    artists[id] = {
                        id: id,
                        url: href,
                        text: text.trim(),
                        imgAlt: imgAlt,
                        parentText: parentText.trim()
                    };
                }
            }
        });
        
        return Object.values(artists);
    });

    console.log(`Found ${artistData.length} unique artist IDs:\n`);
    
    // Visit each to get actual names
    const artistMapping = {};
    
    for (const artist of artistData) {
        try {
            console.log(`Checking ID ${artist.id}...`);
            
            // Go to artist page
            await page.goto(`https://shop.weverse.io/en/shop/GL_USD/artists/${artist.id}`, { 
                waitUntil: 'networkidle2', 
                timeout: 30000 
            });
            
            await page.waitForTimeout(1000);

            const pageInfo = await page.evaluate(() => {
                return {
                    title: document.title,
                    url: window.location.href,
                    hasProducts: !!document.querySelector('[href*="/sales/"]')
                };
            });

            // Extract artist name from title
            let artistName = 'Unknown';
            if (pageInfo.title.includes('|')) {
                const parts = pageInfo.title.split('|');
                for (const part of parts) {
                    if (!part.includes('Weverse Shop') && part.trim()) {
                        artistName = part.replace('Artist Homepage', '').trim();
                        break;
                    }
                }
            }
            
            if (artistName !== 'Unknown' && artistName !== 'Weverse Shop' && pageInfo.hasProducts) {
                artistMapping[artist.id] = artistName;
                console.log(`  -> ${artistName} ✓`);
            } else {
                console.log(`  -> No active artist page`);
            }
            
        } catch (error) {
            console.log(`  -> Error: ${error.message}`);
        }
    }

    console.log('\n=== Complete Artist Mapping for weverse.js ===\n');
    console.log('const artistMap = {');
    
    // Sort by ID for clarity
    const sortedIds = Object.keys(artistMapping).sort((a, b) => parseInt(a) - parseInt(b));
    for (const id of sortedIds) {
        const name = artistMapping[id];
        console.log(`    '${name}': '${id}',`);
        
        // Add common variations
        if (name === 'TOMORROW X TOGETHER') {
            console.log(`    'TXT': '${id}',`);
        } else if (name === 'ENHYPEN') {
            console.log(`    '엔하이픈': '${id}',`);
        } else if (name === 'GFRIEND') {
            console.log(`    '여자친구': '${id}',`);
        }
    }
    console.log('};');

    await browser.close();
}

findAllArtists().catch(console.error);