const axios = require('axios');
const xlsx = require('xlsx');
const fs = require('fs');
const path = require('path');
const FormData = require('form-data');

const API_BASE_URL = 'http://localhost:5000/api';

const runTests = async () => {
  console.log('=== STARTING INTEGRATION TESTS ===');
  
  let adminToken = '';
  
  // Test 1: Admin Login
  try {
    console.log('\n[Test 1] Logging in as Admin...');
    const loginRes = await axios.post(`${API_BASE_URL}/auth/login`, {
      email: 'admin@certifysafe.com',
      password: 'password123'
    });
    
    if (loginRes.data.success && loginRes.data.data.token) {
      adminToken = loginRes.data.data.token;
      console.log('✓ Login successful! Token received.');
    } else {
      throw new Error('No token returned');
    }
  } catch (error) {
    console.error('✗ Login failed:', error.response?.data || error.message);
    process.exit(1);
  }

  // Test 2: Search existing seeded certificate
  try {
    console.log('\n[Test 2] Searching for seeded certificate ID "CERT-2026-X98B"...');
    const searchRes = await axios.get(`${API_BASE_URL}/certificates/verify/CERT-2026-X98B`);
    
    if (searchRes.data.success && searchRes.data.data.studentName === 'Jane Doe') {
      console.log('✓ Verification successful. Certificate found:', searchRes.data.data);
    } else {
      throw new Error('Certificate data mismatch');
    }
  } catch (error) {
    console.error('✗ Search failed:', error.response?.data || error.message);
    process.exit(1);
  }

  // Test 3: Generate and Upload Excel file programmatically
  const excelFilePath = path.join(__dirname, 'temp_certificates.xlsx');
  try {
    console.log('\n[Test 3] Creating mock Excel spreadsheet for upload...');
    
    // Create headers and row data
    const data = [
      ['Certificate ID', 'Student Name', 'Internship Domain', 'Start Date', 'End Date'],
      ['CERT-2026-001', 'Alice Smith', 'Data Science', '2026-02-01', '2026-05-01'],
      ['CERT-2026-002', 'Bob Johnson', 'Cyber Security', '2026-03-01', '2026-06-01'],
      ['CERT-2026-003', 'Charlie Brown', 'Cloud Computing', '2026-01-10', '2026-04-10']
    ];
    
    const workbook = xlsx.utils.book_new();
    const worksheet = xlsx.utils.aoa_to_sheet(data);
    xlsx.utils.book_append_sheet(workbook, worksheet, 'Certificates');
    
    xlsx.writeFile(workbook, excelFilePath);
    console.log('Mock Excel created at:', excelFilePath);

    console.log('Uploading Excel sheet via API...');
    const form = new FormData();
    form.append('file', fs.createReadStream(excelFilePath));

    const uploadRes = await axios.post(`${API_BASE_URL}/certificates/upload`, form, {
      headers: {
        ...form.getHeaders(),
        'Authorization': `Bearer ${adminToken}`
      }
    });

    if (uploadRes.data.success) {
      console.log('✓ Bulk import successful!', uploadRes.data.message);
    } else {
      throw new Error('Upload response did not return success');
    }
  } catch (error) {
    console.error('✗ Bulk upload failed:', error.response?.data || error.message);
    cleanTempFile(excelFilePath);
    process.exit(1);
  }

  // Test 4: Verify uploaded data is searchable and present
  try {
    console.log('\n[Test 4] Querying newly imported Certificate (CERT-2026-002)...');
    const verifyRes = await axios.get(`${API_BASE_URL}/certificates/verify/CERT-2026-002`);
    
    if (verifyRes.data.success && verifyRes.data.data.studentName === 'Bob Johnson') {
      console.log('✓ Verification of newly imported certificate succeeded!');
      console.log('  Data:', verifyRes.data.data);
    } else {
      throw new Error('Data verification failed');
    }
  } catch (error) {
    console.error('✗ Newly imported verification failed:', error.response?.data || error.message);
    cleanTempFile(excelFilePath);
    process.exit(1);
  }

  // Test 5: Try uploading duplicate ID (should be rejected to protect database integrity)
  try {
    console.log('\n[Test 5] Uploading duplicate certificate ID (should fail validation)...');
    
    const dupData = [
      ['Certificate ID', 'Student Name', 'Internship Domain', 'Start Date', 'End Date'],
      ['CERT-2026-002', 'Duplicate Candidate', 'Cyber Security', '2026-03-01', '2026-06-01']
    ];
    
    const dupWorkbook = xlsx.utils.book_new();
    const dupWorksheet = xlsx.utils.aoa_to_sheet(dupData);
    xlsx.utils.book_append_sheet(dupWorkbook, dupWorksheet, 'Certificates');
    
    const dupExcelPath = path.join(__dirname, 'temp_dup.xlsx');
    xlsx.writeFile(dupWorkbook, dupExcelPath);

    const dupForm = new FormData();
    dupForm.append('file', fs.createReadStream(dupExcelPath));

    try {
      await axios.post(`${API_BASE_URL}/certificates/upload`, dupForm, {
        headers: {
          ...dupForm.getHeaders(),
          'Authorization': `Bearer ${adminToken}`
        }
      });
      console.error('✗ Test failed: Duplicate record was unexpectedly allowed to be imported!');
      cleanTempFile(dupExcelPath);
      cleanTempFile(excelFilePath);
      process.exit(1);
    } catch (err) {
      if (err.response && err.response.status === 400 && err.response.data.errors) {
        console.log('✓ Validation correctly rejected duplicate IDs!');
        console.log('  Validation Error Response:', err.response.data);
      } else {
        throw err;
      }
      cleanTempFile(dupExcelPath);
    }
  } catch (error) {
    console.error('✗ Duplicate validation test encountered unexpected error:', error.message);
    cleanTempFile(excelFilePath);
    process.exit(1);
  }

  // Clean up
  cleanTempFile(excelFilePath);
  console.log('\n=== ALL INTEGRATION TESTS PASSED SUCCESSFULLY! ===');
};

const cleanTempFile = (filePath) => {
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
};

runTests();
