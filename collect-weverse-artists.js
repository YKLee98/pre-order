const puppeteer = require('puppeteer');
const fs = require('fs').promises;
const path = require('path');

async function collectWeverseArtists() {
    const browser = await puppeteer.launch({
        headless: false,
        executablePath: 'C:\\Users\\yukyu\\.cache\\puppeteer\\chrome\\win64-121.0.6167.85\\chrome-win64\\chrome.exe',
        args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-blink-features=AutomationControlled',
            '--window-size=1920,1080'
        ],
        defaultViewport: { width: 1920, height: 1080 }
    });

    const page = await browser.newPage();
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');

    const artistData = {};
    const failedIds = [];

    // Test range from 2 to 136
    for (let id = 2; id <= 136; id++) {
        try {
            const url = `https://shop.weverse.io/en/shop/USD/artists/${id}`;
            console.log(`Checking artist ID ${id}...`);
            
            const response = await page.goto(url, {
                waitUntil: 'networkidle2',
                timeout: 30000
            });

            // Check if page exists (not 404)
            if (response && response.status() === 200) {
                await page.waitForTimeout(3000);

                // Extract artist info
                const artistInfo = await page.evaluate((artistId) => {
                    const data = {
                        id: artistId,
                        name: '',
                        hasPreOrders: false,
                        productCount: 0,
                        preOrderProducts: []
                    };

                    // Try to get artist name from various sources
                    const nameSelectors = [
                        'h1',
                        'h2',
                        '[class*="artist-name"]',
                        '[class*="ArtistName"]',
                        '[class*="artist_name"]',
                        'title'
                    ];

                    for (const selector of nameSelectors) {
                        const el = document.querySelector(selector);
                        if (el && el.textContent) {
                            const text = el.textContent.trim();
                            if (text && !text.includes('Weverse Shop') && text.length < 50) {
                                data.name = text;
                                break;
                            }
                        }
                    }

                    // If no name found, try to extract from page title
                    if (!data.name) {
                        const title = document.title;
                        if (title) {
                            // Extract artist name from title (usually format: "Artist Name | Weverse Shop")
                            const match = title.match(/^([^|]+)/);
                            if (match) {
                                data.name = match[1].trim();
                            }
                        }
                    }

                    // Count products
                    const productLinks = document.querySelectorAll('a[href*="/sales/"]');
                    data.productCount = productLinks.length;

                    // Check for pre-order products
                    const allText = document.body.innerText || '';
                    data.hasPreOrders = allText.includes('PRE-ORDER') || 
                                        allText.includes('Pre-order') || 
                                        allText.includes('예약') ||
                                        allText.includes('선주문');

                    // Get pre-order product titles
                    document.querySelectorAll('[class*="product"], [class*="item"]').forEach(item => {
                        const itemText = item.innerText || '';
                        if (itemText.includes('PRE-ORDER') || itemText.includes('Pre-order')) {
                            const titleEl = item.querySelector('h3, h4, [class*="title"]');
                            if (titleEl) {
                                data.preOrderProducts.push(titleEl.textContent.trim());
                            }
                        }
                    });

                    return data;
                }, id);

                if (artistInfo.name && artistInfo.productCount > 0) {
                    artistData[id] = artistInfo;
                    console.log(`✓ Found artist: ${artistInfo.name} (ID: ${id}, Products: ${artistInfo.productCount}, Has Pre-orders: ${artistInfo.hasPreOrders})`);
                    
                    if (artistInfo.preOrderProducts.length > 0) {
                        console.log(`  Pre-order products: ${artistInfo.preOrderProducts.slice(0, 3).join(', ')}`);
                    }
                } else {
                    console.log(`✗ ID ${id}: Page exists but no products found`);
                }
            } else {
                console.log(`✗ ID ${id}: Page not found (404)`);
            }
        } catch (error) {
            console.log(`✗ ID ${id}: Error - ${error.message}`);
            failedIds.push(id);
        }

        // Small delay to avoid rate limiting
        await page.waitForTimeout(1000);
    }

    await browser.close();

    // Save results
    const results = {
        timestamp: new Date().toISOString(),
        totalChecked: 135,
        foundArtists: Object.keys(artistData).length,
        artistMap: artistData,
        failedIds: failedIds
    };

    await fs.writeFile(
        path.join(__dirname, 'weverse-artists-map.json'),
        JSON.stringify(results, null, 2)
    );

    console.log('\n=== Summary ===');
    console.log(`Total artist pages found: ${Object.keys(artistData).length}`);
    console.log(`Failed to check: ${failedIds.length}`);
    
    console.log('\n=== Artist Mapping ===');
    Object.entries(artistData).forEach(([id, info]) => {
        console.log(`${id}: ${info.name} (${info.productCount} products, Pre-orders: ${info.hasPreOrders})`);
    });

    return results;
}

// Run the collector
collectWeverseArtists().then(results => {
    console.log('\nData collection complete! Results saved to weverse-artists-map.json');
}).catch(error => {
    console.error('Error collecting artist data:', error);
});