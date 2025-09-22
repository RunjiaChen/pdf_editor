/**
 * PDF Editor Application
 * Features: Load PDF, freehand drawing, text annotations, export flattened PDF
 * Dependencies: PDF.js, Fabric.js, pdf-lib
 */

class PDFEditor {
    constructor() {
        // Core properties
        this.pdfDoc = null;
        this.pages = [];
        this.currentPageIndex = 0;
        this.scale = 1.0;
        this.currentTool = 'select';
        
        // Canvas and annotation tracking
        this.canvases = new Map(); // Map of pageIndex -> fabric.Canvas
        this.originalPdfBytes = null;
        
        // UI elements
        this.pdfContainer = document.getElementById('pdfContainer');
        this.statusText = document.getElementById('statusText');
        this.pageInfo = document.getElementById('pageInfo');
        
        this.initializeEventListeners();
        this.setupPDFjs();
    }

    /**
     * Initialize PDF.js worker
     */
    setupPDFjs() {
        // Set up PDF.js worker
        pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    }

    /**
     * Set up all event listeners for the UI
     */
    initializeEventListeners() {
        // File input
        document.getElementById('loadPdfBtn').addEventListener('click', () => {
            document.getElementById('pdfInput').click();
        });
        
        document.getElementById('pdfInput').addEventListener('change', (e) => {
            if (e.target.files.length > 0) {
                this.loadPDF(e.target.files[0]);
            }
        });

        // Tool selection
        document.querySelectorAll('.tool-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.setTool(e.target.dataset.tool);
            });
        });

        // Drawing controls
        document.getElementById('colorPicker').addEventListener('change', (e) => {
            this.updateBrushSettings();
        });

        document.getElementById('strokeWidth').addEventListener('input', (e) => {
            document.getElementById('strokeWidthValue').textContent = e.target.value;
            this.updateBrushSettings();
        });

        // Page navigation
        document.getElementById('prevPageBtn').addEventListener('click', () => {
            this.goToPage(this.currentPageIndex - 1);
        });

        document.getElementById('nextPageBtn').addEventListener('click', () => {
            this.goToPage(this.currentPageIndex + 1);
        });

        // Actions
        document.getElementById('clearPageBtn').addEventListener('click', () => {
            this.clearCurrentPage();
        });

        document.getElementById('exportBtn').addEventListener('click', () => {
            this.exportPDF();
        });

        // Drag and drop
        this.setupDragAndDrop();
    }

    /**
     * Set up drag and drop functionality
     */
    setupDragAndDrop() {
        const dropZone = document.getElementById('dropZone');
        
        ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
            dropZone.addEventListener(eventName, this.preventDefaults, false);
        });

        ['dragenter', 'dragover'].forEach(eventName => {
            dropZone.addEventListener(eventName, () => {
                dropZone.classList.add('drag-over');
            }, false);
        });

        ['dragleave', 'drop'].forEach(eventName => {
            dropZone.addEventListener(eventName, () => {
                dropZone.classList.remove('drag-over');
            }, false);
        });

        dropZone.addEventListener('drop', (e) => {
            const files = e.dataTransfer.files;
            if (files.length > 0 && files[0].type === 'application/pdf') {
                this.loadPDF(files[0]);
            }
        }, false);
    }

    preventDefaults(e) {
        e.preventDefault();
        e.stopPropagation();
    }

    /**
     * Load and render a PDF file
     */
    async loadPDF(file) {
        try {
            this.setStatus('Loading PDF...');
            this.showLoading();

            // Read file as array buffer
            const arrayBuffer = await file.arrayBuffer();
            // Store a copy to prevent ArrayBuffer detachment
            this.originalPdfBytes = arrayBuffer.slice(0);

            // Use a separate copy for PDF.js to avoid conflicts
            const pdfJsBuffer = arrayBuffer.slice(0);
            const loadingTask = pdfjsLib.getDocument(pdfJsBuffer);
            this.pdfDoc = await loadingTask.promise;

            this.setStatus(`PDF loaded: ${this.pdfDoc.numPages} pages`);
            
            // Render all pages
            await this.renderAllPages();
            
            // Initialize navigation
            this.currentPageIndex = 0;
            this.updateNavigation();
            
            // Set initial tool to draw mode for better UX
            this.setTool('draw');
            
        } catch (error) {
            console.error('Error loading PDF:', error);
            this.setStatus('Error loading PDF: ' + error.message);
        }
    }

    /**
     * Render all PDF pages with annotation canvases
     */
    async renderAllPages() {
        this.pdfContainer.innerHTML = '';
        this.canvases.clear();
        this.pages = [];

        for (let pageNum = 1; pageNum <= this.pdfDoc.numPages; pageNum++) {
            const page = await this.pdfDoc.getPage(pageNum);
            const pageContainer = await this.renderPage(page, pageNum - 1);
            this.pdfContainer.appendChild(pageContainer);
        }
    }

    /**
     * Render a single PDF page with annotation canvas
     */
    async renderPage(page, pageIndex) {
        // Create page container
        const pageContainer = document.createElement('div');
        pageContainer.className = 'pdf-page';
        pageContainer.style.display = pageIndex === 0 ? 'block' : 'none';

        // Get page viewport
        const viewport = page.getViewport({ scale: 1.5 }); // Use 1.5 scale like simple-editor
        this.scale = 1.5; // Store the display scale
        
        // Create PDF canvas
        const pdfCanvas = document.createElement('canvas');
        pdfCanvas.className = 'pdf-canvas';
        pdfCanvas.width = viewport.width;
        pdfCanvas.height = viewport.height;
        
        // Render PDF page first
        const renderContext = {
            canvasContext: pdfCanvas.getContext('2d'),
            viewport: viewport
        };
        await page.render(renderContext).promise;

        // Create a unique ID for the annotation canvas
        const canvasId = `annotation-canvas-${pageIndex}`;
        const annotationCanvas = document.createElement('canvas');
        annotationCanvas.id = canvasId;
        annotationCanvas.className = 'annotation-canvas';
        annotationCanvas.width = viewport.width;
        annotationCanvas.height = viewport.height;

        // Initialize Fabric.js canvas for annotations
        const fabricCanvas = new fabric.Canvas(canvasId, {
            width: viewport.width,
            height: viewport.height,
            backgroundColor: null
        });

        // Force the fabric canvas wrapper to position correctly
        const fabricWrapper = fabricCanvas.wrapperEl;
        fabricWrapper.style.position = 'absolute';
        fabricWrapper.style.top = '0px';
        fabricWrapper.style.left = '0px';
        fabricWrapper.style.zIndex = '10';

        // Add debug event listeners
        fabricCanvas.on('mouse:down', (e) => {
            console.log('Mouse down on canvas:', e.pointer, 'Tool:', this.currentTool);
        });

        fabricCanvas.on('path:created', (e) => {
            console.log('Path created:', e.path);
        });

        // Set up initial canvas mode and brush settings
        this.updateCanvasMode(fabricCanvas);
        this.updateBrushSettings(fabricCanvas);

        // Store canvas reference
        this.canvases.set(pageIndex, fabricCanvas);
        
        // Store page info
        this.pages.push({
            pageIndex,
            viewport,
            pdfCanvas,
            fabricCanvas,
            container: pageContainer
        });

        // Assemble page - add PDF canvas first, then let Fabric.js handle the overlay
        pageContainer.appendChild(pdfCanvas);
        pageContainer.appendChild(annotationCanvas);
        
        // After adding to DOM, move the fabric wrapper to correct position
        setTimeout(() => {
            const wrapper = fabricCanvas.wrapperEl;
            if (wrapper && wrapper.parentNode !== pageContainer) {
                pageContainer.appendChild(wrapper);
            }
        }, 100);

        // Log for debugging
        console.log(`Page ${pageIndex} rendered:`, {
            viewport: { width: viewport.width, height: viewport.height },
            canvasCount: this.canvases.size,
            fabricCanvasId: canvasId
        });

        return pageContainer;
    }

    /**
     * Show loading indicator
     */
    showLoading() {
        this.pdfContainer.innerHTML = '<div class="loading">Loading PDF</div>';
    }

    /**
     * Set current tool (draw, text, select)
     */
    setTool(tool) {
        console.log('Setting tool to:', tool);
        this.currentTool = tool;
        
        // Update UI
        document.querySelectorAll('.tool-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        document.querySelector(`[data-tool="${tool}"]`).classList.add('active');

        // Update all canvases
        this.canvases.forEach((canvas, pageIndex) => {
            console.log('Updating canvas mode for page:', pageIndex);
            this.updateCanvasMode(canvas);
        });

        this.setStatus(`Tool: ${tool}`);
    }

    /**
     * Update canvas interaction mode based on current tool
     */
    updateCanvasMode(canvas) {
        console.log('Updating canvas mode to:', this.currentTool);
        
        switch (this.currentTool) {
            case 'draw':
                canvas.isDrawingMode = true;
                canvas.selection = false;
                this.updateBrushSettings(canvas);
                console.log('Canvas set to drawing mode, isDrawingMode:', canvas.isDrawingMode);
                break;
            
            case 'text':
                canvas.isDrawingMode = false;
                canvas.selection = true;
                this.setupTextMode(canvas);
                console.log('Canvas set to text mode');
                break;
            
            case 'select':
            default:
                canvas.isDrawingMode = false;
                canvas.selection = true;
                console.log('Canvas set to selection mode');
                break;
        }
    }

    /**
     * Update brush settings for drawing
     */
    updateBrushSettings(canvas = null) {
        const color = document.getElementById('colorPicker').value;
        const width = parseInt(document.getElementById('strokeWidth').value);

        const canvasesToUpdate = canvas ? [canvas] : Array.from(this.canvases.values());
        
        canvasesToUpdate.forEach(c => {
            // Initialize brush if it doesn't exist
            if (!c.freeDrawingBrush) {
                c.freeDrawingBrush = new fabric.PencilBrush(c);
            }
            
            c.freeDrawingBrush.color = color;
            c.freeDrawingBrush.width = width;
        });
    }

    /**
     * Set up text mode for canvas
     */
    setupTextMode(canvas) {
        // Remove any existing text mode listeners to avoid duplicates
        if (this.textModeHandler) {
            canvas.off('mouse:down', this.textModeHandler);
        }
        
        // Create a new handler for this canvas
        this.textModeHandler = (e) => {
            if (this.currentTool === 'text' && !e.target) {
                const pointer = canvas.getPointer(e.e);
                this.addTextBox(canvas, pointer.x, pointer.y);
            }
        };
        
        canvas.on('mouse:down', this.textModeHandler);
    }

    /**
     * Add a text box to the canvas
     */
    addTextBox(canvas, x, y) {
        const color = document.getElementById('colorPicker').value;
        
        const textBox = new fabric.IText('Type here...', {
            left: x,
            top: y,
            fontFamily: 'Arial',
            fontSize: 20,
            fill: color,
            selectable: true,
            editable: true
        });

        canvas.add(textBox);
        canvas.setActiveObject(textBox);
        textBox.enterEditing();
        canvas.renderAll();
    }

    /**
     * Navigate to specific page
     */
    goToPage(pageIndex) {
        if (pageIndex < 0 || pageIndex >= this.pages.length) return;

        // Hide current page
        if (this.pages[this.currentPageIndex]) {
            this.pages[this.currentPageIndex].container.style.display = 'none';
        }

        // Show target page
        this.currentPageIndex = pageIndex;
        this.pages[this.currentPageIndex].container.style.display = 'block';
        
        this.updateNavigation();
    }

    /**
     * Update navigation buttons and page info
     */
    updateNavigation() {
        const prevBtn = document.getElementById('prevPageBtn');
        const nextBtn = document.getElementById('nextPageBtn');
        
        prevBtn.disabled = this.currentPageIndex === 0;
        nextBtn.disabled = this.currentPageIndex === this.pages.length - 1;
        
        this.pageInfo.textContent = `Page ${this.currentPageIndex + 1} of ${this.pages.length}`;
    }

    /**
     * Clear annotations on current page
     */
    clearCurrentPage() {
        const canvas = this.canvases.get(this.currentPageIndex);
        if (canvas) {
            canvas.clear();
            this.setStatus('Page cleared');
        }
    }

    async exportPDF() {
        try {
            this.setStatus('Exporting PDF...');
            
            console.log('Starting export, original bytes type:', typeof this.originalPdfBytes);
            console.log('ArrayBuffer is detached?', this.originalPdfBytes.byteLength === 0);
            
            // Create a fresh copy of the ArrayBuffer for pdf-lib
            const freshBuffer = this.originalPdfBytes.slice(0);
            
            // Load original PDF with pdf-lib
            const pdfDoc = await PDFLib.PDFDocument.load(freshBuffer);
            const pages = pdfDoc.getPages();

            // Process each page
            for (let i = 0; i < pages.length; i++) {
                const canvas = this.canvases.get(i);
                if (!canvas || canvas.getObjects().length === 0) continue;

                console.log(`Processing page ${i} with ${canvas.getObjects().length} annotations`);

                // Use Fabric.js canvas export directly with proper scaling
                const pageInfo = this.pages[i];
                const page = pages[i];
                const { width: pdfWidth, height: pdfHeight } = page.getSize();
                
                // Get original PDF page dimensions (at scale 1.0)
                const pdfPage = await this.pdfDoc.getPage(i + 1);
                const originalViewport = pdfPage.getViewport({ scale: 1.0 });
                
                console.log(`Page ${i} dimensions:`, { 
                    pdfWidth, pdfHeight, 
                    viewportWidth: pageInfo.viewport.width, 
                    viewportHeight: pageInfo.viewport.height,
                    originalWidth: originalViewport.width,
                    originalHeight: originalViewport.height,
                    displayScale: this.scale
                });
                
                // Export fabric canvas with scale adjustment
                const fabricDataUrl = canvas.toDataURL({
                    format: 'png',
                    multiplier: 1.0 / this.scale, // Scale down to original PDF size
                    left: 0,
                    top: 0,
                    width: canvas.width,
                    height: canvas.height
                });
                
                // Embed annotation image in PDF
                const annotationImage = await pdfDoc.embedPng(fabricDataUrl);
                
                // Draw annotation image on PDF page at correct position and size
                page.drawImage(annotationImage, {
                    x: 0,
                    y: pdfHeight - originalViewport.height, // Flip Y coordinate for PDF coordinate system
                    width: originalViewport.width,
                    height: originalViewport.height
                });
            }

            // Save and download
            const pdfBytes = await pdfDoc.save();
            this.downloadPDF(pdfBytes, 'edited-document.pdf');
            
            this.setStatus('PDF exported successfully');
            
        } catch (error) {
            console.error('Error exporting PDF:', error);
            this.setStatus('Error exporting PDF: ' + error.message);
        }
    }

    /**
     * Download PDF file
     */
    downloadPDF(pdfBytes, filename) {
        const blob = new Blob([pdfBytes], { type: 'application/pdf' });
        const url = URL.createObjectURL(blob);
        
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        URL.revokeObjectURL(url);
    }

    /**
     * Update status text
     */
    setStatus(message) {
        this.statusText.textContent = message;
    }
}

// Initialize the application when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    const pdfEditor = new PDFEditor();
    
    // Make it globally accessible for debugging
    window.pdfEditor = pdfEditor;
});

// Helper function to ensure all libraries are loaded
function checkLibraries() {
    const libs = {
        'PDF.js': typeof pdfjsLib !== 'undefined',
        'Fabric.js': typeof fabric !== 'undefined',
        'pdf-lib': typeof PDFLib !== 'undefined'
    };
    
    console.log('Library status:', libs);
    
    const missing = Object.entries(libs)
        .filter(([name, loaded]) => !loaded)
        .map(([name]) => name);
    
    if (missing.length > 0) {
        console.error('Missing libraries:', missing);
        alert('Some required libraries failed to load: ' + missing.join(', '));
    }
}

// Check libraries after a short delay
setTimeout(checkLibraries, 1000);
