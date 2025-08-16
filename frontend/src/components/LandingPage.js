import React from 'react';

const LandingPage = ({ onLogin, onRegister }) => {
  return (
    <div className="landing-container">
      {/* Navigation */}
      <nav className="navbar">
        <div className="nav-content">
          <div className="logo">IPTV Türkiye</div>
          <div className="nav-buttons">
            <button className="btn btn-secondary" onClick={onLogin}>
              Giriş Yap
            </button>
            <button className="btn btn-primary" onClick={onRegister}>
              Kayıt Ol
            </button>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="hero-section">
        <h1 className="hero-title">
          Türkiye'nin En İyi{' '}
          <span className="gradient-text">IPTV Hizmeti</span>
        </h1>
        <p className="hero-subtitle">
          Binlerce kanal, HD kalite, kesintisiz yayın. 
          Tüm cihazlarınızda izleyin, dilediğiniz zaman başlayın.
        </p>
        <div className="hero-buttons">
          <button className="btn btn-primary btn-large" onClick={onRegister}>
            Hemen Başla
          </button>
          <button className="btn btn-secondary btn-large" onClick={onLogin}>
            Ücretsiz Dene
          </button>
        </div>
      </section>

      {/* Trial Section */}
      <section className="trial-section">
        <h2 className="trial-title">2 Saat Ücretsiz Deneme</h2>
        <p className="trial-description">
          Hiçbir ödeme yapmadan 2 saat boyunca tüm kanalları ücretsiz izleyin.
          Kredi kartı bilgisi gerekmez!
        </p>
        <button className="btn btn-primary btn-large" onClick={onRegister}>
          Ücretsiz Denemeyi Başlat
        </button>
      </section>

      {/* Pricing Section */}
      <section className="pricing-section">
        <div className="pricing-header">
          <h2 className="pricing-title">Uygun Fiyatlı Paketler</h2>
          <p className="pricing-subtitle">
            İhtiyacınıza uygun paketi seçin, istediğiniz zaman değiştirin
          </p>
        </div>

        <div className="pricing-grid">
          <div className="pricing-card">
            <div className="pricing-duration">3 Aylık Paket</div>
            <div className="pricing-price">
              400<span className="pricing-currency">₺</span>
            </div>
            <p className="pricing-description">
              Kısa süreli kullanım için ideal. Tüm kanallar dahil.
            </p>
            <button className="btn btn-primary btn-full" onClick={onRegister}>
              Paketi Seç
            </button>
          </div>

          <div className="pricing-card popular">
            <div className="popular-badge">En Popüler</div>
            <div className="pricing-duration">6 Aylık Paket</div>
            <div className="pricing-price">
              700<span className="pricing-currency">₺</span>
            </div>
            <p className="pricing-description">
              En çok tercih edilen paket. Mükemmel fiyat/performans oranı.
            </p>
            <button className="btn btn-primary btn-full" onClick={onRegister}>
              Paketi Seç
            </button>
          </div>

          <div className="pricing-card">
            <div className="pricing-duration">12 Aylık Paket</div>
            <div className="pricing-price">
              1250<span className="pricing-currency">₺</span>
            </div>
            <p className="pricing-description">
              En ekonomik seçenek. Aylık sadece 104₺ ödeyin.
            </p>
            <button className="btn btn-primary btn-full" onClick={onRegister}>
              Paketi Seç
            </button>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="pricing-section">
        <div className="pricing-header">
          <h2 className="pricing-title">Neden IPTV Türkiye?</h2>
          <p className="pricing-subtitle">
            Teknoloji ve kalitede öncü hizmet anlayışımız
          </p>
        </div>

        <div className="pricing-grid">
          <div className="pricing-card">
            <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>📺</div>
            <div className="pricing-duration">1000+ Kanal</div>
            <p className="pricing-description">
              Türk ve yabancı kanalların en geniş koleksiyonu. 
              Spor, haber, eğlence, çocuk kanalları.
            </p>
          </div>

          <div className="pricing-card">
            <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>⚡</div>
            <div className="pricing-duration">HD Kalite</div>
            <p className="pricing-description">
              Kristal netliğinde görüntü kalitesi. 
              4K destekli kanallar mevcut.
            </p>
          </div>

          <div className="pricing-card">
            <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>🌐</div>
            <div className="pricing-duration">7/24 Destek</div>
            <p className="pricing-description">
              Profesyonel teknik destek ekibimiz 
              her zaman yanınızda.
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer style={{ 
        padding: '3rem 2rem', 
        textAlign: 'center', 
        color: 'rgba(255, 255, 255, 0.6)',
        borderTop: '1px solid rgba(139, 92, 246, 0.2)'
      }}>
        <p>&copy; 2024 IPTV Türkiye. Tüm hakları saklıdır.</p>
        <p style={{ marginTop: '0.5rem', fontSize: '0.9rem' }}>
          PayTR güvencesiyle güvenli ödeme | Havale/EFT kabul edilir
        </p>
      </footer>
    </div>
  );
};

export default LandingPage;