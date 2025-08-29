const BaseScraper = require('./base');
const logger = require('../utils/logger');

class OliveYoungScraper extends BaseScraper {
    constructor() {
        super('oliveyoung');
        this.baseUrl = 'https://www.oliveyoung.co.kr';
    }

    async scrapePreOrders() {
        const products = [];
        
        try {
            await this.initBrowser();
            
            const searchUrl = `${this.baseUrl}/store/search/getSearchMain.do?query=kpop`;
            logger.info(`Scraping OliveYoung: ${searchUrl}`);
            
            await this.page.goto(searchUrl, { waitUntil: 'networkidle2', timeout: 60000 });
            await this.delay(3000);
            
            const categoryProducts = await this.page.evaluate(() => {
                const items = [];
                const productElements = document.querySelectorAll('.prd_info, .goods-item');
                
                productElements.forEach(el => {
                    const titleEl = el.querySelector('.prd_name, .goods-name');
                    const priceEl = el.querySelector('.price, .prd_price');
                    const imageEl = el.querySelector('img');
                    const linkEl = el.querySelector('a');
                    const badgeEl = el.querySelector('.flag, .badge');
                    
                    if (titleEl && badgeEl && badgeEl.textContent.includes('예약')) {
                        const product = {
                            title: titleEl.textContent.trim(),
                            price: priceEl ? parseFloat(priceEl.textContent.replace(/[^0-9]/g, '')) / 1000 : 0,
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
            logger.error('OliveYoung scraping failed:', error);
        } finally {
            await this.closeBrowser();
        }
        
        return products.slice(0, 10).map(p => this.formatProductData(p));
    }
}

module.exports = OliveYoungScraper;