const canvas = document.getElementById('epaper-canvas');
const ctx = canvas.getContext('2d');
const btnGenerate = document.getElementById('btn-generate');
const btnFlash = document.getElementById('btn-flash');
const loadingOverlay = document.getElementById('loading-overlay');
const statusMessage = document.getElementById('status-message');

const CANVAS_WIDTH = 264;
const CANVAS_HEIGHT = 176;

// Clear canvas initially
ctx.fillStyle = '#FFFFFF';
ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

function setStatus(msg, type = '') {
    statusMessage.textContent = msg;
    statusMessage.className = 'status-message';
    if (type) {
        statusMessage.classList.add(`status-${type}`);
    }
}

function wrapText(context, text, x, y, maxWidth, lineHeight) {
    const words = text.split(' ');
    let line = '';
    let testLine = '';
    let lineCount = 0;

    for(let n = 0; n < words.length; n++) {
        testLine = line + words[n] + ' ';
        const metrics = context.measureText(testLine);
        const testWidth = metrics.width;
        if (testWidth > maxWidth && n > 0) {
            context.fillText(line, x, y);
            line = words[n] + ' ';
            y += lineHeight;
            lineCount++;
        } else {
            line = testLine;
        }
    }
    context.fillText(line, x, y);
    return lineCount + 1;
}

async function generateQuote() {
    btnGenerate.disabled = true;
    btnFlash.disabled = true;
    loadingOverlay.classList.remove('hidden');
    setStatus('Fetching random quote...');

    try {
        // Using DummyJSON quotes API
        const response = await fetch('https://dummyjson.com/quotes/random');
        if (!response.ok) throw new Error('Failed to fetch quote');
        const data = await response.json();
        
        drawToCanvas(data.quote, `- ${data.author}`);
        setStatus('Quote generated. Ready to flash!', 'success');
        btnFlash.disabled = false;
    } catch (error) {
        console.error(error);
        setStatus('Error fetching quote. Try again.', 'error');
    } finally {
        loadingOverlay.classList.add('hidden');
        btnGenerate.disabled = false;
    }
}

function drawToCanvas(quoteText, authorText) {
    // 1. Fill background with white
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // 2. Setup text styling
    ctx.fillStyle = '#000000'; // Pure black for E-Paper
    ctx.textAlign = 'center';
    
    // 3. Draw Quote
    const maxWidth = CANVAS_WIDTH - 40;
    const lineHeight = 24;
    ctx.font = 'bold 18px Inter, sans-serif';
    
    // Calculate vertical centering
    // Rough estimate of lines to center text block vertically
    const dummyWords = quoteText.split(' ');
    let dummyLine = '';
    let estimatedLines = 1;
    for (let word of dummyWords) {
        let testLine = dummyLine + word + ' ';
        if (ctx.measureText(testLine).width > maxWidth && dummyLine !== '') {
            dummyLine = word + ' ';
            estimatedLines++;
        } else {
            dummyLine = testLine;
        }
    }
    
    const blockHeight = (estimatedLines * lineHeight) + 30; // 30 is padding for author
    const startY = (CANVAS_HEIGHT - blockHeight) / 2 + 10;
    
    wrapText(ctx, `"${quoteText}"`, CANVAS_WIDTH / 2, startY, maxWidth, lineHeight);

    // 4. Draw Author
    ctx.font = '14px Inter, sans-serif';
    ctx.textAlign = 'right';
    const authorY = startY + (estimatedLines * lineHeight) + 10;
    ctx.fillText(authorText, CANVAS_WIDTH - 20, authorY);
    
    // 5. Apply threshold to ensure strictly 1-bit monochrome (no anti-aliasing gray pixels)
    makeMonochrome();
}

function makeMonochrome() {
    const imageData = ctx.getImageData(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    const data = imageData.data;
    for (let i = 0; i < data.length; i += 4) {
        // Calculate luminance
        const r = data[i];
        const g = data[i+1];
        const b = data[i+2];
        const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
        
        // Threshold: > 128 becomes white, <= 128 becomes black
        const value = luminance > 128 ? 255 : 0;
        data[i] = value;     // R
        data[i+1] = value;   // G
        data[i+2] = value;   // B
        data[i+3] = 255;     // Alpha always fully opaque
    }
    ctx.putImageData(imageData, 0, 0);
}

btnGenerate.addEventListener('click', generateQuote);

btnFlash.addEventListener('click', () => {
    // Check if the Android bridge exists
    if (window.Android && window.Android.flashImage) {
        try {
            // Get base64 representation of canvas (without the data:image/png;base64, prefix)
            const dataUrl = canvas.toDataURL('image/png');
            const base64 = dataUrl.split(',')[1];
            
            setStatus('Sending to NFC...');
            // Call the native Android function
            window.Android.flashImage(base64);
        } catch (e) {
            console.error(e);
            setStatus('Error communicating with Android app.', 'error');
        }
    } else {
        setStatus('Not running inside the Android Hybrid App.', 'error');
        console.warn('Android bridge not found. This feature only works in the companion app.');
    }
});

// Generate initial quote on load
window.addEventListener('DOMContentLoaded', generateQuote);
