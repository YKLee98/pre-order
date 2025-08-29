const cron = require('node-cron');
const Product = require('../models/Product');
const shopifyService = require('../services/shopify');
const scraperManager = require('../scrapers/manager');
const logger = require('../utils/logger');

class Scheduler {
    constructor() {
        this.jobs = new Map();
        this.initialized = false;
    }

    initialize() {
        if (this.initialized) return;
        
        this.scheduleScraping();
        this.scheduleProductStatusUpdates();
        this.scheduleCleanup();
        
        this.initialized = true;
        logger.info('Scheduler initialized successfully');
    }

    scheduleScraping() {
        const interval = process.env.SCRAPE_INTERVAL_MINUTES || 60;
        const cronExpression = `*/${interval} * * * *`;
        
        const job = cron.schedule(cronExpression, async () => {
            logger.info('Starting scheduled scraping...');
            try {
                await scraperManager.scrapeAll();
                logger.info('Scheduled scraping completed');
            } catch (error) {
                logger.error('Scheduled scraping failed:', error);
            }
        });
        
        this.jobs.set('scraping', job);
        logger.info(`Scraping scheduled every ${interval} minutes`);
    }

    scheduleProductStatusUpdates() {
        const job = cron.schedule('*/5 * * * *', async () => {
            logger.info('Checking for scheduled product status updates...');
            
            try {
                const now = new Date();
                
                const toActivate = await Product.find({
                    status: 'draft',
                    'scheduledActivation.date': { $lte: now },
                    approved: true
                });
                
                for (const product of toActivate) {
                    try {
                        product.status = 'active';
                        product.scheduledActivation = null;
                        await product.save();
                        
                        if (product.shopifyProductId) {
                            await shopifyService.updateProduct(product.shopifyProductId, { status: 'active' });
                        }
                        
                        logger.info(`Activated product: ${product.title}`);
                    } catch (error) {
                        logger.error(`Failed to activate product ${product._id}:`, error);
                    }
                }
                
                const toDeactivate = await Product.find({
                    status: 'active',
                    'scheduledDeactivation.date': { $lte: now }
                });
                
                for (const product of toDeactivate) {
                    try {
                        product.status = 'draft';
                        product.scheduledDeactivation = null;
                        await product.save();
                        
                        if (product.shopifyProductId) {
                            await shopifyService.updateProduct(product.shopifyProductId, { status: 'draft' });
                        }
                        
                        logger.info(`Deactivated product: ${product.title}`);
                    } catch (error) {
                        logger.error(`Failed to deactivate product ${product._id}:`, error);
                    }
                }
                
                logger.info(`Updated ${toActivate.length} products to active, ${toDeactivate.length} to draft`);
            } catch (error) {
                logger.error('Product status update failed:', error);
            }
        });
        
        this.jobs.set('statusUpdates', job);
        logger.info('Product status updates scheduled every 5 minutes');
    }

    scheduleCleanup() {
        const job = cron.schedule('0 0 * * *', async () => {
            logger.info('Running daily cleanup...');
            
            try {
                const thirtyDaysAgo = new Date();
                thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
                
                const result = await Product.deleteMany({
                    status: 'pending',
                    approved: false,
                    createdAt: { $lt: thirtyDaysAgo }
                });
                
                logger.info(`Cleaned up ${result.deletedCount} old unapproved products`);
            } catch (error) {
                logger.error('Cleanup failed:', error);
            }
        });
        
        this.jobs.set('cleanup', job);
        logger.info('Daily cleanup scheduled at midnight');
    }

    addCustomSchedule(name, cronExpression, handler) {
        try {
            if (this.jobs.has(name)) {
                this.removeSchedule(name);
            }
            
            const job = cron.schedule(cronExpression, handler);
            this.jobs.set(name, job);
            
            logger.info(`Custom schedule '${name}' added: ${cronExpression}`);
            return true;
        } catch (error) {
            logger.error(`Failed to add custom schedule '${name}':`, error);
            return false;
        }
    }

    removeSchedule(name) {
        const job = this.jobs.get(name);
        if (job) {
            job.stop();
            this.jobs.delete(name);
            logger.info(`Schedule '${name}' removed`);
            return true;
        }
        return false;
    }

    pauseSchedule(name) {
        const job = this.jobs.get(name);
        if (job) {
            job.stop();
            logger.info(`Schedule '${name}' paused`);
            return true;
        }
        return false;
    }

    resumeSchedule(name) {
        const job = this.jobs.get(name);
        if (job) {
            job.start();
            logger.info(`Schedule '${name}' resumed`);
            return true;
        }
        return false;
    }

    getScheduleStatus() {
        const status = {};
        for (const [name, job] of this.jobs) {
            status[name] = {
                running: job.running !== undefined ? job.running : true,
                lastRun: job.lastRun || null
            };
        }
        return status;
    }

    destroy() {
        for (const job of this.jobs.values()) {
            job.stop();
        }
        this.jobs.clear();
        this.initialized = false;
        logger.info('Scheduler destroyed');
    }
}

module.exports = new Scheduler();