const express = require('express');
const router = express.Router();
const scraperManager = require('../scrapers/manager');
const ScraperConfig = require('../models/ScraperConfig');
const CustomScraper = require('../scrapers/custom');
const auth = require('../middleware/auth');
const logger = require('../utils/logger');

router.use(auth);

router.get('/configs', async (req, res) => {
    try {
        const configs = await ScraperConfig.find().sort({ priority: -1, siteName: 1 });
        res.json({ success: true, configs });
    } catch (error) {
        logger.error('Error fetching scraper configs:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

router.post('/configs', async (req, res) => {
    try {
        const config = new ScraperConfig({
            ...req.body,
            createdBy: req.user.username
        });
        await config.save();
        
        scraperManager.registerCustomScraper(config);
        
        res.json({ success: true, config });
    } catch (error) {
        logger.error('Error creating scraper config:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

router.put('/configs/:id', async (req, res) => {
    try {
        const config = await ScraperConfig.findByIdAndUpdate(
            req.params.id,
            { ...req.body, updatedAt: Date.now() },
            { new: true }
        );
        
        if (!config) {
            return res.status(404).json({ success: false, error: 'Config not found' });
        }
        
        scraperManager.updateCustomScraper(config);
        
        res.json({ success: true, config });
    } catch (error) {
        logger.error('Error updating scraper config:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

router.delete('/configs/:id', async (req, res) => {
    try {
        const config = await ScraperConfig.findByIdAndDelete(req.params.id);
        
        if (!config) {
            return res.status(404).json({ success: false, error: 'Config not found' });
        }
        
        scraperManager.removeCustomScraper(config.siteName);
        
        res.json({ success: true, message: 'Config deleted' });
    } catch (error) {
        logger.error('Error deleting scraper config:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

router.post('/scrape', async (req, res) => {
    try {
        const { sites, artist } = req.body;
        
        // If artist is specified, scrape only that artist's products
        if (artist) {
            const results = await scraperManager.scrapeByArtist(artist, sites);
            return res.json({ success: true, results });
        }
        
        if (!sites || sites.length === 0) {
            const results = await scraperManager.scrapeAll();
            return res.json({ success: true, results });
        }
        
        const results = {
            success: [],
            failed: [],
            totalProducts: 0
        };
        
        for (const site of sites) {
            try {
                const result = await scraperManager.scrapeSite(site);
                results.success.push(result);
                results.totalProducts += result.totalProducts;
            } catch (error) {
                results.failed.push({ site, error: error.message });
            }
        }
        
        res.json({ success: true, results });
    } catch (error) {
        logger.error('Error during scraping:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

router.post('/test/:site', async (req, res) => {
    try {
        const result = await scraperManager.testScraper(req.params.site);
        res.json(result);
    } catch (error) {
        logger.error('Error testing scraper:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

router.get('/status', async (req, res) => {
    try {
        const configs = await ScraperConfig.find({ enabled: true });
        const status = configs.map(config => ({
            site: config.siteName,
            displayName: config.displayName,
            enabled: config.enabled,
            lastScrapedAt: config.lastScrapedAt,
            lastError: config.lastError,
            successCount: config.successCount,
            errorCount: config.errorCount,
            successRate: config.successCount + config.errorCount > 0 
                ? (config.successCount / (config.successCount + config.errorCount) * 100).toFixed(2) 
                : 0
        }));
        
        res.json({ success: true, status });
    } catch (error) {
        logger.error('Error fetching scraper status:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

router.post('/validate-selectors', async (req, res) => {
    try {
        const { url, selectors, scraperType } = req.body;
        const tempConfig = {
            siteName: 'test',
            displayName: 'Test Scraper',
            baseUrl: new URL(url).origin,
            scraperType,
            selectors,
            searchPaths: [{ path: new URL(url).pathname, category: 'test' }],
            dataTransform: { priceMultiplier: 1 }
        };
        
        const scraper = new CustomScraper(tempConfig);
        const products = await scraper.scrapePreOrders();
        
        res.json({ 
            success: true, 
            valid: products.length > 0,
            sampleCount: products.length,
            samples: products.slice(0, 3)
        });
    } catch (error) {
        logger.error('Error validating selectors:', error);
        res.json({ 
            success: false, 
            valid: false,
            error: error.message 
        });
    }
});

router.get('/supported-sites', (req, res) => {
    const sites = scraperManager.getSupportedSites();
    res.json({ success: true, sites });
});

router.get('/supported-artists', (req, res) => {
    const artists = scraperManager.getSupportedArtists();
    res.json({ success: true, artists });
});

module.exports = router;