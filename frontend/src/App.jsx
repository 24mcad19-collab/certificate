import React, { useState, useEffect } from 'react';
import axios from 'axios';
import {
  Search,
  UploadCloud,
  Trash2,
  User,
  ShieldAlert,
  CheckCircle,
  Download,
  LogOut,
  LogIn,
  FileSpreadsheet,
  Plus,
  Award,
  ShieldCheck,
  ArrowRight,
  Clock,
  UserCheck,
  Building,
  RefreshCw,
  AlertTriangle
} from 'lucide-react';
import CertificateView from './components/CertificateView';

const API_BASE_URL = 'http://localhost:5000/api';

function App() {
  // Navigation: 'home' | 'student-login' | 'student-register' | 'admin-login' | 'admin-register' | 'student-dashboard' | 'admin-dashboard'
  const [currentView, setCurrentView] = useState('home');
  const [token, setToken] = useState(localStorage.getItem('token') || '');
  const [user, setUser] = useState(null);
  
  // Search State
  const [searchId, setSearchId] = useState('');
  const [searchedCertificate, setSearchedCertificate] = useState(null);
  const [searchError, setSearchError] = useState('');
  const [searchLoading, setSearchLoading] = useState(false);

  // Auth Form State
  const [authForm, setAuthForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'student'
  });
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  // Admin Dashboard State
  const [uploadFile, setUploadFile] = useState(null);
  const [uploadLoading, setUploadLoading] = useState(false);
  const [uploadResponse, setUploadResponse] = useState(null);
  const [uploadErrorList, setUploadErrorList] = useState([]);
  const [certificatesList, setCertificatesList] = useState([]);
  const [certsLoading, setCertsLoading] = useState(false);
  const [adminSearchQuery, setAdminSearchQuery] = useState('');

  // Sync token with axios defaults
  useEffect(() => {
    if (token) {
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      localStorage.setItem('token', token);
      fetchUserProfile();
    } else {
      delete axios.defaults.headers.common['Authorization'];
      localStorage.removeItem('token');
      setUser(null);
    }
  }, [token]);

  // If user profile is empty but token is there, fetch it
  const fetchUserProfile = async () => {
    try {
      const res = await axios.get(`${API_BASE_URL}/auth/me`);
      if (res.data.success) {
        setUser(res.data.data);
        if (res.data.data.role === 'admin') {
          setCurrentView('admin-dashboard');
          fetchCertificates();
        } else {
          setCurrentView('student-dashboard');
        }
      }
    } catch (err) {
      console.error('Profile fetch failed', err);
      logout();
    }
  };

  const logout = () => {
    setToken('');
    setUser(null);
    setCurrentView('home');
    setSearchedCertificate(null);
    setSearchId('');
    setSearchError('');
    setUploadResponse(null);
    setUploadErrorList([]);
  };

  // Fetch all certificates (Admin only)
  const fetchCertificates = async () => {
    setCertsLoading(true);
    try {
      const res = await axios.get(`${API_BASE_URL}/certificates`);
      if (res.data.success) {
        setCertificatesList(res.data.data);
      }
    } catch (err) {
      console.error('Error fetching certificates', err);
    } finally {
      setCertsLoading(false);
    }
  };

  // Handle Register/Login Form Submissions
  const handleAuthSubmit = async (e, type) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    
    const endpoint = type === 'register' ? 'register' : 'login';
    const payload = type === 'register' 
      ? authForm 
      : { email: authForm.email, password: authForm.password };

    try {
      const res = await axios.post(`${API_BASE_URL}/auth/${endpoint}`, payload);
      if (res.data.success) {
        setToken(res.data.data.token);
        setUser(res.data.data);
        
        // Reset form
        setAuthForm({ name: '', email: '', password: '', role: 'student' });
        
        if (res.data.data.role === 'admin') {
          setCurrentView('admin-dashboard');
          fetchCertificates();
        } else {
          setCurrentView('student-dashboard');
        }
      }
    } catch (err) {
      setAuthError(err.response?.data?.message || 'Authentication failed. Please try again.');
    } finally {
      setAuthLoading(false);
    }
  };

  // Certificate ID Search
  const handleSearch = async (e) => {
    if (e) e.preventDefault();
    if (!searchId.trim()) return;

    setSearchLoading(true);
    setSearchError('');
    setSearchedCertificate(null);

    try {
      const res = await axios.get(`${API_BASE_URL}/certificates/verify/${searchId.trim()}`);
      if (res.data.success) {
        setSearchedCertificate(res.data.data);
      }
    } catch (err) {
      setSearchError(err.response?.data?.message || 'Certificate not found. Double check your ID.');
    } finally {
      setSearchLoading(false);
    }
  };

  // File dropzone trigger and handling
  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setUploadFile(e.target.files[0]);
      setUploadResponse(null);
      setUploadErrorList([]);
    }
  };

  // Bulk Excel Upload
  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!uploadFile) return;

    setUploadLoading(true);
    setUploadResponse(null);
    setUploadErrorList([]);

    const formData = new FormData();
    formData.append('file', uploadFile);

    try {
      const res = await axios.post(`${API_BASE_URL}/certificates/upload`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });

      if (res.data.success) {
        setUploadResponse({
          success: true,
          message: res.data.message
        });
        setUploadFile(null);
        fetchCertificates();
      }
    } catch (err) {
      console.error(err.response);
      const resData = err.response?.data;
      if (resData?.errors) {
        setUploadErrorList(resData.errors);
      }
      setUploadResponse({
        success: false,
        message: resData?.message || 'Failed to upload file. Please check constraints.'
      });
    } finally {
      setUploadLoading(false);
    }
  };

  // Delete certificate (Admin only)
  const handleDeleteCertificate = async (id) => {
    if (!window.confirm('Are you sure you want to delete this certificate record?')) return;
    try {
      const res = await axios.delete(`${API_BASE_URL}/certificates/${id}`);
      if (res.data.success) {
        fetchCertificates();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete certificate');
    }
  };

  // Filtered certificates in admin view
  const filteredCertificates = certificatesList.filter(c => {
    const query = adminSearchQuery.toLowerCase();
    return (
      c.certificateId.toLowerCase().includes(query) ||
      c.studentName.toLowerCase().includes(query) ||
      c.internshipDomain.toLowerCase().includes(query)
    );
  });

  return (
    <div className="app-container">
      {/* HEADER SECTION */}
      <header>
        <div className="nav-container">
          <div className="logo" onClick={() => setCurrentView('home')}>
            <Award size={28} className="logo-icon" />
            CertifySafe
          </div>
          <nav className="nav-links">
            <span className="nav-link" onClick={() => setCurrentView('home')}>Search Portal</span>
            
            {user ? (
              <>
                {user.role === 'admin' ? (
                  <span className="nav-link" onClick={() => setCurrentView('admin-dashboard')}>Admin Panel</span>
                ) : (
                  <span className="nav-link" onClick={() => setCurrentView('student-dashboard')}>My Dashboard</span>
                )}
                
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
                  <span className={`badge-role badge-${user.role}`}>{user.role}</span>
                  <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>{user.name}</span>
                  <button className="btn btn-secondary btn-text" onClick={logout}>
                    <LogOut size={16} />
                  </button>
                </div>
              </>
            ) : (
              <>
                <button 
                  className="btn btn-secondary" 
                  onClick={() => {
                    setAuthForm({ ...authForm, role: 'student' });
                    setAuthError('');
                    setCurrentView('student-login');
                  }}
                >
                  Student Login
                </button>
                <button 
                  className="btn btn-primary" 
                  onClick={() => {
                    setAuthForm({ ...authForm, role: 'admin' });
                    setAuthError('');
                    setCurrentView('admin-login');
                  }}
                >
                  Admin Portal
                </button>
              </>
            )}
          </nav>
        </div>
      </header>

      {/* MAIN CONTAINER */}
      <main>
        {/* VIEW 1: LANDING & SEARCH PORTAL */}
        {currentView === 'home' && (
          <div style={{ textAlign: 'center', maxWidth: '800px', margin: '0 auto', width: '100%' }}>
            <h1 style={{ marginBottom: '1rem', fontSize: '3rem', fontFamily: 'var(--font-display)' }}>
              Verifiable <span style={{ color: 'var(--primary)' }}>Internship</span> Certificates
            </h1>
            <p style={{ fontSize: '1.15rem', color: 'var(--text-secondary)', marginBottom: '3rem' }}>
              Secure certificate issuance and instant verification utilizing cryptography-backed indexing.
              Enter your credentials to download your digital badge.
            </p>

            <div className="card" style={{ maxWidth: '600px', margin: '0 auto', padding: '2.5rem' }}>
              <h3 style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem', justifyContent: 'center' }}>
                <ShieldCheck style={{ color: 'var(--secondary)' }} />
                Instant ID Verification
              </h3>
              
              <form onSubmit={handleSearch}>
                <div className="form-group">
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <Search 
                      size={20} 
                      style={{ position: 'absolute', left: '1rem', color: 'var(--text-muted)' }} 
                    />
                    <input 
                      type="text" 
                      className="form-control" 
                      placeholder="e.g. CERT-2026-X98B"
                      value={searchId}
                      onChange={(e) => setSearchId(e.target.value)}
                      style={{ paddingLeft: '3rem' }}
                      required
                    />
                  </div>
                </div>
                
                <button 
                  type="submit" 
                  className="btn btn-primary" 
                  style={{ width: '100%', padding: '0.9rem' }}
                  disabled={searchLoading}
                >
                  {searchLoading ? (
                    <RefreshCw className="spinner" size={18} />
                  ) : (
                    <>Verify Certificate <ArrowRight size={18} /></>
                  )}
                </button>
              </form>

              {searchError && (
                <div className="alert alert-error" style={{ marginTop: '1.5rem' }}>
                  <ShieldAlert size={20} />
                  {searchError}
                </div>
              )}
            </div>

            {/* Display Certificate output here */}
            {searchedCertificate && (
              <div style={{ marginTop: '3rem', width: '100%' }}>
                <CertificateView certificate={searchedCertificate} />
              </div>
            )}
          </div>
        )}

        {/* VIEW 2: STUDENT REGISTRATION & LOGIN */}
        {(currentView === 'student-login' || currentView === 'student-register') && (
          <div className="center-box">
            <div className="card" style={{ width: '100%', padding: '2.5rem' }}>
              <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
                <UserCheck size={40} style={{ color: 'var(--secondary)', marginBottom: '1rem' }} />
                <h2>{currentView === 'student-login' ? 'Student Login' : 'Student Registration'}</h2>
                <p>Access your secure certificate verification vault</p>
              </div>

              {authError && (
                <div className="alert alert-error">
                  <ShieldAlert size={20} />
                  {authError}
                </div>
              )}

              <form onSubmit={(e) => handleAuthSubmit(e, currentView === 'student-login' ? 'login' : 'register')}>
                {currentView === 'student-register' && (
                  <div className="form-group">
                    <label>Full Name</label>
                    <input 
                      type="text" 
                      className="form-control" 
                      placeholder="e.g. Jane Doe"
                      value={authForm.name}
                      onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
                      required
                    />
                  </div>
                )}
                
                <div className="form-group">
                  <label>Email Address</label>
                  <input 
                    type="email" 
                    className="form-control" 
                    placeholder="email@example.com"
                    value={authForm.email}
                    onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Secure Password</label>
                  <input 
                    type="password" 
                    className="form-control" 
                    placeholder="••••••••"
                    value={authForm.password}
                    onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                    required
                  />
                </div>

                <button 
                  type="submit" 
                  className="btn btn-accent" 
                  style={{ width: '100%', marginTop: '1rem', padding: '0.85rem' }}
                  disabled={authLoading}
                >
                  {authLoading ? (
                    <RefreshCw className="spinner" size={18} />
                  ) : currentView === 'student-login' ? (
                    'Log In'
                  ) : (
                    'Register Account'
                  )}
                </button>
              </form>

              <div style={{ textAlign: 'center', marginTop: '1.5rem', fontSize: '0.9rem' }}>
                {currentView === 'student-login' ? (
                  <p>
                    Don't have an account?{' '}
                    <span 
                      style={{ color: 'var(--secondary)', cursor: 'pointer', fontWeight: 600 }}
                      onClick={() => {
                        setAuthForm({ ...authForm, role: 'student' });
                        setAuthError('');
                        setCurrentView('student-register');
                      }}
                    >
                      Sign Up
                    </span>
                  </p>
                ) : (
                  <p>
                    Already registered?{' '}
                    <span 
                      style={{ color: 'var(--secondary)', cursor: 'pointer', fontWeight: 600 }}
                      onClick={() => {
                        setAuthForm({ ...authForm, role: 'student' });
                        setAuthError('');
                        setCurrentView('student-login');
                      }}
                    >
                      Sign In
                    </span>
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* VIEW 3: ADMIN REGISTRATION & LOGIN */}
        {(currentView === 'admin-login' || currentView === 'admin-register') && (
          <div className="center-box">
            <div className="card" style={{ width: '100%', padding: '2.5rem' }}>
              <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
                <Building size={40} style={{ color: 'var(--primary)', marginBottom: '1rem' }} />
                <h2>{currentView === 'admin-login' ? 'Admin Portal Login' : 'Create Admin Account'}</h2>
                <p>Authorized access to issue and manage student certificates</p>
              </div>

              {authError && (
                <div className="alert alert-error">
                  <ShieldAlert size={20} />
                  {authError}
                </div>
              )}

              <form onSubmit={(e) => handleAuthSubmit(e, currentView === 'admin-login' ? 'login' : 'register')}>
                {currentView === 'admin-register' && (
                  <div className="form-group">
                    <label>Admin Name</label>
                    <input 
                      type="text" 
                      className="form-control" 
                      placeholder="e.g. Registrar Officer"
                      value={authForm.name}
                      onChange={(e) => setAuthForm({ ...authForm, name: e.target.value, role: 'admin' })}
                      required
                    />
                  </div>
                )}
                
                <div className="form-group">
                  <label>Institutional Email</label>
                  <input 
                    type="email" 
                    className="form-control" 
                    placeholder="admin@institution.edu"
                    value={authForm.email}
                    onChange={(e) => setAuthForm({ ...authForm, email: e.target.value, role: 'admin' })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Secure Password</label>
                  <input 
                    type="password" 
                    className="form-control" 
                    placeholder="••••••••"
                    value={authForm.password}
                    onChange={(e) => setAuthForm({ ...authForm, password: e.target.value, role: 'admin' })}
                    required
                  />
                </div>

                <button 
                  type="submit" 
                  className="btn btn-primary" 
                  style={{ width: '100%', marginTop: '1rem', padding: '0.85rem' }}
                  disabled={authLoading}
                >
                  {authLoading ? (
                    <RefreshCw className="spinner" size={18} />
                  ) : currentView === 'admin-login' ? (
                    'Enter Admin Dashboard'
                  ) : (
                    'Create Admin Profile'
                  )}
                </button>
              </form>

              <div style={{ textAlign: 'center', marginTop: '1.5rem', fontSize: '0.9rem' }}>
                {currentView === 'admin-login' ? (
                  <p>
                    Register new authority?{' '}
                    <span 
                      style={{ color: 'var(--primary)', cursor: 'pointer', fontWeight: 600 }}
                      onClick={() => {
                        setAuthForm({ ...authForm, role: 'admin' });
                        setAuthError('');
                        setCurrentView('admin-register');
                      }}
                    >
                      Register Admin
                    </span>
                  </p>
                ) : (
                  <p>
                    Already have administrative credentials?{' '}
                    <span 
                      style={{ color: 'var(--primary)', cursor: 'pointer', fontWeight: 600 }}
                      onClick={() => {
                        setAuthForm({ ...authForm, role: 'admin' });
                        setAuthError('');
                        setCurrentView('admin-login');
                      }}
                    >
                      Login Here
                    </span>
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* VIEW 4: STUDENT DASHBOARD (Logged-In View) */}
        {currentView === 'student-dashboard' && (
          <div style={{ width: '100%' }}>
            <div className="card" style={{ marginBottom: '2.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
              <div>
                <h2>Welcome back, {user?.name}!</h2>
                <p>Retrieve and download your verified internship certificates below.</p>
              </div>
              <div style={{ display: 'flex', gap: '1rem' }}>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Registered Account</div>
                  <div style={{ fontWeight: 600 }}>{user?.email}</div>
                </div>
              </div>
            </div>

            <div className="card" style={{ maxWidth: '600px', margin: '0 auto 3rem auto', padding: '2rem' }}>
              <h3 style={{ marginBottom: '1.5rem', textAlign: 'center' }}>Search Certificate ID</h3>
              <form onSubmit={handleSearch}>
                <div className="form-group">
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <Search size={20} style={{ position: 'absolute', left: '1rem', color: 'var(--text-muted)' }} />
                    <input 
                      type="text" 
                      className="form-control" 
                      placeholder="e.g. CERT-2026-X98B"
                      value={searchId}
                      onChange={(e) => setSearchId(e.target.value)}
                      style={{ paddingLeft: '3rem' }}
                      required
                    />
                  </div>
                </div>
                
                <button 
                  type="submit" 
                  className="btn btn-accent" 
                  style={{ width: '100%' }}
                  disabled={searchLoading}
                >
                  {searchLoading ? <RefreshCw className="spinner" size={18} /> : 'Search Certificate'}
                </button>
              </form>

              {searchError && (
                <div className="alert alert-error" style={{ marginTop: '1.5rem' }}>
                  <ShieldAlert size={20} />
                  {searchError}
                </div>
              )}
            </div>

            {searchedCertificate && (
              <div style={{ marginTop: '2rem' }}>
                <CertificateView certificate={searchedCertificate} />
              </div>
            )}
          </div>
        )}

        {/* VIEW 5: ADMIN DASHBOARD */}
        {currentView === 'admin-dashboard' && (
          <div style={{ width: '100%' }}>
            {/* Admin Profile Overview */}
            <div className="card" style={{ marginBottom: '2.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1.5rem' }}>
              <div>
                <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <Building style={{ color: 'var(--primary)' }} />
                  Administrative Portal
                </h2>
                <p>System Administrator: <strong>{user?.name}</strong> ({user?.email})</p>
              </div>
              <div style={{ display: 'flex', gap: '2rem' }}>
                <div style={{ background: 'rgba(255,255,255,0.03)', padding: '0.75rem 1.5rem', borderRadius: '8px', border: '1px solid var(--border-color)', textAlign: 'center' }}>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '1px' }}>Certificates</div>
                  <div style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--primary)' }}>{certificatesList.length}</div>
                </div>
              </div>
            </div>

            <div className="grid-2">
              {/* Excel Bulk Upload Module */}
              <div className="card" style={{ display: 'flex', flexDirection: 'column' }}>
                <h3 style={{ marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <FileSpreadsheet style={{ color: 'var(--success)' }} />
                  Bulk Import Student Data
                </h3>
                <p style={{ marginBottom: '2rem', fontSize: '0.95rem' }}>
                  Upload an Excel spreadsheet (`.xlsx`, `.xls`) to batch generate certificates. 
                  The spreadsheet must contain the following headers: 
                  <strong style={{ color: 'var(--text-primary)' }}> Certificate ID, Student Name, Internship Domain, Start Date, End Date</strong>.
                </p>

                <form onSubmit={handleUploadSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'space-between' }}>
                  <div>
                    <div 
                      className="dropzone"
                      onClick={() => document.getElementById('file-upload-input').click()}
                    >
                      <UploadCloud className="dropzone-icon" />
                      <div>
                        {uploadFile ? (
                          <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                            {uploadFile.name}
                            <span style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                              {(uploadFile.size / 1024).toFixed(1)} KB
                            </span>
                          </div>
                        ) : (
                          <>
                            <p style={{ fontWeight: 500, color: 'var(--text-primary)' }}>Click to browse Excel file</p>
                            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>Drag & drop also supported</p>
                          </>
                        )}
                      </div>
                      <input 
                        id="file-upload-input" 
                        type="file" 
                        accept=".xlsx, .xls"
                        onChange={handleFileChange}
                        style={{ display: 'none' }}
                      />
                    </div>

                    {uploadResponse && (
                      <div className={`alert ${uploadResponse.success ? 'alert-success' : 'alert-error'}`} style={{ marginTop: '1.5rem' }}>
                        {uploadResponse.success ? (
                          <CheckCircle size={20} style={{ flexShrink: 0 }} />
                        ) : (
                          <AlertTriangle size={20} style={{ flexShrink: 0 }} />
                        )}
                        <div>{uploadResponse.message}</div>
                      </div>
                    )}

                    {uploadErrorList.length > 0 && (
                      <div className="error-list-container">
                        <div className="error-list-title">Excel Validation Report ({uploadErrorList.length} Rows Failed)</div>
                        <ul>
                          {uploadErrorList.map((err, idx) => (
                            <li key={idx} className="error-item">
                              <span className="error-row-number">Row {err.row}:</span> {err.errors.join(', ')}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  <div style={{ marginTop: '2rem', display: 'flex', gap: '1rem' }}>
                    {uploadFile && (
                      <button 
                        type="button" 
                        className="btn btn-secondary" 
                        onClick={() => {
                          setUploadFile(null);
                          setUploadResponse(null);
                          setUploadErrorList([]);
                        }}
                      >
                        Cancel
                      </button>
                    )}
                    <button 
                      type="submit" 
                      className="btn btn-primary" 
                      style={{ flex: 1 }}
                      disabled={uploadLoading || !uploadFile}
                    >
                      {uploadLoading ? (
                        <RefreshCw className="spinner" size={18} />
                      ) : (
                        <>Process & Import Data</>
                      )}
                    </button>
                  </div>
                </form>
              </div>

              {/* Certificate Registry Log */}
              <div className="card" style={{ display: 'flex', flexDirection: 'column' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '0.75rem' }}>
                  <h3>Certificate Ledger</h3>
                  <button className="btn btn-secondary btn-text" onClick={fetchCertificates} style={{ padding: '0.25rem' }}>
                    <RefreshCw size={16} className={certsLoading ? 'spinner' : ''} />
                  </button>
                </div>

                <div className="form-group" style={{ marginBottom: '1rem' }}>
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <Search size={18} style={{ position: 'absolute', left: '0.85rem', color: 'var(--text-muted)' }} />
                    <input 
                      type="text" 
                      className="form-control" 
                      placeholder="Search certificates..."
                      value={adminSearchQuery}
                      onChange={(e) => setAdminSearchQuery(e.target.value)}
                      style={{ paddingLeft: '2.5rem', paddingTop: '0.6rem', paddingBottom: '0.6rem', fontSize: '0.9rem' }}
                    />
                  </div>
                </div>

                <div className="table-container" style={{ flex: 1, maxHeight: '420px', overflowY: 'auto' }}>
                  {certsLoading && certificatesList.length === 0 ? (
                    <div style={{ padding: '3rem', textAlign: 'center' }}>
                      <RefreshCw className="spinner" style={{ margin: '0 auto' }} />
                      <p style={{ marginTop: '1rem' }}>Fetching database ledger...</p>
                    </div>
                  ) : filteredCertificates.length === 0 ? (
                    <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                      No certificate records match current filter.
                    </div>
                  ) : (
                    <table>
                      <thead>
                        <tr>
                          <th>ID</th>
                          <th>Student Name</th>
                          <th>Domain</th>
                          <th style={{ textAlign: 'right' }}>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredCertificates.map((cert) => (
                          <tr key={cert._id}>
                            <td style={{ fontFamily: 'monospace', fontWeight: 600 }}>{cert.certificateId}</td>
                            <td style={{ color: 'var(--text-primary)' }}>{cert.studentName}</td>
                            <td>{cert.internshipDomain}</td>
                            <td style={{ textAlign: 'right', display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                              <button 
                                className="btn btn-secondary btn-text" 
                                title="Verify View"
                                onClick={() => {
                                  setSearchId(cert.certificateId);
                                  // Scroll or load it in student preview view
                                  setSearchedCertificate(cert);
                                  window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
                                }}
                              >
                                <Search size={14} />
                              </button>
                              <button 
                                className="btn btn-danger btn-text" 
                                title="Delete Record"
                                style={{ color: '#f87171' }}
                                onClick={() => handleDeleteCertificate(cert._id)}
                              >
                                <Trash2 size={14} />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            </div>

            {/* Admin Certificate Verification Sandbox */}
            {searchedCertificate && (
              <div className="card" style={{ marginTop: '2.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '1rem', marginBottom: '2rem' }}>
                  <h3>Sandbox Certificate Verification View</h3>
                  <button className="btn btn-secondary" onClick={() => setSearchedCertificate(null)}>Close Preview</button>
                </div>
                <CertificateView certificate={searchedCertificate} />
              </div>
            )}
          </div>
        )}
      </main>

      {/* FOOTER SECTION */}
      <footer>
        <div style={{ maxWidth: '1200px', margin: '0 auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div>© 2026 CertifySafe Verification System. All rights reserved.</div>
          <div style={{ display: 'flex', gap: '1.5rem' }}>
            <span style={{ cursor: 'pointer' }} onClick={() => setCurrentView('home')}>Public Lookup</span>
            <span>Terms of Service</span>
            <span>Institutional Security</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;
