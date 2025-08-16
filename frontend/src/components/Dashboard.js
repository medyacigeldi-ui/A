import React, { useState, useEffect } from 'react';
import axios from 'axios';

const Dashboard = ({ user, onLogout, apiBaseUrl }) => {
  const [activeTab, setActiveTab] = useState('overview');
  const [trialStatus, setTrialStatus] = useState(null);
  const [channels, setChannels] = useState([]);
  const [subscriptions, setSubscriptions] = useState([]);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [subscriptionPlans, setSubscriptionPlans] = useState([]);
  const [showSubscriptionModal, setShowSubscriptionModal] = useState(false);

  const getAuthHeaders = () => ({
    headers: {
      Authorization: `Bearer ${localStorage.getItem('token')}`
    }
  });

  useEffect(() => {
    loadDashboardData();
    loadSubscriptionPlans();
    
    // Update trial status every second if trial is active
    const interval = setInterval(() => {
      if (trialStatus?.trial_active) {
        loadTrialStatus();
      }
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  const loadDashboardData = async () => {
    try {
      const [trialRes, subscriptionsRes, paymentsRes] = await Promise.all([
        axios.get(`${apiBaseUrl}/api/trial/status`, getAuthHeaders()),
        axios.get(`${apiBaseUrl}/api/user/subscriptions`, getAuthHeaders()),
        axios.get(`${apiBaseUrl}/api/user/payments`, getAuthHeaders())
      ]);

      setTrialStatus(trialRes.data);
      setSubscriptions(subscriptionsRes.data);
      setPayments(paymentsRes.data);
    } catch (error) {
      console.error('Dashboard data loading error:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadTrialStatus = async () => {
    try {
      const response = await axios.get(`${apiBaseUrl}/api/trial/status`, getAuthHeaders());
      setTrialStatus(response.data);
    } catch (error) {
      console.error('Trial status loading error:', error);
    }
  };

  const loadSubscriptionPlans = async () => {
    try {
      const response = await axios.get(`${apiBaseUrl}/api/subscriptions/plans`);
      setSubscriptionPlans(response.data);
    } catch (error) {
      console.error('Subscription plans loading error:', error);
    }
  };

  const loadChannels = async () => {
    try {
      const response = await axios.get(`${apiBaseUrl}/api/channels`, getAuthHeaders());
      setChannels(response.data);
    } catch (error) {
      console.error('Channels loading error:', error);
    }
  };

  const startTrial = async () => {
    try {
      const response = await axios.post(`${apiBaseUrl}/api/trial/start`, {}, getAuthHeaders());
      setTrialStatus(response.data);
      alert('2 saatlik ücretsiz deneme başlatıldı!');
    } catch (error) {
      alert(error.response?.data?.detail || 'Deneme başlatılırken hata oluştu');
    }
  };

  const createSubscription = async (planType, paymentMethod) => {
    try {
      const response = await axios.post(
        `${apiBaseUrl}/api/subscriptions/create`,
        { plan_type: planType, payment_method: paymentMethod },
        getAuthHeaders()
      );

      if (paymentMethod === 'bank_transfer') {
        alert(`Havale bilgileri:\n\nBanka: ${response.data.bank_info.bank_name}\nIBAN: ${response.data.bank_info.iban}\nAçıklama: ${response.data.bank_info.description}`);
      } else {
        alert('PayTR ödeme sistemi hazırlanıyor...');
      }
      
      setShowSubscriptionModal(false);
      loadDashboardData();
    } catch (error) {
      alert(error.response?.data?.detail || 'Abonelik oluşturulurken hata oluştu');
    }
  };

  const formatTimeRemaining = (seconds) => {
    if (seconds <= 0) return '00:00:00';
    
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  if (loading) {
    return (
      <div className="dashboard-container">
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-purple-400"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard-container">
      {/* Header */}
      <header className="dashboard-header">
        <div className="dashboard-nav">
          <h1 className="dashboard-title">IPTV Müşteri Paneli</h1>
          <div className="user-info">
            <span className="user-name">Hoş geldiniz, {user.full_name}</span>
            <button className="btn-logout" onClick={onLogout}>
              Çıkış Yap
            </button>
          </div>
        </div>
      </header>

      {/* Content */}
      <div className="dashboard-content">
        {/* Tab Navigation */}
        <div style={{ marginBottom: '2rem' }}>
          <div style={{ display: 'flex', gap: '1rem', borderBottom: '1px solid rgba(139, 92, 246, 0.2)' }}>
            {[
              { key: 'overview', label: 'Genel Bakış' },
              { key: 'channels', label: 'Kanallar' },
              { key: 'subscriptions', label: 'Abonelikler' },
              { key: 'payments', label: 'Ödemeler' }
            ].map(tab => (
              <button
                key={tab.key}
                onClick={() => {
                  setActiveTab(tab.key);
                  if (tab.key === 'channels') loadChannels();
                }}
                style={{
                  padding: '1rem 1.5rem',
                  background: activeTab === tab.key ? 'rgba(139, 92, 246, 0.2)' : 'transparent',
                  color: activeTab === tab.key ? '#a855f7' : 'rgba(255, 255, 255, 0.7)',
                  border: 'none',
                  borderBottom: activeTab === tab.key ? '2px solid #a855f7' : '2px solid transparent',
                  cursor: 'pointer',
                  transition: 'all 0.3s ease'
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Overview Tab */}
        {activeTab === 'overview' && (
          <div className="dashboard-grid">
            <div className="main-content">
              <h2 className="section-title">Hesap Durumu</h2>
              
              {/* Trial Status */}
              {!trialStatus?.trial_used && (
                <div style={{ marginBottom: '2rem', padding: '2rem', background: 'rgba(139, 92, 246, 0.1)', borderRadius: '16px', border: '1px solid rgba(139, 92, 246, 0.3)' }}>
                  <h3 style={{ color: 'white', marginBottom: '1rem' }}>🎉 Ücretsiz Deneme Hakkınız Var!</h3>
                  <p style={{ color: 'rgba(255, 255, 255, 0.8)', marginBottom: '1.5rem' }}>
                    2 saat boyunca tüm kanalları ücretsiz izleyebilirsiniz.
                  </p>
                  <button className="btn btn-primary" onClick={startTrial}>
                    Denemeyi Başlat
                  </button>
                </div>
              )}

              {trialStatus?.trial_active && (
                <div style={{ marginBottom: '2rem', padding: '2rem', background: 'rgba(34, 197, 94, 0.1)', borderRadius: '16px', border: '1px solid rgba(34, 197, 94, 0.3)' }}>
                  <h3 style={{ color: '#22c55e', marginBottom: '1rem' }}>✅ Deneme Süresi Aktif</h3>
                  <div className="timer-display">
                    {formatTimeRemaining(trialStatus.remaining_seconds)}
                  </div>
                  <p style={{ color: 'rgba(255, 255, 255, 0.8)', fontSize: '0.9rem' }}>
                    Kalan süre
                  </p>
                </div>
              )}

              {/* Subscription Status */}
              <div style={{ marginBottom: '2rem' }}>
                <h3 style={{ color: 'white', marginBottom: '1rem' }}>Abonelik Durumu</h3>
                {subscriptions.length === 0 ? (
                  <div style={{ padding: '2rem', background: 'rgba(255, 255, 255, 0.05)', borderRadius: '12px', textAlign: 'center' }}>
                    <p style={{ color: 'rgba(255, 255, 255, 0.7)', marginBottom: '1.5rem' }}>
                      Henüz aktif aboneliğiniz bulunmuyor
                    </p>
                    <button 
                      className="btn btn-primary" 
                      onClick={() => setShowSubscriptionModal(true)}
                    >
                      Abonelik Satın Al
                    </button>
                  </div>
                ) : (
                  <div style={{ display: 'grid', gap: '1rem' }}>
                    {subscriptions.map(sub => (
                      <div key={sub.id} style={{ padding: '1.5rem', background: 'rgba(255, 255, 255, 0.05)', borderRadius: '12px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <div>
                            <h4 style={{ color: 'white', marginBottom: '0.5rem' }}>{sub.plan_type.replace('_', ' ').toUpperCase()}</h4>
                            <p style={{ color: 'rgba(255, 255, 255, 0.7)' }}>
                              Durum: {sub.status === 'active' ? '✅ Aktif' : '⏳ Bekliyor'}
                            </p>
                          </div>
                          <div style={{ textAlign: 'right' }}>
                            <div style={{ color: '#a855f7', fontWeight: '600' }}>{sub.price} ₺</div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="sidebar">
              {trialStatus?.trial_active && (
                <div className="sidebar-card">
                  <div className="card-title">⏰ Deneme Süresi</div>
                  <div className="trial-timer">
                    <div className="timer-display">
                      {formatTimeRemaining(trialStatus.remaining_seconds)}
                    </div>
                    <div className="timer-label">Kalan Süre</div>
                  </div>
                </div>
              )}

              <div className="sidebar-card">
                <div className="card-title">📊 İstatistikler</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'rgba(255, 255, 255, 0.7)' }}>Abonelikler:</span>
                    <span style={{ color: 'white' }}>{subscriptions.length}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'rgba(255, 255, 255, 0.7)' }}>Ödemeler:</span>
                    <span style={{ color: 'white' }}>{payments.length}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Channels Tab */}
        {activeTab === 'channels' && (
          <div className="main-content">
            <h2 className="section-title">Kanal Listesi</h2>
            
            {channels.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '3rem' }}>
                <p style={{ color: 'rgba(255, 255, 255, 0.7)', marginBottom: '1rem' }}>
                  Kanalları görüntülemek için aktif abonelik veya deneme süresi gerekli
                </p>
                {!trialStatus?.trial_used && (
                  <button className="btn btn-primary" onClick={startTrial}>
                    Ücretsiz Denemeyi Başlat
                  </button>
                )}
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1.5rem' }}>
                {channels.map(channel => (
                  <div key={channel.id} style={{
                    background: 'rgba(255, 255, 255, 0.05)',
                    border: '1px solid rgba(139, 92, 246, 0.2)',
                    borderRadius: '16px',
                    padding: '1.5rem',
                    transition: 'all 0.3s ease'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', marginBottom: '1rem' }}>
                      <img 
                        src={channel.logo_url} 
                        alt={channel.name}
                        style={{ width: '50px', height: '50px', borderRadius: '8px', marginRight: '1rem' }}
                      />
                      <div>
                        <h3 style={{ color: 'white', fontSize: '1.1rem', marginBottom: '0.25rem' }}>{channel.name}</h3>
                        <span style={{ color: '#a855f7', fontSize: '0.9rem' }}>{channel.category}</span>
                      </div>
                    </div>
                    {channel.description && (
                      <p style={{ color: 'rgba(255, 255, 255, 0.7)', fontSize: '0.9rem' }}>{channel.description}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Subscriptions Tab */}
        {activeTab === 'subscriptions' && (
          <div className="main-content">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
              <h2 className="section-title">Aboneliklerim</h2>
              <button 
                className="btn btn-primary" 
                onClick={() => setShowSubscriptionModal(true)}
              >
                Yeni Abonelik
              </button>
            </div>

            {subscriptions.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '3rem' }}>
                <p style={{ color: 'rgba(255, 255, 255, 0.7)' }}>Henüz aboneliğiniz bulunmuyor</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {subscriptions.map(sub => (
                  <div key={sub.id} style={{
                    background: 'rgba(255, 255, 255, 0.05)',
                    border: '1px solid rgba(139, 92, 246, 0.2)',
                    borderRadius: '16px',
                    padding: '2rem'
                  }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '2rem' }}>
                      <div>
                        <h4 style={{ color: 'rgba(255, 255, 255, 0.7)', marginBottom: '0.5rem' }}>Paket</h4>
                        <p style={{ color: 'white', fontWeight: '600' }}>{sub.plan_type.replace('_', ' ').toUpperCase()}</p>
                      </div>
                      <div>
                        <h4 style={{ color: 'rgba(255, 255, 255, 0.7)', marginBottom: '0.5rem' }}>Fiyat</h4>
                        <p style={{ color: '#a855f7', fontWeight: '600' }}>{sub.price} ₺</p>
                      </div>
                      <div>
                        <h4 style={{ color: 'rgba(255, 255, 255, 0.7)', marginBottom: '0.5rem' }}>Durum</h4>
                        <p style={{ 
                          color: sub.status === 'active' ? '#22c55e' : '#f59e0b',
                          fontWeight: '600' 
                        }}>
                          {sub.status === 'active' ? '✅ Aktif' : '⏳ Bekliyor'}
                        </p>
                      </div>
                      <div>
                        <h4 style={{ color: 'rgba(255, 255, 255, 0.7)', marginBottom: '0.5rem' }}>Ödeme</h4>
                        <p style={{ color: 'white' }}>
                          {sub.payment_method === 'paytr' ? 'PayTR' : 'Havale/EFT'}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Payments Tab */}
        {activeTab === 'payments' && (
          <div className="main-content">
            <h2 className="section-title">Ödeme Geçmişi</h2>
            
            {payments.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '3rem' }}>
                <p style={{ color: 'rgba(255, 255, 255, 0.7)' }}>Henüz ödeme geçmişiniz bulunmuyor</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {payments.map(payment => (
                  <div key={payment.id} style={{
                    background: 'rgba(255, 255, 255, 0.05)',
                    border: '1px solid rgba(139, 92, 246, 0.2)',
                    borderRadius: '16px',
                    padding: '1.5rem'
                  }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '2rem' }}>
                      <div>
                        <h4 style={{ color: 'rgba(255, 255, 255, 0.7)', marginBottom: '0.5rem' }}>Tutar</h4>
                        <p style={{ color: '#a855f7', fontWeight: '600' }}>{payment.amount} ₺</p>
                      </div>
                      <div>
                        <h4 style={{ color: 'rgba(255, 255, 255, 0.7)', marginBottom: '0.5rem' }}>Yöntem</h4>
                        <p style={{ color: 'white' }}>{payment.method}</p>
                      </div>
                      <div>
                        <h4 style={{ color: 'rgba(255, 255, 255, 0.7)', marginBottom: '0.5rem' }}>Durum</h4>
                        <p style={{ color: payment.status === 'completed' ? '#22c55e' : '#f59e0b' }}>
                          {payment.status === 'completed' ? '✅ Tamamlandı' : '⏳ Bekliyor'}
                        </p>
                      </div>
                      <div>
                        <h4 style={{ color: 'rgba(255, 255, 255, 0.7)', marginBottom: '0.5rem' }}>Tarih</h4>
                        <p style={{ color: 'white' }}>
                          {new Date(payment.created_at).toLocaleDateString('tr-TR')}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Subscription Modal */}
      {showSubscriptionModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0, 0, 0, 0.8)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000
        }}>
          <div style={{
            background: 'rgba(15, 23, 42, 0.95)',
            backdropFilter: 'blur(20px)',
            border: '1px solid rgba(139, 92, 246, 0.3)',
            borderRadius: '24px',
            padding: '2rem',
            maxWidth: '600px',
            width: '90%',
            maxHeight: '80vh',
            overflowY: 'auto'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
              <h3 style={{ color: 'white', fontSize: '1.5rem' }}>Abonelik Seç</h3>
              <button 
                onClick={() => setShowSubscriptionModal(false)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'rgba(255, 255, 255, 0.7)',
                  fontSize: '1.5rem',
                  cursor: 'pointer'
                }}
              >
                ×
              </button>
            </div>

            <div style={{ display: 'grid', gap: '1.5rem' }}>
              {subscriptionPlans.map(plan => (
                <div key={plan.id} style={{
                  background: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid rgba(139, 92, 246, 0.2)',
                  borderRadius: '16px',
                  padding: '1.5rem'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                    <div>
                      <h4 style={{ color: 'white', marginBottom: '0.5rem' }}>{plan.name}</h4>
                      <p style={{ color: 'rgba(255, 255, 255, 0.7)', fontSize: '0.9rem' }}>
                        {plan.duration_months} ay boyunca tüm kanallar
                      </p>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ color: '#a855f7', fontSize: '1.5rem', fontWeight: '700' }}>
                        {plan.price} ₺
                      </div>
                    </div>
                  </div>
                  
                  <div style={{ display: 'flex', gap: '1rem' }}>
                    <button
                      className="btn btn-primary"
                      style={{ flex: 1 }}
                      onClick={() => createSubscription(plan.id, 'paytr')}
                    >
                      PayTR ile Öde
                    </button>
                    <button
                      className="btn btn-secondary"
                      style={{ flex: 1 }}
                      onClick={() => createSubscription(plan.id, 'bank_transfer')}
                    >
                      Havale/EFT
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;