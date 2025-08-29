# Shopify Webhook Setup Guide

## Overview
This guide explains how to configure webhooks between your Shopify store and the K-pop Pre-order Manager application.

## Prerequisites
1. ngrok installed and configured
2. Shopify Admin access
3. Application running locally or on a server

## Step 1: Set up ngrok (for local development)

1. Install ngrok if not already installed:
```bash
npm install -g ngrok
```

2. Start ngrok tunnel:
```bash
ngrok http 3000
```

3. Copy the HTTPS URL provided (e.g., `https://abc123.ngrok.io`)

4. Update your `.env` file:
```env
WEBHOOK_BASE_URL=https://abc123.ngrok.io
```

## Step 2: Configure Webhooks in Shopify Admin

### Required Webhooks

1. **Product Update Webhook**
   - Navigate to: Settings → Notifications → Webhooks
   - Click "Create webhook"
   - Event: `Product update`
   - Format: JSON
   - URL: `{YOUR_WEBHOOK_BASE_URL}/api/webhooks/product/update`
   - API version: 2025-01

2. **Product Delete Webhook**
   - Event: `Product delete`
   - Format: JSON
   - URL: `{YOUR_WEBHOOK_BASE_URL}/api/webhooks/product/delete`
   - API version: 2025-01

3. **Order Creation Webhook**
   - Event: `Order creation`
   - Format: JSON
   - URL: `{YOUR_WEBHOOK_BASE_URL}/api/webhooks/order/create`
   - API version: 2025-01

4. **Inventory Level Update Webhook** (Optional)
   - Event: `Inventory levels update`
   - Format: JSON
   - URL: `{YOUR_WEBHOOK_BASE_URL}/api/webhooks/inventory/update`
   - API version: 2025-01

## Step 3: Webhook Verification

Each webhook includes an HMAC header for verification. The application automatically verifies this using the `SHOPIFY_WEBHOOK_SECRET` from your `.env` file.

### Testing Webhooks

1. Create a test product in Shopify Admin
2. Check application logs for webhook receipt
3. Verify product appears in the admin dashboard

## Webhook Endpoints

### Product Update
- **Endpoint**: `/api/webhooks/product/update`
- **Method**: POST
- **Purpose**: Syncs product changes from Shopify back to the database

### Product Delete
- **Endpoint**: `/api/webhooks/product/delete`
- **Method**: POST
- **Purpose**: Removes deleted products from the database

### Order Create
- **Endpoint**: `/api/webhooks/order/create`
- **Method**: POST
- **Purpose**: Tracks pre-orders and updates inventory (if needed)

### Inventory Update
- **Endpoint**: `/api/webhooks/inventory/update`
- **Method**: POST
- **Purpose**: Keeps inventory levels synchronized

## Security Notes

1. **HMAC Verification**: All webhooks are verified using HMAC-SHA256
2. **HTTPS Only**: Always use HTTPS URLs for webhooks
3. **IP Whitelisting**: Consider whitelisting Shopify's IP ranges in production
4. **Rate Limiting**: The application includes rate limiting for webhook endpoints

## Troubleshooting

### Webhook Not Received
1. Check ngrok is running and URL is correct
2. Verify webhook is registered in Shopify Admin
3. Check application logs for errors
4. Ensure `.env` file has correct `WEBHOOK_BASE_URL`

### Verification Failed
1. Ensure `SHOPIFY_WEBHOOK_SECRET` matches Shopify's webhook secret
2. Check webhook API version matches application configuration

### Connection Timeout
1. Increase timeout in Shopify webhook settings
2. Ensure application is running and accessible
3. Check firewall/security group settings

## Production Deployment

For production, replace ngrok URL with your actual domain:

```env
WEBHOOK_BASE_URL=https://your-domain.com
```

Ensure SSL certificate is properly configured and the domain is accessible from Shopify's servers.

## Webhook Payload Examples

### Product Update Payload
```json
{
  "id": 1234567890,
  "title": "[Pre-order] BTS Official MD Photocard Set",
  "vendor": "[PRE-ORDER]",
  "product_type": "MD",
  "tags": "pre-order, BTS, [PO-MD]",
  "variants": [...],
  "images": [...]
}
```

### Order Create Payload
```json
{
  "id": 9876543210,
  "email": "customer@example.com",
  "line_items": [...],
  "total_price": "49.99",
  "created_at": "2025-01-01T00:00:00Z"
}
```

## Support

For issues or questions:
1. Check application logs in `logs/` directory
2. Review Shopify webhook documentation
3. Ensure all environment variables are correctly set