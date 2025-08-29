const BaseScraper = require('./base');
const logger = require('../utils/logger');

class FanzappScraper extends BaseScraper {
    constructor() {
        super('fanzapp');
        this.baseUrl = 'https://fanz-app.com';
    }

    async scrapePreOrders() {
        const products = [];
        
        try {
            await this.initBrowser();
            
            const preOrderUrl = `${this.baseUrl}/collections/pre-order`;
            logger.info(`Scraping Fanzapp: ${preOrderUrl}`);
            
            await this.page.goto(preOrderUrl, { waitUntil: 'networkidle2', timeout: 60000 });
            await this.delay(3000);
            
            const categoryProducts = await this.page.evaluate(() => {
                const items = [];
                const productElements = document.querySelectorAll('.product-item, .collection-item');
                
                productElements.forEach(el => {
                    const titleEl = el.querySelector('.product-title, h3, h4');
                    const priceEl = el.querySelector('.price, .product-price');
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
            
            products.push(...categoryProducts);
            
        } catch (error) {
            logger.error('Fanzapp scraping failed:', error);
        } finally {
            await this.closeBrowser();
        }
        
        return products.slice(0, 10).map(p => this.formatProductData(p));
    }
}

module.exports = FanzappScraper;