const express = require('express');
const router = express.Router();
const scheduler = require('../scheduler');
const auth = require('../middleware/auth');
const logger = require('../utils/logger');

router.use(auth);

router.get('/status', (req, res) => {
    const status = scheduler.getScheduleStatus();
    res.json({ success: true, status });
});

router.post('/add', (req, res) => {
    try {
        const { name, cronExpression, action } = req.body;
        
        const handler = async () => {
            logger.info(`Executing scheduled task: ${name}`);
            
            switch(action.type) {
                case 'scrape':
                    const scraperManager = require('../scrapers/manager');
                    await scraperManager.scrapeSite(action.site);
                    break;
                case 'status_update':
                    const Product = require('../models/Product');
                    await Product.updateMany(
                        { status: action.fromStatus },
                        { status: action.toStatus }
                    );
                    break;
                case 'cleanup':
                    const daysAgo = new Date();
                    daysAgo.setDate(daysAgo.getDate() - (action.days || 30));
                    const ProductModel = require('../models/Product');
                    await ProductModel.deleteMany({
                        status: 'pending',
                        approved: false,
                        createdAt: { $lt: daysAgo }
                    });
                    break;
                default:
                    logger.warn(`Unknown action type: ${action.type}`);
            }
        };
        
        const success = scheduler.addCustomSchedule(name, cronExpression, handler);
        
        if (success) {
            res.json({ success: true, message: 'Schedule added successfully' });
        } else {
            res.status(400).json({ success: false, error: 'Failed to add schedule' });
        }
    } catch (error) {
        logger.error('Error adding schedule:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

router.delete('/remove/:name', (req, res) => {
    const success = scheduler.removeSchedule(req.params.name);
    
    if (success) {
        res.json({ success: true, message: 'Schedule removed successfully' });
    } else {
        res.status(404).json({ success: false, error: 'Schedule not found' });
    }
});

router.post('/pause/:name', (req, res) => {
    const success = scheduler.pauseSchedule(req.params.name);
    
    if (success) {
        res.json({ success: true, message: 'Schedule paused successfully' });
    } else {
        res.status(404).json({ success: false, error: 'Schedule not found' });
    }
});

router.post('/resume/:name', (req, res) => {
    const success = scheduler.resumeSchedule(req.params.name);
    
    if (success) {
        res.json({ success: true, message: 'Schedule resumed successfully' });
    } else {
        res.status(404).json({ success: false, error: 'Schedule not found' });
    }
});

router.post('/trigger/:name', async (req, res) => {
    try {
        const scraperManager = require('../scrapers/manager');
        
        switch(req.params.name) {
            case 'scraping':
                const result = await scraperManager.scrapeAll();
                res.json({ success: true, result });
                break;
            case 'statusUpdates':
                const Product = require('../models/Product');
                const shopifyService = require('../services/shopify');
                
                const now = new Date();
                const toActivate = await Product.find({
                    status: 'draft',
                    'scheduledActivation.date': { $lte: now },
                    approved: true
                });
                
                for (const product of toActivate) {
                    product.status = 'active';
                    product.scheduledActivation = null;
                    await product.save();
                    
                    if (product.shopifyProductId) {
                        await shopifyService.updateProduct(product.shopifyProductId, { status: 'active' });
                    }
                }
                
                res.json({ success: true, activated: toActivate.length });
                break;
            default:
                res.status(400).json({ success: false, error: 'Unknown trigger' });
        }
    } catch (error) {
        logger.error('Error triggering schedule:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;