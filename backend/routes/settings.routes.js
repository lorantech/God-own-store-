const express = require('express');
const Settings = require('../models/Settings');
const authMiddleware = require('../middleware/auth.middleware');
const router = express.Router();

const OFFICIAL_BANK_DEFAULTS = {
  bankName: 'First City Monument Bank (FCMB)',
  accountName: 'Godown jewelry store',
  accountNumber: '2007523936',
};

function applyMissingBankDefaults(settings) {
  let changed = false;
  for (const [key, value] of Object.entries(OFFICIAL_BANK_DEFAULTS)) {
    if (!String(settings[key] || '').trim()) {
      settings[key] = value;
      changed = true;
    }
  }
  return changed;
}

function normalizePayload(body) {
  const payload = { ...(body || {}) };
  if (payload.bankName !== undefined) payload.bankName = String(payload.bankName || '').trim();
  if (payload.accountName !== undefined) payload.accountName = String(payload.accountName || '').trim();
  if (payload.accountNumber !== undefined) payload.accountNumber = String(payload.accountNumber || '').trim();
  if (payload.whatsapp !== undefined) payload.whatsapp = String(payload.whatsapp || '').trim();
  if (payload.storeName !== undefined) payload.storeName = String(payload.storeName || '').trim();
  if (payload.tagline !== undefined) payload.tagline = String(payload.tagline || '').trim();
  if (payload.deliveryFee !== undefined) {
    const fee = Number(payload.deliveryFee);
    payload.deliveryFee = Number.isFinite(fee) && fee >= 0 ? Math.round(fee) : 0;
  }
  return payload;
}

router.get('/', async (req, res, next) => {
  try {
    let settings = await Settings.findOne();
    if (!settings) {
      settings = new Settings({});
      await settings.save();
    } else if (applyMissingBankDefaults(settings)) {
      // Backfill only missing bank fields for existing incomplete records; never overwrite non-empty values.
      await settings.save();
    }
    res.json(settings);
  } catch (error) {
    next(error);
  }
});

router.put('/', authMiddleware, async (req, res, next) => {
  try {
    const payload = normalizePayload(req.body);
    let settings = await Settings.findOne();
    if (!settings) {
      settings = new Settings(payload);
    } else {
      Object.assign(settings, payload);
    }
    applyMissingBankDefaults(settings);
    await settings.save();
    res.json(settings);
  } catch (error) {
    next(error);
  }
});

module.exports = router;
