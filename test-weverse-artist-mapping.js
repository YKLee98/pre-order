const puppeteer = require('puppeteer');

async function checkArtistMappings() {
    const browser = await puppeteer.launch({
        headless: false,
        executablePath: 'C:\\Users\\yukyu\\.cache\\puppeteer\\chrome\\win64-121.0.6167.85\\chrome-win64\\chrome.exe',
        args: ['--no-sandbox', '--disable-setuid-sandbox']
    });

    const page = await browser.newPage();
    console.log('Checking actual Weverse artist IDs...\n');

    // Test known artist IDs
    const testIds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
    const artistMap = {};

    for (const id of testIds) {
        try {
            const url = `https://shop.weverse.io/en/shop/GL_USD/artists/${id}`;
            console.log(`Checking ID ${id}...`);
            
            await page.goto(url, { 
                waitUntil: 'networkidle2', 
                timeout: 30000 
            });

            // Wait for page to load
            await page.waitForTimeout(2000);

            // Try to get artist name from various possible locations
            const artistInfo = await page.evaluate(() => {
                // Check meta tags
                const ogTitle = document.querySelector('meta[property="og:title"]');
                if (ogTitle) {
                    const content = ogTitle.getAttribute('content');
                    if (content) return content;
                }

                // Check page title
                const title = document.title;
                if (title && !title.includes('Weverse Shop')) return title;

                // Check h1 tags
                const h1 = document.querySelector('h1');
                if (h1) return h1.textContent.trim();

                // Check for artist name in URL or breadcrumbs
                const breadcrumb = document.querySelector('[class*="breadcrumb"], [class*="Breadcrumb"]');
                if (breadcrumb) return breadcrumb.textContent.trim();

                return null;
            });

            if (artistInfo) {
                artistMap[id] = artistInfo;
                console.log(`  ID ${id}: ${artistInfo}`);
            } else {
                console.log(`  ID ${id}: No artist found (might be invalid)`);
            }

        } catch (error) {
            console.log(`  ID ${id}: Error - ${error.message}`);
        }
    }

    console.log('\n=== Final Artist Mapping ===');
    console.log(JSON.stringify(artistMap, null, 2));

    await browser.close();
}

checkArtistMappings().catch(console.error);