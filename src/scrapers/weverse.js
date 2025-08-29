const puppeteer = require('puppeteer');
const logger = require('../utils/logger');

class WeverseScraper {
    constructor() {
        this.baseUrl = 'https://shop.weverse.io';
        this.browser = null;
        this.page = null;
    }

    async initBrowser() {
        this.browser = await puppeteer.launch({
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
        
        this.page = await this.browser.newPage();
        await this.page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
        
        // Block unnecessary resources for faster loading
        await this.page.setRequestInterception(true);
        this.page.on('request', (req) => {
            if(['font', 'stylesheet'].includes(req.resourceType())) {
                req.abort();
            } else {
                req.continue();
            }
        });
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
            logger.info('Starting Weverse scraping...');

            // Navigate to main shop page
            await this.page.goto(this.baseUrl, {
                waitUntil: 'networkidle2',
                timeout: 60000
            });
            
            await this.page.waitForTimeout(5000);

            // Get all artist shop links
            const artistLinks = await this.page.evaluate(() => {
                const links = [];
                // Find artist cards/links
                document.querySelectorAll('a[href*="/artists/"]').forEach(link => {
                    const href = link.href;
                    if (href && href.includes('/artists/') && !href.includes('/sales/')) {
                        links.push(href);
                    }
                });
                return [...new Set(links)];
            });

            logger.info(`Found ${artistLinks.length} artist shops`);

            // Visit each artist shop
            for (const artistLink of artistLinks.slice(0, 1)) { // Limit to 1 artist for faster response
                try {
                    logger.info(`Visiting artist shop: ${artistLink}`);
                    await this.page.goto(artistLink, {
                        waitUntil: 'networkidle2',
                        timeout: 60000
                    });
                    
                    await this.page.waitForTimeout(3000);

                    // Get product links from this artist's shop
                    const productLinks = await this.page.evaluate(() => {
                        const links = [];
                        document.querySelectorAll('a[href*="/sales/"]').forEach(link => {
                            if (link.href && link.href.includes('/sales/')) {
                                links.push(link.href);
                            }
                        });
                        return [...new Set(links)].slice(0, 2); // Get first 2 products per artist for faster response
                    });

                    logger.info(`Found ${productLinks.length} products for this artist`);

                    // Scrape each product - ONLY PRE-ORDER products
                    for (const productUrl of productLinks) {
                        try {
                            const product = await this.scrapeProductDetail(productUrl);
                            if (product && product.isPreOrder) {
                                allProducts.push(product);
                                logger.info(`Added pre-order product: ${product.title}`);
                            } else if (product) {
                                logger.info(`Skipped non-pre-order product: ${product.title}`);
                            }
                        } catch (error) {
                            logger.error(`Error scraping product ${productUrl}:`, error.message);
                        }
                    }
                } catch (error) {
                    logger.error(`Error visiting artist shop ${artistLink}:`, error.message);
                }
            }

        } catch (error) {
            logger.error('Error in scrapePreOrders:', error);
        } finally {
            await this.closeBrowser();
        }

        logger.info(`Total products found: ${allProducts.length}`);
        return allProducts;
    }

    async scrapeProductDetail(url) {
        try {
            logger.info(`Scraping product: ${url}`);
            
            await this.page.goto(url, {
                waitUntil: 'networkidle2',
                timeout: 60000
            });

            // Wait for content to load
            await this.page.waitForTimeout(5000);

            // Scroll to trigger lazy loading
            await this.page.evaluate(() => {
                window.scrollBy(0, 500);
            });
            await this.page.waitForTimeout(2000);

            // Extract product data
            const productData = await this.page.evaluate((pageUrl) => {
                const data = {
                    title: '',
                    price: 0,
                    priceText: '',
                    images: [],
                    description: '',
                    artist: '',
                    isPreOrder: false,
                    releaseDate: null
                };

                // Get title - look for main product title
                const titleSelectors = [
                    'h1',
                    'h2', 
                    '[class*="product_title"]',
                    '[class*="ProductTitle"]',
                    '[class*="item_title"]',
                    '[class*="ItemTitle"]'
                ];
                
                for (const selector of titleSelectors) {
                    const titleEl = document.querySelector(selector);
                    if (titleEl && titleEl.textContent.trim()) {
                        data.title = titleEl.textContent.trim();
                        break;
                    }
                }

                // Get price - look for USD price directly
                let priceFound = false;
                
                // Method 1: Look for USD price patterns
                const allElements = document.querySelectorAll('*');
                for (const el of allElements) {
                    const text = el.textContent || '';
                    // Match USD price pattern
                    const usdMatch = text.match(/USD\s*\$?([\d,]+\.?\d*)/);
                    if (usdMatch && !priceFound) {
                        const priceNum = parseFloat(usdMatch[1].replace(/,/g, ''));
                        // Reasonable price range
                        if (priceNum > 5 && priceNum < 1000) {
                            data.priceText = usdMatch[0];
                            data.priceUSD = priceNum;
                            priceFound = true;
                            break;
                        }
                    }
                    // Also check for $ pattern
                    const dollarMatch = text.match(/\$\s?([\d,]+\.?\d*)/);
                    if (dollarMatch && !priceFound) {
                        const priceNum = parseFloat(dollarMatch[1].replace(/,/g, ''));
                        if (priceNum > 5 && priceNum < 1000) {
                            data.priceText = '$' + dollarMatch[1];
                            data.priceUSD = priceNum;
                            priceFound = true;
                            break;
                        }
                    }
                }
                
                // Method 2: Try specific price selectors
                if (!priceFound) {
                    const priceSelectors = [
                        'strong',
                        '[class*="price"]',
                        '[class*="Price"]',
                        'span',
                        'em'
                    ];
                    
                    for (const selector of priceSelectors) {
                        const elements = document.querySelectorAll(selector);
                        for (const el of elements) {
                            const text = el.textContent || '';
                            const usdMatch = text.match(/USD\s*\$?([\d,]+\.?\d*)/);
                            if (usdMatch) {
                                const priceNum = parseFloat(usdMatch[1].replace(/,/g, ''));
                                if (priceNum > 5 && priceNum < 1000) {
                                    data.priceText = usdMatch[0];
                                    data.priceUSD = priceNum;
                                    priceFound = true;
                                    break;
                                }
                            }
                        }
                        if (priceFound) break;
                    }
                }

                // Get images - only product-specific images
                const imageSet = new Set();
                
                // Method 1: Product images (more specific selectors)
                const imageSelectors = [
                    '[class*="product-image"] img',
                    '[class*="ProductImage"] img',
                    '[class*="product-photo"] img',
                    '[class*="ProductPhoto"] img',
                    '[class*="item-image"] img',
                    '[class*="ItemImage"] img',
                    '[class*="gallery"] img',
                    '[class*="Gallery"] img',
                    '[class*="swiper-slide"] img',
                    'main img[src*="weverse"]',
                    'article img[src*="weverse"]'
                ];

                imageSelectors.forEach(selector => {
                    document.querySelectorAll(selector).forEach(img => {
                        const sources = [
                            img.src,
                            img.getAttribute('data-src'),
                            img.getAttribute('data-lazy-src'),
                            img.getAttribute('data-original')
                        ];
                        
                        sources.forEach(src => {
                            if (src && src.startsWith('http') && 
                                !src.includes('logo') && 
                                !src.includes('icon') &&
                                !src.includes('badge') &&
                                !src.includes('button')) {
                                // Clean srcset
                                if (src.includes(' ')) {
                                    src = src.split(' ')[0];
                                }
                                imageSet.add(src);
                            }
                        });
                    });
                });

                // Method 2: Background images
                document.querySelectorAll('[style*="background-image"]').forEach(el => {
                    const style = el.getAttribute('style') || '';
                    const matches = style.match(/url\(['"]?([^'")]+)/g);
                    if (matches) {
                        matches.forEach(match => {
                            const url = match.replace(/url\(['"]?/, '');
                            if (url.startsWith('http') && 
                                !url.includes('logo') && 
                                !url.includes('icon')) {
                                imageSet.add(url);
                            }
                        });
                    }
                });

                data.images = Array.from(imageSet).filter(img => {
                    // Filter out small images (likely icons)
                    return !img.includes('32x32') && 
                           !img.includes('64x64') && 
                           !img.includes('16x16');
                });

                // Get artist from URL
                const urlMatch = pageUrl.match(/artists\/(\d+)/);
                if (urlMatch) {
                    const artistMap = {
                        '2': 'BTS',
                        '3': 'TXT',  // TOMORROW X TOGETHER
                        '5': 'GFRIEND',  // 여자친구
                        '7': 'SEVENTEEN',
                        '10': 'ENHYPEN',  // 엔하이픈 
                        '14': 'P1Harmony'
                        // Add more as we discover them
                    };
                    data.artist = artistMap[urlMatch[1]] || 'Various';
                }

                // Check if pre-order - multiple methods
                const pageText = document.body.innerText || '';
                const titleText = data.title ? data.title.toUpperCase() : '';
                
                // Check various indicators
                data.isPreOrder = 
                    // Check page text
                    pageText.includes('PRE-ORDER') || 
                    pageText.includes('Pre-order') ||
                    pageText.includes('pre-order') ||
                    pageText.includes('예약') ||
                    pageText.includes('선주문') ||
                    pageText.includes('사전예약') ||
                    pageText.includes('PREORDER') ||
                    // Check title
                    titleText.includes('PRE-ORDER') ||
                    titleText.includes('PREORDER') ||
                    titleText.includes('[PO]') ||
                    // Check for pre-order badges
                    !!document.querySelector('[class*="preorder"], [class*="pre-order"], [class*="PreOrder"]') ||
                    // Check for pre-order text in badges
                    Array.from(document.querySelectorAll('[class*="badge"], [class*="Badge"], [class*="label"], [class*="Label"]'))
                        .some(el => {
                            const text = el.textContent.toUpperCase();
                            return text.includes('PRE') || text.includes('예약');
                        });
                
                // Try to extract release date
                const datePatterns = [
                    /Release Date[:\s]+([A-Za-z]+ \d{1,2},? \d{4})/i,
                    /발매일[:\s]+(\d{4}년 \d{1,2}월 \d{1,2}일)/,
                    /(\d{4}\.\d{1,2}\.\d{1,2})/,
                    /(\d{4}-\d{1,2}-\d{1,2})/,
                    /Release[:\s]+([A-Za-z]+ \d{1,2},? \d{4})/i,
                    /출시[:\s]+(\d{4}년 \d{1,2}월)/
                ];
                
                for (const pattern of datePatterns) {
                    const match = pageText.match(pattern);
                    if (match) {
                        data.releaseDate = match[1];
                        break;
                    }
                }

                return data;
            }, url);

            // Use USD price directly if available, otherwise convert from KRW
            const priceUSD = productData.priceUSD ? productData.priceUSD.toFixed(2) : 
                           (productData.price ? (productData.price / 1300).toFixed(2) : '29.99');

            // Format product for saving
            const product = {
                title: productData.title || 'Weverse Product',
                vendor: productData.isPreOrder ? '[PRE-ORDER]' : 'Weverse Shop',
                productType: this.determineProductType(productData.title),
                artist: productData.artist || 'Various',
                groupName: productData.artist || 'Various',
                tags: this.generateTags(productData),
                price: priceUSD,
                comparePrice: priceUSD,
                originalPrice: productData.priceText,
                originalPriceKRW: productData.price,
                images: productData.images || [],
                description: this.generateDescription(productData, url),
                sourceUrl: url,
                source: 'weverse',
                inventoryQuantity: 999999,
                trackInventory: false,
                status: 'pending',
                isPreOrder: productData.isPreOrder,
                releaseDate: productData.releaseDate,
                scrapedAt: new Date().toISOString()
            };

            // Format title
            if (productData.isPreOrder) {
                product.formattedTitle = `[Pre-order] ${product.artist} - ${product.title}`;
            } else {
                product.formattedTitle = `${product.artist} - ${product.title}`;
            }

            logger.info(`Successfully scraped: ${product.formattedTitle}`);
            logger.info(`Price: ${product.originalPrice} (USD $${product.price})`);
            logger.info(`Images found: ${product.images.length}`);

            return product;

        } catch (error) {
            logger.error(`Error scraping product detail ${url}:`, error);
            return null;
        }
    }

    determineProductType(title) {
        const titleLower = (title || '').toLowerCase();
        if (titleLower.includes('album') || titleLower.includes('cd')) {
            return 'Album';
        } else if (titleLower.includes('lightstick')) {
            return 'Lightstick';
        } else if (titleLower.includes('photobook') || titleLower.includes('photo book')) {
            return 'Photobook';
        } else if (titleLower.includes('dvd') || titleLower.includes('blu-ray')) {
            return 'DVD/Blu-ray';
        } else {
            return 'Merchandise';
        }
    }

    generateTags(productData) {
        const tags = [];
        
        if (productData.artist) {
            tags.push(productData.artist);
        }
        
        if (productData.isPreOrder) {
            tags.push('pre-order');
            tags.push('[PO]');
        }
        
        tags.push('weverse');
        tags.push('official');
        
        return tags;
    }

    generateDescription(productData, url) {
        let description = '';
        
        // Add pre-order status
        if (productData.isPreOrder) {
            description += '**[PRE-ORDER ITEM]**\n\n';
        }
        
        // Add artist info
        if (productData.artist && productData.artist !== 'Various') {
            description += `Official ${productData.artist} merchandise from Weverse Shop.\n\n`;
        } else {
            description += 'Official K-pop merchandise from Weverse Shop.\n\n';
        }
        
        // Add product title
        if (productData.title) {
            description += `**Product:** ${productData.title}\n\n`;
        }
        
        // Add price info
        if (productData.priceText) {
            description += `**Original Price:** ${productData.priceText}\n\n`;
        }
        
        // Add standard info
        description += '**Features:**\n';
        description += '- Authentic official merchandise\n';
        description += '- Direct from Weverse Shop Korea\n';
        description += '- International shipping available\n';
        
        if (productData.isPreOrder) {
            if (productData.releaseDate) {
                description += `- Pre-order item (Release: ${productData.releaseDate})\n`;
            } else {
                description += '- Pre-order item (release date TBA)\n';
            }
        }
        
        description += '\n**Important Notes:**\n';
        description += '- All items are 100% authentic and official\n';
        description += '- Shipping times may vary based on availability\n';
        description += '- Product images are for reference only\n';
        
        // Add source URL
        description += `\n**Source:** [View on Weverse Shop](${url})\n`;
        
        return description;
    }

    async scrapeByArtist(artistId) {
        const allProducts = [];
        
        try {
            await this.initBrowser();
            
            // Load artist mapping from file
            const fs = require('fs').promises;
            let artistMapping = {};
            try {
                const mappingData = await fs.readFile('./weverse-artists-mapping.json', 'utf8');
                artistMapping = JSON.parse(mappingData);
            } catch (error) {
                logger.warn('Could not load artist mapping file, using default mapping');
                // Fallback mapping
                artistMapping = {
                    '2': { name: 'BTS' },
                    '3': { name: 'TOMORROW X TOGETHER' },
                    '7': { name: 'SEVENTEEN' },
                    '10': { name: 'ENHYPEN' }
                };
            }

            // Get artist info from mapping
            const artistInfo = artistMapping[artistId];
            
            if (!artistInfo || !artistInfo.active) {
                logger.warn(`Artist ID ${artistId} not found or inactive in Weverse mapping`);
                return [];
            }
            
            logger.info(`Starting Weverse scraping for artist: ${artistInfo.name} (ID: ${artistId})`)

            // Go to artist shop
            const artistUrl = `${this.baseUrl}/en/shop/USD/artists/${artistId}`;
            logger.info(`Navigating to artist page: ${artistUrl}`);
            
            await this.page.goto(artistUrl, {
                waitUntil: 'networkidle2',
                timeout: 60000
            });
            
            await this.page.waitForTimeout(3000);

            // Get product links - limit to 5 for faster processing
            const productLinks = await this.page.evaluate(() => {
                const links = [];
                document.querySelectorAll('a[href*="/sales/"]').forEach(link => {
                    if (link.href && link.href.includes('/sales/')) {
                        links.push(link.href);
                    }
                });
                return [...new Set(links)]; // Get ALL products, no limit
            });

            logger.info(`Found ${productLinks.length} products for ${artistInfo.name}`);

            // Scrape each product - ONLY PRE-ORDER products
            for (const productUrl of productLinks) {
                try {
                    const product = await this.scrapeProductDetail(productUrl);
                    if (product && product.isPreOrder) {
                        // Ensure artist name is correct
                        product.artist = artistInfo.name;
                        product.groupName = artistInfo.name;
                        allProducts.push(product);
                        logger.info(`Added pre-order product for ${artistInfo.name}: ${product.title}`);
                    } else if (product) {
                        logger.info(`Skipped non-pre-order product for ${artistInfo.name}: ${product.title}`);
                    }
                } catch (error) {
                    logger.error(`Error scraping product ${productUrl}:`, error.message);
                }
            }

        } catch (error) {
            logger.error(`Error scraping artist ${artistInfo ? artistInfo.name : artistId}:`, error);
        } finally {
            await this.closeBrowser();
        }

        return allProducts;
    }
}

module.exports = WeverseScraper;