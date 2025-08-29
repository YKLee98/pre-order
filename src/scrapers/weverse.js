const BaseScraper = require('./base');
const logger = require('../utils/logger');

class WeverseScraper extends BaseScraper {
    constructor() {
        super('weverse');
        this.baseUrl = 'https://shop.weverse.io';
    }

    async scrapePreOrders() {
        const products = [];
        
        try {
            await this.initBrowser();
            
            const categories = [
                '/en/shop/GL_USD/artists',
                '/en/shop/GL_USD/pre-order'
            ];
            
            for (const category of categories) {
                const url = `${this.baseUrl}${category}`;
                logger.info(`Scraping Weverse category: ${url}`);
                
                try {
                    await this.page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 });
                    await this.delay(3000);
                    
                    await this.autoScroll();
                    
                    const categoryProducts = await this.page.evaluate(() => {
                        const items = [];
                        const productElements = document.querySelectorAll('[class*="product-item"], [class*="item-card"]');
                        
                        productElements.forEach(el => {
                            const titleEl = el.querySelector('[class*="title"], [class*="name"], h3, h4');
                            const priceEl = el.querySelector('[class*="price"]');
                            const imageEl = el.querySelector('img');
                            const linkEl = el.querySelector('a');
                            const badgeEl = el.querySelector('[class*="badge"], [class*="pre-order"]');
                            
                            if (badgeEl && badgeEl.textContent.toLowerCase().includes('pre')) {
                                const product = {
                                    title: titleEl ? titleEl.textContent.trim() : '',
                                    price: priceEl ? parseFloat(priceEl.textContent.replace(/[^0-9.]/g, '')) : 0,
                                    image: imageEl ? imageEl.src : '',
                                    url: linkEl ? linkEl.href : '',
                                    isPreOrder: true
                                };
                                
                                if (product.title) {
                                    items.push(product);
                                }
                            }
                        });
                        
                        return items;
                    });
                    
                    for (const product of categoryProducts) {
                        const detailedInfo = await this.scrapeProductDetail(product.url);
                        products.push({
                            ...product,
                            ...detailedInfo
                        });
                        await this.delay(2000);
                    }
                    
                } catch (error) {
                    logger.error(`Error scraping category ${category}:`, error);
                }
            }
            
        } catch (error) {
            logger.error('Weverse scraping failed:', error);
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
                    document.querySelectorAll('[class*="gallery"] img, [class*="product-image"] img, [class*="swiper"] img').forEach(img => {
                        if (img.src && !img.src.includes('placeholder')) {
                            images.push(img.src);
                        }
                    });
                    return [...new Set(images)];
                };
                
                const extractDates = () => {
                    const text = document.body.innerText;
                    const preOrderMatch = text.match(/pre[-\s]?order[:\s]+([^,\n]+)/i);
                    const shipMatch = text.match(/ship[:\s]+([^,\n]+)/i);
                    
                    return {
                        preOrderDate: preOrderMatch ? preOrderMatch[1].trim() : null,
                        shipmentDate: shipMatch ? shipMatch[1].trim() : null
                    };
                };
                
                const dates = extractDates();
                
                return {
                    description: getTextContent('[class*="description"], [class*="detail-content"]'),
                    images: getAllImages(),
                    category: getTextContent('[class*="category"], [class*="breadcrumb"] span:last-child'),
                    artist: getTextContent('[class*="artist"], [class*="brand"]'),
                    preOrderDate: dates.preOrderDate,
                    shipmentDate: dates.shipmentDate
                };
            });
            
            return details;
        } catch (error) {
            logger.error(`Error scraping product detail ${url}:`, error);
            return {};
        }
    }

    async autoScroll() {
        await this.page.evaluate(async () => {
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
}

module.exports = WeverseScraper;