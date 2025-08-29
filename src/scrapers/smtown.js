const BaseScraper = require('./base');
const logger = require('../utils/logger');

class SmtownScraper extends BaseScraper {
    constructor() {
        super('smtown');
        this.baseUrl = 'https://en.smtownandstore.com';
    }

    async scrapePreOrders() {
        const products = [];
        
        try {
            await this.initBrowser();
            
            const categories = [
                '/collections/pre-order',
                '/collections/new-arrivals'
            ];
            
            for (const category of categories) {
                const url = `${this.baseUrl}${category}`;
                logger.info(`Scraping SMTOWN category: ${url}`);
                
                try {
                    await this.page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 });
                    await this.delay(3000);
                    
                    const categoryProducts = await this.page.evaluate(() => {
                        const items = [];
                        const productElements = document.querySelectorAll('.product-item, .grid-item');
                        
                        productElements.forEach(el => {
                            const titleEl = el.querySelector('.product-title, .product-name, h3');
                            const priceEl = el.querySelector('.price, .product-price');
                            const imageEl = el.querySelector('img');
                            const linkEl = el.querySelector('a');
                            const badgeEl = el.querySelector('.badge, .label');
                            
                            if (titleEl && (!badgeEl || badgeEl.textContent.toLowerCase().includes('pre'))) {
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
                    logger.error(`Error scraping SMTOWN category ${category}:`, error);
                }
            }
            
        } catch (error) {
            logger.error('SMTOWN scraping failed:', error);
        } finally {
            await this.closeBrowser();
        }
        
        return products.slice(0, 15).map(p => this.formatProductData(p));
    }
}

module.exports = SmtownScraper;