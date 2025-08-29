const puppeteer = require('puppeteer');

async function checkAllArtistPages() {
    const browser = await puppeteer.launch({
        headless: false,
        executablePath: 'C:\\Users\\yukyu\\.cache\\puppeteer\\chrome\\win64-121.0.6167.85\\chrome-win64\\chrome.exe',
        args: ['--no-sandbox', '--disable-setuid-sandbox']
    });

    const page = await browser.newPage();
    console.log('Checking Weverse artist pages systematically...\n');

    // First, go to main page and get all artist links
    await page.goto('https://shop.weverse.io/en', { 
        waitUntil: 'networkidle2', 
        timeout: 60000 
    });

    await page.waitForTimeout(3000);

    // Get all artist links from the main page
    const artistData = await page.evaluate(() => {
        const artists = [];
        
        // Find all artist links
        document.querySelectorAll('a[href*="/artists/"]').forEach(link => {
            const href = link.href;
            const text = link.textContent || '';
            const image = link.querySelector('img');
            const imgAlt = image ? image.alt : '';
            
            if (href && href.includes('/artists/')) {
                const match = href.match(/artists\/(\d+)/);
                if (match) {
                    artists.push({
                        id: match[1],
                        url: href,
                        text: text.trim(),
                        imgAlt: imgAlt
                    });
                }
            }
        });
        
        return artists;
    });

    console.log('Found artist links on main page:');
    const uniqueArtists = {};
    
    for (const artist of artistData) {
        if (!uniqueArtists[artist.id]) {
            uniqueArtists[artist.id] = artist;
            console.log(`ID ${artist.id}: ${artist.text || artist.imgAlt || 'Unknown'}`);
        }
    }

    // Now visit each artist page to get their actual name
    console.log('\n=== Visiting each artist page ===\n');
    const artistMapping = {};

    for (const [id, artist] of Object.entries(uniqueArtists)) {
        try {
            console.log(`Visiting artist ID ${id}...`);
            await page.goto(artist.url, { 
                waitUntil: 'networkidle2', 
                timeout: 30000 
            });
            
            await page.waitForTimeout(2000);

            const artistInfo = await page.evaluate(() => {
                // Try multiple methods to get artist name
                const methods = {
                    title: document.title,
                    h1: document.querySelector('h1')?.textContent,
                    ogTitle: document.querySelector('meta[property="og:title"]')?.content,
                    ogSiteName: document.querySelector('meta[property="og:site_name"]')?.content,
                    breadcrumb: document.querySelector('[class*="breadcrumb"]')?.textContent,
                    artistName: document.querySelector('[class*="artist-name"], [class*="ArtistName"]')?.textContent
                };
                
                // Get first product to see artist attribution
                const firstProduct = document.querySelector('[class*="product"], [class*="item"]');
                if (firstProduct) {
                    methods.productArtist = firstProduct.querySelector('[class*="artist"], [class*="brand"]')?.textContent;
                }
                
                return methods;
            });

            // Extract artist name from the info
            let artistName = 'Unknown';
            
            if (artistInfo.title && artistInfo.title.includes('|')) {
                const parts = artistInfo.title.split('|');
                for (const part of parts) {
                    if (part.includes('Artist')) {
                        artistName = part.replace('Artist Homepage', '').replace('Artist', '').trim();
                        break;
                    }
                }
            }
            
            artistMapping[id] = {
                name: artistName,
                url: artist.url,
                rawInfo: artistInfo
            };
            
            console.log(`  -> ${artistName}`);
            
        } catch (error) {
            console.log(`  Error visiting artist ${id}: ${error.message}`);
        }
    }

    console.log('\n=== Final Artist ID Mapping ===');
    console.log('const artistMap = {');
    for (const [id, info] of Object.entries(artistMapping)) {
        if (info.name !== 'Unknown' && info.name !== 'Weverse Shop') {
            console.log(`    '${info.name}': '${id}',`);
        }
    }
    console.log('};');

    await browser.close();
}

checkAllArtistPages().catch(console.error);