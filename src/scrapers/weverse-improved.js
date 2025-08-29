const puppeteer = require('puppeteer');
const logger = require('../utils/logger');

class WeverseImprovedScraper {
    constructor() {
        this.baseUrl = 'https://shop.weverse.io';
        this.browser = null;
        this.page = null;
    }

    async initBrowser() {
        this.browser = await puppeteer.launch({
            headless: false, // Set to false to see what's happening
            args: [
                '--no-sandbox',
                '--disable-setuid-sandbox',
                '--disable-blink-features=AutomationControlled',
                '--window-size=1920,1080',
                '--user-agent=Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
            ],
            defaultViewport: { width: 1920, height: 1080 }
        });
        
        this.page = await this.browser.newPage();
        await this.page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
        
        // Set extra headers to bypass detection
        await this.page.setExtraHTTPHeaders({
            'Accept-Language': 'en-US,en;q=0.9',
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
            'Accept-Encoding': 'gzip, deflate, br',
            'Connection': 'keep-alive',
            'Upgrade-Insecure-Requests': '1'
        });

        // Override navigator properties to avoid detection
        await this.page.evaluateOnNewDocument(() => {
            Object.defineProperty(navigator, 'webdriver', {
                get: () => false,
            });
            Object.defineProperty(navigator, 'plugins', {
                get: () => [1, 2, 3, 4, 5],
            });
            Object.defineProperty(navigator, 'languages', {
                get: () => ['en-US', 'en'],
            });
        });
    }

    async closeBrowser() {
        if (this.browser) {
            await this.browser.close();
        }
    }

    async scrapeByArtist(artistName, options = {}) {
        const allProducts = [];
        
        try {
            await this.initBrowser();
            logger.info(`Starting Weverse scraping for artist: ${artistName}`);

            // Artist ID mapping
            const artistMap = {
                'BTS': '2',
                'SEVENTEEN': '3',
                'TXT': '4',
                'ENHYPEN': '5',
                'NMIXX': '6',
                'fromis_9': '7',
                'LE SSERAFIM': '8',
                'NewJeans': '9',
                'BOYNEXTDOOR': '10',
                'ZEROBASEONE': '11',
                'TWS': '12',
                'ILLIT': '13',
                '&TEAM': '14',
                'KATSEYE': '15',
                'NCT DREAM': '16',
                'NCT 127': '17',
                'WayV': '18',
                'NCT': '19'
            };

            const artistId = artistMap[artistName];
            if (!artistId) {
                logger.warn(`Artist ${artistName} not found in Weverse mapping`);
                return [];
            }

            // Go directly to artist shop with pre-order filter
            const artistUrl = `${this.baseUrl}/en/shop/GL_USD/artists/${artistId}/sales?salesType=PRE_ORDER`;
            logger.info(`Navigating to: ${artistUrl}`);
            
            await this.page.goto(artistUrl, {
                waitUntil: 'networkidle0',
                timeout: 60000
            });
            
            // Wait for products to load
            await this.page.waitForTimeout(5000);

            // Scroll to load more products
            await this.autoScroll(this.page);

            // Get all product links
            const productData = await this.page.evaluate(() => {
                const products = [];
                
                // Find all product cards/items
                const productCards = document.querySelectorAll('a[href*="/sales/"], [class*="product"], [class*="item"]');
                
                productCards.forEach(card => {
                    const product = {};
                    
                    // Get link
                    if (card.href && card.href.includes('/sales/')) {
                        product.url = card.href;
                    } else {
                        const linkEl = card.querySelector('a[href*="/sales/"]');
                        if (linkEl) product.url = linkEl.href;
                    }
                    
                    // Get title
                    const titleSelectors = ['[class*="title"]', '[class*="name"]', 'h3', 'h4', 'p'];
                    for (const selector of titleSelectors) {
                        const titleEl = card.querySelector(selector);
                        if (titleEl && titleEl.textContent.trim() && !product.title) {
                            product.title = titleEl.textContent.trim();
                        }
                    }
                    
                    // Get price
                    const priceSelectors = ['[class*="price"]', '[class*="amount"]', 'span', 'div'];
                    for (const selector of priceSelectors) {
                        const priceEls = card.querySelectorAll(selector);
                        priceEls.forEach(el => {
                            const text = el.textContent || '';
                            if (text.includes('₩') && !product.price) {
                                product.price = text.trim();
                            }
                        });
                    }
                    
                    // Get image
                    const imgEl = card.querySelector('img');
                    if (imgEl) {
                        product.image = imgEl.src || imgEl.getAttribute('data-src') || imgEl.getAttribute('data-lazy-src');
                    }
                    
                    if (product.url) {
                        products.push(product);
                    }
                });
                
                return products;
            });

            logger.info(`Found ${productData.length} products on listing page`);

            // Process each product
            for (const item of productData.slice(0, options.limit || 5)) {
                try {
                    const product = await this.scrapeProductDetail(item.url, {
                        quickInfo: item,
                        artist: artistName
                    });
                    if (product) {
                        allProducts.push(product);
                    }
                } catch (error) {
                    logger.error(`Error scraping product ${item.url}:`, error.message);
                }
            }

        } catch (error) {
            logger.error(`Error scraping artist ${artistName}:`, error);
        } finally {
            await this.closeBrowser();
        }

        return allProducts;
    }

    async scrapeProductDetail(url, context = {}) {
        try {
            logger.info(`Scraping product: ${url}`);
            
            await this.page.goto(url, {
                waitUntil: 'networkidle0',
                timeout: 60000
            });

            // Wait for content to load
            await this.page.waitForTimeout(3000);

            // Scroll to trigger lazy loading
            await this.autoScroll(this.page);

            // Extract comprehensive product data
            const productData = await this.page.evaluate(() => {
                const data = {
                    title: '',
                    price: 0,
                    priceText: '',
                    images: [],
                    description: '',
                    details: [],
                    isPreOrder: false,
                    releaseDate: '',
                    shippingDate: ''
                };

                // Get title - comprehensive search
                const titleSelectors = [
                    'h1', 'h2',
                    '[class*="ProductTitle"]',
                    '[class*="product-title"]',
                    '[class*="item_title"]',
                    '[class*="item-title"]',
                    '[class*="Title__"]',
                    '[data-testid*="title"]'
                ];
                
                for (const selector of titleSelectors) {
                    const elements = document.querySelectorAll(selector);
                    for (const el of elements) {
                        const text = el.textContent.trim();
                        if (text && text.length > 5 && !data.title) {
                            data.title = text;
                            break;
                        }
                    }
                    if (data.title) break;
                }

                // Get all prices on page
                const priceTexts = [];
                document.querySelectorAll('*').forEach(el => {
                    const text = el.textContent || '';
                    if (text.includes('₩') && text.length < 50) {
                        const matches = text.match(/₩\s?([\d,]+)/g);
                        if (matches) {
                            matches.forEach(match => priceTexts.push(match));
                        }
                    }
                });

                // Find the most likely product price
                const priceNumbers = priceTexts.map(text => {
                    const match = text.match(/₩\s?([\d,]+)/);
                    if (match) {
                        return {
                            text: text,
                            number: parseInt(match[1].replace(/,/g, ''))
                        };
                    }
                }).filter(p => p && p.number >= 5000 && p.number <= 500000);

                if (priceNumbers.length > 0) {
                    // Get the first reasonable price
                    const mainPrice = priceNumbers[0];
                    data.price = mainPrice.number;
                    data.priceText = mainPrice.text;
                }

                // Get all images
                const imageSet = new Set();
                
                // Method 1: All img tags
                document.querySelectorAll('img').forEach(img => {
                    const sources = [
                        img.src,
                        img.getAttribute('data-src'),
                        img.getAttribute('data-lazy-src'),
                        img.getAttribute('data-original'),
                        img.currentSrc
                    ];
                    
                    sources.forEach(src => {
                        if (src && src.startsWith('http')) {
                            // Filter out small images and icons
                            if (!src.includes('32x32') && 
                                !src.includes('64x64') && 
                                !src.includes('16x16') &&
                                !src.includes('logo') &&
                                !src.includes('icon') &&
                                !src.includes('badge') &&
                                !src.includes('button') &&
                                !src.includes('arrow') &&
                                !src.includes('cart')) {
                                imageSet.add(src.split('?')[0]); // Remove query parameters
                            }
                        }
                    });
                });

                // Method 2: Background images
                document.querySelectorAll('[style*="background-image"]').forEach(el => {
                    const style = el.getAttribute('style') || '';
                    const matches = style.match(/url\(['"]?([^'")]+)/);
                    if (matches && matches[1]) {
                        const url = matches[1];
                        if (url.startsWith('http') && !url.includes('logo') && !url.includes('icon')) {
                            imageSet.add(url.split('?')[0]);
                        }
                    }
                });

                // Method 3: Picture sources
                document.querySelectorAll('picture source').forEach(source => {
                    const srcset = source.getAttribute('srcset');
                    if (srcset) {
                        const urls = srcset.split(',').map(s => s.trim().split(' ')[0]);
                        urls.forEach(url => {
                            if (url.startsWith('http')) {
                                imageSet.add(url.split('?')[0]);
                            }
                        });
                    }
                });

                data.images = Array.from(imageSet);

                // Get description and details
                const descSelectors = [
                    '[class*="description"]',
                    '[class*="Description"]',
                    '[class*="detail"]',
                    '[class*="Detail"]',
                    '[class*="info"]',
                    '[class*="Info"]'
                ];

                descSelectors.forEach(selector => {
                    document.querySelectorAll(selector).forEach(el => {
                        const text = el.textContent.trim();
                        if (text && text.length > 20) {
                            data.details.push(text);
                        }
                    });
                });

                // Check for pre-order status and dates
                const pageText = document.body.innerText.toLowerCase();
                data.isPreOrder = pageText.includes('pre-order') || 
                                 pageText.includes('pre order') ||
                                 pageText.includes('preorder') ||
                                 pageText.includes('예약');

                // Look for dates
                const datePatterns = [
                    /release.*?(\d{4}[.\-/]\d{1,2}[.\-/]\d{1,2})/i,
                    /ship.*?(\d{4}[.\-/]\d{1,2}[.\-/]\d{1,2})/i,
                    /(\d{4}[.\-/]\d{1,2}[.\-/]\d{1,2})/
                ];

                for (const pattern of datePatterns) {
                    const match = pageText.match(pattern);
                    if (match) {
                        if (pattern.toString().includes('release') && !data.releaseDate) {
                            data.releaseDate = match[1];
                        } else if (pattern.toString().includes('ship') && !data.shippingDate) {
                            data.shippingDate = match[1];
                        }
                    }
                }

                return data;
            });

            // Use context info if main extraction failed
            if (!productData.title && context.quickInfo) {
                productData.title = context.quickInfo.title;
            }
            if (!productData.price && context.quickInfo && context.quickInfo.price) {
                const match = context.quickInfo.price.match(/₩\s?([\d,]+)/);
                if (match) {
                    productData.price = parseInt(match[1].replace(/,/g, ''));
                    productData.priceText = context.quickInfo.price;
                }
            }
            if (productData.images.length === 0 && context.quickInfo && context.quickInfo.image) {
                productData.images = [context.quickInfo.image];
            }

            // Convert price from KRW to USD (approximate)
            const priceUSD = productData.price ? (productData.price / 1300).toFixed(2) : '29.99';

            // Determine product type
            const productType = this.determineProductType(productData.title);
            const isAlbum = productType === 'Album';

            // Format the final product
            const product = {
                // Title format: [Pre-order] Artist Event Official MD/Album Product Name
                title: this.formatTitle(productData, context.artist, productType),
                formattedTitle: this.formatTitle(productData, context.artist, productType),
                vendor: '[PRE-ORDER]',
                productType: productType,
                artist: context.artist || 'Various',
                groupName: context.artist || 'Various',
                tags: [
                    'pre-order',
                    context.artist || 'K-pop',
                    isAlbum ? '[PO-Album]' : '[PO-MD]',
                    'weverse',
                    'official'
                ],
                price: priceUSD,
                comparePrice: (parseFloat(priceUSD) * 1.2).toFixed(2), // 20% markup for compare price
                originalPrice: productData.priceText || `₩${productData.price}`,
                originalPriceKRW: productData.price,
                images: productData.images,
                description: this.formatDescription(productData),
                bodyHtml: this.formatBodyHtml(productData),
                sourceUrl: url,
                source: 'weverse',
                inventoryQuantity: 999999,
                trackInventory: false,
                status: 'pending',
                isPreOrder: true,
                releaseDate: productData.releaseDate,
                shippingDate: productData.shippingDate,
                scrapedAt: new Date().toISOString()
            };

            logger.info(`Successfully scraped: ${product.title}`);
            logger.info(`Price: ${product.originalPrice} (USD $${product.price})`);
            logger.info(`Images found: ${product.images.length}`);

            return product;

        } catch (error) {
            logger.error(`Error scraping product detail ${url}:`, error);
            return null;
        }
    }

    formatTitle(productData, artist, productType) {
        const isAlbum = productType === 'Album';
        const typeLabel = isAlbum ? 'Official Album' : 'Official MD';
        
        // Extract event name if possible
        let eventName = '';
        if (productData.title) {
            // Common event patterns
            if (productData.title.includes('TOUR')) {
                eventName = 'TOUR';
            } else if (productData.title.includes('FESTA')) {
                eventName = 'FESTA';
            } else if (productData.title.includes('CONCERT')) {
                eventName = 'CONCERT';
            } else if (productData.title.includes('FANMEETING')) {
                eventName = 'FANMEETING';
            }
        }

        const parts = [
            '[Pre-order]',
            artist || 'K-pop',
            eventName,
            typeLabel,
            productData.title || 'Special Edition'
        ].filter(p => p); // Remove empty parts

        return parts.join(' ');
    }

    formatDescription(productData) {
        const parts = [];
        
        if (productData.isPreOrder) {
            parts.push('<Notice> These are pre-order items.');
            
            if (productData.releaseDate) {
                parts.push(`The Arrival Date: Around ${productData.releaseDate}`);
            }
            
            if (productData.shippingDate) {
                parts.push(`Our-Shipment Date: Scheduled to send on ${productData.shippingDate}`);
            }
        }
        
        if (productData.details && productData.details.length > 0) {
            parts.push('', 'Product Details:', ...productData.details.slice(0, 3));
        }
        
        return parts.join('\n');
    }

    formatBodyHtml(productData) {
        let html = '<div class="product-description">';
        
        if (productData.isPreOrder) {
            html += '<p><strong>&lt;Notice&gt;</strong> These are pre-order items.</p>';
            
            if (productData.releaseDate) {
                html += `<p><strong>The Arrival Date:</strong> Around ${productData.releaseDate}</p>`;
            }
            
            if (productData.shippingDate) {
                html += `<p><strong>Our-Shipment Date:</strong> Scheduled to send on ${productData.shippingDate}</p>`;
            }
        }
        
        if (productData.details && productData.details.length > 0) {
            html += '<h3>Product Details:</h3><ul>';
            productData.details.slice(0, 5).forEach(detail => {
                html += `<li>${detail}</li>`;
            });
            html += '</ul>';
        }
        
        html += '</div>';
        return html;
    }

    determineProductType(title) {
        const titleLower = (title || '').toLowerCase();
        if (titleLower.includes('album') || titleLower.includes('cd') || titleLower.includes('version')) {
            return 'Album';
        } else if (titleLower.includes('lightstick') || titleLower.includes('light stick')) {
            return 'Lightstick';
        } else if (titleLower.includes('photobook') || titleLower.includes('photo book')) {
            return 'Photobook';
        } else if (titleLower.includes('dvd') || titleLower.includes('blu-ray') || titleLower.includes('bluray')) {
            return 'DVD/Blu-ray';
        } else if (titleLower.includes('poster')) {
            return 'Poster';
        } else if (titleLower.includes('keyring') || titleLower.includes('key ring')) {
            return 'Keyring';
        } else if (titleLower.includes('badge') || titleLower.includes('pin')) {
            return 'Badge/Pin';
        } else if (titleLower.includes('t-shirt') || titleLower.includes('tshirt') || titleLower.includes('hoodie')) {
            return 'Apparel';
        } else {
            return 'Merchandise';
        }
    }

    async autoScroll(page) {
        await page.evaluate(async () => {
            await new Promise((resolve) => {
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
    }

    async scrapePreOrders() {
        const allProducts = [];
        const artists = ['BTS', 'SEVENTEEN', 'ENHYPEN', 'TXT', 'NewJeans'];
        
        for (const artist of artists) {
            try {
                const products = await this.scrapeByArtist(artist, { limit: 3 });
                allProducts.push(...products);
            } catch (error) {
                logger.error(`Error scraping ${artist}:`, error);
            }
        }
        
        return allProducts;
    }
}

module.exports = WeverseImprovedScraper;