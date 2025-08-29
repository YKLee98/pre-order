const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const Product = require('../models/Product');
const logger = require('../utils/logger');

const verifyWebhook = (req, res, next) => {
    const hmacHeader = req.get('X-Shopify-Hmac-Sha256');
    
    if (!hmacHeader) {
        logger.warn('Webhook received without HMAC header');
        return res.status(401).send('Unauthorized');
    }
    
    const hash = crypto
        .createHmac('sha256', process.env.SHOPIFY_WEBHOOK_SECRET)
        .update(req.rawBody, 'utf8')
        .digest('base64');
    
    if (hash !== hmacHeader) {
        logger.warn('Webhook verification failed');
        return res.status(401).send('Unauthorized');
    }
    
    next();
};

router.use((req, res, next) => {
    req.rawBody = '';
    req.setEncoding('utf8');
    
    req.on('data', (chunk) => {
        req.rawBody += chunk;
    });
    
    req.on('end', () => {
        req.body = JSON.parse(req.rawBody);
        next();
    });
});

router.post('/product/update', verifyWebhook, async (req, res) => {
    try {
        const shopifyProduct = req.body;
        logger.info(`Webhook: Product update received for ID ${shopifyProduct.id}`);
        
        const product = await Product.findOne({ shopifyProductId: shopifyProduct.id });
        
        if (product) {
            product.title = shopifyProduct.title;
            product.vendor = shopifyProduct.vendor;
            product.tags = shopifyProduct.tags ? shopifyProduct.tags.split(', ') : [];
            product.status = shopifyProduct.status === 'active' ? 'active' : 'draft';
            
            if (shopifyProduct.variants && shopifyProduct.variants.length > 0) {
                product.price = parseFloat(shopifyProduct.variants[0].price);
                product.comparePrice = shopifyProduct.variants[0].compare_at_price ? 
                    parseFloat(shopifyProduct.variants[0].compare_at_price) : null;
            }
            
            if (shopifyProduct.images && shopifyProduct.images.length > 0) {
                product.images = shopifyProduct.images.map(img => img.src);
            }
            
            await product.save();
            logger.info(`Product ${product._id} updated from Shopify webhook`);
        } else {
            logger.warn(`No product found with Shopify ID ${shopifyProduct.id}`);
        }
        
        res.status(200).send('OK');
    } catch (error) {
        logger.error('Error processing product update webhook:', error);
        res.status(500).send('Error processing webhook');
    }
});

router.post('/product/delete', verifyWebhook, async (req, res) => {
    try {
        const shopifyProductId = req.body.id;
        logger.info(`Webhook: Product delete received for ID ${shopifyProductId}`);
        
        const product = await Product.findOne({ shopifyProductId });
        
        if (product) {
            product.shopifyProductId = null;
            product.status = 'archived';
            await product.save();
            logger.info(`Product ${product._id} marked as archived`);
        }
        
        res.status(200).send('OK');
    } catch (error) {
        logger.error('Error processing product delete webhook:', error);
        res.status(500).send('Error processing webhook');
    }
});

router.post('/order/create', verifyWebhook, async (req, res) => {
    try {
        const order = req.body;
        logger.info(`Webhook: Order created - ID ${order.id}`);
        
        for (const lineItem of order.line_items) {
            const product = await Product.findOne({ shopifyProductId: lineItem.product_id });
            
            if (product) {
                if (!product.orderCount) product.orderCount = 0;
                product.orderCount += lineItem.quantity;
                await product.save();
            }
        }
        
        res.status(200).send('OK');
    } catch (error) {
        logger.error('Error processing order create webhook:', error);
        res.status(500).send('Error processing webhook');
    }
});

router.post('/inventory/update', verifyWebhook, async (req, res) => {
    try {
        const inventoryUpdate = req.body;
        logger.info('Webhook: Inventory update received');
        
        res.status(200).send('OK');
    } catch (error) {
        logger.error('Error processing inventory update webhook:', error);
        res.status(500).send('Error processing webhook');
    }
});

router.get('/test', (req, res) => {
    res.json({ 
        success: true, 
        message: 'Webhook endpoint is accessible',
        baseUrl: process.env.WEBHOOK_BASE_URL || 'Not configured'
    });
});

module.exports = router;