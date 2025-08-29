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
            this.browser = await puppeteer.launch({
                headless: process.env.HEADLESS_BROWSER === 'true',
                args: [
                    '--no-sandbox',
                    '--disable-setuid-sandbox',
                    '--disable-dev-shm-usage',
                    '--disable-accelerated-2d-canvas',
                    '--no-first-run',
                    '--no-zygote',
                    '--single-process',
                    '--disable-gpu'
                ]
            });
            this.page = await this.browser.newPage();
            await this.page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
            await this.page.setViewport({ width: 1920, height: 1080 });
        } catch (error) {
            logger.error(`Failed to initialize browser for ${this.siteName}:`, error);
            throw error;
        }
    }

    async closeBrowser() {
        if (this.browser) {
            await this.browser.close();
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
            price: rawData.price,
            comparePrice: rawData.comparePrice,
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