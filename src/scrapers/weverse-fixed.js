const puppeteer = require('puppeteer');
const logger = require('../utils/logger');

class WeverseFixedScraper {
    constructor() {
        this.baseUrl = 'https://shop.weverse.io';
        this.browser = null;
        this.page = null;
    }

    async initBrowser() {
        this.browser = await puppeteer.launch({
            headless: false,
            args: [
                '--no-sandbox',
                '--disable-setuid-sandbox',
                '--disable-blink-features=AutomationControlled',
                '--window-size=1920,1080'
            ],
            defaultViewport: null
        });
        
        this.page = await this.browser.newPage();
        await this.page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36');
    }

    async closeBrowser() {
        if (this.browser) {
            await this.browser.close();
        }
    }

    async scrapePreOrders() {
        const allProducts = [];
        
        try {
            await this.initBrowser();
            logger.info('Starting Weverse scraping with fixed scraper...');

            // Go to main page first
            await this.page.goto(this.baseUrl, {
                waitUntil: 'networkidle2',
                timeout: 60000
            });
            
            await this.page.waitForTimeout(3000);

            // Try to find some actual product links
            const productUrls = [
                'https://shop.weverse.io/en/shop/GL_USD/artists/2/sales/44471',  // BTS MUSE LP
                // Add more known URLs here
            ];

            // Also try to find products from the page
            const foundLinks = await this.page.evaluate(() => {
                const links = [];
                document.querySelectorAll('a[href*="/sales/"], a[href*="/product/"]').forEach(link => {
                    if (link.href) {
                        links.push(link.href);
                    }
                });
                return links.slice(0, 5); // Get first 5
            });

            productUrls.push(...foundLinks);

            // Scrape each product
            for (const url of productUrls.slice(0, 3)) { // Limit to 3 for testing
                try {
                    const product = await this.scrapeProductDetail(url);
                    if (product) {
                        allProducts.push(product);
                    }
                } catch (error) {
                    logger.error(`Error scraping ${url}:`, error.message);
                }
            }

        } catch (error) {
            logger.error('Error in scrapePreOrders:', error);
        } finally {
            await this.closeBrowser();
        }

        logger.info(`Found ${allProducts.length} products`);
        return allProducts;
    }

    async scrapeProductDetail(url) {
        try {
            logger.info(`Scraping: ${url}`);
            
            await this.page.goto(url, {
                waitUntil: 'networkidle0',
                timeout: 60000
            });

            // Wait for content
            await this.page.waitForTimeout(8000);

            // Scroll to load images
            await this.page.evaluate(() => {
                window.scrollTo(0, document.body.scrollHeight / 2);
            });
            await this.page.waitForTimeout(2000);
            
            await this.page.evaluate(() => {
                window.scrollTo(0, document.body.scrollHeight);
            });
            await this.page.waitForTimeout(2000);

            // Get all data
            const productData = await this.page.evaluate(() => {
                const data = {
                    title: '',
                    price: '',
                    images: [],
                    description: '',
                    artist: ''
                };

                // Get title
                const titleEl = document.querySelector('h1, h2, [class*="title"]:not([class*="weverse"]), [class*="Title"]:not([class*="Weverse"])');
                if (titleEl) {
                    data.title = titleEl.textContent.trim();
                }

                // Get price - look for Won symbol EVERYWHERE
                const allTextNodes = [];
                const walker = document.createTreeWalker(
                    document.body,
                    NodeFilter.SHOW_TEXT,
                    null,
                    false
                );
                
                let node;
                while (node = walker.nextNode()) {
                    const text = node.textContent.trim();
                    if (text.includes('₩') && text.length < 50) {
                        allTextNodes.push(text);
                    }
                }

                // Find the most likely price
                for (const text of allTextNodes) {
                    const match = text.match(/₩\s?([\d,]+)/);
                    if (match) {
                        const priceNum = parseInt(match[1].replace(/,/g, ''));
                        if (priceNum > 1000 && priceNum < 1000000) {
                            data.price = match[0]; // Keep the full price with symbol
                            data.priceKRW = priceNum;
                            // Convert to USD (approximate)
                            data.priceUSD = (priceNum / 1300).toFixed(2);
                            break;
                        }
                    }
                }

                // Get ALL images
                const imageSet = new Set();
                
                // Method 1: Regular img tags
                document.querySelectorAll('img').forEach(img => {
                    [img.src, img.getAttribute('data-src'), img.getAttribute('data-lazy'), 
                     img.getAttribute('srcset')].forEach(src => {
                        if (src && src.includes('http') && 
                            (src.includes('weverse') || src.includes('cdn')) &&
                            !src.includes('logo') && !src.includes('icon')) {
                            // Clean srcset
                            if (src.includes(' ')) {
                                src = src.split(' ')[0];
                            }
                            imageSet.add(src);
                        }
                    });
                });

                // Method 2: Background images
                document.querySelectorAll('[style*="background-image"]').forEach(el => {
                    const style = el.getAttribute('style');
                    const match = style.match(/url\(['"]?([^'")]+)/);
                    if (match && match[1].includes('http')) {
                        imageSet.add(match[1]);
                    }
                });

                data.images = Array.from(imageSet);

                // Get artist from URL or page
                const urlMatch = window.location.href.match(/artists\/(\d+)/);
                if (urlMatch) {
                    const artistMap = {
                        '2': 'BTS',
                        '3': 'SEVENTEEN',
                        '4': 'TXT',
                        '5': 'ENHYPEN',
                        '7': 'fromis_9',
                        '8': 'LE SSERAFIM',
                        '9': 'NewJeans',
                        '10': 'BOYNEXTDOOR',
                        '11': 'ZEROBASEONE'
                    };
                    data.artist = artistMap[urlMatch[1]] || 'Unknown';
                }

                // Check if pre-order
                const bodyText = document.body.innerText || '';
                data.isPreOrder = bodyText.includes('예약') || 
                                 bodyText.toLowerCase().includes('pre-order') ||
                                 bodyText.toLowerCase().includes('pre order');

                return data;
            });

            // Format for system
            const product = {
                title: productData.title || 'Unknown Product',
                vendor: '[PRE-ORDER]',
                productType: productData.title?.toLowerCase().includes('album') ? 'Album' : 'MD',
                artist: productData.artist || 'Unknown',
                groupName: productData.artist || 'Unknown',
                tags: ['pre-order', productData.artist || 'Unknown'],
                price: productData.priceUSD || '39.99',
                originalPrice: productData.price || '',
                images: productData.images || [],
                description: `Pre-order item from Weverse Shop`,
                sourceUrl: url,
                source: 'weverse',
                inventoryQuantity: 999999,
                trackInventory: false,
                status: 'pending',
                scrapedAt: new Date().toISOString()
            };

            // Add proper tags
            if (product.productType === 'Album') {
                product.tags.push('[PO-Album]');
            } else {
                product.tags.push('[PO-MD]');
            }

            // Format title
            product.formattedTitle = `[Pre-order] ${product.artist} Official ${product.productType} ${product.title}`;

            logger.info(`Scraped: ${product.formattedTitle}`);
            logger.info(`Price: ${product.originalPrice} (USD $${product.price})`);
            logger.info(`Images: ${product.images.length}`);

            return product;

        } catch (error) {
            logger.error(`Error scraping product ${url}:`, error);
            return null;
        }
    }

    async scrapeByArtist(artistName) {
        // This would search for specific artist products
        // For now, just use the general scrape
        return this.scrapePreOrders();
    }
}

module.exports = WeverseFixedScraper;