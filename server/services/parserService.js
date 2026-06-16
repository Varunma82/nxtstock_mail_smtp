const XLSX = require('xlsx');
const path = require('path');
const fs = require('fs');

/**
 * Parse an uploaded CSV or Excel file and return structured data.
 * Auto-detects the email column.
 */
function parseFile(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const workbook = XLSX.readFile(filePath);

  // Use the first sheet
  const sheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];

  // Convert to JSON (array of objects with header keys)
  const rawData = XLSX.utils.sheet_to_json(sheet, { defval: '' });

  if (!rawData || rawData.length === 0) {
    throw new Error('The uploaded file is empty or could not be parsed.');
  }

  const headers = Object.keys(rawData[0]);

  // Auto-detect email column
  const emailColumn = detectEmailColumn(headers, rawData);

  // Clean up the temp file
  try {
    fs.unlinkSync(filePath);
  } catch (e) {
    // Ignore cleanup errors
  }

  return {
    headers,
    emailColumn,
    totalRows: rawData.length,
    data: rawData,
  };
}

/**
 * Try to auto-detect which column contains email addresses.
 */
function detectEmailColumn(headers, data) {
  // First, check header names for common email column names
  const emailPatterns = ['email', 'e-mail', 'mail', 'email_address', 'emailaddress', 'email address'];
  for (const header of headers) {
    if (emailPatterns.includes(header.toLowerCase().trim())) {
      return header;
    }
  }

  // If no header match, check the first row's data for email patterns
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  for (const header of headers) {
    const sampleValue = String(data[0][header] || '').trim();
    if (emailRegex.test(sampleValue)) {
      return header;
    }
  }

  // Default to first column
  return headers[0];
}

module.exports = { parseFile };
