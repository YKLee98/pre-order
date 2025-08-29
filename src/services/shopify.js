const Shopify = require('shopify-api-node');
const logger = require('../utils/logger');
const Product = require('../models/Product');

class ShopifyService {
    constructor() {
        this.shopify = new Shopify({
            shopName: process.env.SHOPIFY_SHOP_DOMAIN.replace('.myshopify.com', ''),
            accessToken: process.env.SHOPIFY_ADMIN_ACCESS_TOKEN,
            apiVersion: process.env.SHOPIFY_API_VERSION || '2025-01'
        });
    }

    async createProduct(productData) {
        try {
            const shopifyProduct = {
                title: productData.title,
                body_html: productData.description,
                vendor: productData.vendor || '[PRE-ORDER]',
                product_type: productData.productType,
                tags: productData.tags.join(', '),
                status: productData.status === 'active' ? 'active' : 'draft',
                images: productData.images.map(url => ({ src: url })),
                variants: [{
                    price: productData.price || '0.00',
                    compare_at_price: productData.comparePrice,
                    inventory_management: null,
                    inventory_policy: 'continue',
                    inventory_quantity: 999999,
                    requires_shipping: true,
                    sku: `PO-${productData.groupName}-${Date.now()}`,
                    weight: 500,
                    weight_unit: 'g'
                }],
                options: [{
                    name: 'Title',
                    values: ['Default']
                }]
            };

            const createdProduct = await this.shopify.product.create(shopifyProduct);
            
            await Product.findByIdAndUpdate(productData._id, {
                shopifyProductId: createdProduct.id,
                status: productData.status
            });

            logger.info(`Product created in Shopify: ${createdProduct.title} (ID: ${createdProduct.id})`);
            return createdProduct;
        } catch (error) {
            logger.error('Error creating Shopify product:', error);
            throw error;
        }
    }

    async updateProduct(shopifyProductId, updateData) {
        try {
            const updates = {};
            
            if (updateData.title) updates.title = updateData.title;
            if (updateData.description) updates.body_html = updateData.description;
            if (updateData.status) updates.status = updateData.status === 'active' ? 'active' : 'draft';
            if (updateData.tags) updates.tags = updateData.tags.join(', ');
            if (updateData.vendor) updates.vendor = updateData.vendor;
            
            if (updateData.price || updateData.comparePrice) {
                const product = await this.shopify.product.get(shopifyProductId);
                const variantId = product.variants[0].id;
                
                await this.shopify.productVariant.update(variantId, {
                    price: updateData.price || product.variants[0].price,
                    compare_at_price: updateData.comparePrice
                });
            }
            
            if (Object.keys(updates).length > 0) {
                const updatedProduct = await this.shopify.product.update(shopifyProductId, updates);
                logger.info(`Product updated in Shopify: ID ${shopifyProductId}`);
                return updatedProduct;
            }
            
            return null;
        } catch (error) {
            logger.error('Error updating Shopify product:', error);
            throw error;
        }
    }

    async deleteProduct(shopifyProductId) {
        try {
            await this.shopify.product.delete(shopifyProductId);
            logger.info(`Product deleted from Shopify: ID ${shopifyProductId}`);
            return true;
        } catch (error) {
            logger.error('Error deleting Shopify product:', error);
            throw error;
        }
    }

    async getProduct(shopifyProductId) {
        try {
            const product = await this.shopify.product.get(shopifyProductId);
            return product;
        } catch (error) {
            logger.error('Error fetching Shopify product:', error);
            throw error;
        }
    }

    async listProducts(params = {}) {
        try {
            const defaultParams = {
                limit: 250,
                status: 'any',
                ...params
            };
            
            const products = await this.shopify.product.list(defaultParams);
            return products;
        } catch (error) {
            logger.error('Error listing Shopify products:', error);
            throw error;
        }
    }

    async bulkUpdateStatus(productIds, status) {
        const results = [];
        
        for (const productId of productIds) {
            try {
                const result = await this.updateProduct(productId, { status });
                results.push({ productId, success: true, result });
            } catch (error) {
                results.push({ productId, success: false, error: error.message });
            }
        }
        
        return results;
    }

    async syncInventory(shopifyProductId, quantity) {
        try {
            const product = await this.shopify.product.get(shopifyProductId);
            const variantId = product.variants[0].id;
            
            const locations = await this.shopify.location.list();
            const locationId = locations[0].id;
            
            await this.shopify.inventoryLevel.set({
                location_id: locationId,
                inventory_item_id: product.variants[0].inventory_item_id,
                available: quantity
            });
            
            logger.info(`Inventory synced for product ${shopifyProductId}: ${quantity} units`);
            return true;
        } catch (error) {
            logger.error('Error syncing inventory:', error);
            throw error;
        }
    }

    async createCollection(collectionData) {
        try {
            const collection = await this.shopify.customCollection.create({
                title: collectionData.title,
                body_html: collectionData.description,
                published: true,
                sort_order: 'created-desc'
            });
            
            return collection;
        } catch (error) {
            logger.error('Error creating collection:', error);
            throw error;
        }
    }

    async addProductToCollection(productId, collectionId) {
        try {
            await this.shopify.collect.create({
                product_id: productId,
                collection_id: collectionId
            });
            
            return true;
        } catch (error) {
            logger.error('Error adding product to collection:', error);
            throw error;
        }
    }
}

module.exports = new ShopifyService();