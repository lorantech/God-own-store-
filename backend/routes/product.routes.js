const express = require('express');
const Product = require('../models/Product');
const authMiddleware = require('../middleware/auth.middleware');
const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const { category, featured, group, admin } = req.query;
    const filter = {};
    if (category) filter.category = category;
    if (featured === 'true') filter.featured = true;
    if (group) filter.variantGroup = group;
    if (admin !== 'true') {
      filter.published = { $ne: false };
      // Public listing: show only primary products unless explicitly fetching a variant group
      if (!group) filter.isPrimary = { $ne: false };
    }
    const sort = group ? { variantOrder: 1, createdAt: -1, _id: -1 } : { createdAt: -1, _id: -1 };
    const query = Product.find(filter).sort(sort).lean();

    if (req.query.limit !== undefined) {
      const limit = Number(req.query.limit);
      if (!Number.isInteger(limit) || limit < 1) {
        return res.status(400).json({ message: 'limit must be a positive integer' });
      }
      query.limit(Math.min(limit, 60));
    }

    if (req.query.skip !== undefined) {
      const skip = Number(req.query.skip);
      if (!Number.isInteger(skip) || skip < 0) {
        return res.status(400).json({ message: 'skip must be a non-negative integer' });
      }
      query.skip(skip);
    }

    const products = await query;
    res.json(products);
  } catch (error) {
    next(error);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: 'Product not found' });
    if (req.query.admin !== 'true' && product.published === false) return res.status(404).json({ message: 'Product not found' });
    res.json(product);
  } catch (error) {
    next(error);
  }
});

router.post('/', authMiddleware, async (req, res, next) => {
  try {
    const product = new Product(req.body);
    await product.save();
    res.status(201).json(product);
  } catch (error) {
    next(error);
  }
});

router.put('/:id', authMiddleware, async (req, res, next) => {
  try {
    const product = await Product.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: false });
    if (!product) return res.status(404).json({ message: 'Product not found' });
    res.json(product);
  } catch (error) {
    next(error);
  }
});

router.delete('/:id', authMiddleware, async (req, res, next) => {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) return res.status(404).json({ message: 'Product not found' });
    res.json({ message: 'Product deleted' });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
