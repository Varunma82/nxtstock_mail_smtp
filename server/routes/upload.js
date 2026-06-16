const express = require('express');
const router = express.Router();
const upload = require('../middleware/upload');
const { parseFile } = require('../services/parserService');

/**
 * POST /api/upload
 * Upload a CSV/XLSX file, parse it, and return the data.
 */
router.post('/', upload.single('file'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded. Please select a CSV or XLSX file.' });
    }

    const result = parseFile(req.file.path);
    res.json({
      success: true,
      ...result,
    });
  } catch (err) {
    console.error('Upload error:', err);
    res.status(500).json({ error: err.message || 'Failed to parse the uploaded file.' });
  }
});

module.exports = router;
