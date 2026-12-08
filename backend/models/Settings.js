const mongoose = require('mongoose');

const SettingsSchema = new mongoose.Schema({
  logo: { type: String },
  storeName: { type: String, default: "GOD'S OWN STORE" },
  tagline: { type: String, default: 'Dealer in All Kind of Jewelries' },
  whatsapp: { type: String, default: '2347032835379' },
  bankName: { type: String, default: 'First City Monument Bank (FCMB)' },
  accountName: { type: String, default: 'Godown jewelry store' },
  accountNumber: { type: String, default: '2007523936' },
  deliveryFee: { type: Number, default: 0 },
}, { timestamps: true });

module.exports = mongoose.model('Settings', SettingsSchema);
