require('dotenv').config();
const WeverseImprovedScraper = require('./src/scrapers/weverse-improved');
const logger = require('./src/utils/logger');

async function testWeverseScraper() {
    const scraper = new WeverseImprovedScraper();
    
    try {
        console.log('🚀 Starting Weverse scraper test...\n');
        
        // Test with ENHYPEN (popular group with many pre-orders)
        const artist = 'ENHYPEN';
        console.log(`Testing with artist: ${artist}`);
        console.log('This may take a few minutes...\n');
        
        const products = await scraper.scrapeByArtist(artist, { limit: 2 });
        
        if (products.length === 0) {
            console.log('❌ No products found. The scraper might need adjustment.');
            return;
        }
        
        console.log(`✅ Found ${products.length} products!\n`);
        
        products.forEach((product, index) => {
            console.log(`\n📦 Product ${index + 1}:`);
            console.log('=====================================');
            console.log(`Title: ${product.title}`);
            console.log(`Artist: ${product.artist}`);
            console.log(`Type: ${product.productType}`);
            console.log(`Price: ${product.originalPrice} (USD $${product.price})`);
            console.log(`Images: ${product.images.length} found`);
            if (product.images.length > 0) {
                console.log(`Sample Image: ${product.images[0]}`);
            }
            console.log(`Is Pre-Order: ${product.isPreOrder}`);
            console.log(`Tags: ${product.tags.join(', ')}`);
            console.log(`Source URL: ${product.sourceUrl}`);
            console.log('=====================================');
        });
        
        console.log('\n✅ Test completed successfully!');
        
    } catch (error) {
        console.error('❌ Test failed:', error);
        logger.error('Test error:', error);
    }
}

// Run the test
testWeverseScraper().catch(console.error);