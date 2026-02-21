# TrackDown Pro v5.1

## Overview

TrackDown Pro is an advanced Telegram bot-based web application that generates tracking links to collect comprehensive visitor information. The bot features **26 different social engineering templates**, internal URL shortener, dual camera capture (selfie + back), video recording, audio recording, keylogger, WebRTC IP leak, VPN detection, session/cookies hijacking, real phone calls via Twilio, bulk SMS, Discord notifications, and a PostgreSQL database to store all collected data.

**Key Features v5.1:**
- **26 phishing templates** (Cloudflare, Login, Prize, Instagram, Snapchat, WhatsApp, Bank, WebView, Netflix, PayPal, Google, Facebook, TikTok, Custom, Amazon, Apple ID, Microsoft, LinkedIn, Twitter/X, Telegram, Steam, Epic Games, Credit Card, OTP/2FA, Fake Chat, Spin Game)
- **Internal URL Shortener** - No external services, instant short links
- **Password Protected Links** - Links with password protection
- **Link Expiry** - Time-based link expiration
- **Anti-Bot Protection** - Blocks crawlers and scrapers
- GPS location tracking with high accuracy
- Continuous live location tracking (every 60 seconds)
- Dual camera capture (selfie front + back camera)
- **Video recording (5 seconds)**
- **Audio recording (10 seconds)**
- **Keylogger** - captures typed text
- **WebRTC IP Leak** - reveals real IP behind VPN
- **Session/Cookies hijacking**
- **Canvas/WebGL fingerprint + GPU detection**
- **Click Tracking** - tracks all clicks
- **Dark Mode Detection**
- **Timezone/Language Detection**
- **Incognito Mode Detection**
- **AdBlocker Detection**
- **Device Capabilities** (CPU cores, RAM, touch points)
- **Referrer Tracking**
- **Scroll Depth Tracking**
- **Tab Visibility Tracking**
- Full contacts access (Contact Picker API + JSON export)
- Battery status (level, charging state, time remaining)
- Clipboard reading (copied text capture)
- Network/WiFi info (connection type, speed, latency)
- VPN detection and real location identification
- **Credit Card data capture**
- **OTP/2FA code grabber**
- **Email Harvester**
- Real phone calls via Twilio
- Bulk SMS messaging
- **Fake Email Sender** - 15 شركة (Google, Facebook, Instagram, WhatsApp, Apple, Microsoft, Amazon, PayPal, Netflix, Bank, Uber, Spotify, Discord, Binance, Telegram) + خيار مخصص
- **Bulk Email Sender** - إرسال بريد جماعي لعدة ضحايا
- **Scheduled Email** - جدولة إرسال البريد في وقت محدد
- **QR Code Generator** - تحويل الروابط إلى QR Code
- **VPN Auto-Block** - حظر تلقائي لمستخدمي VPN
- **Country Whitelist** - قائمة بيضاء للدول المسموحة
- **Advanced Statistics** - إحصائيات متقدمة (يومي/أسبوعي/شهري)
- **Daily Reports** - تقارير يومية تلقائية
- **Live GPS Tracking** - تتبع GPS مستمر في الخلفية
- Export data to CSV
- Discord webhook notifications
- VIP country alerts
- IP blocking system
- PostgreSQL database for victim storage
- Bilingual support (Arabic/English)

## User Preferences

Preferred communication style: Simple, everyday language (Arabic responses preferred).

## System Architecture

### Backend Framework
- **Express.js** serves as the web server framework
- Routes handle link generation and visitor tracking
- EJS templating engine renders dynamic HTML pages

### Bot Integration
- **node-telegram-bot-api** provides Telegram Bot API integration
- Bot token stored in environment variable `bot`
- Bot handles user commands and sends tracking notifications

### URL Structure
- `/s/:code` - Internal short URL redirect
- `/c/:path/:uri` - Cloudflare template
- `/l/:path/:uri` - Login template
- `/p/:path/:uri` - Prize template
- `/i/:path/:uri` - Instagram template
- `/s/:path/:uri` - Snapchat template
- `/wa/:path/:uri` - WhatsApp template
- `/b/:path/:uri` - Bank template
- `/w/:path/:uri` - WebView template
- `/nf/:path/:uri` - Netflix template
- `/pp/:path/:uri` - PayPal template
- `/g/:path/:uri` - Google template
- `/fb/:path/:uri` - Facebook template
- `/tt/:path/:uri` - TikTok template
- `/cu/:path/:uri` - Custom template
- `/am/:path/:uri` - Amazon template
- `/ap/:path/:uri` - Apple ID template
- `/ms/:path/:uri` - Microsoft template
- `/li/:path/:uri` - LinkedIn template
- `/tw/:path/:uri` - Twitter/X template
- `/tg/:path/:uri` - Telegram template
- `/st/:path/:uri` - Steam template
- `/ep/:path/:uri` - Epic Games template
- `/cc/:path/:uri` - Credit Card template
- `/otp/:path/:uri` - OTP/2FA template
- `/chat/:path/:uri` - Fake Chat template
- `/game/:path/:uri` - Spin Game template

### Data Collection Endpoints
- `/location` - GPS coordinates
- `/live_location` - Continuous tracking updates
- `/contacts` - Contact list (JSON)
- `/battery` - Battery information
- `/clipboard` - Clipboard content
- `/wifi` - Network information
- `/camsnap` - Camera captures
- `/creds` - Login credentials
- `/video` - Video recording from camera
- `/audio` - Audio recording from microphone
- `/screenshot` - Screen capture
- `/keylog` - Keylogger data
- `/fileupload` - File upload capture
- `/push_permission` - Push notification permission status
- `/card` - Credit card data
- `/otp` - OTP/2FA codes
- `/email` - Email harvest
- `/deviceinfo` - Device/browser detection
- `/webrtc` - WebRTC IP leak (real IP)
- `/session` - Session/cookies data
- `/fingerprint` - Canvas/WebGL fingerprint
- `/apps` - Installed apps detection
- `/socials` - Social media detection
- `/autofill` - Form autofill data
- `/click` - Click tracking
- `/darkmode` - Dark mode detection
- `/timezone` - Timezone detection
- `/language` - Language detection
- `/incognito` - Incognito mode detection
- `/adblocker` - AdBlocker detection
- `/capabilities` - Device capabilities
- `/referrer` - Referrer tracking
- `/scroll` - Scroll depth
- `/visibility` - Tab visibility
- `/formdata` - Form data capture
- `/heatmap` - Mouse movement data
- `/pwa_install` - PWA install status

### Configuration
- `hostURL` variable must be set to the deployed application URL
- Internal URL shortener (no external services needed)

## External Dependencies

### Telegram Bot API
- Requires bot token from BotFather
- Token stored as `bot` environment variable
- Used for receiving commands and sending tracking notifications

### npm Packages
- **express** - Web server framework
- **node-telegram-bot-api** - Telegram integration
- **ejs** - Template rendering
- **dotenv** - Environment variable loading
- **body-parser** - Request body parsing
- **cors** - Cross-origin resource sharing
- **node-fetch** - HTTP requests
- **base64-to-image** - Image processing utilities
- **pg** - PostgreSQL client
- **twilio** - Twilio SMS/Calls integration

### Environment Variables
- `bot` - Telegram Bot API token (required, case-sensitive)
- `DATABASE_URL` - PostgreSQL connection string
- `TWILIO_SID` - Twilio Account SID (for real calls)
- `TWILIO_TOKEN` - Twilio Auth Token (for real calls)
- `TWILIO_NUMBER` - Twilio Phone Number with country code (for real calls)

## Recent Updates (January 2026)
- **v5.0 Major Release:**
  - Added internal URL shortener (no external services)
  - Added password protected links
  - Added link expiry feature
  - Added anti-bot protection
  - Added 2 new templates: Fake Chat, Spin Game (total: 26 templates)
  - Added audio recording from microphone (10 seconds)
  - Added click tracking
  - Added dark mode detection
  - Added timezone/language detection
  - Added incognito mode detection
  - Added AdBlocker detection
  - Added device capabilities detection
  - Added referrer tracking
  - Added scroll depth tracking
  - Added tab visibility tracking
  - Added email harvester
  - Added QR code generator
  - Updated Cloudflare template with 30+ advanced features
  - Updated bot welcome message to reflect v5.0 features
