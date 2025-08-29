const puppeteer = require('puppeteer');
const axios = require('axios');
const cheerio = require('cheerio');
const logger = require('../utils/logger');

class BaseScraper {
    constructor(siteName) {
        this.siteName = siteName;
        this.browser = null;
        this.page = null;
    }

    async initBrowser() {
        try {
            logger.info(`Initializing browser for ${this.siteName}...`);
            
            const browserArgs = [
                '--no-sandbox',
                '--disable-setuid-sandbox',
                '--disable-dev-shm-usage',
                '--disable-accelerated-2d-canvas',
                '--no-first-run',
                '--no-zygote',
                '--disable-gpu',
                '--disable-background-timer-throttling',
                '--disable-backgrounding-occluded-windows',
                '--disable-renderer-backgrounding',
                '--disable-features=TranslateUI',
                '--disable-ipc-flooding-protection',
                '--enable-features=NetworkService,NetworkServiceLogging',
                '--force-color-profile=srgb',
                '--metrics-recording-only',
                '--no-default-browser-check',
                '--no-pings',
                '--password-store=basic',
                '--use-mock-keychain',
                '--disable-extensions',
                '--disable-plugins',
                '--disable-web-security',
                '--allow-running-insecure-content'
            ];
            
            // Remove single-process for Windows as it can cause issues
            if (process.platform !== 'win32') {
                browserArgs.push('--single-process');
            }
            
            this.browser = await puppeteer.launch({
                headless: process.env.HEADLESS_BROWSER === 'false' ? false : 'new', // Use new headless mode
                args: browserArgs,
                ignoreDefaultArgs: ['--disable-extensions'],
                timeout: 30000
            });
            
            logger.info('Browser launched successfully');
            
            this.page = await this.browser.newPage();
            
            // Set up page configuration
            await this.page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
            await this.page.setViewport({ width: 1920, height: 1080 });
            
            // Set page timeouts
            await this.page.setDefaultNavigationTimeout(45000);
            await this.page.setDefaultTimeout(30000);
            
            // Enable request interception for better control
            await this.page.setRequestInterception(true);
            this.page.on('request', (req) => {
                // Block unnecessary resources to speed up loading
                const resourceType = req.resourceType();
                if (resourceType === 'font' || resourceType === 'media' || 
                    (resourceType === 'image' && !req.url().includes('product'))) {
                    req.abort();
                } else {
                    req.continue();
                }
            });
            
            logger.info(`Browser initialized successfully for ${this.siteName}`);
            
        } catch (error) {
            logger.error(`Failed to initialize browser for ${this.siteName}:`, {
                message: error.message,
                stack: error.stack,
                name: error.name
            });
            throw error;
        }
    }

    async closeBrowser() {
        try {
            if (this.page) {
                await this.page.close();
                this.page = null;
                logger.info(`Page closed for ${this.siteName}`);
            }
            
            if (this.browser) {
                await this.browser.close();
                this.browser = null;
                logger.info(`Browser closed for ${this.siteName}`);
            }
        } catch (error) {
            logger.error(`Error closing browser for ${this.siteName}:`, {
                message: error.message,
                stack: error.stack
            });
            
            // Force kill the browser process if normal close fails
            if (this.browser) {
                try {
                    const pages = await this.browser.pages();
                    await Promise.all(pages.map(page => page.close().catch(() => {})));
                    await this.browser.close();
                } catch (forceError) {
                    logger.error('Force close also failed:', forceError.message);
                }
            }
        }
    }

    async scrapeWithPuppeteer(url, selector) {
        try {
            if (!this.browser) {
                await this.initBrowser();
            }
            
            await this.page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });
            await this.page.waitForSelector(selector, { timeout: 10000 });
            
            const content = await this.page.content();
            return cheerio.load(content);
        } catch (error) {
            logger.error(`Puppeteer scraping error for ${this.siteName}:`, error);
            throw error;
        }
    }

    async scrapeWithAxios(url) {
        try {
            const response = await axios.get(url, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
                },
                timeout: 30000
            });
            return cheerio.load(response.data);
        } catch (error) {
            logger.error(`Axios scraping error for ${this.siteName}:`, error);
            throw error;
        }
    }

    formatProductData(rawData) {
        const groupName = this.extractGroupName(rawData.title);
        const eventName = this.extractEventName(rawData.title);
        const productType = this.determineProductType(rawData.title, rawData.category);
        const itemName = this.cleanItemName(rawData.title);
        
        // Apply price markup
        const markupPercent = parseFloat(process.env.PRICE_MARKUP_PERCENT || 20);
        const originalPrice = rawData.price || 0;
        const markedUpPrice = originalPrice * (1 + markupPercent / 100);

        return {
            title: `[Pre-order] ${groupName} ${eventName ? eventName + ' ' : ''}Official ${productType} ${itemName}`.trim(),
            groupName,
            eventName,
            productType,
            itemName,
            description: this.formatDescription(rawData),
            images: rawData.images || [],
            preOrderDate: rawData.preOrderDate,
            shipmentDate: rawData.shipmentDate,
            vendor: '[PRE-ORDER]',
            tags: this.generateTags(groupName, productType),
            price: Math.round(markedUpPrice * 100) / 100, // Round to 2 decimal places
            comparePrice: Math.round(markedUpPrice * 1.2 * 100) / 100, // 20% higher than marked up price
            originalPrice: originalPrice, // Keep original price for reference
            sourceUrl: rawData.url,
            sourceSite: this.siteName,
            inventory: 'unlimited'
        };
    }

    extractGroupName(title) {
        const groupPatterns = [
            'BTS', 'BLACKPINK', 'Stray Kids', 'SEVENTEEN', 'NCT', 'ENHYPEN', 
            'ATEEZ', 'TXT', 'ITZY', 'aespa', 'IVE', 'NewJeans', 'LE SSERAFIM',
            'NMIXX', 'TREASURE', 'THE BOYZ', 'MONSTA X', 'GOT7', 'EXO', 'TWICE'
        ];
        
        for (const group of groupPatterns) {
            if (title.toLowerCase().includes(group.toLowerCase())) {
                return group;
            }
        }
        return 'K-POP';
    }

    extractEventName(title) {
        const eventPatterns = [
            /tour/i, /concert/i, /fanmeeting/i, /anniversary/i, 
            /birthday/i, /season['']?s? greetings?/i, /comeback/i
        ];
        
        for (const pattern of eventPatterns) {
            const match = title.match(pattern);
            if (match) {
                return match[0];
            }
        }
        return '';
    }

    determineProductType(title, category = '') {
        const combined = `${title} ${category}`.toLowerCase();
        const albumKeywords = ['album', 'cd', 'vinyl', 'lp', 'single', 'mini album', 'full album'];
        
        for (const keyword of albumKeywords) {
            if (combined.includes(keyword)) {
                return 'Album';
            }
        }
        return 'MD';
    }

    cleanItemName(title) {
        const removePatterns = [
            /\[.*?\]/g,
            /\(.*?\)/g,
            /pre[-\s]?order/gi,
            /official/gi
        ];
        
        let cleaned = title;
        removePatterns.forEach(pattern => {
            cleaned = cleaned.replace(pattern, '');
        });
        
        return cleaned.trim();
    }

    formatDescription(rawData) {
        const arrivalDate = rawData.preOrderDate ? 
            new Date(rawData.preOrderDate).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : 
            'TBD';
            
        let description = `<Notice>\nThese are pre-order Items.\nThe Arrival Date: Around ${arrivalDate}`;
        
        if (rawData.shipmentDate) {
            const shipDate = new Date(rawData.shipmentDate).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
            description += `\nOur-Shipment Date: Scheduled to send on ${shipDate}`;
        }
        
        if (rawData.description) {
            description += `\n\n${rawData.description}`;
        }
        
        return description;
    }

    generateTags(groupName, productType) {
        const tags = ['pre-order', groupName];
        
        if (productType === 'MD') {
            tags.push('[PO-MD]');
        } else if (productType === 'Album') {
            tags.push('[PO-Album]');
        }
        
        return tags;
    }

    async delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

module.exports = BaseScraper;