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
                const productElements = document.querySelectorAll('.product-item, .goods-list-item');
                
                productElements.forEach(el => {
                    const titleEl = el.querySelector('.goods-name, .product-name');
                    const priceEl = el.querySelector('.price, .goods-price');
                    const imageEl = el.querySelector('img');
                    const linkEl = el.querySelector('a');
                    
                    if (titleEl) {
                        const product = {
                            title: titleEl.textContent.trim(),
                            price: priceEl ? parseFloat(priceEl.textContent.replace(/[^0-9.]/g, '')) : 0,
                            image: imageEl ? imageEl.src : '',
                            url: linkEl ? linkEl.href : '',
                            isPreOrder: true
                        };
                        
                        items.push(product);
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