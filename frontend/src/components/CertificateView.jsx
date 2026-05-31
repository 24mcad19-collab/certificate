import React, { useRef, useState } from 'react';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { Download, Award, ShieldCheck, Loader2 } from 'lucide-react';

const CertificateView = ({ certificate }) => {
  const [isDownloading, setIsDownloading] = useState(false);
  const certRef = useRef(null);

  if (!certificate) return null;

  const {
    certificateId,
    studentName,
    internshipDomain,
    startDate,
    endDate
  } = certificate;

  // Format dates
  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const handleDownloadPDF = async () => {
    if (isDownloading) return;
    setIsDownloading(true);

    try {
      const element = certRef.current;
      
      // Generate canvas representation
      const canvas = await html2canvas(element, {
        scale: 3, // Very high quality for print
        useCORS: true,
        logging: false,
        backgroundColor: '#fffdf9'
      });
      
      const imgData = canvas.toDataURL('image/png');
      
      // Setup PDF dimensions (A4 landscape: 297 x 210 mm)
      const pdf = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4'
      });
      
      const pdfWidth = 297;
      const pdfHeight = 210;
      
      // Add the image, filling the entire canvas
      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
      pdf.save(`Certificate_${certificateId}.pdf`);
    } catch (error) {
      console.error('Error generating PDF:', error);
      alert('Failed to generate PDF. Please try again.');
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="certificate-preview-container">
      {/* Dynamic Success Verification Banner */}
      <div className="alert alert-success" style={{ maxWidth: '900px', width: '100%' }}>
        <ShieldCheck className="alert-icon" style={{ color: '#10b981' }} />
        <div>
          <strong>Verified Certificate:</strong> This certificate is authentic and matches the official records in our verification database.
        </div>
      </div>

      {/* Printable Certificate wrapper */}
      <div className="certificate-outer-wrapper">
        <div 
          ref={certRef} 
          className="certificate-container" 
          id="certificate-to-download"
        >
          {/* Top Decorative Border Details */}
          <div className="certificate-header">
            <div className="certificate-badge">
              <Award size={80} strokeWidth={1} />
            </div>
            <h1 className="certificate-title-main">CERTIFICATE OF COMPLETION</h1>
            <p className="certificate-subtitle">Internship Verification Program</p>
          </div>

          <div className="certificate-presented">This certificate is proudly presented to</div>

          <div className="certificate-name">{studentName}</div>

          <div className="certificate-text">
            for successfully completing an internship in the field of{' '}
            <span className="certificate-domain">{internshipDomain}</span>.<br />
            The internship was conducted from{' '}
            <span className="certificate-dates">{formatDate(startDate)}</span> to{' '}
            <span className="certificate-dates">{formatDate(endDate)}</span>. During this period,{' '}
            the candidate demonstrated outstanding commitment, research capabilities, and technical proficiency.
          </div>

          <div className="certificate-footer">
            <div className="signature-block">
              <div className="signature-image">Jennifer Vance</div>
              <div className="signature-line"></div>
              <div className="signature-title">Program Director</div>
            </div>

            <div className="certificate-seal">
              <div className="seal-gold">
                <span>OFFICIAL SEAL</span>
              </div>
            </div>

            <div className="signature-block">
              <div className="signature-image">Siddharth Sen</div>
              <div className="signature-line"></div>
              <div className="signature-title">CEO, Tech Corp</div>
            </div>
          </div>

          {/* Certificate unique stamp */}
          <div className="certificate-id-stamp">
            VERIFICATION ID: {certificateId}
          </div>
        </div>
      </div>

      {/* Action button */}
      <button 
        onClick={handleDownloadPDF} 
        disabled={isDownloading} 
        className="btn btn-accent"
        style={{ padding: '0.9rem 2.5rem', fontSize: '1.05rem', minWidth: '220px' }}
      >
        {isDownloading ? (
          <>
            <Loader2 className="spinner" size={20} />
            Generating PDF...
          </>
        ) : (
          <>
            <Download size={20} />
            Download PDF
          </>
        )}
      </button>
    </div>
  );
};

export default CertificateView;
