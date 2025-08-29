const puppeteer = require('puppeteer');
const fs = require('fs').promises;

async function analyzeWeversePages() {
    const browser = await puppeteer.launch({ 
        headless: false,
        args: ['--no-sandbox', '--disable-setuid-sandbox']
    });
    
    const testIds = [2, 3, 5, 7, 10]; // Test first few IDs
    const results = [];
    
    for (const id of testIds) {
        const page = await browser.newPage();
        
        try {
            console.log(`\n=== Analyzing artist ID: ${id} ===`);
            const url = `https://shop.weverse.io/en/shop/USD/artists/${id}`;
            
            await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });
            await page.waitForTimeout(3000);
            
            // Take screenshot for debugging
            await page.screenshot({ path: `artist-${id}-screenshot.png` });
            
            const pageInfo = await page.evaluate(() => {
                const info = {
                    title: document.title,
                    url: window.location.href,
                    h1Tags: [],
                    h2Tags: [],
                    classesWithArtist: [],
                    classesWithName: [],
                    allH1Classes: [],
                    metaTags: {},
                    breadcrumbs: [],
                    productCount: 0
                };
                
                // Get all h1 tags
                document.querySelectorAll('h1').forEach(h1 => {
                    info.h1Tags.push({
                        text: h1.textContent.trim(),
                        className: h1.className,
                        id: h1.id
                    });
                    if (h1.className) {
                        info.allH1Classes.push(h1.className);
                    }
                });
                
                // Get all h2 tags
                document.querySelectorAll('h2').forEach(h2 => {
                    info.h2Tags.push({
                        text: h2.textContent.trim(),
                        className: h2.className
                    });
                });
                
                // Find elements with class containing 'artist' or 'name'
                document.querySelectorAll('[class*="artist" i], [class*="name" i]').forEach(el => {
                    const text = el.textContent.trim();
                    if (text && text.length < 100 && text !== 'Products') {
                        if (el.className.toLowerCase().includes('artist')) {
                            info.classesWithArtist.push({
                                tag: el.tagName,
                                text: text,
                                className: el.className
                            });
                        }
                        if (el.className.toLowerCase().includes('name')) {
                            info.classesWithName.push({
                                tag: el.tagName,
                                text: text,
                                className: el.className
                            });
                        }
                    }
                });
                
                // Get meta tags
                document.querySelectorAll('meta[property], meta[name]').forEach(meta => {
                    const key = meta.getAttribute('property') || meta.getAttribute('name');
                    if (key && meta.content) {
                        info.metaTags[key] = meta.content;
                    }
                });
                
                // Get breadcrumbs
                const breadcrumbElements = document.querySelectorAll('[class*="breadcrumb" i] a, nav a');
                breadcrumbElements.forEach(link => {
                    const text = link.textContent.trim();
                    if (text) {
                        info.breadcrumbs.push(text);
                    }
                });
                
                // Count products
                info.productCount = document.querySelectorAll('[class*="product" i], a[href*="/product/"]').length;
                
                return info;
            });
            
            console.log('Page Title:', pageInfo.title);
            console.log('H1 Tags:', pageInfo.h1Tags);
            console.log('H2 Tags:', pageInfo.h2Tags);
            console.log('Elements with "artist" in class:', pageInfo.classesWithArtist.slice(0, 5));
            console.log('Elements with "name" in class:', pageInfo.classesWithName.slice(0, 5));
            console.log('Breadcrumbs:', pageInfo.breadcrumbs);
            console.log('Product Count:', pageInfo.productCount);
            
            results.push({
                id: id,
                url: url,
                ...pageInfo
            });
            
        } catch (error) {
            console.error(`Error analyzing artist ID ${id}:`, error.message);
        } finally {
            await page.close();
        }
        
        await new Promise(resolve => setTimeout(resolve, 2000));
    }
    
    await browser.close();
    
    // Save analysis results
    await fs.writeFile(
        'weverse-page-analysis.json',
        JSON.stringify(results, null, 2)
    );
    
    console.log('\n=== Analysis complete ===');
    console.log('Results saved to weverse-page-analysis.json');
}

analyzeWeversePages().catch(console.error);