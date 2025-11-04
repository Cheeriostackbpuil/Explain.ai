import React, { useState, useEffect } from 'react';
import './Popup.css';

const Popup = () => {
  const [summaries, setSummaries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [savingKey, setSavingKey] = useState(false);

  useEffect(() => {
    loadSummaries();
    loadApiKey();
  }, []);

  const loadSummaries = () => {
    setLoading(true);
    chrome.runtime.sendMessage({ action: 'getSummaries' }, (response) => {
      if (chrome.runtime.lastError) {
        console.error('Error loading summaries:', chrome.runtime.lastError);
        setSummaries([]);
      } else if (response.success) {
        setSummaries(response.summaries || []);
      }
      setLoading(false);
    });
  };

  const loadApiKey = () => {
    chrome.runtime.sendMessage({ action: 'getApiKey' }, (response) => {
      if (chrome.runtime.lastError) {
        console.error('Error loading API key:', chrome.runtime.lastError);
        // No API key set, show empty input
        setApiKey('');
        setApiKeyInput('');
        return;
      }
      
      if (response && response.success && response.apiKey) {
        setApiKey(response.apiKey);
        // Mask the key for display (only show first 7 and last 4 chars)
        const masked = response.apiKey.substring(0, 7) + '...' + response.apiKey.substring(response.apiKey.length - 4);
        setApiKeyInput(masked);
      } else {
        // No API key set, show empty input
        setApiKey('');
        setApiKeyInput('');
      }
    });
  };

  const handleSaveApiKey = () => {
    const key = apiKeyInput.trim();
    if (!key) {
      alert('Please enter an API key');
      return;
    }

    // Validate API key format (should start with sk-)
    if (!key.startsWith('sk-')) {
      if (!confirm('The API key doesn\'t start with "sk-". Are you sure this is correct?')) {
        return;
      }
    }

    setSavingKey(true);
    chrome.runtime.sendMessage({ action: 'setApiKey', apiKey: key }, (response) => {
      setSavingKey(false);
      
      if (chrome.runtime.lastError) {
        console.error('Error saving API key:', chrome.runtime.lastError);
        alert('Failed to save API key: ' + chrome.runtime.lastError.message);
        return;
      }
      
      if (response && response.success) {
        setApiKey(key);
        // Mask the key for display after saving
        const masked = key.substring(0, 7) + '...' + key.substring(key.length - 4);
        setApiKeyInput(masked);
        // Show success message
        alert('API key saved successfully!');
      } else {
        alert('Failed to save API key: ' + (response?.error || 'Unknown error'));
      }
    });
  };

  const handleDelete = (id) => {
    chrome.runtime.sendMessage({ action: 'deleteSummary', id }, (response) => {
      if (chrome.runtime.lastError) {
        console.error('Error deleting summary:', chrome.runtime.lastError);
        alert('Failed to delete summary: ' + chrome.runtime.lastError.message);
        return;
      }
      
      if (response && response.success) {
        loadSummaries();
      }
    });
  };

  const formatDate = (timestamp) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString();
  };

  const truncateText = (text, maxLength = 150) => {
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength) + '...';
  };

  const truncateUrl = (url) => {
    try {
      const urlObj = new URL(url);
      return urlObj.hostname + urlObj.pathname.substring(0, 30);
    } catch {
      return url.substring(0, 40);
    }
  };

  // Helper function to determine if a color is light or dark
  const isLightColor = (color) => {
    if (!color) return true;
    
    // Handle rgb/rgba colors
    const rgbMatch = color.match(/\d+/g);
    if (rgbMatch && rgbMatch.length >= 3) {
      const r = parseInt(rgbMatch[0]);
      const g = parseInt(rgbMatch[1]);
      const b = parseInt(rgbMatch[2]);
      // Calculate luminance
      const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      return luminance > 0.5;
    }
    
    // Handle hex colors
    if (color.startsWith('#')) {
      let hex = color.replace('#', '');
      // Handle 3-digit hex codes
      if (hex.length === 3) {
        hex = hex.split('').map(char => char + char).join('');
      }
      if (hex.length >= 6) {
        const r = parseInt(hex.substring(0, 2), 16);
        const g = parseInt(hex.substring(2, 4), 16);
        const b = parseInt(hex.substring(4, 6), 16);
        const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        return luminance > 0.5;
      }
    }
    
    // Default to light for unknown formats
    return true;
  };

  // Get card style based on background color and font family
  const getCardStyle = (summary) => {
    const style = {};
    
    if (summary.backgroundColor) {
      const isLight = isLightColor(summary.backgroundColor);
      const textColor = isLight ? '#111827' : '#ffffff';
      const secondaryTextColor = isLight ? '#6b7280' : '#d1d5db';
      const borderColor = isLight ? '#e5e7eb' : 'rgba(255, 255, 255, 0.2)';
      const footerBorderColor = isLight ? '#f3f4f6' : 'rgba(255, 255, 255, 0.1)';
      
      style.backgroundColor = summary.backgroundColor;
      style.color = textColor;
      style.borderColor = borderColor;
      style['--text-color'] = textColor;
      style['--secondary-text-color'] = secondaryTextColor;
      style['--border-color'] = borderColor;
      style['--footer-border-color'] = footerBorderColor;
    }
    
    // Apply font family if available
    if (summary.fontFamily) {
      style.fontFamily = summary.fontFamily;
      style['--font-family'] = summary.fontFamily;
    }
    
    return style;
  };

  return (
    <div className="popup-container">
      <div className="popup-header">
        <div className="popup-header-top">
          <div>
            <h1 className="popup-title">Explainx</h1>
            <p className="popup-subtitle">Saved Summaries</p>
          </div>
          <button
            className="popup-settings-btn"
            onClick={() => setShowSettings(!showSettings)}
            title="Settings"
          >
            ⚙️
          </button>
        </div>

        {showSettings && (
          <div className="popup-settings">
            <div className="popup-settings-section">
              <label className="popup-settings-label">OpenAI API Key</label>
              <div className="popup-settings-input-group">
                <input
                  type="password"
                  className="popup-settings-input"
                  placeholder="sk-..."
                  value={apiKeyInput}
                  onChange={(e) => setApiKeyInput(e.target.value)}
                  onFocus={(e) => {
                    // If masked, clear it so user can paste new key easily
                    if (apiKeyInput.includes('...') && apiKey) {
                      e.target.select(); // Select all text for easy replacement
                      setApiKeyInput(apiKey); // Show full key for editing
                    }
                  }}
                />
                <button
                  className="popup-settings-save-btn"
                  onClick={handleSaveApiKey}
                  disabled={savingKey}
                >
                  {savingKey ? 'Saving...' : 'Save'}
                </button>
              </div>
              <p className="popup-settings-hint">
                Get your API key from{' '}
                <a
                  href="https://platform.openai.com/api-keys"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="popup-settings-link"
                >
                  OpenAI Platform
                </a>
              </p>
            </div>
          </div>
        )}
      </div>

      <div className="popup-content">
        {loading ? (
          <div className="popup-loading">Loading...</div>
        ) : summaries.length === 0 ? (
          <div className="popup-empty">
            <div className="popup-empty-icon">📝</div>
            <p className="popup-empty-text">No summaries saved yet</p>
            <p className="popup-empty-hint">Click the ✨ button on any webpage to create a summary</p>
            {!apiKey && (
              <p className="popup-empty-hint popup-empty-warning">
                ⚠️ Don't forget to set your OpenAI API key in settings
              </p>
            )}
          </div>
        ) : (
          <div className="popup-summaries">
            {summaries.map((summary) => (
              <div 
                key={summary.id} 
                className="popup-summary-card"
                style={getCardStyle(summary)}
              >
                <div className="popup-summary-header">
                  <div className="popup-summary-title-section">
                    <h3 className="popup-summary-title">{summary.title || 'Untitled'}</h3>
                    <p className="popup-summary-url">{truncateUrl(summary.url)}</p>
                  </div>
                  <button
                    className="popup-delete-btn"
                    onClick={() => handleDelete(summary.id)}
                    title="Delete"
                  >
                    ×
                  </button>
                </div>
                <div className="popup-summary-content">
                  <p>{truncateText(summary.text)}</p>
                </div>
                <div className="popup-summary-footer">
                  <span className="popup-summary-time">{formatDate(summary.timestamp)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Popup;
