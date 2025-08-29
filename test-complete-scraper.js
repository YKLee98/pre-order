require('dotenv').config();
const WeverseCompleteScraper = require('./src/scrapers/weverse-complete');
const logger = require('./src/utils/logger');

async function testCompleteScraper() {
    const scraper = new WeverseCompleteScraper();
    
    try {
        console.log('🚀 Starting Complete Weverse Scraper Test...\n');
        console.log('This will fetch ALL product details including:');
        console.log('- Complete product descriptions');
        console.log('- All product images');
        console.log('- Detail/description images');
        console.log('- Specifications');
        console.log('- Original content from Weverse\n');
        
        // Test with ENHYPEN
        const artist = 'ENHYPEN';
        console.log(`Testing with artist: ${artist}`);
        console.log('Fetching 1 product with complete details...\n');
        
        const products = await scraper.scrapeByArtist(artist, { limit: 1 });
        
        if (products.length === 0) {
            console.log('❌ No products found.');
            return;
        }
        
        const product = products[0];
        
        console.log('✅ Product scraped successfully!\n');
        console.log('=' .repeat(60));
        console.log('📦 PRODUCT DETAILS');
        console.log('=' .repeat(60));
        
        console.log(`\n📝 Title: ${product.title}`);
        console.log(`👥 Artist: ${product.artist}`);
        console.log(`📀 Type: ${product.productType}`);
        console.log(`💰 Price: ${product.originalPrice} (USD $${product.price})`);
        console.log(`🏷️ Tags: ${product.tags.join(', ')}`);
        
        console.log(`\n🖼️ IMAGES:`);
        console.log(`  Main Images: ${product.mainImages?.length || 0}`);
        if (product.mainImages && product.mainImages.length > 0) {
            console.log(`  Sample: ${product.mainImages[0]}`);
        }
        console.log(`  Detail Images: ${product.detailImages?.length || 0}`);
        if (product.detailImages && product.detailImages.length > 0) {
            console.log(`  Sample: ${product.detailImages[0]}`);
        }
        console.log(`  Total Images: ${product.images?.length || 0}`);
        
        console.log(`\n📄 DESCRIPTIONS:`);
        if (product.originalDescriptions && product.originalDescriptions.length > 0) {
            console.log(`  Found ${product.originalDescriptions.length} description sections`);
            console.log('\n  First 3 descriptions:');
            product.originalDescriptions.slice(0, 3).forEach((desc, i) => {
                console.log(`  ${i + 1}. ${desc.substring(0, 100)}${desc.length > 100 ? '...' : ''}`);
            });
        }
        
        if (product.specifications && product.specifications.length > 0) {
            console.log(`\n📋 SPECIFICATIONS:`);
            product.specifications.slice(0, 5).forEach(spec => {
                console.log(`  • ${spec}`);
            });
        }
        
        console.log(`\n📅 DATES:`);
        console.log(`  Release Date: ${product.releaseDate || 'Not specified'}`);
        console.log(`  Shipping Date: ${product.shippingDate || 'Not specified'}`);
        
        console.log(`\n🔗 Source: ${product.sourceUrl}`);
        
        console.log('\n' + '=' .repeat(60));
        console.log('📝 FORMATTED BODY HTML (Preview):');
        console.log('=' .repeat(60));
        
        // Show first 500 characters of HTML
        if (product.bodyHtml) {
            const preview = product.bodyHtml.substring(0, 500);
            console.log(preview + '...\n');
            console.log(`Total HTML length: ${product.bodyHtml.length} characters`);
        }
        
        console.log('\n✅ Test completed successfully!');
        console.log('The scraper is now fetching complete product content including all images and descriptions.');
        
    } catch (error) {
        console.error('❌ Test failed:', error);
        logger.error('Test error:', error);
    }
}

// Run the test
testCompleteScraper().catch(console.error);