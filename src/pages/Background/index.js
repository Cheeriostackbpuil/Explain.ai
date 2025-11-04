// Background service worker for Explainx
import OpenAI from 'openai';

console.log('Explainx background service worker loaded.');

// Get OpenAI client instance
async function getOpenAIClient() {
  return new Promise((resolve, reject) => {
    chrome.storage.local.get(['openaiApiKey'], (result) => {
      if (!result.openaiApiKey) {
        reject(new Error('OpenAI API key not set'));
        return;
      }

      const client = new OpenAI({
        apiKey: result.openaiApiKey,
        dangerouslyAllowBrowser: true // Required for browser usage
      });

      resolve(client);
    });
  });
}

// Listen for messages from content script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'saveSummary') {
    saveSummary(request.summary)
      .then(() => {
        sendResponse({ success: true });
      })
      .catch((error) => {
        console.error('Error saving summary:', error);
        sendResponse({ success: false, error: error.message });
      });
    return true; // Keep the message channel open for async response
  }

  if (request.action === 'getSummaries') {
    getSummaries()
      .then((summaries) => {
        sendResponse({ success: true, summaries });
      })
      .catch((error) => {
        console.error('Error getting summaries:', error);
        sendResponse({ success: false, error: error.message });
      });
    return true;
  }

  if (request.action === 'deleteSummary') {
    deleteSummary(request.id)
      .then(() => {
        sendResponse({ success: true });
      })
      .catch((error) => {
        console.error('Error deleting summary:', error);
        sendResponse({ success: false, error: error.message });
      });
    return true;
  }

  if (request.action === 'generateSummary') {
    generateAISummary(request.text)
      .then((summary) => {
        sendResponse({ success: true, summary });
      })
      .catch((error) => {
        console.error('Error generating summary:', error);
        sendResponse({ success: false, error: error.message });
      });
    return true;
  }

  if (request.action === 'getApiKey') {
    getApiKey()
      .then((apiKey) => {
        sendResponse({ success: true, apiKey });
      })
      .catch((error) => {
        sendResponse({ success: false, error: error.message });
      });
    return true;
  }

  if (request.action === 'setApiKey') {
    setApiKey(request.apiKey)
      .then(() => {
        sendResponse({ success: true });
      })
      .catch((error) => {
        sendResponse({ success: false, error: error.message });
      });
    return true;
  }
});

// Generate AI summary using OpenAI
async function generateAISummary(text) {
  try {
    const client = await getOpenAIClient();

    // Truncate text if too long (OpenAI has token limits)
    const maxChars = 12000; // Leave room for prompt and response
    const truncatedText = text.length > maxChars ? text.substring(0, maxChars) + '...' : text;

    const prompt = `Please provide a concise and informative summary of the following webpage content. Focus on the main points, key information, and important details. Keep the summary clear and well-structured:\n\n${truncatedText}`;

    const response = await client.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: 'You are a helpful assistant that creates clear, concise summaries of webpage content.'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      max_tokens: 500,
      temperature: 0.7
    });

    const summary = response.choices[0]?.message?.content || 'Unable to generate summary.';
    return summary.trim();
  } catch (error) {
    console.error('OpenAI API error:', error);
    throw new Error(error.message || 'Failed to generate summary');
  }
}

// Save summary to chrome.storage
async function saveSummary(summary) {
  return new Promise((resolve, reject) => {
    chrome.storage.local.get(['summaries'], (result) => {
      const summaries = result.summaries || [];
      const newSummary = {
        id: Date.now().toString(),
        ...summary
      };
      summaries.unshift(newSummary); // Add to beginning

      // Keep only last 50 summaries
      const limitedSummaries = summaries.slice(0, 50);

      chrome.storage.local.set({ summaries: limitedSummaries }, () => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
        } else {
          resolve();
        }
      });
    });
  });
}

// Get all summaries
async function getSummaries() {
  return new Promise((resolve, reject) => {
    chrome.storage.local.get(['summaries'], (result) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
      } else {
        resolve(result.summaries || []);
      }
    });
  });
}

// Delete a summary
async function deleteSummary(id) {
  return new Promise((resolve, reject) => {
    chrome.storage.local.get(['summaries'], (result) => {
      const summaries = result.summaries || [];
      const filtered = summaries.filter(s => s.id !== id);

      chrome.storage.local.set({ summaries: filtered }, () => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
        } else {
          resolve();
        }
      });
    });
  });
}

// Get API key
async function getApiKey() {
  return new Promise((resolve, reject) => {
    chrome.storage.local.get(['openaiApiKey'], (result) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
      } else {
        resolve(result.openaiApiKey || null);
      }
    });
  });
}

// Set API key
async function setApiKey(apiKey) {
  return new Promise((resolve, reject) => {
    chrome.storage.local.set({ openaiApiKey: apiKey }, () => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
      } else {
        resolve();
      }
    });
  });
}
