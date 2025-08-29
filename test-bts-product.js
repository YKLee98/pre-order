const puppeteer = require('puppeteer');

async function testBTSProduct() {
    let browser;
    try {
        console.log('🚀 Testing BTS product scraping...\n');
        
        browser = await puppeteer.launch({
            headless: false, // Set to see what's happening
            args: [
                '--no-sandbox',
                '--disable-setuid-sandbox',
                '--window-size=1920,1080'
            ],
            defaultViewport: { width: 1920, height: 1080 }
        });
        
        const page = await browser.newPage();
        await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
        
        // Test the specific BTS product URL
        const url = 'https://shop.weverse.io/en/shop/USD/artists/2/sales/44471';
        console.log(`Navigating to: ${url}\n`);
        
        await page.goto(url, {
            waitUntil: 'networkidle0',
            timeout: 60000
        });
        
        console.log('Page loaded, waiting for content...\n');
        await page.waitForTimeout(5000);
        
        // Try to extract product data
        const productData = await page.evaluate(() => {
            const data = {
                title: '',
                price: '',
                images: [],
                found: false
            };
            
            // Try multiple selectors for title
            const titleSelectors = [
                'h1', 'h2', 
                '[class*="title"]',
                '[class*="Title"]',
                '[class*="product_name"]',
                '[class*="ProductName"]',
                '[data-testid*="title"]'
            ];
            
            for (const selector of titleSelectors) {
                const elements = document.querySelectorAll(selector);
                for (const el of elements) {
                    const text = el.textContent?.trim();
                    if (text && text.length > 5 && !data.title) {
                        data.title = text;
                        data.found = true;
                        break;
                    }
                }
            }
            
            // Try to find price
            document.querySelectorAll('*').forEach(el => {
                const text = el.textContent || '';
                if ((text.includes('$') || text.includes('USD')) && !data.price) {
                    const match = text.match(/\$?([\d,]+\.?\d*)\s*USD?/);
                    if (match) {
                        data.price = match[0];
                    }
                }
            });
            
            // Get all images
            document.querySelectorAll('img').forEach(img => {
                const src = img.src || img.getAttribute('data-src');
                if (src && src.startsWith('http') && !src.includes('logo')) {
                    data.images.push(src);
                }
            });
            
            // Debug: Get page structure
            data.debug = {
                bodyText: document.body.innerText.substring(0, 500),
                hasContent: document.body.innerText.length > 100,
                imageCount: document.querySelectorAll('img').length,
                linkCount: document.querySelectorAll('a').length
            };
            
            return data;
        });
        
        console.log('Product Data Found:');
        console.log('=====================================');
        console.log(`Title: ${productData.title || 'NOT FOUND'}`);
        console.log(`Price: ${productData.price || 'NOT FOUND'}`);
        console.log(`Images: ${productData.images.length} found`);
        if (productData.images.length > 0) {
            console.log(`First image: ${productData.images[0]}`);
        }
        console.log('\nDebug Info:');
        console.log(`Page has content: ${productData.debug.hasContent}`);
        console.log(`Total images on page: ${productData.debug.imageCount}`);
        console.log(`Total links on page: ${productData.debug.linkCount}`);
        console.log(`\nFirst 500 chars of page text:`);
        console.log(productData.debug.bodyText);
        
        // Check if we need to handle region/language selection
        const needsRegion = await page.evaluate(() => {
            const text = document.body.innerText.toLowerCase();
            return text.includes('select region') || text.includes('choose country') || text.includes('select your region');
        });
        
        if (needsRegion) {
            console.log('\n⚠️ Page requires region selection!');
            console.log('Trying to select USD/English...');
            
            // Try to click USD or United States
            await page.evaluate(() => {
                const links = document.querySelectorAll('a, button');
                for (const link of links) {
                    const text = link.textContent || '';
                    if (text.includes('USD') || text.includes('United States') || text.includes('English')) {
                        link.click();
                        return true;
                    }
                }
                return false;
            });
            
            await page.waitForTimeout(3000);
        }
        
        // Take a screenshot for debugging
        await page.screenshot({ path: 'bts-product-debug.png' });
        console.log('\n📸 Screenshot saved as bts-product-debug.png');
        
    } catch (error) {
        console.error('Error:', error);
    } finally {
        if (browser) {
            await browser.close();
        }
    }
}

testBTSProduct().catch(console.error);