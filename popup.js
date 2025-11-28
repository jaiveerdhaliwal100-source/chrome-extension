const HARDCODED_API_KEY ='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';
 // Get elements
const apiKeySection = document.getElementById('apiKeySection');
const mainSection = document.getElementById('mainSection');
const apiKeyInput = document.getElementById('apiKeyInput');
const saveApiKeyBtn = document.getElementById('saveApiKey');
const summarizeBtn = document.getElementById('summarizeBtn');
const loading = document.getElementById('loading');
const result = document.getElementById('result');
const summaryText = document.getElementById('summaryText');
const error = document.getElementById('error');
const copyBtn = document.getElementById('copyBtn');
const changeApiKeyBtn = document.getElementById('changeApiKey');

// Check if API key exists on load
// Auto-show main section since we have hardcoded key
if (HARDCODED_API_KEY) {
    showMainSection();
}

// Save API key
saveApiKeyBtn.addEventListener('click', function() {
    const apiKey = apiKeyInput.value.trim();
    
    if (!apiKey) {
        showError('Please enter an API key');
        return;
    }
    
    if (!apiKey.startsWith('sk-ant-')) {
        showError('Invalid API key format. Should start with "sk-ant-"');
        return;
    }
    
    chrome.storage.local.set({ claudeApiKey: apiKey }, function() {
        showMainSection();
    });
});

// Change API key
changeApiKeyBtn.addEventListener('click', function() {
    apiKeySection.style.display = 'block';
    mainSection.style.display = 'none';
    apiKeyInput.value = '';
});

// Summarize button
summarizeBtn.addEventListener('click', async function() {
    hideError();
    result.style.display = 'none';
    loading.style.display = 'block';
    summarizeBtn.disabled = true;
    
    try {
        // Get the current tab
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        
        // Extract page content
        const [{ result: pageContent }] = await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            func: extractPageContent
        });
        
        if (!pageContent || pageContent.length < 50) {
            throw new Error('Could not extract enough content from this page');
        }
        
       // Get API key
    const claudeApiKey = null;
    const apiKey = claudeApiKey || HARDCODED_API_KEY;

    // Call Claude API
    const summary = await summarizeWithClaude(pageContent, tab.title, apiKey);
   
        // Display result
        summaryText.innerHTML = formatSummary(summary);
        loading.style.display = 'none';
        result.style.display = 'block';
        
    } catch (err) {
        loading.style.display = 'none';
        showError(err.message);
    } finally {
        summarizeBtn.disabled = false;
    }
});

// Copy summary button
copyBtn.addEventListener('click', function() {
    const text = summaryText.innerText;
    navigator.clipboard.writeText(text).then(function() {
        copyBtn.textContent = '✓ Copied!';
        setTimeout(() => {
            copyBtn.textContent = 'Copy Summary';
        }, 2000);
    });
});

// Function to extract page content (runs in the page context)
function extractPageContent() {
    // Remove script, style, and other non-content elements
    const clone = document.cloneNode(true);
    const elementsToRemove = clone.querySelectorAll('script, style, noscript, iframe, nav, footer, header');
    elementsToRemove.forEach(el => el.remove());
    
    // Get text content
    let text = clone.body.innerText || clone.body.textContent;
    
    // Clean up whitespace
    text = text.replace(/\s+/g, ' ').trim();
    
    // Limit to first 8000 characters to stay within API limits
    return text.substring(0, 8000);
}

// Function to call Claude API
async function summarizeWithClaude(content, pageTitle, apiKey) {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
    'Content-Type': 'application/json',
    'x-api-key': apiKey,
    'anthropic-version': '2023-06-01',
    'anthropic-dangerous-direct-browser-access': 'true'
},
        body: JSON.stringify({
            model: 'claude-sonnet-4-20250514',
            max_tokens: 1024,
            messages: [{
                role: 'user',
                content: `Please provide a clear and concise summary of the following webpage. Include:
1. Main topic/purpose (1-2 sentences)
2. Key points (3-5 bullet points)
3. Main takeaway (1 sentence)

Page Title: ${pageTitle}

Page Content:
${content}`
            }]
        })
    });
    
    if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error?.message || 'Failed to generate summary');
    }
    
    const data = await response.json();
    return data.content[0].text;
}

// Format the summary with proper HTML
function formatSummary(summary) {
    // Convert markdown-style formatting to HTML
    let formatted = summary
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/\n\n/g, '</p><p>')
        .replace(/\n/g, '<br>');
    
    return '<p>' + formatted + '</p>';
}

// Helper functions
function showMainSection() {
    apiKeySection.style.display = 'none';
    mainSection.style.display = 'block';
}

function showError(message) {
    error.textContent = message;
    error.style.display = 'block';
}

function hideError() {
    error.style.display = 'none';
}