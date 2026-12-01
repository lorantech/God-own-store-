const mongoose = require('mongoose');

const ProductSchema = new mongoose.Schema({
  name: { type: String, required: true },
  description: { type: String, required: true },
  price: { type: Number, required: true },
  discountPrice: { type: Number },
  category: { type: String, required: true },
  images: [{ type: String }],
  color: { type: String, default: '' },
  variantGroup: { type: String, default: '' },
  isPrimary: { type: Boolean, default: true },
  variantOrder: { type: Number, default: 0 },
  sizes: { type: String, default: '' },
  featured: { type: Boolean, default: false },
  inStock: { type: Boolean, default: true },
  published: { type: Boolean, default: true }
}, { timestamps: true });

ProductSchema.index({ published: 1, isPrimary: 1, createdAt: -1, _id: -1 });
ProductSchema.index({ category: 1, published: 1, isPrimary: 1, createdAt: -1, _id: -1 });
ProductSchema.index({ featured: 1, published: 1, isPrimary: 1, createdAt: -1, _id: -1 });
ProductSchema.index({ category: 1, variantGroup: 1, published: 1, variantOrder: 1, createdAt: -1 });
ProductSchema.index({ category: 1, variantGroup: 1, published: 1 });

module.exports = mongoose.model('Product', ProductSchema);
