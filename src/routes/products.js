const express = require('express');
const router = express.Router();
const Product = require('../models/Product');
const shopifyService = require('../services/shopify');
const auth = require('../middleware/auth');
const logger = require('../utils/logger');

router.use(auth);

router.get('/', async (req, res) => {
    try {
        const { status, approved, groupName, productType, page = 1, limit = 10000 } = req.query;
        
        const query = {};
        if (status) query.status = status;
        if (approved !== undefined) query.approved = approved === 'true';
        if (groupName) query.groupName = groupName;
        if (productType) query.productType = productType;
        
        const skip = (page - 1) * limit;
        
        const products = await Product.find(query)
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(parseInt(limit));
            
        const total = await Product.countDocuments(query);
        
        res.json({
            success: true,
            products,
            total,
            page: parseInt(page),
            pages: Math.ceil(total / limit)
        });
    } catch (error) {
        logger.error('Error fetching products:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

router.get('/:id', async (req, res) => {
    try {
        const product = await Product.findById(req.params.id);
        if (!product) {
            return res.status(404).json({ success: false, error: 'Product not found' });
        }
        res.json({ success: true, product });
    } catch (error) {
        logger.error('Error fetching product:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

router.post('/', async (req, res) => {
    try {
        const product = new Product(req.body);
        await product.save();
        
        if (req.body.publishToShopify) {
            const shopifyProduct = await shopifyService.createProduct(product);
            product.shopifyProductId = shopifyProduct.id;
            await product.save();
        }
        
        res.json({ success: true, product });
    } catch (error) {
        logger.error('Error creating product:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

router.put('/:id', async (req, res) => {
    try {
        const product = await Product.findByIdAndUpdate(
            req.params.id,
            { ...req.body, updatedAt: Date.now() },
            { new: true }
        );
        
        if (!product) {
            return res.status(404).json({ success: false, error: 'Product not found' });
        }
        
        if (product.shopifyProductId) {
            await shopifyService.updateProduct(product.shopifyProductId, req.body);
        }
        
        res.json({ success: true, product });
    } catch (error) {
        logger.error('Error updating product:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

router.delete('/:id', async (req, res) => {
    try {
        const product = await Product.findById(req.params.id);
        if (!product) {
            return res.status(404).json({ success: false, error: 'Product not found' });
        }
        
        if (product.shopifyProductId) {
            await shopifyService.deleteProduct(product.shopifyProductId);
        }
        
        await product.deleteOne();
        res.json({ success: true, message: 'Product deleted' });
    } catch (error) {
        logger.error('Error deleting product:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

router.post('/:id/approve', async (req, res) => {
    try {
        const product = await Product.findById(req.params.id);
        if (!product) {
            return res.status(404).json({ success: false, error: 'Product not found' });
        }
        
        // Update product status and approval
        product.approved = true;
        product.approvedBy = req.user.username;
        product.approvedAt = new Date();
        product.status = 'draft';  // Approve to draft status
        
        // Ensure required fields have values
        if (!product.title) product.title = 'Untitled Product';
        if (!product.price) product.price = 29.99;
        if (!product.vendor) product.vendor = '[PRE-ORDER]';
        if (!product.images || product.images.length === 0) {
            product.images = ['https://via.placeholder.com/500'];
        }
        
        await product.save();
        
        // Create or update in Shopify
        if (!product.shopifyProductId && req.body.publishToShopify !== false) {
            try {
                const shopifyProduct = await shopifyService.createProduct(product);
                product.shopifyProductId = shopifyProduct.id;
                await product.save();
                logger.info(`Product approved and created in Shopify: ${product.title}`);
            } catch (shopifyError) {
                logger.error('Shopify creation error:', shopifyError);
                // Still mark as approved even if Shopify fails
            }
        }
        
        res.json({ success: true, product });
    } catch (error) {
        logger.error('Error approving product:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

router.post('/bulk-approve', async (req, res) => {
    try {
        const { productIds, publishToShopify = true } = req.body;
        const results = [];
        
        for (const productId of productIds) {
            try {
                const product = await Product.findById(productId);
                if (product) {
                    product.approved = true;
                    product.approvedBy = req.user.username;
                    product.approvedAt = new Date();
                    await product.save();
                    
                    if (!product.shopifyProductId && publishToShopify) {
                        const shopifyProduct = await shopifyService.createProduct(product);
                        product.shopifyProductId = shopifyProduct.id;
                        await product.save();
                    }
                    
                    results.push({ productId, success: true });
                }
            } catch (error) {
                results.push({ productId, success: false, error: error.message });
            }
        }
        
        res.json({ success: true, results });
    } catch (error) {
        logger.error('Error bulk approving products:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

router.post('/bulk-status', async (req, res) => {
    try {
        const { productIds, status } = req.body;
        
        await Product.updateMany(
            { _id: { $in: productIds } },
            { status, updatedAt: Date.now() }
        );
        
        const products = await Product.find({ _id: { $in: productIds } });
        const shopifyIds = products.filter(p => p.shopifyProductId).map(p => p.shopifyProductId);
        
        if (shopifyIds.length > 0) {
            await shopifyService.bulkUpdateStatus(shopifyIds, status);
        }
        
        res.json({ success: true, message: 'Status updated' });
    } catch (error) {
        logger.error('Error updating bulk status:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

router.post('/:id/sync-shopify', async (req, res) => {
    try {
        const product = await Product.findById(req.params.id);
        if (!product) {
            return res.status(404).json({ success: false, error: 'Product not found' });
        }
        
        if (!product.shopifyProductId) {
            const shopifyProduct = await shopifyService.createProduct(product);
            product.shopifyProductId = shopifyProduct.id;
            await product.save();
        } else {
            await shopifyService.updateProduct(product.shopifyProductId, product.toObject());
        }
        
        res.json({ success: true, product });
    } catch (error) {
        logger.error('Error syncing with Shopify:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;