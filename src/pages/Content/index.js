// Content script that injects a circular button and dialog for Explainx

// Create the circular button
function createExplainxButton() {
  const button = document.createElement('div');
  button.id = 'explainx-button';
  button.innerHTML = '✨';
  button.title = 'Summarize this page';
  
  // Add click handler
  button.addEventListener('click', () => {
    showDialog();
  });
  
  document.body.appendChild(button);
}

// Create and show the dialog
function showDialog() {
  // Remove existing dialog if any
  const existingDialog = document.getElementById('explainx-dialog');
  if (existingDialog) {
    existingDialog.remove();
  }
  
  // Get page text content
  const pageText = getPageText();
  
  // Create dialog
  const dialog = document.createElement('div');
  dialog.id = 'explainx-dialog';
  dialog.innerHTML = `
    <div class="explainx-dialog-overlay"></div>
    <div class="explainx-dialog-content">
      <div class="explainx-dialog-header">
        <h2>Page Summary</h2>
        <button class="explainx-close-btn" id="explainx-close">×</button>
      </div>
      <div class="explainx-dialog-body">
        <div class="explainx-loading" id="explainx-loading">
          <div class="explainx-spinner"></div>
          <p>Generating AI summary...</p>
        </div>
        <div class="explainx-text-content" id="explainx-text-content" style="display: none;"></div>
        <div class="explainx-error" id="explainx-error" style="display: none;"></div>
      </div>
      <div class="explainx-dialog-footer">
        <button class="explainx-btn explainx-btn-secondary" id="explainx-discard">Discard</button>
        <button class="explainx-btn explainx-btn-secondary" id="explainx-regenerate" style="display: none;">Re-generate</button>
        <button class="explainx-btn explainx-btn-primary" id="explainx-save" style="display: none;">Save</button>
      </div>
    </div>
  `;
  
  document.body.appendChild(dialog);
  
  // Set initial text content (raw text)
  const textContentDiv = dialog.querySelector('#explainx-text-content');
  
  // Generate AI summary
  generateAISummary(pageText, dialog);
  
  // Add event listeners
  document.getElementById('explainx-close').addEventListener('click', () => {
    dialog.remove();
  });
  
  document.getElementById('explainx-discard').addEventListener('click', () => {
    dialog.remove();
  });
  
  document.getElementById('explainx-regenerate').addEventListener('click', () => {
    // Regenerate summary
    const loading = dialog.querySelector('#explainx-loading');
    const textContent = dialog.querySelector('#explainx-text-content');
    const error = dialog.querySelector('#explainx-error');
    const regenerateBtn = document.getElementById('explainx-regenerate');
    const saveBtn = document.getElementById('explainx-save');
    
    loading.style.display = 'flex';
    textContent.style.display = 'none';
    error.style.display = 'none';
    regenerateBtn.style.display = 'none';
    saveBtn.style.display = 'none';
    
    generateAISummary(pageText, dialog);
  });
  
  document.getElementById('explainx-save').addEventListener('click', () => {
    const summaryText = textContentDiv.textContent;
    if (summaryText) {
      saveSummary(summaryText);
      dialog.remove();
    }
  });
  
  // Close on overlay click
  document.querySelector('.explainx-dialog-overlay').addEventListener('click', () => {
    dialog.remove();
  });
}

// Generate AI summary
function generateAISummary(text, dialog) {
  chrome.runtime.sendMessage({
    action: 'generateSummary',
    text: text
  }, (response) => {
    const loading = dialog.querySelector('#explainx-loading');
    const textContent = dialog.querySelector('#explainx-text-content');
    const error = dialog.querySelector('#explainx-error');
    const regenerateBtn = document.getElementById('explainx-regenerate');
    const saveBtn = document.getElementById('explainx-save');
    
    if (chrome.runtime.lastError || !response.success) {
      // Show error
      loading.style.display = 'none';
      textContent.style.display = 'none';
      error.style.display = 'block';
      error.textContent = response?.error || chrome.runtime.lastError?.message || 'Failed to generate summary. Please check your API key.';
      regenerateBtn.style.display = 'inline-block';
      saveBtn.style.display = 'none';
    } else {
      // Show summary
      loading.style.display = 'none';
      error.style.display = 'none';
      textContent.style.display = 'block';
      textContent.textContent = response.summary;
      regenerateBtn.style.display = 'inline-block';
      saveBtn.style.display = 'inline-block';
    }
  });
}

// Get text content from the page
function getPageText() {
  // Remove script and style elements
  const clone = document.cloneNode(true);
  const scripts = clone.querySelectorAll('script, style, noscript');
  scripts.forEach(el => el.remove());
  
  // Get text content
  const text = clone.body.innerText || clone.body.textContent || '';
  
  // Clean up and limit length
  const cleaned = text.replace(/\s+/g, ' ').trim();
  // Increase limit for AI processing
  return cleaned.length > 15000 ? cleaned.substring(0, 15000) + '...' : cleaned;
}

// Extract background color from the webpage
function getPageBackgroundColor() {
  // Get computed styles from body and html
  const bodyStyle = window.getComputedStyle(document.body);
  const htmlStyle = window.getComputedStyle(document.documentElement);
  
  // Try to get background color from body, html, or document
  let bgColor = bodyStyle.backgroundColor || 
                htmlStyle.backgroundColor || 
                document.body.style.backgroundColor ||
                '';
  
  // If background is transparent or rgba(0,0,0,0), try to get from html
  if (!bgColor || bgColor === 'transparent' || bgColor === 'rgba(0, 0, 0, 0)') {
    bgColor = htmlStyle.backgroundColor || '';
  }
  
  // If still no color, default to white
  if (!bgColor || bgColor === 'transparent' || bgColor === 'rgba(0, 0, 0, 0)') {
    bgColor = '#ffffff';
  }
  
  // Convert rgba/rgb to hex if needed, or return as-is
  return bgColor;
}

// Extract predominant font family from the webpage
function getPageFontFamily() {
  // Get computed styles from body and html
  const bodyStyle = window.getComputedStyle(document.body);
  const htmlStyle = window.getComputedStyle(document.documentElement);
  
  // Try to get font family from body, html, or document
  let fontFamily = bodyStyle.fontFamily || 
                   htmlStyle.fontFamily || 
                   document.body.style.fontFamily ||
                   '';
  
  // Clean up the font family string (preserve full font stack)
  if (fontFamily) {
    // Split by comma and clean each font
    const fonts = fontFamily.split(',').map(font => {
      // Trim whitespace and remove quotes
      return font.trim().replace(/^["']|["']$/g, '');
    });
    // Join back with comma and space
    fontFamily = fonts.join(', ');
  }
  
  // If no font found, default to system font stack
  if (!fontFamily) {
    fontFamily = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
  }
  
  return fontFamily;
}

// Save summary to storage
function saveSummary(text) {
  // Extract background color and font family from the webpage
  const backgroundColor = getPageBackgroundColor();
  const fontFamily = getPageFontFamily();
  
  const summary = {
    text: text,
    url: window.location.href,
    title: document.title,
    timestamp: Date.now(),
    backgroundColor: backgroundColor,
    fontFamily: fontFamily
  };
  
  // Send message to background script to save
  chrome.runtime.sendMessage({
    action: 'saveSummary',
    summary: summary
  }, (response) => {
    if (chrome.runtime.lastError) {
      console.error('Error saving summary:', chrome.runtime.lastError);
    } else if (response.success) {
      console.log('Summary saved successfully');
    }
  });
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', createExplainxButton);
} else {
  createExplainxButton();
}
