const puppeteer = require('puppeteer');
const logger = require('../utils/logger');

class WeverseCompleteScraper {
    constructor() {
        this.baseUrl = 'https://shop.weverse.io';
        this.browser = null;
        this.page = null;
    }

    async initBrowser() {
        this.browser = await puppeteer.launch({
            headless: 'new',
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
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8'
        });

        // Override navigator properties
        await this.page.evaluateOnNewDocument(() => {
            Object.defineProperty(navigator, 'webdriver', {
                get: () => false,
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
            logger.info(`Starting complete Weverse scraping for artist: ${artistName}`);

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
                'NCT': '19',
                'RIIZE': '20',
                'TREASURE': '21'
            };

            const artistId = artistMap[artistName];
            if (!artistId) {
                logger.warn(`Artist ${artistName} not found in Weverse mapping`);
                return [];
            }

            // Go to artist shop with pre-order filter
            const artistUrl = `${this.baseUrl}/en/shop/GL_USD/artists/${artistId}/sales?salesType=PRE_ORDER`;
            logger.info(`Navigating to: ${artistUrl}`);
            
            await this.page.goto(artistUrl, {
                waitUntil: 'networkidle0',
                timeout: 60000
            });
            
            await this.page.waitForTimeout(5000);

            // Scroll to load all products
            await this.autoScroll(this.page);

            // Get product links from listing
            const productLinks = await this.page.evaluate(() => {
                const links = [];
                document.querySelectorAll('a[href*="/sales/"]').forEach(link => {
                    if (link.href && link.href.includes('/sales/')) {
                        links.push(link.href);
                    }
                });
                return [...new Set(links)];
            });

            logger.info(`Found ${productLinks.length} products for ${artistName}`);

            // Scrape each product in detail
            for (const url of productLinks.slice(0, options.limit || 5)) {
                try {
                    const product = await this.scrapeCompleteProductDetail(url, artistName);
                    if (product) {
                        allProducts.push(product);
                    }
                } catch (error) {
                    logger.error(`Error scraping product ${url}:`, error.message);
                }
            }

        } catch (error) {
            logger.error(`Error scraping artist ${artistName}:`, error);
        } finally {
            await this.closeBrowser();
        }

        return allProducts;
    }

    async scrapeCompleteProductDetail(url, artistName) {
        try {
            logger.info(`Scraping complete product details: ${url}`);
            
            await this.page.goto(url, {
                waitUntil: 'networkidle0',
                timeout: 60000
            });

            // Wait for content to fully load
            await this.page.waitForTimeout(5000);

            // Scroll through the entire page to load all images
            await this.autoScroll(this.page);
            await this.page.waitForTimeout(2000);

            // Extract ALL product data including descriptions and images
            const productData = await this.page.evaluate(() => {
                const data = {
                    title: '',
                    price: 0,
                    priceText: '',
                    images: [],
                    detailImages: [],
                    descriptions: [],
                    specifications: [],
                    isPreOrder: false,
                    releaseDate: '',
                    shippingDate: '',
                    originalContent: ''
                };

                // Get title
                const titleElements = document.querySelectorAll('h1, h2, [class*="title"], [class*="Title"]');
                for (const el of titleElements) {
                    const text = el.textContent.trim();
                    if (text && text.length > 5 && !data.title) {
                        data.title = text;
                        break;
                    }
                }

                // Get all prices
                const priceElements = document.querySelectorAll('*');
                for (const el of priceElements) {
                    const text = el.textContent || '';
                    if (text.includes('₩') && text.length < 50) {
                        const match = text.match(/₩\s?([\d,]+)/);
                        if (match && !data.price) {
                            const priceNum = parseInt(match[1].replace(/,/g, ''));
                            if (priceNum >= 5000 && priceNum <= 1000000) {
                                data.price = priceNum;
                                data.priceText = match[0];
                                break;
                            }
                        }
                    }
                }

                // Get ALL images (main product images)
                const mainImageSet = new Set();
                
                // Product gallery images
                document.querySelectorAll('[class*="gallery"] img, [class*="Gallery"] img, [class*="product"] img, [class*="Product"] img').forEach(img => {
                    const src = img.src || img.getAttribute('data-src') || img.getAttribute('data-lazy-src');
                    if (src && src.startsWith('http') && !src.includes('icon') && !src.includes('logo')) {
                        mainImageSet.add(src.split('?')[0]);
                    }
                });

                // Swiper/Slider images
                document.querySelectorAll('[class*="swiper"] img, [class*="slider"] img, [class*="carousel"] img').forEach(img => {
                    const src = img.src || img.getAttribute('data-src');
                    if (src && src.startsWith('http')) {
                        mainImageSet.add(src.split('?')[0]);
                    }
                });

                data.images = Array.from(mainImageSet);

                // Get detail/description images (usually in content area)
                const detailImageSet = new Set();
                
                // Description area images
                document.querySelectorAll('[class*="description"] img, [class*="Description"] img, [class*="detail"] img, [class*="Detail"] img, [class*="content"] img, [class*="Content"] img').forEach(img => {
                    const src = img.src || img.getAttribute('data-src') || img.getAttribute('data-lazy-src');
                    if (src && src.startsWith('http') && !src.includes('icon') && !src.includes('logo')) {
                        detailImageSet.add(src.split('?')[0]);
                    }
                });

                // All images in the main content area
                const contentArea = document.querySelector('main, [role="main"], [class*="product-detail"], [class*="ProductDetail"]');
                if (contentArea) {
                    contentArea.querySelectorAll('img').forEach(img => {
                        const src = img.src || img.getAttribute('data-src');
                        if (src && src.startsWith('http') && !mainImageSet.has(src.split('?')[0])) {
                            detailImageSet.add(src.split('?')[0]);
                        }
                    });
                }

                data.detailImages = Array.from(detailImageSet);

                // Get all text descriptions
                const descriptionSelectors = [
                    '[class*="description"]',
                    '[class*="Description"]',
                    '[class*="detail"]',
                    '[class*="Detail"]',
                    '[class*="info"]',
                    '[class*="Info"]',
                    '[class*="spec"]',
                    '[class*="Spec"]'
                ];

                const descriptionTexts = new Set();
                descriptionSelectors.forEach(selector => {
                    document.querySelectorAll(selector).forEach(el => {
                        // Get all text content including lists
                        const texts = [];
                        
                        // Get paragraph text
                        el.querySelectorAll('p, div, span').forEach(textEl => {
                            const text = textEl.textContent.trim();
                            if (text && text.length > 10 && !text.includes('₩')) {
                                texts.push(text);
                            }
                        });
                        
                        // Get list items
                        el.querySelectorAll('li').forEach(li => {
                            const text = li.textContent.trim();
                            if (text) {
                                texts.push(`• ${text}`);
                            }
                        });
                        
                        texts.forEach(text => {
                            if (!descriptionTexts.has(text)) {
                                descriptionTexts.add(text);
                            }
                        });
                    });
                });

                data.descriptions = Array.from(descriptionTexts);

                // Get specifications/details in structured format
                document.querySelectorAll('table tr, dl, [class*="spec"] li').forEach(el => {
                    const text = el.textContent.trim();
                    if (text && text.includes(':')) {
                        data.specifications.push(text);
                    }
                });

                // Check pre-order status
                const pageText = document.body.innerText.toLowerCase();
                data.isPreOrder = pageText.includes('pre-order') || 
                                 pageText.includes('pre order') ||
                                 pageText.includes('preorder') ||
                                 pageText.includes('예약');

                // Extract dates
                const dateRegex = /(\d{4})[.\-/](\d{1,2})[.\-/](\d{1,2})/g;
                const dates = pageText.match(dateRegex);
                if (dates && dates.length > 0) {
                    // First date is usually release date
                    data.releaseDate = dates[0];
                    // Second date might be shipping date
                    if (dates.length > 1) {
                        data.shippingDate = dates[1];
                    }
                }

                // Get the entire product detail HTML for preservation
                const productDetailEl = document.querySelector('[class*="product-detail"], [class*="ProductDetail"], main');
                if (productDetailEl) {
                    // Clone and clean the HTML
                    const clone = productDetailEl.cloneNode(true);
                    // Remove scripts and unnecessary elements
                    clone.querySelectorAll('script, style, button, [class*="button"], [class*="Button"]').forEach(el => el.remove());
                    data.originalContent = clone.innerHTML;
                }

                return data;
            });

            // Convert price from KRW to USD
            const priceUSD = productData.price ? (productData.price / 1300).toFixed(2) : '29.99';

            // Determine product type
            const productType = this.determineProductType(productData.title);
            const isAlbum = productType === 'Album';

            // Format the complete product with all details
            const product = {
                // Title format
                title: this.formatTitle(productData, artistName, productType),
                vendor: '[PRE-ORDER]',
                productType: productType,
                artist: artistName,
                groupName: artistName,
                tags: [
                    'pre-order',
                    artistName,
                    isAlbum ? '[PO-Album]' : '[PO-MD]',
                    'weverse',
                    'official'
                ],
                price: priceUSD,
                comparePrice: (parseFloat(priceUSD) * 1.2).toFixed(2),
                originalPrice: productData.priceText || `₩${productData.price}`,
                originalPriceKRW: productData.price,
                images: [...productData.images, ...productData.detailImages], // Combine all images
                mainImages: productData.images,
                detailImages: productData.detailImages,
                description: this.formatDescription(productData),
                bodyHtml: this.formatCompleteBodyHtml(productData),
                originalDescriptions: productData.descriptions,
                specifications: productData.specifications,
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

            logger.info(`Successfully scraped complete product: ${product.title}`);
            logger.info(`Main images: ${productData.images.length}, Detail images: ${productData.detailImages.length}`);
            logger.info(`Descriptions: ${productData.descriptions.length} sections`);

            return product;

        } catch (error) {
            logger.error(`Error scraping complete product detail ${url}:`, error);
            return null;
        }
    }

    formatTitle(productData, artist, productType) {
        const isAlbum = productType === 'Album';
        const typeLabel = isAlbum ? 'Official Album' : 'Official MD';
        
        // Extract event name if possible
        let eventName = '';
        if (productData.title) {
            if (productData.title.includes('TOUR')) eventName = 'TOUR';
            else if (productData.title.includes('FESTA')) eventName = 'FESTA';
            else if (productData.title.includes('CONCERT')) eventName = 'CONCERT';
            else if (productData.title.includes('FANMEETING')) eventName = 'FANMEETING';
        }

        const parts = [
            '[Pre-order]',
            artist,
            eventName,
            typeLabel,
            productData.title || 'Special Edition'
        ].filter(p => p);

        return parts.join(' ');
    }

    formatDescription(productData) {
        const parts = [];
        
        // Pre-order notice
        parts.push('<Notice> These are pre-order items.');
        
        if (productData.releaseDate) {
            parts.push(`The Arrival Date: Around ${productData.releaseDate}`);
        }
        
        if (productData.shippingDate && productData.shippingDate !== productData.releaseDate) {
            parts.push(`Our-Shipment Date: Scheduled to send on ${productData.shippingDate}`);
        }
        
        // Add original descriptions
        if (productData.descriptions && productData.descriptions.length > 0) {
            parts.push('', '--- Original Product Description ---', '');
            parts.push(...productData.descriptions);
        }
        
        // Add specifications if available
        if (productData.specifications && productData.specifications.length > 0) {
            parts.push('', '--- Specifications ---', '');
            parts.push(...productData.specifications);
        }
        
        return parts.join('\n');
    }

    formatCompleteBodyHtml(productData) {
        let html = '<div class="product-description">';
        
        // Pre-order notice section
        html += '<div style="background: #f0f8ff; padding: 15px; border-radius: 8px; margin-bottom: 20px;">';
        html += '<h3 style="color: #ff6b6b;">📢 Notice</h3>';
        html += '<p><strong>These are pre-order items.</strong></p>';
        
        if (productData.releaseDate) {
            html += `<p><strong>The Arrival Date:</strong> Around ${productData.releaseDate}</p>`;
        }
        
        if (productData.shippingDate && productData.shippingDate !== productData.releaseDate) {
            html += `<p><strong>Our-Shipment Date:</strong> Scheduled to send on ${productData.shippingDate}</p>`;
        }
        html += '</div>';
        
        // Original product description
        if (productData.descriptions && productData.descriptions.length > 0) {
            html += '<div style="margin: 20px 0;">';
            html += '<h3>📝 Product Description</h3>';
            productData.descriptions.forEach(desc => {
                if (desc.startsWith('•')) {
                    html += `<li style="margin: 5px 0;">${desc.substring(1).trim()}</li>`;
                } else {
                    html += `<p>${desc}</p>`;
                }
            });
            html += '</div>';
        }
        
        // Specifications
        if (productData.specifications && productData.specifications.length > 0) {
            html += '<div style="margin: 20px 0;">';
            html += '<h3>📋 Specifications</h3>';
            html += '<ul>';
            productData.specifications.forEach(spec => {
                html += `<li>${spec}</li>`;
            });
            html += '</ul>';
            html += '</div>';
        }
        
        // Detail images section
        if (productData.detailImages && productData.detailImages.length > 0) {
            html += '<div style="margin: 20px 0;">';
            html += '<h3>🖼️ Product Details</h3>';
            productData.detailImages.forEach(imgUrl => {
                html += `<img src="${imgUrl}" style="max-width: 100%; margin: 10px 0;" alt="Product Detail">`;
            });
            html += '</div>';
        }
        
        // Add original HTML content if available (cleaned)
        if (productData.originalContent) {
            html += '<div style="margin: 20px 0;">';
            html += '<h3>📄 Additional Information</h3>';
            html += productData.originalContent;
            html += '</div>';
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
        } else if (titleLower.includes('doll') || titleLower.includes('plush')) {
            return 'Doll/Plush';
        } else if (titleLower.includes('bag') || titleLower.includes('pouch')) {
            return 'Bag/Pouch';
        } else if (titleLower.includes('t-shirt') || titleLower.includes('tshirt') || titleLower.includes('hoodie')) {
            return 'Apparel';
        } else if (titleLower.includes('postcard') || titleLower.includes('post card')) {
            return 'Postcard';
        } else if (titleLower.includes('sticker')) {
            return 'Sticker';
        } else if (titleLower.includes('keyring') || titleLower.includes('key ring')) {
            return 'Keyring';
        } else {
            return 'Merchandise';
        }
    }

    async autoScroll(page) {
        await page.evaluate(async () => {
            await new Promise((resolve) => {
                let totalHeight = 0;
                const distance = 200;
                const maxHeight = 10000; // Limit scrolling
                const timer = setInterval(() => {
                    const scrollHeight = document.body.scrollHeight;
                    window.scrollBy(0, distance);
                    totalHeight += distance;

                    if(totalHeight >= scrollHeight || totalHeight >= maxHeight){
                        clearInterval(timer);
                        resolve();
                    }
                }, 200);
            });
        });
    }

    async scrapePreOrders() {
        const allProducts = [];
        const popularArtists = ['ENHYPEN', 'SEVENTEEN', 'TXT', 'NewJeans', 'LE SSERAFIM'];
        
        for (const artist of popularArtists) {
            try {
                const products = await this.scrapeByArtist(artist, { limit: 2 });
                allProducts.push(...products);
            } catch (error) {
                logger.error(`Error scraping ${artist}:`, error);
            }
        }
        
        return allProducts;
    }
}

module.exports = WeverseCompleteScraper;