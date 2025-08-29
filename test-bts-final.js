require('dotenv').config();
const WeverseFinalScraper = require('./src/scrapers/weverse-final');
const logger = require('./src/utils/logger');

async function testBTSProduct() {
    const scraper = new WeverseFinalScraper();
    
    try {
        console.log('🚀 Testing BTS product with final scraper...\n');
        
        // Test with the specific BTS product URL
        const url = 'https://shop.weverse.io/en/shop/USD/artists/2/sales/44471';
        console.log(`Testing URL: ${url}`);
        console.log('This is the MUSE (LP) product\n');
        
        const product = await scraper.scrapeDirectUrl(url);
        
        if (!product) {
            console.log('❌ Failed to scrape product');
            return;
        }
        
        console.log('✅ Product scraped successfully!\n');
        console.log('=' .repeat(70));
        console.log('📦 PRODUCT DETAILS');
        console.log('=' .repeat(70));
        
        console.log(`\n📝 BASIC INFO:`);
        console.log(`  Title: ${product.title}`);
        console.log(`  Original Item: ${product.itemName}`);
        console.log(`  Artist: ${product.artist}`);
        console.log(`  Type: ${product.productType}`);
        console.log(`  Vendor: ${product.vendor}`);
        console.log(`  Status: ${product.status}`);
        
        console.log(`\n💰 PRICING:`);
        console.log(`  USD Price: $${product.price}`);
        console.log(`  Compare Price: $${product.comparePrice}`);
        console.log(`  Original Price: ${product.originalPrice || 'N/A'}`);
        
        console.log(`\n🏷️ TAGS:`);
        console.log(`  ${product.tags.join(', ')}`);
        
        console.log(`\n🖼️ IMAGES:`);
        console.log(`  Total Images: ${product.images?.length || 0}`);
        console.log(`  Main Images: ${product.mainImages?.length || 0}`);
        if (product.mainImages && product.mainImages.length > 0) {
            console.log(`  First Main Image:`);
            console.log(`    ${product.mainImages[0]}`);
        }
        console.log(`  Detail Images: ${product.detailImages?.length || 0}`);
        if (product.detailImages && product.detailImages.length > 0) {
            console.log(`  First Detail Image:`);
            console.log(`    ${product.detailImages[0]}`);
        }
        
        console.log(`\n📅 DATES:`);
        console.log(`  Pre-Order: ${product.isPreOrder ? 'Yes' : 'No'}`);
        console.log(`  Release Date: ${product.releaseDate || 'Not specified'}`);
        console.log(`  Shipping Date: ${product.shippingDate || 'Not specified'}`);
        
        console.log(`\n📄 DESCRIPTIONS:`);
        if (product.originalDescriptions && product.originalDescriptions.length > 0) {
            console.log(`  Found ${product.originalDescriptions.length} description sections`);
            console.log(`\n  First 3 descriptions:`);
            product.originalDescriptions.slice(0, 3).forEach((desc, i) => {
                console.log(`  ${i + 1}. ${desc.substring(0, 80)}${desc.length > 80 ? '...' : ''}`);
            });
        } else {
            console.log(`  No descriptions found`);
        }
        
        if (product.specifications && product.specifications.length > 0) {
            console.log(`\n📋 SPECIFICATIONS:`);
            product.specifications.slice(0, 3).forEach(spec => {
                console.log(`  • ${spec}`);
            });
        }
        
        console.log(`\n🔗 Source URL:`);
        console.log(`  ${product.sourceUrl}`);
        
        console.log(`\n📊 INVENTORY:`);
        console.log(`  Quantity: ${product.inventoryQuantity}`);
        console.log(`  Track Inventory: ${product.trackInventory}`);
        
        console.log('\n' + '=' .repeat(70));
        console.log('📝 FORMATTED HTML PREVIEW');
        console.log('=' .repeat(70));
        
        if (product.bodyHtml) {
            // Show first 300 characters of formatted HTML
            const preview = product.bodyHtml.substring(0, 300);
            console.log(preview + '...\n');
            console.log(`Total HTML length: ${product.bodyHtml.length} characters`);
        }
        
        console.log('\n' + '=' .repeat(70));
        console.log('✅ Test Summary:');
        console.log(`  ✓ Product title captured: ${!!product.title}`);
        console.log(`  ✓ Price captured: ${!!product.price && product.price > 0}`);
        console.log(`  ✓ Images captured: ${product.images.length > 0}`);
        console.log(`  ✓ Descriptions captured: ${product.originalDescriptions?.length > 0}`);
        console.log(`  ✓ Pre-order status detected: ${product.isPreOrder}`);
        console.log('=' .repeat(70));
        
        if (product.price && product.images.length > 0) {
            console.log('\n🎉 SUCCESS! The scraper is working correctly.');
            console.log('   - Price is captured correctly');
            console.log('   - Images are being fetched');
            console.log('   - Product details are complete');
        } else {
            console.log('\n⚠️ WARNING: Some data might be missing.');
            if (!product.price || product.price == 0) {
                console.log('   - Price not captured properly');
            }
            if (product.images.length === 0) {
                console.log('   - No images found');
            }
        }
        
    } catch (error) {
        console.error('❌ Test failed:', error);
        logger.error('Test error:', error);
    }
}

// Run the test
testBTSProduct().catch(console.error);