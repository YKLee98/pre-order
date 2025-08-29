require('dotenv').config();
const axios = require('axios');

async function testBTSScraping() {
    try {
        // Login first
        console.log('🔐 Logging in...');
        const loginResponse = await axios.post('http://localhost:3000/api/auth/login', {
            username: 'admin',
            password: 'admin123'
        });
        
        const token = loginResponse.data.token;
        axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
        console.log('✅ Login successful\n');
        
        // Check supported artists
        console.log('📋 Checking if BTS is in artist list...');
        const artistsResponse = await axios.get('http://localhost:3000/api/scraper/supported-artists');
        const btsArtist = artistsResponse.data.artists.find(a => a.id === 'BTS');
        
        if (btsArtist) {
            console.log('✅ BTS found in artist list:', btsArtist);
        } else {
            console.log('❌ BTS not found in artist list');
            console.log('Available artists:', artistsResponse.data.artists.map(a => a.id).slice(0, 10));
            return;
        }
        
        // Test BTS scraping
        console.log('\n🚀 Starting BTS scraping from Weverse...');
        console.log('Sending request: POST /api/scraper/scrape');
        console.log('Payload:', JSON.stringify({ artist: 'BTS', sites: ['weverse'] }, null, 2));
        
        const scrapeResponse = await axios.post('http://localhost:3000/api/scraper/scrape', {
            artist: 'BTS',
            sites: ['weverse']
        }, {
            timeout: 180000 // 3 minutes timeout
        });
        
        console.log('\n📊 Response received:');
        console.log('Success:', scrapeResponse.data.success);
        
        if (scrapeResponse.data.results) {
            const results = scrapeResponse.data.results;
            console.log('\nResults:');
            console.log('- Artist:', results.artist);
            console.log('- Total Products Found:', results.totalProducts || 0);
            
            if (results.success && results.success.length > 0) {
                console.log('\n✅ Successful scrapes:');
                results.success.forEach(site => {
                    console.log(`  ${site.site}:`);
                    console.log(`    - Products found: ${site.count || 0}`);
                    console.log(`    - Products saved: ${site.saved || 0}`);
                });
            }
            
            if (results.failed && results.failed.length > 0) {
                console.log('\n❌ Failed scrapes:');
                results.failed.forEach(site => {
                    console.log(`  ${site.site}: ${site.error}`);
                });
            }
        }
        
        // Check total products in database
        console.log('\n📦 Checking database...');
        const productsResponse = await axios.get('http://localhost:3000/api/products?artist=BTS&limit=100');
        console.log(`BTS products in database: ${productsResponse.data.total || 0}`);
        
        if (productsResponse.data.products && productsResponse.data.products.length > 0) {
            console.log('\nLatest BTS products:');
            productsResponse.data.products.slice(0, 3).forEach((product, i) => {
                console.log(`${i + 1}. ${product.title}`);
                console.log(`   Price: $${product.price}`);
                console.log(`   Type: ${product.productType}`);
            });
        }
        
    } catch (error) {
        console.error('\n❌ Error occurred:');
        if (error.response) {
            console.error('Status:', error.response.status);
            console.error('Data:', error.response.data);
        } else {
            console.error(error.message);
        }
    }
}

console.log('Testing BTS Scraping via API');
console.log('============================\n');
testBTSScraping();