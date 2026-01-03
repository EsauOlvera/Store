import express from 'express';
import { body, query, validationResult } from 'express-validator';
import { getDb } from '../database.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// Validation rules
const MAX_IMAGE_SIZE = 10 * 1024 * 1024; // 10MB

const validateProduct = [
  body('name').trim().isLength({ min: 1, max: 200 }).withMessage('Product name is required'),
  body('sku').trim().isLength({ min: 1, max: 50 }).withMessage('SKU is required'),
  body('price').isFloat({ min: 0 }).withMessage('Price must be a positive number'),
  body('quantity').isInt({ min: 0 }).withMessage('Quantity must be a non-negative integer'),
  body('category').optional().trim().isLength({ max: 100 }),
  body('description').optional().trim().isLength({ max: 1000 }),
  body('image').optional().isString().custom((value) => {
    if (value && value.length > 0) {
      // Base64 size is roughly 4/3 of binary size, so multiply by 0.75 to get approximate binary size
      const estimatedSize = Math.round((value.length * 3) / 4);
      if (estimatedSize > MAX_IMAGE_SIZE) {
        throw new Error('Image size must be less than 10MB');
      }
    }
    return true;
  })
];

const validateUpdateProduct = [
  body('name').optional().trim().isLength({ min: 1, max: 200 }),
  body('price').optional().isFloat({ min: 0 }),
  body('quantity').optional().isInt({ min: 0 }),
  body('category').optional().trim().isLength({ max: 100 }),
  body('description').optional().trim().isLength({ max: 1000 }),
  body('image').optional().isString().custom((value) => {
    if (value && value.length > 0) {
      // Base64 size is roughly 4/3 of binary size, so multiply by 0.75 to get approximate binary size
      const estimatedSize = Math.round((value.length * 3) / 4);
      if (estimatedSize > MAX_IMAGE_SIZE) {
        throw new Error('Image size must be less than 10MB');
      }
    }
    return true;
  })
];

// Get all products with pagination and search
router.get('/', authenticateToken, (req, res) => {
  try {
    const { page = 1, limit = 10, search = '', category = '' } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);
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

    // Get total count
    const totalCount = db.prepare(`SELECT COUNT(*) as count FROM products WHERE ${whereClause}`).get(...params);

    // Get products
    const products = db.prepare(`
      SELECT * FROM products 
      WHERE ${whereClause}
      ORDER BY updated_at DESC
      LIMIT ? OFFSET ?
    `).all(...params, parseInt(limit), offset);

    res.json({
      products,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: totalCount.count,
        totalPages: Math.ceil(totalCount.count / parseInt(limit))
      }
    });
  } catch (error) {
    console.error('Get products error:', error);
    res.status(500).json({ error: 'Failed to fetch products' });
  }
});

// Get single product
router.get('/:id', authenticateToken, (req, res) => {
  try {
    const db = getDb();
    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);

    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }

    res.json({ product });
  } catch (error) {
    console.error('Get product error:', error);
    res.status(500).json({ error: 'Failed to fetch product' });
  }
});

// Create product
router.post('/', authenticateToken, validateProduct, (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { name, sku, price, quantity, category, description, image } = req.body;
    const db = getDb();

    // Check for duplicate SKU
    const existingProduct = db.prepare('SELECT id FROM products WHERE sku = ?').get(sku);
    if (existingProduct) {
      return res.status(400).json({ error: 'Product with this SKU already exists' });
    }

    const result = db.prepare(`
      INSERT INTO products (name, sku, price, quantity, category, description, image)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(name, sku, price, quantity, category || 'General', description || null, image || null);

    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(result.lastInsertRowid);

    res.status(201).json({
      message: 'Product created successfully',
      product
    });
  } catch (error) {
    console.error('Create product error:', error);
    res.status(500).json({ error: 'Failed to create product' });
  }
});

// Update product
router.put('/:id', authenticateToken, validateUpdateProduct, (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { name, price, quantity, category, description, image } = req.body;
    const db = getDb();

    // Check if product exists
    const existingProduct = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
    if (!existingProduct) {
      return res.status(404).json({ error: 'Product not found' });
    }

    db.prepare(`
      UPDATE products 
      SET name = COALESCE(?, name),
          price = COALESCE(?, price),
          quantity = COALESCE(?, quantity),
          category = COALESCE(?, category),
          description = COALESCE(?, description),
          image = COALESCE(?, image),
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(name, price, quantity, category, description, image, req.params.id);

    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);

    res.json({
      message: 'Product updated successfully',
      product
    });
  } catch (error) {
    console.error('Update product error:', error);
    res.status(500).json({ error: 'Failed to update product' });
  }
});

// Delete product
router.delete('/:id', authenticateToken, (req, res) => {
  try {
    const db = getDb();

    // Check if product exists
    const existingProduct = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
    if (!existingProduct) {
      return res.status(404).json({ error: 'Product not found' });
    }

    db.prepare('DELETE FROM products WHERE id = ?').run(req.params.id);

    res.json({ message: 'Product deleted successfully' });
  } catch (error) {
    console.error('Delete product error:', error);
    res.status(500).json({ error: 'Failed to delete product' });
  }
});

// Get product statistics
router.get('/stats/overview', authenticateToken, (req, res) => {
  try {
    const db = getDb();

    const totalProducts = db.prepare('SELECT COUNT(*) as count FROM products').get();
    const totalValue = db.prepare('SELECT SUM(price * quantity) as value FROM products').get();
    const lowStock = db.prepare('SELECT COUNT(*) as count FROM products WHERE quantity < 10').get();
    const categories = db.prepare('SELECT DISTINCT category FROM products').all();

    res.json({
      stats: {
        totalProducts: totalProducts.count,
        totalValue: totalValue.value || 0,
        lowStockCount: lowStock.count,
        categoriesCount: categories.length
      }
    });
  } catch (error) {
    console.error('Get stats error:', error);
    res.status(500).json({ error: 'Failed to fetch statistics' });
  }
});

export default router;
