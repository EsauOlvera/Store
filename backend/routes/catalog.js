import express from 'express';
import { getDb } from '../database.js';

const router = express.Router();

// Get all products for public catalog (no authentication required)
router.get('/', async (req, res) => {
  try {
    const { search = '', category = '' } = req.query;
    const db = getDb();

    let whereConditions = ['1=1'];
    let params = [];

    if (search) {
      whereConditions.push('(name LIKE ? OR sku LIKE ? OR description LIKE ?)');
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    if (category) {
      whereConditions.push('category = ?');
      params.push(category);
    }

    const whereClause = whereConditions.join(' AND ');

    // Get all products (no pagination for catalog)
    const products = db.prepare(`
      SELECT id, name, sku, price, quantity, category, description, image
      FROM products 
      WHERE ${whereClause}
      ORDER BY name ASC
    `).all(...params);

    // Get unique categories for filter
    const categories = db.prepare(`
      SELECT DISTINCT category FROM products ORDER BY category
    `).all();

    res.json({
      products,
      categories: categories.map(c => c.category)
    });
  } catch (error) {
    console.error('Get public products error:', error);
    res.status(500).json({ error: 'Failed to fetch products' });
  }
});

// Get single product for public catalog
router.get('/:id', async (req, res) => {
  try {
    const db = getDb();
    const product = db.prepare('SELECT id, name, sku, price, quantity, category, description, image FROM products WHERE id = ?').get(req.params.id);

    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }

    res.json({ product });
  } catch (error) {
    console.error('Get public product error:', error);
    res.status(500).json({ error: 'Failed to fetch product' });
  }
});

export default router;
