const WeverseScraper = require('./weverse');
const DaisoScraper = require('./daiso');
const OliveYoungScraper = require('./oliveyoung');
const KTown4uScraper = require('./ktown4u');
const FanzappScraper = require('./fanzapp');
const SmtownScraper = require('./smtown');
const Product = require('../models/Product');
const logger = require('../utils/logger');

class ScraperManager {
    constructor() {
        this.scrapers = {
            weverse: new WeverseScraper(),
            daiso: new DaisoScraper(),
            oliveyoung: new OliveYoungScraper(),
            ktown4u: new KTown4uScraper(),
            fanzapp: new FanzappScraper(),
            smtown: new SmtownScraper()
        };
    }

    async scrapeAll() {
        const results = {
            success: [],
            failed: [],
            totalProducts: 0
        };

        for (const [name, scraper] of Object.entries(this.scrapers)) {
            try {
                logger.info(`Starting scraping for ${name}...`);
                const products = await scraper.scrapePreOrders();
                
                for (const productData of products) {
                    try {
                        const existingProduct = await Product.findOne({
                            sourceUrl: productData.sourceUrl
                        });
                        
                        if (!existingProduct) {
                            const product = new Product(productData);
                            await product.save();
                            results.totalProducts++;
                            logger.info(`New product saved: ${product.title}`);
                        } else {
                            existingProduct.price = productData.price;
                            existingProduct.comparePrice = productData.comparePrice;
                            existingProduct.images = productData.images;
                            existingProduct.scrapedAt = new Date();
                            await existingProduct.save();
                            logger.info(`Product updated: ${existingProduct.title}`);
                        }
                    } catch (error) {
                        logger.error(`Error saving product from ${name}:`, error);
                    }
                }
                
                results.success.push({
                    site: name,
                    count: products.length
                });
            } catch (error) {
                logger.error(`Scraping failed for ${name}:`, error);
                results.failed.push({
                    site: name,
                    error: error.message
                });
            }
        }

        logger.info('Scraping completed:', results);
        return results;
    }

    async scrapeSite(siteName) {
        const scraper = this.scrapers[siteName];
        
        if (!scraper) {
            throw new Error(`Scraper for ${siteName} not found`);
        }

        try {
            logger.info(`Starting single site scraping for ${siteName}...`);
            const products = await scraper.scrapePreOrders();
            
            let savedCount = 0;
            let updatedCount = 0;
            
            for (const productData of products) {
                const existingProduct = await Product.findOne({
                    sourceUrl: productData.sourceUrl
                });
                
                if (!existingProduct) {
                    const product = new Product(productData);
                    await product.save();
                    savedCount++;
                } else {
                    existingProduct.price = productData.price;
                    existingProduct.comparePrice = productData.comparePrice;
                    existingProduct.images = productData.images;
                    existingProduct.scrapedAt = new Date();
                    await existingProduct.save();
                    updatedCount++;
                }
            }
            
            return {
                success: true,
                site: siteName,
                totalProducts: products.length,
                savedCount,
                updatedCount
            };
        } catch (error) {
            logger.error(`Scraping failed for ${siteName}:`, error);
            throw error;
        }
    }

    async testScraper(siteName) {
        const scraper = this.scrapers[siteName];
        
        if (!scraper) {
            throw new Error(`Scraper for ${siteName} not found`);
        }

        try {
            logger.info(`Testing scraper for ${siteName}...`);
            const products = await scraper.scrapePreOrders();
            
            return {
                success: true,
                site: siteName,
                sampleCount: Math.min(5, products.length),
                samples: products.slice(0, 5)
            };
        } catch (error) {
            return {
                success: false,
                site: siteName,
                error: error.message
            };
        }
    }

    getSupportedSites() {
        return Object.keys(this.scrapers);
    }
}

module.exports = new ScraperManager();