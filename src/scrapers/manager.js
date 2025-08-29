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
                            // Format product data for proper title and inventory
                            const formattedProduct = this.formatProductData(productData);
                            const product = new Product(formattedProduct);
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
                    // Format product data for proper title and inventory
                    const formattedProduct = this.formatProductData(productData);
                    const product = new Product(formattedProduct);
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
    
    getSupportedArtists() {
        // Load artists from weverse-artists-mapping.json
        const fs = require('fs');
        const path = require('path');
        
        try {
            const mappingPath = path.join(process.cwd(), 'weverse-artists-mapping.json');
            const mappingData = fs.readFileSync(mappingPath, 'utf8');
            const artistMapping = JSON.parse(mappingData);
            
            // Convert mapping to expected format
            return Object.entries(artistMapping)
                .filter(([id, info]) => info.active)
                .map(([id, info]) => ({
                    id: info.id.toString(),
                    name: info.name,
                    nameKr: info.name // Keep same name for now
                }));
        } catch (error) {
            logger.error('Failed to load artist mapping:', error);
            // Return default list as fallback
            return [
                { id: '2', name: 'BTS', nameKr: 'BTS' },
                { id: '3', name: 'TOMORROW X TOGETHER', nameKr: 'TOMORROW X TOGETHER' },
                { id: '7', name: 'SEVENTEEN', nameKr: 'SEVENTEEN' },
                { id: '10', name: 'ENHYPEN', nameKr: 'ENHYPEN' }
            ];
        }
    }
    
    async scrapeByArtist(artistId, sites = null) {
        const results = {
            success: [],
            failed: [],
            totalProducts: 0,
            artist: artistId
        };
        
        try {
            // Get artist name from mapping
            const artists = this.getSupportedArtists();
            const artistInfo = artists.find(a => a.id === artistId);
            const artistName = artistInfo ? artistInfo.name : artistId;
            
            logger.info(`Starting scraping for artist: ${artistName} (ID: ${artistId})`);
            
            // Determine which scrapers to use
            const scrapersToUse = sites 
                ? Object.entries(this.scrapers).filter(([name]) => sites.includes(name))
                : Object.entries(this.scrapers);
            
            // Scrape from selected sites for this specific artist
            for (const [name, scraper] of scrapersToUse) {
                try {
                    let products = [];
                    
                    // If scraper has artist-specific method, use it (for Weverse)
                    if (typeof scraper.scrapeByArtist === 'function') {
                        products = await scraper.scrapeByArtist(artistId);
                    } else {
                        // Otherwise, scrape all and filter
                        const allProducts = await scraper.scrapePreOrders();
                        products = allProducts.filter(p => {
                            const productArtist = p.artist || p.groupName || '';
                            return productArtist.toLowerCase().includes(artistName.toLowerCase()) ||
                                   artistName.toLowerCase().includes(productArtist.toLowerCase());
                        });
                    }
                    
                    // Save filtered products
                    let savedCount = 0;
                    for (const productData of products) {
                        try {
                            const existingProduct = await Product.findOne({
                                sourceUrl: productData.sourceUrl
                            });
                            
                            if (!existingProduct) {
                                const formattedProduct = this.formatProductData(productData);
                                const product = new Product(formattedProduct);
                                await product.save();
                                savedCount++;
                                logger.info(`New ${artistName} product saved: ${product.title}`);
                            }
                        } catch (error) {
                            logger.error(`Error saving ${artistName} product from ${name}:`, error);
                        }
                    }
                    
                    results.success.push({
                        site: name,
                        count: products.length,
                        saved: savedCount
                    });
                    results.totalProducts += savedCount;
                    
                } catch (error) {
                    logger.error(`Scraping failed for ${name} (artist: ${artistName}):`, error);
                    results.failed.push({
                        site: name,
                        error: error.message
                    });
                }
            }
            
        } catch (error) {
            logger.error(`Error in scrapeByArtist for ${artistId}:`, error);
            throw error;
        }
        
        logger.info(`Artist scraping completed for ${artistId}:`, results);
        return results;
    }

    formatProductData(productData) {
        // Extract artist name and ensure proper formatting
        const artist = productData.artist || productData.groupName || 'Unknown';
        const productType = productData.productType || 'MD';
        const isAlbum = productType === 'Album';
        
        // Format title according to requirements
        const formattedTitle = `[Pre-order] ${artist} ${productData.eventName || ''} Official ${isAlbum ? 'Album' : 'MD'} ${productData.title || productData.productName || ''}`.trim().replace(/\s+/g, ' ');
        
        // Format description with notice
        const notice = `<div>
            <h3>📢 Notice</h3>
            <p>These are pre-order items.</p>
            <p><strong>The Arrival Date:</strong> Around ${productData.preOrderDate || productData.releaseDate || 'TBA'}</p>
            ${productData.shippingDate && productData.shippingDate !== productData.preOrderDate ? 
                `<p><strong>Our Shipment Date:</strong> Scheduled to send on ${productData.shippingDate}</p>` : ''}
        </div>
        <div>
            <h3>Product Description</h3>
            <p>${productData.description || productData.bodyHtml || ''}</p>
        </div>`;
        
        return {
            ...productData,
            title: formattedTitle,
            itemName: productData.title || productData.productName || 'Unknown Item', // Add required itemName field
            groupName: artist, // Ensure groupName is set
            description: notice,
            vendor: '[PRE-ORDER]',
            productType: productType, // Keep the original product type
            tags: [
                'pre-order',
                artist,
                isAlbum ? '[PO-Album]' : '[PO-MD]',
                ...(productData.tags || [])
            ].filter((tag, index, self) => self.indexOf(tag) === index), // Remove duplicates
            inventoryQuantity: 999999,
            trackInventory: false,
            status: 'pending' // Start as pending for review
        };
    }
}

module.exports = new ScraperManager();