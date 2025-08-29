const puppeteer = require('puppeteer');
const logger = require('../utils/logger');

class WeverseFinalScraper {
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
                '--window-size=1920,1080'
            ],
            defaultViewport: { width: 1920, height: 1080 }
        });
        
        this.page = await this.browser.newPage();
        await this.page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
        
        await this.page.setExtraHTTPHeaders({
            'Accept-Language': 'en-US,en;q=0.9',
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8'
        });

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
            logger.info(`Starting Weverse scraping for artist: ${artistName}`);

            // Complete Weverse artist ID mapping
            const artistMap = {
                'BTS': '2',
                'SEVENTEEN': '3',
                'TXT': '4',
                'TOMORROW X TOGETHER': '4',
                'ENHYPEN': '5',
                'NMIXX': '6',
                'fromis_9': '7',
                'LE SSERAFIM': '8',
                'LESSERAFIM': '8',
                'NewJeans': '9',
                'BOYNEXTDOOR': '10',
                'ZEROBASEONE': '11',
                'ZB1': '11',
                'TWS': '12',
                'ILLIT': '13',
                '&TEAM': '14',
                'ANDTEAM': '14',
                'KATSEYE': '15',
                'NCT DREAM': '16',
                'NCT 127': '17',
                'NCT': '18',
                'WayV': '19',
                'NCT WISH': '20',
                'RIIZE': '21',
                'aespa': '22',
                'TREASURE': '23',
                'ATEEZ': '24',
                'Stray Kids': '25',
                'SKZ': '25',
                'ITZY': '26',
                'NAYEON': '27',
                'TWICE': '28',
                'NiziU': '29',
                'NEXZ': '30',
                'JO1': '31',
                'INI': '32',
                'JO YURI': '33',
                'YENA': '34',
                'IZ*ONE': '35',
                'IZONE': '35',
                'BAEKHO': '36',
                'HWANG MINHYUN': '37',
                'MINHYUN': '37',
                'KIM JAEHWAN': '38',
                'JAEHWAN': '38',
                'HA SUNGWOON': '39',
                'SUNGWOON': '39',
                'ONG SEONGWU': '40',
                'SEONGWU': '40',
                'PARK JIHOON': '41',
                'JIHOON': '41',
                'AB6IX': '42',
                'LEE DAEHWI': '43',
                'DAEHWI': '43',
                'PARK WOOJIN': '44',
                'WOOJIN': '44',
                'BAE JINYOUNG': '45',
                'JINYOUNG': '45',
                'CIX': '46',
                'DRIPPIN': '47',
                'MIRAE': '48',
                'WEi': '49',
                'CRAVITY': '50',
                'TO1': '51',
                'EPEX': '52',
                'JUST B': '53',
                'JUSTB': '53',
                'LUMINOUS': '54',
                'TEMPEST': '55',
                '8TURN': '56',
                'EIGHTURN': '56',
                'xikers': '57',
                'EVNNE': '58',
                'ONE PACT': '59',
                'ONEPACT': '59',
                'FANTASY BOYS': '60',
                'FANTASYBOYS': '60',
                'NCT NEW TEAM': '61',
                'BOYNEXTDOOR': '62',
                'ZEROBASEONE': '63',
                'PLEDIS': '64',
                'SOURCE MUSIC': '65',
                'ADOR': '66',
                'BELIFT LAB': '67',
                'KOZ': '68',
                'HYBE': '69'
            };

            const artistId = artistMap[artistName];
            if (!artistId) {
                logger.warn(`Artist ${artistName} not found in Weverse mapping`);
                return [];
            }

            // Use the correct URL format - /en/shop/USD instead of /en/shop/GL_USD
            const artistUrl = `${this.baseUrl}/en/shop/USD/artists/${artistId}`;
            logger.info(`Navigating to: ${artistUrl}`);
            
            await this.page.goto(artistUrl, {
                waitUntil: 'networkidle0',
                timeout: 60000
            });
            
            await this.page.waitForTimeout(5000);
            await this.autoScroll(this.page);

            // Get all product links - look for pre-order items
            const productLinks = await this.page.evaluate(() => {
                const links = [];
                const seenUrls = new Set();
                
                // Find all product links
                document.querySelectorAll('a').forEach(link => {
                    const href = link.href;
                    if (href && href.includes('/sales/') && !seenUrls.has(href)) {
                        // Check if it's a pre-order item
                        const cardEl = link.closest('[class*="product"], [class*="item"], div');
                        const cardText = cardEl ? cardEl.innerText : '';
                        
                        if (cardText.toLowerCase().includes('pre-order') || 
                            cardText.includes('PRE-ORDER') ||
                            cardText.includes('예약')) {
                            links.push(href);
                            seenUrls.add(href);
                        }
                    }
                });
                
                // If no pre-order items found, get all products
                if (links.length === 0) {
                    document.querySelectorAll('a[href*="/sales/"]').forEach(link => {
                        if (link.href && !seenUrls.has(link.href)) {
                            links.push(link.href);
                            seenUrls.add(link.href);
                        }
                    });
                }
                
                return links;
            });

            logger.info(`Found ${productLinks.length} products for ${artistName}`);

            // Scrape each product
            for (const url of productLinks.slice(0, options.limit || 5)) {
                try {
                    const product = await this.scrapeProductDetail(url, artistName);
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

    async scrapeProductDetail(url, artistName) {
        try {
            logger.info(`Scraping product: ${url}`);
            
            await this.page.goto(url, {
                waitUntil: 'networkidle0',
                timeout: 60000
            });

            await this.page.waitForTimeout(5000);
            await this.autoScroll(this.page);
            await this.page.waitForTimeout(2000);

            // Extract complete product data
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
                    shippingDate: ''
                };

                // Get title - more comprehensive search
                const titleSelectors = [
                    'h1', 'h2',
                    '[class*="title"]',
                    '[class*="Title"]',
                    '[class*="product_name"]',
                    '[class*="ProductName"]'
                ];
                
                for (const selector of titleSelectors) {
                    const elements = document.querySelectorAll(selector);
                    for (const el of elements) {
                        const text = el.textContent?.trim();
                        if (text && text.length > 2 && text.length < 200 && !data.title) {
                            // Skip navigation items
                            if (!text.includes('Cart') && !text.includes('MY') && !text.includes('Help')) {
                                data.title = text;
                                break;
                            }
                        }
                    }
                    if (data.title) break;
                }

                // Get price in USD
                document.querySelectorAll('*').forEach(el => {
                    const text = el.textContent || '';
                    if ((text.includes('USD') || text.includes('$')) && !data.price) {
                        // Match patterns like USD$40.84 or $40.84 USD
                        const match = text.match(/USD?\s?\$?([\d,]+\.?\d*)/);
                        if (match) {
                            const priceNum = parseFloat(match[1].replace(/,/g, ''));
                            if (priceNum > 1 && priceNum < 10000) {
                                data.price = priceNum;
                                data.priceText = text.includes('USD') ? `USD $${priceNum}` : `$${priceNum}`;
                            }
                        }
                    }
                });

                // Get main product images
                const mainImageSet = new Set();
                
                // Gallery/Product images
                document.querySelectorAll('img').forEach(img => {
                    const src = img.src || img.getAttribute('data-src') || img.getAttribute('data-lazy-src');
                    if (src && src.startsWith('http')) {
                        // Filter out icons and logos
                        if (!src.includes('/logo') && 
                            !src.includes('/icon') && 
                            !src.includes('favicon') &&
                            !src.includes('badge') &&
                            !src.includes('button')) {
                            
                            // Check image context
                            const parent = img.closest('[class*="gallery"], [class*="Gallery"], [class*="product"], [class*="Product"], [class*="image"], [class*="Image"]');
                            if (parent || img.width > 100 || img.naturalWidth > 100) {
                                mainImageSet.add(src.split('?')[0]);
                            }
                        }
                    }
                });

                data.images = Array.from(mainImageSet);

                // Get detail/description area images
                const detailImageSet = new Set();
                const detailAreas = document.querySelectorAll('[class*="description"], [class*="Description"], [class*="detail"], [class*="Detail"], [class*="content"], [class*="Content"]');
                
                detailAreas.forEach(area => {
                    area.querySelectorAll('img').forEach(img => {
                        const src = img.src || img.getAttribute('data-src');
                        if (src && src.startsWith('http') && !mainImageSet.has(src.split('?')[0])) {
                            detailImageSet.add(src.split('?')[0]);
                        }
                    });
                });

                data.detailImages = Array.from(detailImageSet);

                // Get all text descriptions
                const descriptionSet = new Set();
                
                // Look for description sections
                document.querySelectorAll('[class*="description"], [class*="Description"], [class*="detail"], [class*="Detail"], [class*="info"], [class*="Info"]').forEach(el => {
                    const texts = [];
                    
                    // Get text from paragraphs and divs
                    el.querySelectorAll('p, div').forEach(textEl => {
                        const text = textEl.textContent?.trim();
                        if (text && text.length > 20 && text.length < 1000) {
                            if (!text.includes('Cart') && !text.includes('Log In')) {
                                texts.push(text);
                            }
                        }
                    });
                    
                    // Get list items
                    el.querySelectorAll('li').forEach(li => {
                        const text = li.textContent?.trim();
                        if (text && text.length > 5) {
                            texts.push(`• ${text}`);
                        }
                    });
                    
                    texts.forEach(text => descriptionSet.add(text));
                });

                // Also get any specification text
                document.querySelectorAll('dl, table').forEach(el => {
                    const text = el.textContent?.trim();
                    if (text && text.length > 10) {
                        text.split('\n').forEach(line => {
                            const trimmed = line.trim();
                            if (trimmed && trimmed.length > 5) {
                                data.specifications.push(trimmed);
                            }
                        });
                    }
                });

                data.descriptions = Array.from(descriptionSet);

                // Check pre-order status
                const pageText = document.body.innerText;
                data.isPreOrder = pageText.includes('PRE-ORDER') || 
                                 pageText.includes('Pre-order') ||
                                 pageText.includes('pre-order') ||
                                 pageText.includes('예약');

                // Extract dates (looking for shipping dates)
                const shippingMatch = pageText.match(/Shipping\s+([A-Za-z]+\s+\d+,?\s+\d{4})/);
                if (shippingMatch) {
                    data.shippingDate = shippingMatch[1];
                }
                
                // Look for release dates
                const releaseMatch = pageText.match(/Release.*?([A-Za-z]+\s+\d+,?\s+\d{4})/);
                if (releaseMatch) {
                    data.releaseDate = releaseMatch[1];
                }

                return data;
            });

            // If no price in USD, try to convert from KRW
            if (!productData.price && productData.priceText && productData.priceText.includes('₩')) {
                const match = productData.priceText.match(/₩\s?([\d,]+)/);
                if (match) {
                    const krwPrice = parseInt(match[1].replace(/,/g, ''));
                    productData.price = (krwPrice / 1300).toFixed(2);
                }
            }

            // Set default price if still not found
            if (!productData.price) {
                productData.price = 29.99;
            }

            // Determine product type
            const productType = this.determineProductType(productData.title);
            const isAlbum = productType === 'Album';

            // Format the complete product
            const product = {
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
                price: productData.price.toString(),
                comparePrice: (productData.price * 1.2).toFixed(2),
                originalPrice: productData.priceText,
                images: [...new Set([...productData.images, ...productData.detailImages])],
                mainImages: productData.images,
                detailImages: productData.detailImages,
                description: this.formatDescription(productData),
                bodyHtml: this.formatBodyHtml(productData, artistName),
                originalDescriptions: productData.descriptions,
                specifications: productData.specifications,
                sourceUrl: url,
                source: 'weverse',
                inventoryQuantity: 999999,
                trackInventory: false,
                status: 'pending',
                isPreOrder: productData.isPreOrder,
                releaseDate: productData.releaseDate,
                shippingDate: productData.shippingDate,
                itemName: productData.title,
                scrapedAt: new Date().toISOString()
            };

            logger.info(`Successfully scraped: ${product.title}`);
            logger.info(`Price: USD $${product.price}`);
            logger.info(`Images: ${product.images.length} total (${productData.images.length} main, ${productData.detailImages.length} detail)`);

            return product;

        } catch (error) {
            logger.error(`Error scraping product detail ${url}:`, error);
            return null;
        }
    }

    formatTitle(productData, artist, productType) {
        const isAlbum = productType === 'Album';
        const typeLabel = isAlbum ? 'Official Album' : 'Official MD';
        
        let eventName = '';
        if (productData.title) {
            if (productData.title.toUpperCase().includes('TOUR')) eventName = 'TOUR';
            else if (productData.title.toUpperCase().includes('FESTA')) eventName = 'FESTA';
            else if (productData.title.toUpperCase().includes('CONCERT')) eventName = 'CONCERT';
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
        
        parts.push('<Notice> These are pre-order items.');
        
        if (productData.releaseDate) {
            parts.push(`The Arrival Date: Around ${productData.releaseDate}`);
        } else if (productData.shippingDate) {
            parts.push(`The Arrival Date: Around ${productData.shippingDate}`);
        }
        
        if (productData.shippingDate && productData.shippingDate !== productData.releaseDate) {
            parts.push(`Our-Shipment Date: Scheduled to send on ${productData.shippingDate}`);
        }
        
        if (productData.descriptions && productData.descriptions.length > 0) {
            parts.push('', '--- Product Description ---', '');
            parts.push(...productData.descriptions.slice(0, 10));
        }
        
        if (productData.specifications && productData.specifications.length > 0) {
            parts.push('', '--- Specifications ---', '');
            parts.push(...productData.specifications.slice(0, 10));
        }
        
        return parts.join('\n');
    }

    formatBodyHtml(productData, artistName) {
        let html = '<div class="product-description" style="font-family: Arial, sans-serif;">';
        
        // Notice section
        html += '<div style="background: #fff3cd; border: 1px solid #ffc107; padding: 15px; border-radius: 8px; margin-bottom: 20px;">';
        html += '<h3 style="color: #856404; margin-top: 0;">📢 Pre-Order Notice</h3>';
        html += '<p style="margin: 10px 0;"><strong>These are pre-order items.</strong></p>';
        
        if (productData.releaseDate || productData.shippingDate) {
            html += `<p style="margin: 10px 0;"><strong>The Arrival Date:</strong> Around ${productData.releaseDate || productData.shippingDate}</p>`;
        }
        
        if (productData.shippingDate && productData.shippingDate !== productData.releaseDate) {
            html += `<p style="margin: 10px 0;"><strong>Our-Shipment Date:</strong> Scheduled to send on ${productData.shippingDate}</p>`;
        }
        html += '</div>';
        
        // Artist and product info
        html += '<div style="margin: 20px 0;">';
        html += `<h2 style="color: #333;">${artistName} Official Merchandise</h2>`;
        if (productData.title) {
            html += `<h3 style="color: #666;">${productData.title}</h3>`;
        }
        html += '</div>';
        
        // Original descriptions
        if (productData.descriptions && productData.descriptions.length > 0) {
            html += '<div style="margin: 20px 0; padding: 20px; background: #f8f9fa; border-radius: 8px;">';
            html += '<h3 style="color: #333;">📝 Product Description</h3>';
            productData.descriptions.forEach(desc => {
                if (desc.startsWith('•')) {
                    if (!html.includes('<ul>')) html += '<ul style="margin: 10px 0;">';
                    html += `<li style="margin: 5px 0;">${desc.substring(1).trim()}</li>`;
                    if (!desc.endsWith('•')) html += '</ul>';
                } else {
                    html += `<p style="margin: 10px 0; line-height: 1.6;">${desc}</p>`;
                }
            });
            html += '</div>';
        }
        
        // Specifications
        if (productData.specifications && productData.specifications.length > 0) {
            html += '<div style="margin: 20px 0; padding: 20px; background: #e9ecef; border-radius: 8px;">';
            html += '<h3 style="color: #333;">📋 Product Specifications</h3>';
            html += '<ul style="margin: 10px 0;">';
            productData.specifications.forEach(spec => {
                html += `<li style="margin: 5px 0;">${spec}</li>`;
            });
            html += '</ul>';
            html += '</div>';
        }
        
        // Detail images
        if (productData.detailImages && productData.detailImages.length > 0) {
            html += '<div style="margin: 30px 0;">';
            html += '<h3 style="color: #333; text-align: center;">🖼️ Product Images</h3>';
            productData.detailImages.forEach(imgUrl => {
                html += `<div style="text-align: center; margin: 20px 0;">`;
                html += `<img src="${imgUrl}" style="max-width: 100%; height: auto; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.1);" alt="Product Detail">`;
                html += `</div>`;
            });
            html += '</div>';
        }
        
        // Footer
        html += '<div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #dee2e6; text-align: center; color: #6c757d;">';
        html += '<p>Official K-POP Merchandise from Weverse Shop</p>';
        html += '<p style="font-size: 12px;">All products are 100% authentic and officially licensed.</p>';
        html += '</div>';
        
        html += '</div>';
        return html;
    }

    determineProductType(title) {
        const titleLower = (title || '').toLowerCase();
        
        if (titleLower.includes('album') || titleLower.includes('cd') || titleLower.includes('lp') || titleLower.includes('version')) {
            return 'Album';
        } else if (titleLower.includes('lightstick')) {
            return 'Lightstick';
        } else if (titleLower.includes('photobook')) {
            return 'Photobook';
        } else if (titleLower.includes('dvd') || titleLower.includes('blu-ray')) {
            return 'DVD/Blu-ray';
        } else if (titleLower.includes('poster')) {
            return 'Poster';
        } else if (titleLower.includes('doll') || titleLower.includes('plush')) {
            return 'Doll/Plush';
        } else if (titleLower.includes('bag') || titleLower.includes('pouch')) {
            return 'Bag/Pouch';
        } else if (titleLower.includes('t-shirt') || titleLower.includes('hoodie') || titleLower.includes('apparel')) {
            return 'Apparel';
        } else {
            return 'Merchandise';
        }
    }

    async autoScroll(page) {
        await page.evaluate(async () => {
            await new Promise((resolve) => {
                let totalHeight = 0;
                const distance = 300;
                const timer = setInterval(() => {
                    const scrollHeight = document.body.scrollHeight;
                    window.scrollBy(0, distance);
                    totalHeight += distance;

                    if(totalHeight >= scrollHeight || totalHeight >= 5000){
                        clearInterval(timer);
                        resolve();
                    }
                }, 300);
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

    // Direct URL scraping method for testing
    async scrapeDirectUrl(url) {
        try {
            await this.initBrowser();
            
            // Extract artist from URL if possible
            let artistName = 'Unknown';
            const artistMatch = url.match(/artists\/(\d+)/);
            if (artistMatch) {
                const artistIdMap = {
                    '2': 'BTS',
                    '3': 'SEVENTEEN',
                    '4': 'TXT',
                    '5': 'ENHYPEN',
                    '6': 'NMIXX',
                    '7': 'fromis_9',
                    '8': 'LE SSERAFIM',
                    '9': 'NewJeans'
                };
                artistName = artistIdMap[artistMatch[1]] || 'Unknown';
            }
            
            const product = await this.scrapeProductDetail(url, artistName);
            return product;
            
        } catch (error) {
            logger.error(`Error scraping direct URL ${url}:`, error);
            return null;
        } finally {
            await this.closeBrowser();
        }
    }
}

module.exports = WeverseFinalScraper;