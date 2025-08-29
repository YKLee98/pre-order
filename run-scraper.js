require('dotenv').config();
const mongoose = require('mongoose');
const scraperManager = require('./src/scrapers/manager');
const logger = require('./src/utils/logger');

async function runScraping() {
    try {
        // Connect to MongoDB
        await mongoose.connect(process.env.MONGODB_URI, {
            useNewUrlParser: true,
            useUnifiedTopology: true
        });
        console.log('✅ MongoDB connected');

        // Scrape BTS products from Weverse
        console.log('\n🚀 Starting to scrape BTS products from Weverse...');
        const result = await scraperManager.scrapeByArtist('BTS', ['weverse']);
        
        console.log('\n📊 Scraping Results:');
        console.log('================================');
        console.log(`Artist: ${result.artist}`);
        console.log(`Total Products Saved: ${result.totalProducts}`);
        
        if (result.success.length > 0) {
            console.log('\n✅ Successful sites:');
            result.success.forEach(site => {
                console.log(`  - ${site.site}: ${site.count} products found, ${site.saved} saved`);
            });
        }
        
        if (result.failed.length > 0) {
            console.log('\n❌ Failed sites:');
            result.failed.forEach(site => {
                console.log(`  - ${site.site}: ${site.error}`);
            });
        }

        console.log('\n✅ Scraping completed!');
        console.log('Check the dashboard to see the products.');
        
    } catch (error) {
        console.error('❌ Error:', error);
        logger.error('Scraping error:', error);
    } finally {
        await mongoose.disconnect();
        console.log('\n👋 MongoDB disconnected');
    }
}

// Run the scraper
runScraping().catch(console.error);