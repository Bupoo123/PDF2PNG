// 设置 PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

// 全局变量
let selectedFiles = [];
let convertedImages = [];

// DOM 元素
const uploadArea = document.getElementById('uploadArea');
const fileInput = document.getElementById('fileInput');
const fileListSection = document.getElementById('fileListSection');
const fileList = document.getElementById('fileList');
const convertBtn = document.getElementById('convertBtn');
const clearBtn = document.getElementById('clearBtn');
const progressSection = document.getElementById('progressSection');
const progressFill = document.getElementById('progressFill');
const progressText = document.getElementById('progressText');
const resultSection = document.getElementById('resultSection');
const resultList = document.getElementById('resultList');
const downloadAllBtn = document.getElementById('downloadAllBtn');
const resetBtn = document.getElementById('resetBtn');
const scaleInput = document.getElementById('scale');
const formatSelect = document.getElementById('format');
const qualityInput = document.getElementById('quality');
const qualityValue = document.getElementById('qualityValue');

// 初始化
document.addEventListener('DOMContentLoaded', () => {
    initEventListeners();
});

// 初始化事件监听器
function initEventListeners() {
    // 上传区域点击
    uploadArea.addEventListener('click', () => fileInput.click());
    
    // 文件选择
    fileInput.addEventListener('change', handleFileSelect);
    
    // 拖拽上传
    uploadArea.addEventListener('dragover', (e) => {
        e.preventDefault();
        uploadArea.classList.add('drag-over');
    });
    
    uploadArea.addEventListener('dragleave', () => {
        uploadArea.classList.remove('drag-over');
    });
    
    uploadArea.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadArea.classList.remove('drag-over');
        const files = Array.from(e.dataTransfer.files).filter(f => f.type === 'application/pdf');
        if (files.length > 0) {
            addFiles(files);
        }
    });
    
    // 转换按钮
    convertBtn.addEventListener('click', startConversion);
    
    // 清空按钮
    clearBtn.addEventListener('click', clearFiles);
    
    // 下载全部按钮
    downloadAllBtn.addEventListener('click', downloadAll);
    
    // 重置按钮
    resetBtn.addEventListener('click', reset);
    
    // JPG质量显示
    qualityInput.addEventListener('input', (e) => {
        qualityValue.textContent = parseFloat(e.target.value).toFixed(1);
    });
}

// 处理文件选择
function handleFileSelect(e) {
    const files = Array.from(e.target.files).filter(f => f.type === 'application/pdf');
    if (files.length > 0) {
        addFiles(files);
    }
}

// 添加文件到列表
function addFiles(files) {
    files.forEach(file => {
        if (!selectedFiles.find(f => f.name === file.name && f.size === file.size)) {
            selectedFiles.push(file);
        }
    });
    updateFileList();
}

// 更新文件列表显示
function updateFileList() {
    if (selectedFiles.length === 0) {
        fileListSection.style.display = 'none';
        return;
    }
    
    fileListSection.style.display = 'block';
    fileList.innerHTML = selectedFiles.map((file, index) => `
        <div class="file-item">
            <span class="file-name">${file.name}</span>
            <span class="file-size">${formatFileSize(file.size)}</span>
            <button class="btn-remove" onclick="removeFile(${index})">×</button>
        </div>
    `).join('');
}

// 移除文件
function removeFile(index) {
    selectedFiles.splice(index, 1);
    updateFileList();
}

// 清空文件列表
function clearFiles() {
    selectedFiles = [];
    updateFileList();
}

// 开始转换
async function startConversion() {
    if (selectedFiles.length === 0) {
        alert('请先选择PDF文件');
        return;
    }
    
    // 隐藏结果区域，显示进度
    resultSection.style.display = 'none';
    progressSection.style.display = 'block';
    convertBtn.disabled = true;
    convertedImages = [];
    
    const scale = parseFloat(scaleInput.value);
    const format = formatSelect.value;
    const quality = parseFloat(qualityInput.value);
    
    let totalPages = 0;
    let convertedPages = 0;
    
    // 先计算总页数
    for (const file of selectedFiles) {
        const arrayBuffer = await file.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
        totalPages += pdf.numPages;
    }
    
    // 转换每个文件
    for (let fileIndex = 0; fileIndex < selectedFiles.length; fileIndex++) {
        const file = selectedFiles[fileIndex];
        const arrayBuffer = await file.arrayBuffer();
        
        try {
            const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
            const fileName = file.name.replace('.pdf', '');
            
            for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
                const page = await pdf.getPage(pageNum);
                const viewport = page.getViewport({ scale });
                
                // 创建canvas
                const canvas = document.createElement('canvas');
                const context = canvas.getContext('2d');
                canvas.height = viewport.height;
                canvas.width = viewport.width;
                
                // 渲染PDF页面到canvas
                await page.render({
                    canvasContext: context,
                    viewport: viewport
                }).promise;
                
                // 转换为图片
                let imageData;
                let extension;
                if (format === 'jpg') {
                    imageData = canvas.toDataURL('image/jpeg', quality);
                    extension = 'jpg';
                } else {
                    imageData = canvas.toDataURL('image/png');
                    extension = 'png';
                }
                
                const imageName = pdf.numPages > 1 
                    ? `${fileName}_第${pageNum}页.${extension}`
                    : `${fileName}.${extension}`;
                
                convertedImages.push({
                    name: imageName,
                    data: imageData,
                    blob: dataURLtoBlob(imageData)
                });
                
                convertedPages++;
                updateProgress(convertedPages, totalPages);
            }
        } catch (error) {
            console.error(`转换文件 ${file.name} 时出错:`, error);
            alert(`转换文件 ${file.name} 时出错: ${error.message}`);
        }
    }
    
    // 显示结果
    showResults();
    convertBtn.disabled = false;
}

// 更新进度
function updateProgress(current, total) {
    const percentage = Math.round((current / total) * 100);
    progressFill.style.width = `${percentage}%`;
    progressText.textContent = `已转换 ${current} / ${total} 页 (${percentage}%)`;
}

// 显示结果
function showResults() {
    progressSection.style.display = 'none';
    resultSection.style.display = 'block';
    
    resultList.innerHTML = convertedImages.map((img, index) => `
        <div class="result-item">
            <div class="result-info">
                <span class="result-name">${img.name}</span>
                <span class="result-size">${formatFileSize(img.blob.size)}</span>
            </div>
            <div class="result-actions">
                <button class="btn btn-small" onclick="downloadImage(${index})">下载</button>
                <a href="${img.data}" download="${img.name}" class="btn btn-small" style="display: none;" id="downloadLink-${index}"></a>
            </div>
        </div>
    `).join('');
}

// 下载单个图片
function downloadImage(index) {
    const img = convertedImages[index];
    const link = document.getElementById(`downloadLink-${index}`);
    if (link) {
        link.click();
    } else {
        // 备用方法
        const a = document.createElement('a');
        a.href = img.data;
        a.download = img.name;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    }
}

// 下载全部
function downloadAll() {
    convertedImages.forEach((img, index) => {
        setTimeout(() => {
            downloadImage(index);
        }, index * 200); // 延迟下载，避免浏览器阻止多个下载
    });
}

// 重置
function reset() {
    selectedFiles = [];
    convertedImages = [];
    fileListSection.style.display = 'none';
    progressSection.style.display = 'none';
    resultSection.style.display = 'none';
    updateFileList();
}

// 工具函数：格式化文件大小
function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

// 工具函数：将DataURL转换为Blob
function dataURLtoBlob(dataurl) {
    const arr = dataurl.split(',');
    const mime = arr[0].match(/:(.*?);/)[1];
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) {
        u8arr[n] = bstr.charCodeAt(n);
    }
    return new Blob([u8arr], { type: mime });
}

