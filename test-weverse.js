const puppeteer = require('puppeteer');

async function testWeverseScraper() {
    let browser;
    try {
        console.log('Starting Weverse scraper test...');
        
        browser = await puppeteer.launch({
            headless: false, // 브라우저 창을 보여줌
            args: ['--no-sandbox', '--disable-setuid-sandbox']
        });
        
        const page = await browser.newPage();
        await page.setViewport({ width: 1920, height: 1080 });
        
        // User-Agent 설정
        await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
        
        console.log('Navigating to Weverse Shop...');
        const url = 'https://shop.weverse.io/en/shop/GL_USD/artists';
        
        try {
            await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 });
            console.log('Page loaded successfully');
            
            // 페이지가 로드될 때까지 대기
            await page.waitForTimeout(5000);
            
            // 현재 페이지 URL 확인
            const currentUrl = page.url();
            console.log('Current URL:', currentUrl);
            
            // 페이지 제목 확인
            const title = await page.title();
            console.log('Page title:', title);
            
            // 스크롤을 내려서 더 많은 제품 로드
            console.log('Scrolling page...');
            await page.evaluate(() => {
                return new Promise((resolve) => {
                    let totalHeight = 0;
                    const distance = 100;
                    const timer = setInterval(() => {
                        const scrollHeight = document.body.scrollHeight;
                        window.scrollBy(0, distance);
                        totalHeight += distance;
                        
                        if(totalHeight >= scrollHeight){
                            clearInterval(timer);
                            resolve();
                        }
                    }, 100);
                });
            });
            
            await page.waitForTimeout(3000);
            
            // 제품 찾기 - 다양한 선택자 시도
            console.log('Looking for products...');
            
            const selectors = [
                '[data-testid*="product"]',
                '[class*="ProductCard"]',
                '[class*="product-card"]',
                '[class*="item-card"]',
                'article',
                'a[href*="/product/"]',
                '[class*="grid"] > div > a',
                '[class*="list"] > div > a'
            ];
            
            let products = [];
            
            for (const selector of selectors) {
                console.log(`Trying selector: ${selector}`);
                const elements = await page.$$(selector);
                console.log(`Found ${elements.length} elements with selector: ${selector}`);
                
                if (elements.length > 0) {
                    // 첫 번째로 찾은 선택자 사용
                    products = await page.evaluate((sel) => {
                        const items = [];
                        const elements = document.querySelectorAll(sel);
                        
                        elements.forEach((el, index) => {
                            if (index < 5) { // 처음 5개만 테스트
                                const text = el.textContent || '';
                                const href = el.href || el.querySelector('a')?.href || '';
                                items.push({
                                    text: text.substring(0, 100),
                                    href: href
                                });
                            }
                        });
                        
                        return items;
                    }, selector);
                    
                    if (products.length > 0) {
                        console.log('Found products:');
                        products.forEach(p => console.log(' -', p.text.substring(0, 50)));
                        break;
                    }
                }
            }
            
            // HTML 구조 확인
            if (products.length === 0) {
                console.log('\nNo products found. Checking HTML structure...');
                const html = await page.content();
                console.log('HTML length:', html.length);
                
                // 특정 키워드 찾기
                const hasProducts = html.includes('product') || html.includes('item') || html.includes('artist');
                console.log('Contains product keywords:', hasProducts);
                
                // 페이지 스크린샷 저장
                await page.screenshot({ path: 'weverse-debug.png', fullPage: false });
                console.log('Screenshot saved as weverse-debug.png');
            }
            
        } catch (error) {
            console.error('Navigation error:', error.message);
            
            // 대체 URL 시도
            const altUrl = 'https://shop.weverse.io';
            console.log(`Trying alternative URL: ${altUrl}`);
            await page.goto(altUrl, { waitUntil: 'networkidle2', timeout: 60000 });
            await page.waitForTimeout(3000);
            
            // 스크린샷 저장
            await page.screenshot({ path: 'weverse-alt.png', fullPage: false });
            console.log('Alternative screenshot saved');
        }
        
    } catch (error) {
        console.error('Test failed:', error);
    } finally {
        if (browser) {
            console.log('\nPress Enter to close browser...');
            await new Promise(resolve => {
                process.stdin.once('data', resolve);
            });
            await browser.close();
        }
    }
}

testWeverseScraper();