const express = require('express');
const router = express.Router();
const multer = require('multer');
const xlsx = require('xlsx');
const Certificate = require('../models/Certificate');
const { protect, authorize } = require('../middleware/authMiddleware');

// Configure Multer memory storage
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    const fileExtension = file.originalname.split('.').pop().toLowerCase();
    if (['xlsx', 'xls'].includes(fileExtension)) {
      cb(null, true);
    } else {
      cb(new Error('Only Excel files (.xlsx, .xls) are allowed'), false);
    }
  },
  limits: { fileSize: 5 * 1024 * 1024 } // 5MB limit
});

// Robust Excel date parsing helper
const parseExcelDate = (val) => {
  if (val === null || val === undefined || val === '') return null;
  if (val instanceof Date) return isNaN(val.getTime()) ? null : val;

  // Excel serial number
  if (typeof val === 'number') {
    // Excel base date is Dec 30, 1899
    const excelEpoch = new Date(Date.UTC(1899, 11, 30));
    const parsedDate = new Date(excelEpoch.getTime() + val * 24 * 60 * 60 * 1000);
    return isNaN(parsedDate.getTime()) ? null : parsedDate;
  }

  // xlsx sometimes returns other types for date cells; normalize to string
  const str = String(val).trim();
  if (!str) return null;

  // Examples we want to support:
  // - 13-06-26
  // - 13-06-2026
  // - 13/06/26
  // - also with extra spaces, surrounding text, or trailing commas
  // Extract the first occurrence of day-month-year
  const dmyMatch = str.match(/(\d{1,2})\s*[-/]\s*(\d{1,2})\s*[-/]\s*(\d{2}|\d{4})/);

  if (dmyMatch) {
    const day = parseInt(dmyMatch[1], 10);
    const month = parseInt(dmyMatch[2], 10) - 1; // JS 0-indexed
    let year = parseInt(dmyMatch[3], 10);

    if (year < 100) {
      // Handle 2-digit year (e.g. 26 -> 2026)
      year += 2000;
    }

    const parsedDate = new Date(year, month, day);
    if (!isNaN(parsedDate.getTime())) {
      return parsedDate;
    }
  }

  // Fallback to native Date parsing
  const parsedDate = new Date(str);
  return isNaN(parsedDate.getTime()) ? null : parsedDate;
};


// Normalize Excel column headers to camelCase config
const getHeaderMapping = (headers) => {
  const mapping = {};
  const expectedFields = {
    certificateId: ['certificate id', 'id', 'cert id', 'certificate_id', 'certificateid'],
    studentName: ['student name', 'name', 'student_name', 'studentname', 'candidate name'],
    internshipDomain: ['internship domain', 'domain', 'internship_domain', 'internshipdomain', 'field'],
    startDate: ['start date', 'start_date', 'startdate', 'from date', 'from'],
    endDate: ['end date', 'end_date', 'enddate', 'to date', 'to']
  };

  headers.forEach((header, index) => {
    const normalizedHeader = String(header).trim().toLowerCase();
    for (const [key, aliases] of Object.entries(expectedFields)) {
      if (aliases.includes(normalizedHeader) || normalizedHeader.includes(key.toLowerCase())) {
        mapping[key] = header;
      }
    }
  });

  return mapping;
};

// @desc    Get all certificates
// @route   GET /api/certificates
// @access  Private (Admin only)
router.get('/', protect, authorize('admin'), async (req, res) => {
  try {
    const certificates = await Certificate.find({})
      .populate('uploadedBy', 'name email')
      .sort({ createdAt: -1 });

    res.json({ success: true, count: certificates.length, data: certificates });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// @desc    Get single certificate by ID for verification
// @route   GET /api/certificates/verify/:id
// @access  Public
router.get('/verify/:id', async (req, res) => {
  try {
    const certificateId = String(req.params.id).trim();
    // Use regex for case-insensitive search
    const certificate = await Certificate.findOne({
      certificateId: { $regex: new RegExp('^' + certificateId + '$', 'i') }
    }).populate('uploadedBy', 'name');

    if (!certificate) {
      return res.status(404).json({
        success: false,
        message: `No certificate found with ID: ${certificateId}`
      });
    }

    res.json({ success: true, data: certificate });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// @desc    Upload bulk certificates via Excel
// @route   POST /api/certificates/upload
// @access  Private (Admin only)
router.post('/upload', protect, authorize('admin'), upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Please upload an Excel file' });
    }

    // Read Excel file buffer
    const workbook = xlsx.read(req.file.buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    
    // Parse sheet to JSON array
    const rawData = xlsx.utils.sheet_to_json(worksheet, { header: 1 });
    if (rawData.length < 2) {
      return res.status(400).json({ success: false, message: 'The uploaded file is empty or missing data rows' });
    }

    const headers = rawData[0];
    const rows = rawData.slice(1);

    // Map headers to schema properties
    const headerMap = getHeaderMapping(headers);

    // Check if we have the critical headers
    const requiredKeys = ['certificateId', 'studentName', 'internshipDomain', 'startDate', 'endDate'];
    const missingKeys = requiredKeys.filter(key => !headerMap[key]);

    if (missingKeys.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Missing or unrecognized column headers: ${missingKeys.join(', ')}. Please ensure headers match: Certificate ID, Student Name, Internship Domain, Start Date, End Date.`
      });
    }

    const errors = [];
    const certificatesToInsert = [];
    const sheetCertIds = new Set();

    // Map row positions to indexes
    const headerIndexes = {};
    requiredKeys.forEach(key => {
      headerIndexes[key] = headers.indexOf(headerMap[key]);
    });

    // Step 1: Validate each row
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      // Skip completely empty rows
      if (row.length === 0 || row.every(val => val === null || val === undefined || val === '')) {
        continue;
      }

      const rowNum = i + 2; // Row number in Excel sheet (1-indexed, header is row 1)
      const certificateIdRaw = row[headerIndexes.certificateId];
      const studentNameRaw = row[headerIndexes.studentName];
      const internshipDomainRaw = row[headerIndexes.internshipDomain];
      const startDateRaw = row[headerIndexes.startDate];
      const endDateRaw = row[headerIndexes.endDate];

      // Row level errors
      const rowErrors = [];

      if (!certificateIdRaw) {
        rowErrors.push('Missing Certificate ID');
      } else {
        const cid = String(certificateIdRaw).trim();
        if (sheetCertIds.has(cid.toLowerCase())) {
          rowErrors.push(`Duplicate Certificate ID in Excel sheet: '${cid}'`);
        } else {
          sheetCertIds.add(cid.toLowerCase());
        }
      }

      if (!studentNameRaw) rowErrors.push('Missing Student Name');
      if (!internshipDomainRaw) rowErrors.push('Missing Internship Domain');

      const parsedStartDate = parseExcelDate(startDateRaw);
      const parsedEndDate = parseExcelDate(endDateRaw);

      if (!startDateRaw || !parsedStartDate) {
        rowErrors.push(`Invalid Start Date: '${startDateRaw}'`);
      }
      if (!endDateRaw || !parsedEndDate) {
        rowErrors.push(`Invalid End Date: '${endDateRaw}'`);
      }

      if (parsedStartDate && parsedEndDate && parsedStartDate > parsedEndDate) {
        rowErrors.push('Start Date must be before or equal to End Date');
      }

      if (rowErrors.length > 0) {
        errors.push({ row: rowNum, errors: rowErrors });
      } else {
        certificatesToInsert.push({
          certificateId: String(certificateIdRaw).trim(),
          studentName: String(studentNameRaw).trim(),
          internshipDomain: String(internshipDomainRaw).trim(),
          startDate: parsedStartDate,
          endDate: parsedEndDate,
          uploadedBy: req.user._id
        });
      }
    }

    // Step 2: Validate against existing IDs in database
    if (certificatesToInsert.length > 0) {
      const idsToSearch = certificatesToInsert.map(c => c.certificateId);
      const existingCertificates = await Certificate.find({
        certificateId: { $in: idsToSearch }
      }).select('certificateId');

      if (existingCertificates.length > 0) {
        existingCertificates.forEach(cert => {
          // Find which row had this duplicate ID
          const dupRowIdx = certificatesToInsert.findIndex(c => c.certificateId.toLowerCase() === cert.certificateId.toLowerCase());
          if (dupRowIdx !== -1) {
            // Excel row index is index in rows array + 2 (since header is row 1)
            // Wait, we need to locate the row in rows list
            const certId = cert.certificateId;
            const originalIndex = rows.findIndex(r => String(r[headerIndexes.certificateId]).trim().toLowerCase() === certId.toLowerCase());
            errors.push({
              row: originalIndex !== -1 ? originalIndex + 2 : 'Database',
              errors: [`Certificate ID '${certId}' already exists in the system`]
            });
          }
        });
      }
    }

    // If there are any validation errors, return them immediately and do not import
    if (errors.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed for some rows. No certificates were imported.',
        errors: errors.sort((a, b) => (typeof a.row === 'number' && typeof b.row === 'number') ? a.row - b.row : 0)
      });
    }

    // Step 3: Bulk insert certificates
    if (certificatesToInsert.length === 0) {
      return res.status(400).json({ success: false, message: 'No valid certificates found to import' });
    }

    const inserted = await Certificate.insertMany(certificatesToInsert);

    res.status(201).json({
      success: true,
      message: `Successfully imported ${inserted.length} certificates`,
      count: inserted.length
    });

  } catch (error) {
    console.error('Import error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// @desc    Delete certificate
// @route   DELETE /api/certificates/:id
// @access  Private (Admin only)
router.delete('/:id', protect, authorize('admin'), async (req, res) => {
  try {
    const certificate = await Certificate.findById(req.params.id);

    if (!certificate) {
      return res.status(404).json({ success: false, message: 'Certificate not found' });
    }

    await Certificate.findByIdAndDelete(req.params.id);

    res.json({ success: true, message: 'Certificate removed successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
