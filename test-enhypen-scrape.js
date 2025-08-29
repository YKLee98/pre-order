const WeverseScraper = require('./src/scrapers/weverse.js');
const logger = require('./src/utils/logger');

async function testEnhypenScrape() {
    const scraper = new WeverseScraper();
    
    try {
        console.log('Testing ENHYPEN scraping...\n');
        
        // Test with ENHYPEN
        const products = await scraper.scrapeByArtist('ENHYPEN');
        
        console.log(`Found ${products.length} ENHYPEN products\n`);
        
        if (products.length > 0) {
            console.log('Sample product:');
            const sample = products[0];
            console.log('- Title:', sample.title);
            console.log('- Artist:', sample.artist);
            console.log('- Group Name:', sample.groupName);
            console.log('- Price:', sample.price);
            console.log('- Images:', sample.images.length);
            console.log('- Description preview:', sample.description.substring(0, 200));
        }
        
    } catch (error) {
        console.error('Error:', error);
    }
}

testEnhypenScrape();