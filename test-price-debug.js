const puppeteer = require('puppeteer');

async function testPriceExtraction() {
    const browser = await puppeteer.launch({
        headless: false,
        executablePath: 'C:\\Users\\yukyu\\.cache\\puppeteer\\chrome\\win64-121.0.6167.85\\chrome-win64\\chrome.exe',
    });
    
    const page = await browser.newPage();
    
    // Test URL - BTS product
    const url = 'https://shop.weverse.io/en/shop/USD/artists/2/sales/44471';
    
    console.log('Navigating to:', url);
    await page.goto(url, { waitUntil: 'networkidle2' });
    
    await page.waitForTimeout(3000);
    
    // Try different methods to find price
    const priceData = await page.evaluate(() => {
        const results = {
            methods: [],
            allPriceTexts: []
        };
        
        // Method 1: Find all elements with price-like text
        const allElements = document.querySelectorAll('*');
        allElements.forEach(el => {
            const text = el.textContent || '';
            if (text.match(/\$[\d,]+\.?\d*/)) {
                const classes = el.className || 'no-class';
                const tag = el.tagName.toLowerCase();
                results.allPriceTexts.push({
                    text: text.trim().substring(0, 100),
                    tag: tag,
                    classes: classes
                });
            }
        });
        
        // Method 2: Check specific selectors
        const selectors = [
            '[class*="price"]',
            '[class*="Price"]',
            '[class*="cost"]',
            '[class*="Cost"]',
            '[class*="amount"]',
            '[class*="Amount"]',
            'span[class*="text-"]',
            'div[class*="text-"]',
            'p[class*="text-"]'
        ];
        
        selectors.forEach(selector => {
            try {
                const elements = document.querySelectorAll(selector);
                elements.forEach(el => {
                    const text = el.textContent || '';
                    if (text.includes('$') || text.includes('USD')) {
                        results.methods.push({
                            selector: selector,
                            text: text.trim(),
                            classes: el.className
                        });
                    }
                });
            } catch (e) {}
        });
        
        return results;
    });
    
    console.log('\n=== All Price-like Texts Found ===');
    priceData.allPriceTexts.forEach(item => {
        console.log(`Tag: ${item.tag}, Classes: ${item.classes}`);
        console.log(`Text: ${item.text}`);
        console.log('---');
    });
    
    console.log('\n=== Selector Results ===');
    priceData.methods.forEach(item => {
        console.log(`Selector: ${item.selector}`);
        console.log(`Classes: ${item.classes}`);
        console.log(`Text: ${item.text}`);
        console.log('---');
    });
    
    // Wait for manual inspection
    console.log('\nCheck the browser window for the actual price location...');
    await page.waitForTimeout(30000);
    
    await browser.close();
}

testPriceExtraction().catch(console.error);