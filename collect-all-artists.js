const puppeteer = require('puppeteer');
const fs = require('fs').promises;
const path = require('path');

async function collectAllArtists() {
    console.log('Starting Weverse artist collection...');
    const browser = await puppeteer.launch({
        headless: 'new',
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

    // Test artist IDs from 2 to 300
    for (let artistId = 2; artistId <= 300; artistId++) {
        const url = `https://shop.weverse.io/en/shop/GL_USD/artists/${artistId}`;
        
        try {
            console.log(`Checking artist ID ${artistId}...`);
            
            const response = await page.goto(url, {
                waitUntil: 'networkidle2',
                timeout: 30000
            });

            // Check if page loads successfully
            if (response && response.status() === 200) {
                await page.waitForTimeout(2000);

                // Extract artist information
                const artistInfo = await page.evaluate((id) => {
                    const info = {
                        id: id,
                        name: null,
                        hasProducts: false,
                        productCount: 0,
                        hasPreOrders: false
                    };

                    // Try to find artist name from various sources
                    const nameSelectors = [
                        'h1', 
                        'h2',
                        '[class*="artist-name"]',
                        '[class*="ArtistName"]',
                        '[class*="artist_name"]',
                        '[class*="shop-title"]',
                        '[class*="ShopTitle"]',
                        'title'
                    ];

                    for (const selector of nameSelectors) {
                        const elements = document.querySelectorAll(selector);
                        for (const el of elements) {
                            const text = el.textContent || el.innerText || '';
                            // Filter out generic text
                            if (text && !text.includes('Weverse Shop') && !text.includes('Loading') && text.length < 50) {
                                info.name = text.trim();
                                break;
                            }
                        }
                        if (info.name) break;
                    }

                    // If no name found, check page title
                    if (!info.name) {
                        const title = document.title;
                        if (title && !title.includes('Weverse Shop')) {
                            const match = title.match(/^([^-|]+)/);
                            if (match) {
                                info.name = match[1].trim();
                            }
                        }
                    }

                    // Check for products
                    const productLinks = document.querySelectorAll('a[href*="/sales/"]');
                    info.hasProducts = productLinks.length > 0;
                    info.productCount = productLinks.length;

                    // Check for pre-orders
                    const pageText = document.body.innerText || '';
                    info.hasPreOrders = 
                        pageText.includes('PRE-ORDER') || 
                        pageText.includes('Pre-order') ||
                        pageText.includes('pre-order') ||
                        pageText.includes('예약') ||
                        pageText.includes('선주문') ||
                        !!document.querySelector('[class*="preorder"], [class*="pre-order"]');

                    return info;
                }, artistId);

                if (artistInfo.name || artistInfo.hasProducts) {
                    artistData[artistId] = artistInfo;
                    console.log(`✓ Found artist ID ${artistId}: ${artistInfo.name || 'Unknown'} (${artistInfo.productCount} products, Pre-orders: ${artistInfo.hasPreOrders})`);
                } else {
                    console.log(`✗ No artist found at ID ${artistId}`);
                }
            } else {
                console.log(`✗ Failed to load ID ${artistId} (Status: ${response?.status()})`);
                failedIds.push(artistId);
            }
        } catch (error) {
            console.log(`✗ Error checking ID ${artistId}: ${error.message}`);
            failedIds.push(artistId);
        }

        // Small delay to avoid rate limiting
        if (artistId % 10 === 0) {
            console.log(`Progress: ${artistId}/300 checked...`);
            await page.waitForTimeout(1000);
        }
    }

    await browser.close();

    // Save the collected data
    const outputPath = path.join(__dirname, 'weverse-artists-complete.json');
    await fs.writeFile(outputPath, JSON.stringify({
        collectedAt: new Date().toISOString(),
        totalChecked: 299,
        artistsFound: Object.keys(artistData).length,
        artists: artistData,
        failedIds: failedIds
    }, null, 2));

    console.log('\n=== Collection Complete ===');
    console.log(`Artists found: ${Object.keys(artistData).length}`);
    console.log(`Failed IDs: ${failedIds.length}`);
    console.log(`Data saved to: ${outputPath}`);

    // Display summary
    console.log('\n=== Artists with Pre-orders ===');
    Object.entries(artistData).forEach(([id, info]) => {
        if (info.hasPreOrders) {
            console.log(`- ${info.name || 'Unknown'} (ID: ${id}) - ${info.productCount} products`);
        }
    });

    return artistData;
}

// Run the collection
collectAllArtists().catch(console.error);