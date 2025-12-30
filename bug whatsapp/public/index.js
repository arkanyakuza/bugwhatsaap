class WhatsAppSender {
    constructor() {
        this.initElements();
        this.initEventListeners();
        this.initConnectionCheck();
        this.initCharCounter();
        this.initImportFeatures();
        this.loadAutoCampaigns();
    }

    initElements() {
        // Form elements
        this.numbersInput = document.getElementById('numbers');
        this.messageInput = document.getElementById('message');
        this.fileInput = document.getElementById('fileInput');
        this.captionInput = document.getElementById('caption');
        this.fileUploadArea = document.getElementById('fileUploadArea');
        this.filePreview = document.getElementById('filePreview');
        this.sendBtn = document.getElementById('sendBtn');
        this.clearBtn = document.getElementById('clearBtn');
        this.charCount = document.getElementById('charCount');
        
        // Status elements
        this.connectionStatus = document.getElementById('connectionStatus');
        this.statusIndicator = this.connectionStatus.querySelector('.status-indicator');
        this.statusText = this.connectionStatus.querySelector('.status-text');
        this.whatsappStatus = document.getElementById('whatsappStatus');
        this.backendStatus = document.getElementById('backendStatus');
        this.qrLink = document.getElementById('qrLink');
        
        // Progress elements
        this.progressSection = document.getElementById('progressSection');
        this.progressBar = document.getElementById('progressBar');
        this.progressFill = this.progressBar.querySelector('.progress-fill');
        this.progressText = document.getElementById('progressText');
        this.resultsContainer = document.getElementById('resultsContainer');
        
        // Message alert
        this.messageAlert = document.getElementById('messageAlert');
        
        // Logs
        this.logsContent = document.getElementById('logsContent');
        
        // Loading overlay
        this.loadingOverlay = document.getElementById('loadingOverlay');
        
        // Current file
        this.currentFile = null;
        
        // Export/Import elements
        this.exportBashBtn = document.getElementById('exportBashBtn');
        this.importBashBtn = document.getElementById('importBashBtn');
        this.quickSendBtn = document.getElementById('quickSendBtn');
        this.refreshAutoBtn = document.getElementById('refreshAutoBtn');
        this.autoCampaigns = document.getElementById('autoCampaigns');
        
        // Modal elements
        this.importModal = document.getElementById('importModal');
        this.quickSendModal = document.getElementById('quickSendModal');
        this.bashFileInput = document.getElementById('bashFileInput');
        this.quickFileInput = document.getElementById('quickFileInput');
        this.confirmImportBtn = document.getElementById('confirmImportBtn');
        this.confirmQuickSendBtn = document.getElementById('confirmQuickSendBtn');
        
        // Hide modals by default
        this.importModal.style.display = 'none';
        this.quickSendModal.style.display = 'none';
    }

    initEventListeners() {
        // Send button
        this.sendBtn.addEventListener('click', () => this.sendMessages());
        
        // Clear button
        this.clearBtn.addEventListener('click', () => this.clearForm());
        
        // File upload
        this.fileUploadArea.addEventListener('click', () => this.fileInput.click());
        this.fileInput.addEventListener('change', (e) => this.handleFileSelect(e));
        
        // Drag and drop
        this.fileUploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            this.fileUploadArea.classList.add('dragover');
        });
        
        this.fileUploadArea.addEventListener('dragleave', () => {
            this.fileUploadArea.classList.remove('dragover');
        });
        
        this.fileUploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            this.fileUploadArea.classList.remove('dragover');
            if (e.dataTransfer.files.length) {
                this.fileInput.files = e.dataTransfer.files;
                this.handleFileSelect(e);
            }
        });
        
        // Character counter
        this.messageInput.addEventListener('input', () => this.updateCharCounter());
    }

    initImportFeatures() {
        // Export bash script
        this.exportBashBtn.addEventListener('click', () => this.exportBashScript());
        
        // Import bash script
        this.importBashBtn.addEventListener('click', () => this.showImportModal());
        
        // Quick send from file
        this.quickSendBtn.addEventListener('click', () => this.showQuickSendModal());
        
        // Refresh campaigns
        this.refreshAutoBtn.addEventListener('click', () => this.loadAutoCampaigns());
        
        // File input listeners
        this.bashFileInput.addEventListener('change', (e) => this.handleImportFile(e));
        this.quickFileInput.addEventListener('change', (e) => this.handleQuickSendFile(e));
        
        // Confirm buttons
        this.confirmImportBtn.addEventListener('click', () => this.confirmImport());
        this.confirmQuickSendBtn.addEventListener('click', () => this.confirmQuickSend());
    }

    // ========== IMPORT FUNCTIONS ==========
    
    showImportModal() {
        this.closeModal();
        this.importModal.style.display = 'flex';
        this.resetImportForm();
    }
    
    showQuickSendModal() {
        this.closeModal();
        this.quickSendModal.style.display = 'flex';
        this.resetQuickSendForm();
    }
    
    closeModal() {
        this.importModal.style.display = 'none';
        this.quickSendModal.style.display = 'none';
    }
    
    resetImportForm() {
        this.bashFileInput.value = '';
        document.getElementById('modalPreview').style.display = 'none';
        this.confirmImportBtn.disabled = true;
        document.getElementById('previewContent').innerHTML = '';
    }
    
    resetQuickSendForm() {
        this.quickFileInput.value = '';
        document.getElementById('quickPreview').style.display = 'none';
        this.confirmQuickSendBtn.disabled = true;
        document.getElementById('quickPreviewContent').innerHTML = '';
    }
    
    async handleImportFile(event) {
        const file = event.target.files[0];
        if (!file) return;
        
        // Simple validation
        if (!file.name.endsWith('.sh') && !file.name.endsWith('.txt')) {
            this.showAlert('Hanya file .sh atau .txt yang diperbolehkan', 'error');
            return;
        }
        
        this.showLoading(true);
        
        try {
            const formData = new FormData();
            formData.append('bashFile', file);
            
            const response = await fetch('/api/import-bash', {
                method: 'POST',
                body: formData
            });
            
            // PERBAIKAN: Cek response status
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            const result = await response.json();
            
            if (result.success) {
                // Show preview
                const preview = document.getElementById('modalPreview');
                preview.style.display = 'block';
                
                const previewContent = document.getElementById('previewContent');
                previewContent.innerHTML = `
                    <div class="preview-success">
                        <i class="fas fa-check-circle green-glow"></i>
                        <h4>✅ File Berhasil Diparsing</h4>
                        <p><strong>File:</strong> ${file.name}</p>
                        <p><strong>Jumlah Nomor:</strong> ${result.summary.totalNumbers}</p>
                        <p><strong>Pesan:</strong> "${result.campaign.message}"</p>
                        <div class="preview-numbers">
                            <h5>Contoh Nomor:</h5>
                            ${result.summary.numbersPreview.map(num => 
                                `<span class="number-tag">${num}</span>`
                            ).join('')}
                        </div>
                    </div>
                `;
                
                this.confirmImportBtn.disabled = false;
                this.confirmImportBtn.dataset.campaignId = result.campaign.id;
                
            } else {
                this.showAlert(`❌ ${result.message}`, 'error');
                this.resetImportForm();
            }
            
        } catch (error) {
            this.showAlert('❌ Gagal memproses file', 'error');
            console.error('Import error:', error);
            this.resetImportForm();
        } finally {
            this.showLoading(false);
        }
    }
    
    async handleQuickSendFile(event) {
        const file = event.target.files[0];
        if (!file) return;
        
        if (!file.name.endsWith('.sh') && !file.name.endsWith('.txt')) {
            this.showAlert('Hanya file .sh atau .txt yang diperbolehkan', 'error');
            return;
        }
        
        this.showLoading(true);
        
        try {
            // Preview file content
            const reader = new FileReader();
            
            reader.onload = (e) => {
                const content = e.target.result;
                
                // Simple parsing for preview
                const numberRegex = /62\d{9,}/g;
                const numbers = content.match(numberRegex) || [];
                const uniqueNumbers = [...new Set(numbers.map(n => n.replace(/\D/g, '')))].filter(n => n.length >= 10);
                
                if (uniqueNumbers.length === 0) {
                    this.showAlert('Tidak ditemukan nomor WhatsApp dalam file', 'error');
                    this.resetQuickSendForm();
                    this.showLoading(false);
                    return;
                }
                
                // Show preview
                const preview = document.getElementById('quickPreview');
                preview.style.display = 'block';
                
                const previewContent = document.getElementById('quickPreviewContent');
                previewContent.innerHTML = `
                    <div class="preview-warning">
                        <i class="fas fa-exclamation-triangle yellow-glow"></i>
                        <h4>⚠️ READY TO SEND</h4>
                        <p><strong>File:</strong> ${file.name}</p>
                        <p><strong>Jumlah Nomor:</strong> ${uniqueNumbers.length}</p>
                        <p><strong>Pesan:</strong> "kerja 1"</p>
                        <p class="warning-text">Semua nomor akan langsung menerima pesan!</p>
                    </div>
                `;
                
                this.confirmQuickSendBtn.disabled = false;
                this.confirmQuickSendBtn.dataset.fileName = file.name;
                this.showLoading(false);
            };
            
            reader.readAsText(file);
            
        } catch (error) {
            this.showAlert('❌ Gagal membaca file', 'error');
            this.resetQuickSendForm();
            this.showLoading(false);
        }
    }
    
    async confirmImport() {
        this.showLoading(true);
        this.closeModal();
        
        try {
            await this.loadAutoCampaigns();
            this.showAlert('✅ Data berhasil diimport!', 'success');
            
        } catch (error) {
            this.showAlert('❌ Gagal import data', 'error');
        } finally {
            this.showLoading(false);
        }
    }
    
    async confirmQuickSend() {
        if (!confirm('Yakin langsung kirim "kerja 1" ke semua nomor dalam file?')) {
            return;
        }
        
        const fileInput = this.quickFileInput;
        if (!fileInput.files.length) return;
        
        this.showLoading(true);
        this.closeModal();
        this.resetProgress();
        this.showProgressSection();
        
        try {
            const formData = new FormData();
            formData.append('bashFile', fileInput.files[0]);
            
            const response = await fetch('/api/quick-send-file', {
                method: 'POST',
                body: formData
            });
            
            // PERBAIKAN: Cek response status
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            const result = await response.json();
            
            if (result.success) {
                this.updateProgress(100);
                this.displayResults(result.results);
                this.showAlert(
                    `✅ Berhasil mengirim ${result.summary.success} dari ${result.summary.total} pesan`,
                    'success'
                );
                this.addLog(`Quick send: ${result.summary.success}/${result.summary.total} messages`, 'success');
                
                // Refresh campaigns
                setTimeout(() => this.loadAutoCampaigns(), 1000);
                
            } else {
                this.showAlert(`❌ Gagal: ${result.message}`, 'error');
            }
            
        } catch (error) {
            this.showAlert('❌ Gagal quick send', 'error');
            console.error('Quick send error:', error);
        } finally {
            this.showLoading(false);
        }
    }
    
    // ========== EXPORT FUNCTIONS ==========
    
    async exportBashScript() {
        const numbers = this.numbersInput.value.trim();
        const message = this.messageInput.value.trim();
        
        if (!numbers) {
            this.showAlert('Masukkan nomor tujuan terlebih dahulu', 'error');
            return;
        }
        
        if (!message) {
            this.showAlert('Masukkan pesan terlebih dahulu', 'error');
            return;
        }
        
        this.showLoading(true);
        
        try {
            const numbersArray = numbers.split(/[\n,]/).map(n => n.trim()).filter(n => n);
            const numbersParam = numbersArray.join(',');
            
            const exportUrl = `/api/export-bash?numbers=${encodeURIComponent(numbersParam)}&message=${encodeURIComponent(message)}`;
            
            // Trigger download
            const downloadLink = document.createElement('a');
            downloadLink.href = exportUrl;
            downloadLink.download = `whatsapp_broadcast_${Date.now()}.sh`;
            downloadLink.style.display = 'none';
            document.body.appendChild(downloadLink);
            downloadLink.click();
            setTimeout(() => document.body.removeChild(downloadLink), 100);
            
            this.showAlert('✅ Bash script berhasil diexport!', 'success');
            this.addLog(`Exported script for ${numbersArray.length} numbers`, 'success');
            
            setTimeout(() => this.loadAutoCampaigns(), 1000);
            
        } catch (error) {
            this.showAlert('❌ Gagal export: ' + error.message, 'error');
        } finally {
            this.showLoading(false);
        }
    }
    
    async loadAutoCampaigns() {
        try {
            const response = await fetch('/api/auto-campaigns');
            if (!response.ok) throw new Error('Failed to load campaigns');
            
            const data = await response.json();
            
            if (data.success) {
                this.renderAutoCampaigns(data.campaigns);
            }
        } catch (error) {
            console.error('Load campaigns error:', error);
        }
    }
    
    renderAutoCampaigns(campaigns) {
        if (!campaigns || campaigns.length === 0) {
            this.autoCampaigns.innerHTML = `
                <div class="no-campaigns">
                    <i class="fas fa-file-export"></i>
                    <p>Belum ada campaign</p>
                    <p class="hint">Export atau import bash script untuk membuat campaign baru</p>
                </div>
            `;
            return;
        }
        
        this.autoCampaigns.innerHTML = '';
        
        campaigns.forEach(campaign => {
            const badgeClass = campaign.type === 'imported' ? 'badge-imported' :
                              campaign.type === 'quick_send' ? 'badge-quick' : 'badge-auto';
            
            const badgeText = campaign.type === 'imported' ? 'IMPORTED' :
                             campaign.type === 'quick_send' ? 'QUICK SEND' : 'AUTO';
            
            const campaignEl = document.createElement('div');
            campaignEl.className = 'auto-campaign-card';
            campaignEl.innerHTML = `
                <div class="auto-campaign-header">
                    <div class="auto-campaign-title">
                        <i class="fas fa-bolt"></i>
                        ${campaign.name}
                        <span class="campaign-badge ${badgeClass}">${badgeText}</span>
                    </div>
                    <div class="auto-campaign-status ${campaign.status === 'sent' ? 'sent' : 'ready'}">
                        ${campaign.status === 'sent' ? '✓ SENT' : 'READY'}
                    </div>
                </div>
                
                <div class="auto-campaign-info">
                    <p><i class="fas fa-message"></i> <strong>Pesan:</strong> "${campaign.message.substring(0, 40)}${campaign.message.length > 40 ? '...' : ''}"</p>
                    <p><i class="fas fa-users"></i> <strong>Jumlah:</strong> ${campaign.numbers.length} nomor</p>
                    <p><i class="fas fa-calendar"></i> <strong>Dibuat:</strong> ${new Date(campaign.created).toLocaleDateString()}</p>
                </div>
                
                <div class="auto-campaign-numbers">
                    ${campaign.numbers.slice(0, 3).map(num => 
                        `<span>${num.replace(/\D/g, '').substring(0, 10)}...</span>`
                    ).join('')}
                    ${campaign.numbers.length > 3 ? `<span>+${campaign.numbers.length - 3} lebih</span>` : ''}
                </div>
                
                <div class="auto-campaign-actions">
                    <button class="btn-send-auto" data-id="${campaign.id}" ${campaign.status === 'sent' ? 'disabled' : ''}>
                        <i class="fas fa-paper-plane"></i>
                        ${campaign.status === 'sent' ? 'SUDAH DIKIRIM' : 'KIRIM "kerja 1"'}
                    </button>
                    <button class="btn-delete-auto" data-id="${campaign.id}" title="Hapus campaign">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            `;
            
            this.autoCampaigns.appendChild(campaignEl);
        });
        
        // Add event listeners
        this.autoCampaigns.querySelectorAll('.btn-send-auto').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const id = e.target.closest('.btn-send-auto').dataset.id;
                this.sendAutoCampaign(id);
            });
        });
        
        this.autoCampaigns.querySelectorAll('.btn-delete-auto').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const id = e.target.closest('.btn-delete-auto').dataset.id;
                this.deleteAutoCampaign(id);
            });
        });
    }
    
    async sendAutoCampaign(id) {
        if (!confirm('Kirim pesan "kerja 1" ke semua nomor di campaign ini?')) {
            return;
        }
        
        this.showLoading(true);
        this.resetProgress();
        this.showProgressSection();
        
        try {
            const response = await fetch(`/api/trigger-auto/${id}`, {
                method: 'POST'
            });
            
            // PERBAIKAN: Cek response status
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            const result = await response.json();
            
            if (result.success) {
                this.updateProgress(100);
                this.displayResults(result.results);
                this.showAlert(`✅ Berhasil mengirim ${result.summary.success} dari ${result.summary.total} pesan`, 'success');
                this.addLog(`Sent auto campaign: ${result.summary.success}/${result.summary.total} messages`, 'success');
                
                // Refresh campaigns
                setTimeout(() => this.loadAutoCampaigns(), 1000);
                
            } else {
                this.showAlert(`❌ Gagal: ${result.message}`, 'error');
            }
            
        } catch (error) {
            this.showAlert('❌ Gagal mengirim campaign', 'error');
            console.error('Send campaign error:', error);
        } finally {
            this.showLoading(false);
        }
    }
    
    async deleteAutoCampaign(id) {
        if (!confirm('Hapus campaign ini?')) {
            return;
        }
        
        try {
            const response = await fetch(`/api/auto-campaigns/${id}`, {
                method: 'DELETE'
            });
            
            // PERBAIKAN: Cek response status
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            const result = await response.json();
            
            if (result.success) {
                this.showAlert('✅ Campaign berhasil dihapus', 'success');
                this.loadAutoCampaigns();
            } else {
                this.showAlert('❌ Gagal menghapus campaign', 'error');
            }
            
        } catch (error) {
            this.showAlert('❌ Gagal menghapus campaign', 'error');
        }
    }

    // ========== FUNGSI UTAMA ==========
    
    async initConnectionCheck() {
        try {
            // Check backend status
            const response = await fetch('/api/status');
            const data = await response.json();
            
            this.backendStatus.textContent = 'Online';
            this.backendStatus.style.color = '#39ff14';
            this.updateConnectionStatus(data);
            
            // PERBAIKAN: Check QR code status
            await this.checkQRCode();
            
        } catch (error) {
            this.backendStatus.textContent = 'Offline';
            this.backendStatus.style.color = '#ff3333';
            this.addLog('Backend offline', 'error');
        }
        
        // Interval untuk check status
        setInterval(async () => {
            try {
                const response = await fetch('/api/status');
                const data = await response.json();
                this.updateConnectionStatus(data);
                
                // PERBAIKAN: Auto check QR jika belum connect
                if (!data.isReady) {
                    await this.checkQRCode();
                }
            } catch (error) {
                console.error('Status check failed:', error);
                this.addLog('Connection check failed', 'error');
            }
        }, 10000); // PERBAIKAN: Ubah dari 5000ms ke 10000ms
    }

    updateConnectionStatus(data) {
        if (data.isReady) {
            this.statusIndicator.className = 'status-indicator connected';
            this.statusText.textContent = 'WhatsApp Connected';
            this.whatsappStatus.textContent = 'Connected';
            this.whatsappStatus.style.color = '#39ff14';
            this.qrLink.style.display = 'none';
            this.sendBtn.disabled = false;
        } else {
            this.statusIndicator.className = 'status-indicator disconnected';
            this.statusText.textContent = 'WhatsApp Disconnected';
            this.whatsappStatus.textContent = 'Disconnected';
            this.whatsappStatus.style.color = '#ff3333';
            this.qrLink.style.display = 'inline-flex';
            this.sendBtn.disabled = true;
        }
    }
    
    // PERBAIKAN: Tambahkan fungsi ini
    async checkQRCode() {
        try {
            const response = await fetch('/api/qr');
            const data = await response.json();
            
            if (data.qr) {
                this.qrLink.href = `/qr-scan`;
                this.qrLink.style.display = 'inline-flex';
            } else {
                this.qrLink.style.display = 'none';
            }
        } catch (error) {
            console.error('QR check error:', error);
            this.qrLink.style.display = 'none';
        }
    }

    initCharCounter() {
        this.updateCharCounter();
    }

    updateCharCounter() {
        const count = this.messageInput.value.length;
        this.charCount.textContent = count;
        this.charCount.style.color = '#39ff14';
    }

    handleFileSelect(event) {
        const file = event.target.files[0];
        if (!file) return;
        
        if (file.size > 50 * 1024 * 1024) {
            this.showAlert('File terlalu besar (maksimal 50MB)', 'error');
            return;
        }
        
        this.currentFile = file;
        this.displayFilePreview(file);
    }

    displayFilePreview(file) {
        const fileSize = (file.size / (1024 * 1024)).toFixed(2);
        const fileType = file.type.split('/')[0];
        
        let icon = 'fa-file';
        if (fileType === 'image') icon = 'fa-file-image';
        else if (fileType === 'video') icon = 'fa-file-video';
        else if (fileType === 'audio') icon = 'fa-file-audio';
        else if (fileType === 'application') icon = 'fa-file-pdf';
        
        this.filePreview.innerHTML = `
            <div class="file-info">
                <i class="fas ${icon}"></i>
                <div>
                    <div class="file-name">${file.name}</div>
                    <div class="file-size">${fileSize} MB</div>
                </div>
                <div class="remove-file" onclick="app.removeFile()">
                    <i class="fas fa-times"></i>
                </div>
            </div>
        `;
    }

    removeFile() {
        this.currentFile = null;
        this.fileInput.value = '';
        this.filePreview.innerHTML = '';
    }

    validateForm() {
        const numbers = this.numbersInput.value.trim();
        const message = this.messageInput.value.trim();
        
        if (!numbers) {
            this.showAlert('Masukkan minimal satu nomor tujuan', 'error');
            return false;
        }
        
        if (!message && !this.currentFile) {
            this.showAlert('Masukkan pesan atau pilih file untuk dikirim', 'error');
            return false;
        }
        
        return true;
    }

    async sendMessages() {
        if (!this.validateForm()) return;
        
        this.showLoading(true);
        this.resetProgress();
        this.showProgressSection();
        
        const numbers = this.numbersInput.value.trim();
        const message = this.messageInput.value.trim();
        const caption = this.captionInput.value.trim();
        
        try {
            let response;
            
            if (this.currentFile) {
                const formData = new FormData();
                formData.append('numbers', numbers);
                formData.append('caption', caption);
                formData.append('file', this.currentFile);
                
                response = await fetch('/api/send-file', {
                    method: 'POST',
                    body: formData
                });
            } else {
                response = await fetch('/api/send-text', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        numbers: numbers.split(/[\n,]/).map(n => n.trim()).filter(n => n),
                        message: message
                    })
                });
            }
            
            // PERBAIKAN: Cek response status
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            const result = await response.json();
            
            if (result.success) {
                this.updateProgress(100);
                this.displayResults(result.results);
                this.showAlert(
                    `✅ Berhasil mengirim ${result.summary.success} dari ${result.summary.total} pesan`,
                    'success'
                );
            } else {
                this.showAlert(`❌ Gagal: ${result.message}`, 'error');
            }
            
        } catch (error) {
            this.showAlert('❌ Terjadi kesalahan saat mengirim', 'error');
            console.error('Send error:', error);
            this.addLog(`Send failed: ${error.message}`, 'error');
        } finally {
            this.showLoading(false);
        }
    }

    resetProgress() {
        this.updateProgress(0);
        this.resultsContainer.innerHTML = '';
    }

    updateProgress(percentage) {
        this.progressFill.style.width = `${percentage}%`;
        this.progressText.textContent = `${Math.round(percentage)}%`;
        
        if (percentage < 30) {
            this.progressFill.style.background = 'linear-gradient(90deg, #ff00ff, #ff3333)';
        } else if (percentage < 70) {
            this.progressFill.style.background = 'linear-gradient(90deg, #ff00ff, #ffff00)';
        } else {
            this.progressFill.style.background = 'linear-gradient(90deg, #ff00ff, #39ff14)';
        }
    }

    showProgressSection() {
        this.progressSection.style.display = 'block';
        setTimeout(() => {
            this.progressSection.scrollIntoView({ behavior: 'smooth' });
        }, 100);
    }

    displayResults(results) {
        results.forEach((result, index) => {
            setTimeout(() => {
                const resultItem = document.createElement('div');
                resultItem.className = `result-item ${result.success ? 'success' : 'error'}`;
                
                const icon = result.success ? 'fa-check-circle' : 'fa-times-circle';
                const message = result.success 
                    ? `Berhasil ke ${result.number}`
                    : `Gagal ke ${result.number}: ${result.error}`;
                
                resultItem.innerHTML = `
                    <i class="fas ${icon}"></i>
                    <span>${message}</span>
                `;
                
                this.resultsContainer.appendChild(resultItem);
                
                const progress = ((index + 1) / results.length) * 100;
                this.updateProgress(progress);
                
            }, index * 100);
        });
    }

    clearForm() {
        if (confirm('Hapus semua input?')) {
            this.numbersInput.value = '';
            this.messageInput.value = '';
            this.captionInput.value = '';
            this.removeFile();
            this.progressSection.style.display = 'none';
            this.messageAlert.style.display = 'none';
            this.updateCharCounter();
        }
    }

    showAlert(message, type) {
        this.messageAlert.textContent = message;
        this.messageAlert.className = `message-alert ${type}`;
        this.messageAlert.style.display = 'block';
        
        setTimeout(() => {
            this.messageAlert.style.display = 'none';
        }, 5000);
    }

    addLog(message, type = 'info') {
        const timestamp = new Date().toLocaleTimeString();
        const logEntry = document.createElement('div');
        logEntry.className = 'log-entry';
        
        let icon = 'fa-info-circle';
        if (type === 'error') icon = 'fa-exclamation-circle';
        else if (type === 'success') icon = 'fa-check-circle';
        
        logEntry.innerHTML = `
            <span class="log-time">[${timestamp}]</span>
            <i class="fas ${icon} ${type}-glow"></i>
            <span class="log-message">${message}</span>
        `;
        
        this.logsContent.appendChild(logEntry);
        
        if (this.logsContent.children.length > 50) {
            this.logsContent.removeChild(this.logsContent.firstChild);
        }
        
        logEntry.scrollIntoView({ behavior: 'smooth' });
    }

    showLoading(show) {
        this.loadingOverlay.style.display = show ? 'flex' : 'none';
        this.sendBtn.disabled = show;
    }
}

// Initialize app
document.addEventListener('DOMContentLoaded', () => {
    window.app = new WhatsAppSender();
});