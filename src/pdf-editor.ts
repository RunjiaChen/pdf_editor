/**
 * PDF Editor Application - TypeScript Version
 * Features: Load PDF, freehand drawing, text annotations, export flattened PDF
 * Dependencies: PDF.js, Fabric.js, pdf-lib
 */

import type { PageInfo, Tool, BrushSettings, ExportProgress } from './types/interfaces.js';
import { getRequiredElement, getAllElementsByClass, createCanvas, createDiv, isValidPDFFile, preventDefaults, downloadBlob } from './utils/dom-utils.js';
import { checkLibraries, setupPDFjs } from './utils/library-utils.js';

export class PDFEditor {
  // Core properties
  private pdfDoc: pdfjsLib.PDFDocument | null = null;
  private pages: PageInfo[] = [];
  private currentPageIndex: number = 0;
  private scale: number = 1.5;
  private currentTool: Tool = 'select';
  
  // Canvas and annotation tracking
  private canvases: Map<number, fabric.Canvas> = new Map();
  private originalPdfBytes: ArrayBuffer | null = null;
  
  // UI elements
  private pdfContainer: HTMLElement;
  private statusText: HTMLElement;
  private pageInfo: HTMLElement;
  
  // Event handlers (stored for cleanup)
  private textModeHandler: ((e: fabric.IEvent) => void) | null = null;

  constructor() {
    // Initialize required DOM elements
    this.pdfContainer = getRequiredElement('pdfContainer');
    this.statusText = getRequiredElement('statusText');
    this.pageInfo = getRequiredElement('pageInfo');
    
    this.initializeEventListeners();
    this.setupPDFjs();
  }

  /**
   * Initialize PDF.js worker
   */
  private setupPDFjs(): void {
    setupPDFjs();
  }

  /**
   * Set up all event listeners for the UI
   */
  private initializeEventListeners(): void {
    // File input
    const loadBtn = getRequiredElement('loadPdfBtn') as HTMLButtonElement;
    const pdfInput = getRequiredElement('pdfInput') as HTMLInputElement;
    
    loadBtn.addEventListener('click', () => pdfInput.click());
    
    pdfInput.addEventListener('change', (e: Event) => {
      const target = e.target as HTMLInputElement;
      if (target.files?.length) {
        this.loadPDF(target.files[0]);
      }
    });

    // Tool selection
    getAllElementsByClass('tool-btn').forEach((btn: HTMLElement) => {
      btn.addEventListener('click', (e: Event) => {
        const target = e.target as HTMLButtonElement;
        const tool = target.dataset.tool as Tool;
        if (tool) {
          this.setTool(tool);
        }
      });
    });

    // Drawing controls
    const colorPicker = getRequiredElement('colorPicker') as HTMLInputElement;
    const strokeWidth = getRequiredElement('strokeWidth') as HTMLInputElement;
    const strokeWidthValue = getRequiredElement('strokeWidthValue');

    colorPicker.addEventListener('change', () => {
      this.updateBrushSettings();
    });

    strokeWidth.addEventListener('input', (e: Event) => {
      const target = e.target as HTMLInputElement;
      strokeWidthValue.textContent = target.value;
      this.updateBrushSettings();
    });

    // Page navigation
    const prevBtn = getRequiredElement('prevPageBtn') as HTMLButtonElement;
    const nextBtn = getRequiredElement('nextPageBtn') as HTMLButtonElement;
    
    prevBtn.addEventListener('click', () => {
      this.goToPage(this.currentPageIndex - 1);
    });

    nextBtn.addEventListener('click', () => {
      this.goToPage(this.currentPageIndex + 1);
    });

    // Actions
    const clearBtn = getRequiredElement('clearPageBtn') as HTMLButtonElement;
    const exportBtn = getRequiredElement('exportBtn') as HTMLButtonElement;
    
    clearBtn.addEventListener('click', () => {
      this.clearCurrentPage();
    });

    exportBtn.addEventListener('click', () => {
      this.exportPDF();
    });

    // Drag and drop
    this.setupDragAndDrop();
  }

  /**
   * Set up drag and drop functionality
   */
  private setupDragAndDrop(): void {
    const dropZone = getRequiredElement('dropZone');
    
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
      dropZone.addEventListener(eventName, preventDefaults, false);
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

    dropZone.addEventListener('drop', (e: DragEvent) => {
      const files = e.dataTransfer?.files;
      if (files?.length && isValidPDFFile(files[0])) {
        this.loadPDF(files[0]);
      }
    }, false);
  }

  /**
   * Load and render a PDF file
   */
  async loadPDF(file: File): Promise<void> {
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
      this.setStatus(`Error loading PDF: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Render all PDF pages with annotation canvases
   */
  private async renderAllPages(): Promise<void> {
    this.pdfContainer.innerHTML = '';
    this.canvases.clear();
    this.pages = [];

    if (!this.pdfDoc) return;

    for (let pageNum = 1; pageNum <= this.pdfDoc.numPages; pageNum++) {
      const page = await this.pdfDoc.getPage(pageNum);
      const pageContainer = await this.renderPage(page, pageNum - 1);
      this.pdfContainer.appendChild(pageContainer);
    }
  }

  /**
   * Render a single PDF page with annotation canvas
   */
  private async renderPage(page: pdfjsLib.PDFPage, pageIndex: number): Promise<HTMLDivElement> {
    // Create page container
    const pageContainer = createDiv('pdf-page');
    pageContainer.style.display = pageIndex === 0 ? 'block' : 'none';

    // Get page viewport
    const viewport = page.getViewport({ scale: this.scale });
    
    // Create PDF canvas
    const pdfCanvas = createCanvas('', viewport.width, viewport.height);
    pdfCanvas.className = 'pdf-canvas';
    
    // Render PDF page first
    const renderContext: pdfjsLib.RenderContext = {
      canvasContext: pdfCanvas.getContext('2d')!,
      viewport: viewport
    };
    await page.render(renderContext).promise;

    // Create annotation canvas
    const canvasId = `annotation-canvas-${pageIndex}`;
    const annotationCanvas = createCanvas(canvasId, viewport.width, viewport.height);
    annotationCanvas.className = 'annotation-canvas';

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
    fabricCanvas.on('mouse:down', (e: fabric.IEvent) => {
      console.log('Mouse down on canvas:', e.pointer, 'Tool:', this.currentTool);
    });

    fabricCanvas.on('path:created', (e: any) => {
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
  private showLoading(): void {
    this.pdfContainer.innerHTML = '<div class="loading">Loading PDF</div>';
  }

  /**
   * Set current tool (draw, text, select)
   */
  private setTool(tool: Tool): void {
    console.log('Setting tool to:', tool);
    this.currentTool = tool;
    
    // Update UI
    getAllElementsByClass('tool-btn').forEach((btn: HTMLElement) => {
      btn.classList.remove('active');
    });
    
    const activeBtn = document.querySelector(`[data-tool="${tool}"]`) as HTMLElement;
    if (activeBtn) {
      activeBtn.classList.add('active');
    }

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
  private updateCanvasMode(canvas: fabric.Canvas): void {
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
  private updateBrushSettings(canvas?: fabric.Canvas): void {
    const colorPicker = getRequiredElement('colorPicker') as HTMLInputElement;
    const strokeWidth = getRequiredElement('strokeWidth') as HTMLInputElement;
    
    const color = colorPicker.value;
    const width = parseInt(strokeWidth.value);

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
  private setupTextMode(canvas: fabric.Canvas): void {
    // Remove any existing text mode listeners to avoid duplicates
    if (this.textModeHandler) {
      canvas.off('mouse:down', this.textModeHandler);
    }
    
    // Create a new handler for this canvas
    this.textModeHandler = (e: fabric.IEvent) => {
      if (this.currentTool === 'text' && !e.target && e.pointer) {
        this.addTextBox(canvas, e.pointer.x, e.pointer.y);
      }
    };
    
    canvas.on('mouse:down', this.textModeHandler);
  }

  /**
   * Add a text box to the canvas
   */
  private addTextBox(canvas: fabric.Canvas, x: number, y: number): void {
    const colorPicker = getRequiredElement('colorPicker') as HTMLInputElement;
    const color = colorPicker.value;
    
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
  private goToPage(pageIndex: number): void {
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
  private updateNavigation(): void {
    const prevBtn = getRequiredElement('prevPageBtn') as HTMLButtonElement;
    const nextBtn = getRequiredElement('nextPageBtn') as HTMLButtonElement;
    
    prevBtn.disabled = this.currentPageIndex === 0;
    nextBtn.disabled = this.currentPageIndex === this.pages.length - 1;
    
    this.pageInfo.textContent = `Page ${this.currentPageIndex + 1} of ${this.pages.length}`;
  }

  /**
   * Clear annotations on current page
   */
  private clearCurrentPage(): void {
    const canvas = this.canvases.get(this.currentPageIndex);
    if (canvas) {
      canvas.clear();
      this.setStatus('Page cleared');
    }
  }

  /**
   * Export PDF with annotations
   */
  async exportPDF(): Promise<void> {
    try {
      this.setStatus('Exporting PDF...');
      
      if (!this.originalPdfBytes) {
        this.setStatus('No PDF loaded');
        return;
      }
      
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

        // Get page information
        const pageInfo = this.pages[i];
        const page = pages[i];
        const { width: pdfWidth, height: pdfHeight } = page.getSize();
        
        // Get original PDF page dimensions (at scale 1.0)
        if (!this.pdfDoc) continue;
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
      this.setStatus(`Error exporting PDF: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Download PDF file
   */
  private downloadPDF(pdfBytes: Uint8Array, filename: string): void {
    const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' });
    downloadBlob(blob, filename);
  }

  /**
   * Update status text
   */
  private setStatus(message: string): void {
    this.statusText.textContent = message;
  }
}
