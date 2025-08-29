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
        headless: false,
        args: ['--no-sandbox', '--disable-setuid-sandbox']
    });
    
    const artistMap = {};
    
    for (const id of artistIds) {
        const page = await browser.newPage();
        
        try {
            console.log(`Processing artist ID: ${id}`);
            const url = `https://shop.weverse.io/en/shop/USD/artists/${id}`;
            
            await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });
            await page.waitForTimeout(2000);
            
            // Get artist name from the page
            const artistInfo = await page.evaluate(() => {
                // Try multiple selectors to find artist name
                const nameSelectors = [
                    'h1.sc-ecd90157-2',
                    'h1[class*="artist-name"]',
                    'h1[class*="ArtistName"]',
                    '.artist-header h1',
                    'h1'
                ];
                
                let artistName = null;
                for (const selector of nameSelectors) {
                    const element = document.querySelector(selector);
                    if (element && element.textContent) {
                        const text = element.textContent.trim();
                        // Avoid "Products" text
                        if (text && text !== 'Products' && !text.includes('Products')) {
                            artistName = text;
                            break;
                        }
                    }
                }
                
                // If still no name, check meta tags or breadcrumbs
                if (!artistName) {
                    const breadcrumb = document.querySelector('[class*="breadcrumb"]');
                    if (breadcrumb) {
                        const links = breadcrumb.querySelectorAll('a');
                        if (links.length > 0) {
                            const lastLink = links[links.length - 1];
                            const text = lastLink.textContent.trim();
                            if (text && text !== 'Products') {
                                artistName = text;
                            }
                        }
                    }
                }
                
                // Get product count
                const productElements = document.querySelectorAll('[class*="ProductCard"], [class*="product-card"], a[href*="/product/"]');
                
                return {
                    name: artistName,
                    productCount: productElements.length
                };
            });
            
            if (artistInfo.name && artistInfo.name !== 'Products') {
                artistMap[id] = {
                    id: id,
                    name: artistInfo.name,
                    url: url,
                    productCount: artistInfo.productCount,
                    active: true
                };
                console.log(`✓ Artist ID ${id}: ${artistInfo.name} (${artistInfo.productCount} products)`);
            } else {
                console.log(`✗ Artist ID ${id}: Could not find valid artist name or page is empty`);
                artistMap[id] = {
                    id: id,
                    name: null,
                    url: url,
                    productCount: 0,
                    active: false
                };
            }
            
        } catch (error) {
            console.error(`Error processing artist ID ${id}:`, error.message);
            artistMap[id] = {
                id: id,
                name: null,
                url: `https://shop.weverse.io/en/shop/USD/artists/${id}`,
                productCount: 0,
                active: false,
                error: error.message
            };
        } finally {
            await page.close();
        }
        
        // Small delay between requests
        await new Promise(resolve => setTimeout(resolve, 1000));
    }
    
    await browser.close();
    
    // Save the mapping
    await fs.writeFile(
        'weverse-artists-mapping.json',
        JSON.stringify(artistMap, null, 2)
    );
    
    // Create a simplified active artists list
    const activeArtists = Object.values(artistMap)
        .filter(artist => artist.active && artist.name)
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