const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
    title: {
        type: String,
        required: true
    },
    groupName: {
        type: String,
        required: true
    },
    eventName: String,
    productType: {
        type: String,
        enum: ['MD', 'Album'],
        required: true
    },
    itemName: {
        type: String,
        required: true
    },
    description: String,
    images: [String],
    preOrderDate: Date,
    shipmentDate: Date,
    vendor: {
        type: String,
        default: '[PRE-ORDER]'
    },
    tags: [String],
    price: Number,
    comparePrice: Number,
    sourceUrl: String,
    sourceSite: {
        type: String,
        enum: ['weverse', 'daiso', 'oliveyoung', 'ktown4u', 'fanzapp', 'smtown']
    },
    shopifyProductId: String,
    status: {
        type: String,
        enum: ['pending', 'draft', 'active', 'archived'],
        default: 'pending'
    },
    scheduledActivation: {
        date: Date,
        time: String
    },
    scheduledDeactivation: {
        date: Date,
        time: String
    },
    inventory: {
        type: String,
        default: 'unlimited'
    },
    scrapedAt: {
        type: Date,
        default: Date.now
    },
    createdAt: {
        type: Date,
        default: Date.now
    },
    updatedAt: {
        type: Date,
        default: Date.now
    },
    approved: {
        type: Boolean,
        default: false
    },
    approvedBy: String,
    approvedAt: Date,
    notes: String
});

productSchema.pre('save', function(next) {
    this.updatedAt = Date.now();
    next();
});

module.exports = mongoose.model('Product', productSchema);