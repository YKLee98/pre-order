# K-POP Pre-order Manager - Enterprise Edition

## Overview
An enterprise-level automated system for scraping K-pop pre-order products from multiple online stores and managing them in Shopify. Features include automated web scraping, product management, scheduling, and a comprehensive admin dashboard.

## Features

### Core Features
- **Multi-Site Web Scraping**: Automated scraping from Weverse, Daiso Mall, Olive Young, KTown4u, Fanzapp, and SMTOWN
- **Shopify Integration**: Seamless product creation and management in Shopify
- **Admin Dashboard**: Comprehensive web interface for product management
- **Scheduling System**: Automated scraping and status updates
- **Custom Scraper Support**: Add new shopping sites without code changes
- **Webhook Support**: Real-time synchronization with Shopify
- **Enterprise Security**: JWT authentication, rate limiting, and HMAC verification

### Product Management
- Pre-order product tracking with automatic formatting
- Bulk operations (approve, delete, status update)
- Schedule product activation/deactivation
- Unlimited inventory by default
- Image gallery support
- Multi-language product descriptions

## Installation

### Prerequisites
- Node.js 18+ 
- MongoDB 4.4+
- pnpm 8+
- PM2 (for production)

### Quick Start

1. **Clone the repository**
```bash
git clone <repository-url>
cd "위버스 크롤러"
```

2. **Install dependencies**
```bash
pnpm install
cd frontend && pnpm install
cd ..
```

3. **Configure environment variables**
Edit `.env` file with your credentials:
```env
# Already configured with your Shopify credentials
MONGODB_URI=mongodb://localhost:27017/kpop-preorder-manager
JWT_SECRET=your-secure-jwt-secret-change-this
```

4. **Start MongoDB**
```bash
mongod
```

5. **Build frontend**
```bash
pnpm run build
```

6. **Start with PM2**
```bash
pnpm start
```

The application will be available at:
- Backend: http://localhost:3000
- Frontend: http://localhost:8080
- Admin Dashboard: http://localhost:8080

## Usage

### Login
Default credentials:
- Username: `admin`
- Password: `admin123`

**Important**: Change the default password after first login!

### Dashboard Sections

#### 1. Overview
- System statistics
- Recent products
- Scraping status
- Quick actions

#### 2. Product Management
- **Pending Review**: New products awaiting approval
- **Draft**: Products saved but not published
- **Active**: Live products on Shopify
- **Scheduled**: Products with scheduled status changes

Features:
- Bulk approve/delete
- Edit product details
- Preview before publishing
- Schedule activation/deactivation
- Tag management

#### 3. Scraper Control
- Configure scraping sites
- Add custom scrapers
- Test scraper configurations
- View scraping history
- Manual scraping trigger

#### 4. Scheduler
- Manage automated tasks
- Configure scraping intervals
- Set up cleanup schedules
- View task history

#### 5. Settings
- User management
- System configuration
- API settings
- Notification preferences

### Adding Custom Scrapers

1. Navigate to **Scraper Control**
2. Click **Add New Scraper**
3. Configure:
   - Site name and URL
   - Scraper type (Puppeteer/Axios)
   - CSS selectors
   - Search paths
   - Data transformations

4. Test configuration
5. Save and enable

### Product Title Format
Products are automatically formatted as:
```
[Pre-order] {Group Name} {Event Name} Official {MD/Album} {Item Name}
```

### Product Description Format
```
<Notice>
These are pre-order Items.
The Arrival Date: Around {Date}
Our-Shipment Date: Scheduled to send on {Date}

{Product Description}
```

## API Endpoints

### Authentication
- `POST /api/auth/login` - User login
- `POST /api/auth/register` - Register new user
- `GET /api/auth/verify` - Verify token

### Products
- `GET /api/products` - List products
- `POST /api/products` - Create product
- `PUT /api/products/:id` - Update product
- `DELETE /api/products/:id` - Delete product
- `POST /api/products/:id/approve` - Approve product
- `POST /api/products/bulk-approve` - Bulk approve

### Scraping
- `POST /api/scraper/scrape` - Trigger scraping
- `GET /api/scraper/configs` - Get scraper configurations
- `POST /api/scraper/test/:site` - Test specific scraper

### Scheduler
- `GET /api/scheduler/status` - Get scheduler status
- `POST /api/scheduler/add` - Add custom schedule
- `POST /api/scheduler/trigger/:name` - Manually trigger task

## PM2 Commands

### Start/Stop/Restart
```bash
pnpm start        # Start all services
pnpm stop         # Stop all services
pnpm restart      # Restart all services
```

### Monitoring
```bash
pnpm run logs     # View logs
pnpm run monit    # PM2 monitoring dashboard
```

### Process List
```bash
pm2 list          # List all processes
pm2 info kpop-backend    # Backend info
pm2 info kpop-frontend   # Frontend info
pm2 info kpop-scheduler  # Scheduler info
```

## Development

### Run in development mode
```bash
pnpm run dev
```

### Run specific scrapers
```bash
pnpm run scrape
```

### Database Management
```bash
# MongoDB shell
mongosh

# Connect to database
use kpop-preorder-manager

# View collections
show collections

# Count products
db.products.countDocuments()
```

## Troubleshooting

### Common Issues

1. **Puppeteer fails to launch**
   - Install Chrome dependencies: `sudo apt-get install chromium-browser`
   - Set `HEADLESS_BROWSER=false` in `.env` for debugging

2. **MongoDB connection fails**
   - Ensure MongoDB is running: `sudo systemctl status mongod`
   - Check connection string in `.env`

3. **Scraping returns no products**
   - Check site selectors are up to date
   - Verify network connectivity
   - Review scraper logs in `logs/`

4. **Shopify API errors**
   - Verify API credentials in `.env`
   - Check API version compatibility
   - Review rate limits

### Log Files
- Backend: `logs/backend-*.log`
- Frontend: `logs/frontend-*.log`
- Scheduler: `logs/scheduler-*.log`
- Combined: `logs/combined.log`

## Security

### Best Practices
1. Change default admin password immediately
2. Use strong JWT secret
3. Enable HTTPS in production
4. Implement IP whitelisting for webhooks
5. Regular security updates
6. Monitor logs for suspicious activity

### Environment Variables
Never commit `.env` file to version control. Use `.env.example` for templates.

## Performance Optimization

### Scraping
- Concurrent scraping with rate limiting
- Browser instance reuse
- Smart retry logic
- Caching mechanisms

### Database
- Indexed queries
- Pagination support
- Bulk operations
- Connection pooling

### Frontend
- Lazy loading
- Component caching
- Optimized bundles
- CDN support ready

## Support

For issues or questions:
1. Check logs in `logs/` directory
2. Review MongoDB collections
3. Verify Shopify webhook configuration
4. Ensure all services are running with `pm2 list`

## License

Proprietary - All rights reserved

## Version

v1.0.0 - Enterprise Edition