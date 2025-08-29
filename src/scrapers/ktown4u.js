const BaseScraper = require('./base');
const logger = require('../utils/logger');

class KTown4uScraper extends BaseScraper {
    constructor() {
        super('ktown4u');
        this.baseUrl = 'https://www.ktown4u.com';
    }

    async scrapePreOrders() {
        const products = [];
        
        try {
            await this.initBrowser();
            
            const preOrderUrl = `${this.baseUrl}/preorder`;
            logger.info(`Scraping KTown4u: ${preOrderUrl}`);
            
            await this.page.goto(preOrderUrl, { waitUntil: 'networkidle2', timeout: 60000 });
            await this.delay(3000);
            
            const categoryProducts = await this.page.evaluate(() => {
                const items = [];
                // Updated selectors based on test results
                const productElements = document.querySelectorAll('[class*="item"]:not([class*="nav"]):not([class*="menu"])');
                
                productElements.forEach(el => {
                    // Look for product info within the item
                    const linkEl = el.querySelector('a[href*="/iteminfo"]');
                    if (!linkEl) return;
                    
                    const titleEl = el.querySelector('[class*="name"], [class*="title"], .goods-name, .product-name, a[href*="/iteminfo"]');
                    const priceEl = el.querySelector('[class*="price"]:not([class*="old"]), .price, .goods-price');
                    const imageEl = el.querySelector('img');
                    
                    if (titleEl) {
                        // Extract price more carefully
                        let price = 0;
                        if (priceEl) {
                            const priceText = priceEl.textContent.trim();
                            const priceMatch = priceText.match(/[\d,]+(?:\.\d{2})?/);
                            if (priceMatch) {
                                price = parseFloat(priceMatch[0].replace(/,/g, ''));
                            }
                        }
                        
                        const product = {
                            title: titleEl.textContent.trim(),
                            price: price,
                            image: imageEl ? (imageEl.src || imageEl.getAttribute('data-src')) : '',
                            url: linkEl.href,
                            isPreOrder: true
                        };
                        
                        // Filter out non-product items
                        if (product.title && product.url && !product.title.includes('Event')) {
                            items.push(product);
                        }
                    }
                });
                
                return items;
            });
            
            for (const product of categoryProducts.slice(0, 10)) {
                try {
                    const detailedInfo = await this.scrapeProductDetail(product.url);
                    products.push({
                        ...product,
                        ...detailedInfo
                    });
                    await this.delay(2000);
                } catch (error) {
                    logger.error(`Error scraping KTown4u product ${product.url}:`, error);
                }
            }
            
        } catch (error) {
            logger.error('KTown4u scraping failed:', error);
        } finally {
            await this.closeBrowser();
        }
        
        return products.map(p => this.formatProductData(p));
    }

    async scrapeProductDetail(url) {
        try {
            await this.page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 });
            await this.delay(2000);
            
            const details = await this.page.evaluate(() => {
                const getTextContent = (selector) => {
                    const el = document.querySelector(selector);
                    return el ? el.textContent.trim() : '';
                };
                
                const getAllImages = () => {
                    const images = [];
                    document.querySelectorAll('.product-image img, .goods-image img, .swiper-slide img').forEach(img => {
                        if (img.src && !img.src.includes('placeholder')) {
                            images.push(img.src);
                        }
                    });
                    return [...new Set(images)];
                };
                
                const extractDates = () => {
                    const text = document.body.innerText;
                    const preOrderMatch = text.match(/pre[-\s]?order[:\s]+([^,\n]+)/i);
                    const releaseMatch = text.match(/release[:\s]+([^,\n]+)/i);
                    const shipMatch = text.match(/ship[:\s]+([^,\n]+)/i);
                    
                    return {
                        preOrderDate: preOrderMatch ? preOrderMatch[1].trim() : releaseMatch ? releaseMatch[1].trim() : null,
                        shipmentDate: shipMatch ? shipMatch[1].trim() : null
                    };
                };
                
                const dates = extractDates();
                
                return {
                    description: getTextContent('.product-description, .goods-description, .detail-content'),
                    images: getAllImages(),
                    category: getTextContent('.breadcrumb li:last-child, .category-name'),
                    artist: getTextContent('.artist-name, .brand-name'),
                    preOrderDate: dates.preOrderDate,
                    shipmentDate: dates.shipmentDate
                };
            });
            
            return details;
        } catch (error) {
            logger.error(`Error scraping KTown4u product detail ${url}:`, error);
            return {};
        }
    }
}

module.exports = KTown4uScraper;