const BaseScraper = require('./base');
const ScraperConfig = require('../models/ScraperConfig');
const logger = require('../utils/logger');
const vm = require('vm');

class CustomScraper extends BaseScraper {
    constructor(config) {
        super(config.siteName);
        this.config = config;
        this.baseUrl = config.baseUrl;
    }

    async scrapePreOrders() {
        const products = [];
        
        try {
            if (this.config.customScript) {
                return await this.executeCustomScript();
            }
            
            if (this.config.scraperType === 'puppeteer') {
                await this.initBrowser();
                products.push(...await this.scrapePuppeteer());
            } else if (this.config.scraperType === 'axios') {
                products.push(...await this.scrapeAxios());
            }
            
        } catch (error) {
            logger.error(`Custom scraper failed for ${this.config.siteName}:`, error);
            await ScraperConfig.findByIdAndUpdate(this.config._id, {
                lastError: error.message,
                $inc: { errorCount: 1 }
            });
        } finally {
            if (this.browser) {
                await this.closeBrowser();
            }
        }
        
        await ScraperConfig.findByIdAndUpdate(this.config._id, {
            lastScrapedAt: new Date(),
            $inc: { successCount: products.length > 0 ? 1 : 0 }
        });
        
        return products.map(p => this.formatProductData(p));
    }

    async scrapePuppeteer() {
        const products = [];
        
        for (const searchPath of this.config.searchPaths) {
            const url = `${this.baseUrl}${searchPath.path}`;
            logger.info(`Scraping ${this.config.displayName}: ${url}`);
            
            await this.page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 });
            await this.delay(3000);
            
            const selectors = this.config.selectors;
            
            const categoryProducts = await this.page.evaluate((sel) => {
                const items = [];
                const productElements = document.querySelectorAll(sel.productList);
                
                productElements.forEach(el => {
                    const titleEl = sel.title ? el.querySelector(sel.title) : null;
                    const priceEl = sel.price ? el.querySelector(sel.price) : null;
                    const imageEl = sel.image ? el.querySelector(sel.image) : null;
                    const linkEl = sel.link ? el.querySelector(sel.link) : null;
                    const badgeEl = sel.badge ? el.querySelector(sel.badge) : null;
                    
                    if (titleEl) {
                        const product = {
                            title: titleEl.textContent.trim(),
                            price: priceEl ? parseFloat(priceEl.textContent.replace(/[^0-9.]/g, '')) : 0,
                            image: imageEl ? (imageEl.src || imageEl.getAttribute('data-src')) : '',
                            url: linkEl ? linkEl.href : '',
                            badge: badgeEl ? badgeEl.textContent.trim() : '',
                            category: searchPath.category
                        };
                        
                        items.push(product);
                    }
                });
                
                return items;
            }, selectors);
            
            for (const product of categoryProducts) {
                if (searchPath.isPreOrder || product.badge.toLowerCase().includes('pre')) {
                    product.price *= this.config.dataTransform.priceMultiplier;
                    products.push(product);
                }
            }
        }
        
        return products;
    }

    async scrapeAxios() {
        const products = [];
        
        for (const searchPath of this.config.searchPaths) {
            const url = `${this.baseUrl}${searchPath.path}`;
            const headers = Object.fromEntries(this.config.requestHeaders || []);
            
            const $ = await this.scrapeWithAxios(url, headers);
            const selectors = this.config.selectors;
            
            $(selectors.productList).each((index, element) => {
                const title = $(element).find(selectors.title).text().trim();
                const priceText = $(element).find(selectors.price).text();
                const price = parseFloat(priceText.replace(/[^0-9.]/g, '')) * this.config.dataTransform.priceMultiplier;
                const image = $(element).find(selectors.image).attr('src') || $(element).find(selectors.image).attr('data-src');
                const link = $(element).find(selectors.link).attr('href');
                const badge = selectors.badge ? $(element).find(selectors.badge).text().trim() : '';
                
                if (title && (searchPath.isPreOrder || badge.toLowerCase().includes('pre'))) {
                    products.push({
                        title,
                        price,
                        image: image ? (image.startsWith('http') ? image : `${this.baseUrl}${image}`) : '',
                        url: link ? (link.startsWith('http') ? link : `${this.baseUrl}${link}`) : '',
                        category: searchPath.category
                    });
                }
            });
        }
        
        return products;
    }

    async executeCustomScript() {
        const sandbox = {
            baseUrl: this.baseUrl,
            config: this.config,
            logger: logger,
            axios: require('axios'),
            cheerio: require('cheerio'),
            puppeteer: require('puppeteer'),
            products: [],
            console: console
        };
        
        try {
            const script = new vm.Script(this.config.customScript);
            const context = vm.createContext(sandbox);
            await script.runInContext(context);
            return sandbox.products;
        } catch (error) {
            logger.error(`Custom script execution failed for ${this.config.siteName}:`, error);
            throw error;
        }
    }
}

module.exports = CustomScraper;