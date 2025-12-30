const express = require('express');
const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const multer = require('multer');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const mime = require('mime-types');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Setup upload
const upload = multer({ 
    dest: 'uploads/',
    limits: { fileSize: 50 * 1024 * 1024 }
});

// Buat folder jika belum ada
['uploads', 'sessions', 'exports', 'imports'].forEach(folder => {
    if (!fs.existsSync(folder)) {
        fs.mkdirSync(folder);
    }
});

// Inisialisasi WhatsApp Client
let client;
let isReady = false;

const initializeWhatsApp = () => {
    client = new Client({
        authStrategy: new LocalAuth({
            clientId: "cyberpunk-wa-sender",
            dataPath: './sessions'
        }),
        puppeteer: {
            headless: true,
            args: ['--no-sandbox', '--disable-setuid-sandbox']
        }
    });

    client.on('qr', (qr) => {
        console.log('QR Code received, scan with your phone');
        qrcode.generate(qr, { small: true });
        
        const qrData = { qr, timestamp: new Date().toISOString() };
        fs.writeFileSync('qr-data.json', JSON.stringify(qrData));
    });

    client.on('ready', () => {
        console.log('WhatsApp client is ready!');
        isReady = true;
    });

    client.on('authenticated', () => {
        console.log('Authenticated!');
        if (fs.existsSync('qr-data.json')) {
            fs.unlinkSync('qr-data.json');
        }
    });

    client.on('auth_failure', (msg) => {
        console.error('Authentication failure:', msg);
        isReady = false;
    });

    client.on('disconnected', (reason) => {
        console.log('Client disconnected:', reason);
        isReady = false;
        setTimeout(() => {
            console.log('Reconnecting...');
            initializeWhatsApp();
            client.initialize();
        }, 5000);
    });

    client.initialize();
};

// ========== ENDPOINT UTAMA ==========

// Status
app.get('/api/status', (req, res) => {
    res.json({ 
        isReady, 
        status: isReady ? 'connected' : 'disconnected',
        message: isReady ? 'WhatsApp terhubung' : 'Menunggu koneksi WhatsApp...'
    });
});

// QR Code
app.get('/api/qr', (req, res) => {
    if (fs.existsSync('qr-data.json')) {
        const qrData = JSON.parse(fs.readFileSync('qr-data.json', 'utf8'));
        res.json(qrData);
    } else {
        res.json({ qr: null, message: 'QR Code tidak tersedia' });
    }
});

// Kirim teks
app.post('/api/send-text', async (req, res) => {
    if (!isReady) {
        return res.status(400).json({ 
            success: false, 
            message: 'WhatsApp belum terhubung' 
        });
    }

    const { numbers, message } = req.body;
    
    if (!numbers || !message) {
        return res.status(400).json({ 
            success: false, 
            message: 'Nomor dan pesan harus diisi' 
        });
    }

    try {
        const results = [];
        const numbersArray = Array.isArray(numbers) ? numbers : numbers.split(/[\n,]/).map(n => n.trim()).filter(n => n);
        
        for (const number of numbersArray) {
            try {
                const formattedNumber = number.replace(/\D/g, '');
                const chatId = formattedNumber.includes('@c.us') 
                    ? formattedNumber 
                    : `${formattedNumber}@c.us`;
                
                await client.sendMessage(chatId, message);
                results.push({
                    number: formattedNumber,
                    success: true
                });
                
                await new Promise(resolve => setTimeout(resolve, 1000));
            } catch (error) {
                results.push({
                    number: number,
                    success: false,
                    error: error.message
                });
            }
        }
        // Endpoint untuk QR data
            app.get('/api/qr', (req, res) => {
                if (fs.existsSync('qr-data.json')) {
                    try {
                        const qrData = JSON.parse(fs.readFileSync('qr-data.json', 'utf8'));
                        res.json(qrData);
                    } catch (error) {
                        res.json({ qr: null, message: 'QR data error' });
                    }
                } else {
                    res.json({ qr: null, message: 'No QR available' });
                }
            });

            // Hapus qr-data.json ketika sudah terkoneksi
            app.post('/api/clear-qr', (req, res) => {
                if (fs.existsSync('qr-data.json')) {
                    fs.unlinkSync('qr-data.json');
                }
                res.json({ success: true, message: 'QR data cleared' });
            });
                    res.json({ 
                        success: true, 
                        results: results,
                        summary: {
                            total: numbersArray.length,
                            success: results.filter(r => r.success).length,
                            failed: results.filter(r => !r.success).length
                        }
                    });
                } catch (error) {
                    res.status(500).json({ 
                        success: false, 
                        message: 'Gagal mengirim pesan',
                        error: error.message 
                    });
                }
            });

// Kirim file
app.post('/api/send-file', upload.single('file'), async (req, res) => {
    if (!isReady) {
        return res.status(400).json({ 
            success: false, 
            message: 'WhatsApp belum terhubung' 
        });
    }

    const { numbers, caption } = req.body;
    const file = req.file;
    
    if (!numbers || !file) {
        return res.status(400).json({ 
            success: false, 
            message: 'Nomor dan file harus diisi' 
        });
    }

    try {
        const results = [];
        const numbersArray = Array.isArray(numbers) ? numbers : numbers.split(/[\n,]/).map(n => n.trim()).filter(n => n);
        
        for (const number of numbersArray) {
            try {
                const formattedNumber = number.replace(/\D/g, '');
                const chatId = formattedNumber.includes('@c.us') 
                    ? formattedNumber 
                    : `${formattedNumber}@c.us`;
                
                const fileBuffer = fs.readFileSync(file.path);
                const mimeType = mime.lookup(file.path) || 'application/octet-stream';
                const fileName = file.originalname || `file_${Date.now()}`;
                
                const media = {
                    data: fileBuffer,
                    mimetype: mimeType,
                    filename: fileName
                };
                
                await client.sendMessage(chatId, media, { caption: caption || '' });
                results.push({
                    number: formattedNumber,
                    success: true,
                    fileName: fileName
                });
                
                await new Promise(resolve => setTimeout(resolve, 1500));
            } catch (error) {
                results.push({
                    number: number,
                    success: false,
                    error: error.message
                });
            }
        }
        
        if (fs.existsSync(file.path)) {
            fs.unlinkSync(file.path);
        }
        
        res.json({ 
            success: true, 
            results: results,
            summary: {
                total: numbersArray.length,
                success: results.filter(r => r.success).length,
                failed: results.filter(r => !r.success).length
            }
        });
    } catch (error) {
        if (file && fs.existsSync(file.path)) {
            fs.unlinkSync(file.path);
        }
        
        res.status(500).json({ 
            success: false, 
            message: 'Gagal mengirim file',
            error: error.message 
        });
    }
});

// ========== FITUR EXPORT BASH ==========

// Helper untuk campaigns
function loadCampaigns() {
    try {
        if (fs.existsSync('campaigns.json')) {
            const data = fs.readFileSync('campaigns.json', 'utf8');
            return JSON.parse(data);
        }
    } catch (error) {
        console.log('Creating new campaigns file...');
    }
    return [];
}

function saveCampaigns(campaigns) {
    try {
        fs.writeFileSync('campaigns.json', JSON.stringify(campaigns, null, 2));
        return true;
    } catch (error) {
        console.error('Error saving campaigns:', error);
        return false;
    }
}

// Export bash script
app.get('/api/export-bash', (req, res) => {
    const { numbers, message } = req.query;
    
    if (!numbers || !message) {
        return res.status(400).json({ 
            success: false, 
            message: 'Numbers and message required' 
        });
    }
    
    try {
        const numbersArray = numbers.split(',').map(n => n.trim()).filter(n => n);
        const timestamp = Date.now();
        const filename = `send_whatsapp_${timestamp}.sh`;
        const filePath = path.join(__dirname, 'exports', filename);
        
        // Generate bash script
        let bashScript = '#!/bin/bash\n';
        bashScript += '# WhatsApp Auto Sender Script\n';
        bashScript += '# Generated: ' + new Date().toISOString() + '\n';
        bashScript += '# Total Numbers: ' + numbersArray.length + '\n';
        bashScript += '\n';
        bashScript += 'echo "====================================="\n';
        bashScript += 'echo "WhatsApp Auto Sender v1.0"\n';
        bashScript += 'echo "Starting broadcast..."\n';
        bashScript += 'echo "====================================="\n';
        bashScript += '\n';
        
        // API endpoint - gunakan localhost atau IP server
        const apiUrl = 'http://localhost:3000';
        
        numbersArray.forEach((number, index) => {
            const cleanNumber = number.replace(/\D/g, '');
            bashScript += `# Sending to: ${cleanNumber}\n`;
            bashScript += `echo "[${index + 1}/${numbersArray.length}] Sending to ${cleanNumber}..."\n`;
            bashScript += `curl -X POST "${apiUrl}/api/send-single" \\\n`;
            bashScript += `  -H "Content-Type: application/json" \\\n`;
            bashScript += `  -d '{"number": "${cleanNumber}", "message": "kerja 1"}' \\\n`;
            bashScript += `  -s -o /dev/null -w "Status: %{http_code}\\n"\n`;
            bashScript += `sleep 2 # Anti-spam delay\n`;
            bashScript += `echo "✓ Sent to ${cleanNumber}"\n`;
            bashScript += `echo "-------------------------------------"\n`;
            bashScript += `\n`;
        });
        
        bashScript += 'echo "====================================="\n';
        bashScript += 'echo "Broadcast completed!"\n';
        bashScript += 'echo "Total: ' + numbersArray.length + ' messages sent"\n';
        bashScript += 'echo "====================================="\n';
        
        // Simpan file
        fs.writeFileSync(filePath, bashScript);
        fs.chmodSync(filePath, '755');
        
        // Simpan campaign
        const campaign = {
            id: `campaign_${timestamp}`,
            name: `Campaign ${new Date().toLocaleDateString()}`,
            numbers: numbersArray,
            message: message,
            type: 'auto',
            created: new Date().toISOString(),
            bashFile: filename
        };
        
        const campaigns = loadCampaigns();
        campaigns.push(campaign);
        saveCampaigns(campaigns);
        
        console.log(`Bash script exported: ${filename}`);
        
        // Kirim file sebagai download
        res.download(filePath, filename, (err) => {
            if (err) {
                console.error('Download error:', err);
            }
        });
        
    } catch (error) {
        console.error('Export error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Export failed',
            error: error.message 
        });
    }
});

// Endpoint sederhana untuk bash script
app.post('/api/send-single', async (req, res) => {
    if (!isReady) {
        return res.status(400).json({ 
            success: false, 
            message: 'WhatsApp belum terhubung' 
        });
    }
    
    const { number, message } = req.body;
    
    if (!number) {
        return res.status(400).json({ 
            success: false, 
            message: 'Number is required' 
        });
    }
    
    try {
        const formattedNumber = number.replace(/\D/g, '');
        const chatId = formattedNumber.includes('@c.us') 
            ? formattedNumber 
            : `${formattedNumber}@c.us`;
        
        const msg = message || 'kerja 1';
        await client.sendMessage(chatId, msg);
        
        res.json({ 
            success: true, 
            message: `Sent to ${formattedNumber}` 
        });
        
    } catch (error) {
        res.status(500).json({ 
            success: false, 
            message: 'Failed to send',
            error: error.message 
        });
    }
});

// Get all campaigns
app.get('/api/auto-campaigns', (req, res) => {
    const campaigns = loadCampaigns();
    res.json({ success: true, campaigns });
});

// Send from campaign
app.post('/api/trigger-auto/:id', async (req, res) => {
    if (!isReady) {
        return res.status(400).json({ 
            success: false, 
            message: 'WhatsApp belum terhubung' 
        });
    }
    
    const { id } = req.params;
    const campaigns = loadCampaigns();
    const campaign = campaigns.find(c => c.id === id);
    
    if (!campaign) {
        return res.status(404).json({ 
            success: false, 
            message: 'Campaign tidak ditemukan' 
        });
    }
    
    try {
        const results = [];
        
        for (const number of campaign.numbers) {
            try {
                const formattedNumber = number.replace(/\D/g, '');
                const chatId = formattedNumber.includes('@c.us') 
                    ? formattedNumber 
                    : `${formattedNumber}@c.us`;
                
                await client.sendMessage(chatId, "kerja 1");
                results.push({
                    number: formattedNumber,
                    success: true
                });
                
                await new Promise(resolve => setTimeout(resolve, 1000));
                
            } catch (error) {
                results.push({
                    number: number,
                    success: false,
                    error: error.message
                });
            }
        }
        
        // Update campaign
        campaign.lastSent = new Date().toISOString();
        campaign.status = 'sent';
        saveCampaigns(campaigns);
        
        res.json({ 
            success: true, 
            results: results,
            summary: {
                total: campaign.numbers.length,
                success: results.filter(r => r.success).length,
                failed: results.filter(r => !r.success).length
            }
        });
        
    } catch (error) {
        res.status(500).json({ 
            success: false, 
            message: 'Gagal mengirim auto campaign',
            error: error.message 
        });
    }
});

// Delete campaign
app.delete('/api/auto-campaigns/:id', (req, res) => {
    const { id } = req.params;
    const campaigns = loadCampaigns();
    
    const initialLength = campaigns.length;
    const filtered = campaigns.filter(c => c.id !== id);
    
    if (filtered.length < initialLength) {
        saveCampaigns(filtered);
        res.json({ success: true, message: 'Campaign deleted' });
    } else {
        res.status(404).json({ success: false, message: 'Campaign not found' });
    }
});

// ========== FITUR IMPORT BASH ==========

// Upload khusus untuk file bash
const uploadBash = multer({ 
    dest: 'imports/',
    fileFilter: (req, file, cb) => {
        // Terima file .sh atau file text yang mungkin bash script
        if (file.originalname.endsWith('.sh') || 
            file.mimetype === 'text/x-shellscript' ||
            file.mimetype === 'text/plain') {
            cb(null, true);
        } else {
            cb(new Error('Hanya file bash script (.sh) yang diperbolehkan'), false);
        }
    },
    limits: { fileSize: 10 * 1024 * 1024 } // 10MB max
});

// Import bash script
app.post('/api/import-bash', uploadBash.single('bashFile'), async (req, res) => {
    try {
        const file = req.file;
        
        if (!file) {
            return res.status(400).json({ 
                success: false, 
                message: 'Tidak ada file yang diupload' 
            });
        }
        
        console.log(`Processing import file: ${file.originalname}`);
        
        // Baca file
        const fileContent = fs.readFileSync(file.path, 'utf8');
        
        // Parse nomor dari file
        const numbers = [];
        
        // Method 1: Cari nomor dalam curl command
        const curlPattern = /"number":\s*"([^"]+)"/g;
        let match;
        
        while ((match = curlPattern.exec(fileContent)) !== null) {
            const number = match[1].replace(/\D/g, '');
            if (number.length >= 10) {
                numbers.push(number);
            }
        }
        
        // Method 2: Cari nomor WhatsApp Indonesia
        if (numbers.length === 0) {
            const idPattern = /62\d{9,}/g;
            const idMatches = fileContent.match(idPattern);
            if (idMatches) {
                numbers.push(...idMatches.map(n => n.replace(/\D/g, '')));
            }
        }
        
        // Method 3: Cari semua nomor 10+ digit
        if (numbers.length === 0) {
            const digitPattern = /\d{10,}/g;
            const digitMatches = fileContent.match(digitPattern);
            if (digitMatches) {
                numbers.push(...digitMatches.map(n => n.replace(/\D/g, '')));
            }
        }
        
        // Hapus duplikat dan filter
        const uniqueNumbers = [...new Set(numbers)].filter(n => n.length >= 10);
        
        if (uniqueNumbers.length === 0) {
            fs.unlinkSync(file.path);
            return res.status(400).json({ 
                success: false, 
                message: 'Tidak ditemukan nomor WhatsApp dalam file' 
            });
        }
        
        // Buat campaign
        const timestamp = Date.now();
        const campaign = {
            id: `import_${timestamp}`,
            name: `Import: ${file.originalname}`,
            numbers: uniqueNumbers,
            message: "kerja 1",
            type: 'imported',
            created: new Date().toISOString(),
            sourceFile: file.originalname,
            totalNumbers: uniqueNumbers.length
        };
        
        // Simpan campaign
        const campaigns = loadCampaigns();
        campaigns.push(campaign);
        saveCampaigns(campaigns);
        
        // Hapus file temporary
        fs.unlinkSync(file.path);
        
        console.log(`✅ Imported ${uniqueNumbers.length} numbers from ${file.originalname}`);
        
        res.json({ 
            success: true, 
            message: `Berhasil import ${uniqueNumbers.length} nomor`,
            campaign: campaign,
            summary: {
                totalNumbers: uniqueNumbers.length,
                numbersPreview: uniqueNumbers.slice(0, 5)
            }
        });
        
    } catch (error) {
        if (req.file && fs.existsSync(req.file.path)) {
            fs.unlinkSync(req.file.path);
        }
        
        console.error('Import error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Gagal import file',
            error: error.message 
        });
    }
});

// Quick send langsung dari file
app.post('/api/quick-send-file', uploadBash.single('bashFile'), async (req, res) => {
    if (!isReady) {
        return res.status(400).json({ 
            success: false, 
            message: 'WhatsApp belum terhubung' 
        });
    }
    
    try {
        const file = req.file;
        
        if (!file) {
            return res.status(400).json({ 
                success: false, 
                message: 'Tidak ada file yang diupload' 
            });
        }
        
        console.log(`Quick sending from: ${file.originalname}`);
        
        // Baca dan parse file
        const fileContent = fs.readFileSync(file.path, 'utf8');
        const numbers = [];
        
        // Parse nomor
        const numberPattern = /62\d{9,}/g;
        const matches = fileContent.match(numberPattern);
        if (matches) {
            numbers.push(...matches.map(n => n.replace(/\D/g, '')));
        }
        
        // Alternatif pattern
        if (numbers.length === 0) {
            const altPattern = /\d{10,}/g;
            const altMatches = fileContent.match(altPattern);
            if (altMatches) {
                numbers.push(...altMatches.map(n => n.replace(/\D/g, '')));
            }
        }
        
        const uniqueNumbers = [...new Set(numbers)].filter(n => n.length >= 10);
        
        if (uniqueNumbers.length === 0) {
            fs.unlinkSync(file.path);
            return res.status(400).json({ 
                success: false, 
                message: 'Tidak ditemukan nomor' 
            });
        }
        
        // Kirim ke semua nomor
        const results = [];
        
        for (let i = 0; i < uniqueNumbers.length; i++) {
            const number = uniqueNumbers[i];
            
            try {
                const chatId = `${number}@c.us`;
                await client.sendMessage(chatId, "kerja 1");
                
                results.push({
                    number: number,
                    success: true,
                    index: i + 1,
                    total: uniqueNumbers.length
                });
                
                // Delay 1 detik
                await new Promise(resolve => setTimeout(resolve, 1000));
                
            } catch (error) {
                results.push({
                    number: number,
                    success: false,
                    error: error.message,
                    index: i + 1,
                    total: uniqueNumbers.length
                });
            }
        }
        
        // Simpan campaign
        const timestamp = Date.now();
        const campaign = {
            id: `quick_${timestamp}`,
            name: `Quick Send: ${file.originalname}`,
            numbers: uniqueNumbers,
            message: "kerja 1",
            type: 'quick_send',
            created: new Date().toISOString(),
            status: 'sent',
            lastSent: new Date().toISOString(),
            totalSent: results.filter(r => r.success).length,
            totalFailed: results.filter(r => !r.success).length
        };
        
        const campaigns = loadCampaigns();
        campaigns.push(campaign);
        saveCampaigns(campaigns);
        
        // Hapus file
        fs.unlinkSync(file.path);
        
        res.json({ 
            success: true, 
            results: results,
            campaign: campaign,
            summary: {
                total: uniqueNumbers.length,
                success: results.filter(r => r.success).length,
                failed: results.filter(r => !r.success).length
            }
        });
        
    } catch (error) {
        if (req.file && fs.existsSync(req.file.path)) {
            fs.unlinkSync(req.file.path);
        }
        
        console.error('Quick send error:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Gagal quick send',
            error: error.message 
        });
    }
});

// QR scan page
app.get('/qr-scan', (req, res) => {
    res.sendFile(path.join(__dirname, 'qr-code.html'));
});

// All other routes to index.html
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start server
app.listen(PORT, () => {
    console.log(`🚀 Server running at http://localhost:${PORT}`);
    console.log('📱 Initializing WhatsApp...');
    initializeWhatsApp();
});

// Handle shutdown
process.on('SIGINT', () => {
    console.log('Shutting down...');
    if (client) {
        client.destroy();
    }
    process.exit(0);
});