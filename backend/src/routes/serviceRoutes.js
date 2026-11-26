const express = require('express');
const router = express.Router();

const {
  createService,
  getAllServices,
  getServiceById,
  getProviderProfile,
  rateService,
  getCategoryStats
} = require('../controllers/serviceController');

const protect = require('../middleware/authMiddleware');

// ================= ROUTES =================

// 1. Create service
router.post('/create', protect, createService);

// 2. Rate service
router.post('/rate', protect, rateService);

// 🔥 3. Category stats (static route FIRST)
router.get('/category-stats', protect,getCategoryStats);

// 🔥 4. Provider Profile (specific route)
router.get('/provider-profile/:providerId', protect, getProviderProfile);

// 🔥 5. Get all services
router.get('/', protect, getAllServices);

// 🔥 6. Get single service (ALWAYS LAST)
router.get('/:id', protect, getServiceById);

module.exports = router;