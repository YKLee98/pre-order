const BaseScraper = require('./base');
const logger = require('../utils/logger');

class DaisoScraper extends BaseScraper {
    constructor() {
        super('daiso');
        this.baseUrl = 'https://www.daisomall.co.kr';
    }

    async scrapePreOrders() {
        const products = [];
        
        try {
            const $ = await this.scrapeWithAxios(`${this.baseUrl}/shop/goods_search.php?keyword=kpop+pre-order`);
            
            $('.goods-list-item, .product-item').each((index, element) => {
                const title = $(element).find('.goods-name, .product-title').text().trim();
                const priceText = $(element).find('.price, .goods-price').text();
                const price = parseFloat(priceText.replace(/[^0-9]/g, '')) / 1000;
                const image = $(element).find('img').attr('src');
                const link = $(element).find('a').attr('href');
                
                if (title && (title.toLowerCase().includes('pre') || title.includes('예약'))) {
                    products.push({
                        title,
                        price,
                        image: image ? `${this.baseUrl}${image}` : '',
                        url: link ? `${this.baseUrl}${link}` : '',
                        description: '',
                        category: 'K-POP',
                        preOrderDate: null,
                        shipmentDate: null
                    });
                }
            });
            
        } catch (error) {
            logger.error('Daiso scraping failed:', error);
        }
        
        return products.slice(0, 10).map(p => this.formatProductData(p));
    }
}

module.exports = DaisoScraper;