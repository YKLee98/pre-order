const mongoose = require('mongoose');

const scraperConfigSchema = new mongoose.Schema({
    siteName: {
        type: String,
        required: true,
        unique: true
    },
    displayName: {
        type: String,
        required: true
    },
    baseUrl: {
        type: String,
        required: true
    },
    enabled: {
        type: Boolean,
        default: true
    },
    scraperType: {
        type: String,
        enum: ['puppeteer', 'axios', 'custom'],
        default: 'puppeteer'
    },
    selectors: {
        productList: String,
        title: String,
        price: String,
        image: String,
        link: String,
        badge: String,
        description: String,
        preOrderDate: String,
        shipmentDate: String
    },
    searchPaths: [{
        path: String,
        category: String,
        isPreOrder: Boolean
    }],
    requestHeaders: {
        type: Map,
        of: String
    },
    rateLimit: {
        maxRequests: {
            type: Number,
            default: 10
        },
        perSeconds: {
            type: Number,
            default: 60
        }
    },
    authentication: {
        required: {
            type: Boolean,
            default: false
        },
        type: {
            type: String,
            enum: ['basic', 'bearer', 'cookie', 'custom']
        },
        credentials: {
            type: Map,
            of: String
        }
    },
    dataTransform: {
        priceMultiplier: {
            type: Number,
            default: 1
        },
        priceCurrency: {
            type: String,
            default: 'USD'
        },
        dateFormat: {
            type: String,
            default: 'YYYY-MM-DD'
        }
    },
    customScript: String,
    priority: {
        type: Number,
        default: 0
    },
    lastScrapedAt: Date,
    lastError: String,
    successCount: {
        type: Number,
        default: 0
    },
    errorCount: {
        type: Number,
        default: 0
    },
    createdAt: {
        type: Date,
        default: Date.now
    },
    updatedAt: {
        type: Date,
        default: Date.now
    },
    createdBy: String,
    notes: String
});

scraperConfigSchema.pre('save', function(next) {
    this.updatedAt = Date.now();
    next();
});

module.exports = mongoose.model('ScraperConfig', scraperConfigSchema);