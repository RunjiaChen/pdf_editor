/**
 * Simple PDF Editor - TypeScript Version
 * Simplified single-page PDF editor with drawing and text annotation capabilities
 */

import type { Tool } from './types/interfaces.js';
import { getRequiredElement, isValidPDFFile, downloadBlob } from './utils/dom-utils.js';
import { setupPDFjs } from './utils/library-utils.js';

export class SimplePDFEditor {
  private currentTool: Tool = 'draw';
  private canvas: fabric.Canvas | null = null;
  private pdfDoc: pdfjsLib.PDFDocument | null = null;
  private originalBytes: ArrayBuffer | null = null;
  private displayScale: number = 1.5; // Store the scale factor we use for display
  private pdfPageRef: pdfjsLib.PDFPage | null = null; // Store reference to the PDF page

  constructor() {
    this.initEvents();
    setupPDFjs();
  }

  private initEvents(): void {
    const loadPdfBtn = getRequiredElement('loadPdf') as HTMLButtonElement;
    const pdfInput = getRequiredElement('pdfInput') as HTMLInputElement;
    const drawTool = getRequiredElement('drawTool') as HTMLButtonElement;
    const textTool = getRequiredElement('textTool') as HTMLButtonElement;
    const selectTool = getRequiredElement('selectTool') as HTMLButtonElement;
    const colorPicker = getRequiredElement('colorPicker') as HTMLInputElement;
    const strokeWidth = getRequiredElement('strokeWidth') as HTMLInputElement;
    const clearBtn = getRequiredElement('clear') as HTMLButtonElement;
    const exportBtn = getRequiredElement('export') as HTMLButtonElement;

    loadPdfBtn.onclick = () => pdfInput.click();
    pdfInput.onchange = (e: Event) => {
      const target = e.target as HTMLInputElement;
      if (target.files?.length) {
        this.loadPDF(target.files[0]);
      }
    };
    
    drawTool.onclick = () => this.setTool('draw');
    textTool.onclick = () => this.setTool('text');
    selectTool.onclick = () => this.setTool('select');
    colorPicker.onchange = () => this.updateBrush();
    strokeWidth.oninput = () => this.updateBrush();
    clearBtn.onclick = () => this.clearCanvas();
    exportBtn.onclick = () => this.exportPDF();
  }

  async loadPDF(file: File): Promise<void> {
    if (!file || !isValidPDFFile(file)) return;
    
    this.updateStatus('Loading PDF...');
    
    try {
      const arrayBuffer = await file.arrayBuffer();
      // Store a copy of the buffer to prevent detachment
      this.originalBytes = arrayBuffer.slice(0);
      
      console.log('PDF file size:', this.originalBytes.byteLength);
      
      // Use a separate copy for PDF.js to avoid buffer conflicts
      const pdfJsBuffer = arrayBuffer.slice(0);
      const loadingTask = pdfjsLib.getDocument(pdfJsBuffer);
      this.pdfDoc = await loadingTask.promise;
      
      console.log('PDF loaded successfully, pages:', this.pdfDoc.numPages);
      
      // Render first page only for simplicity
      const page = await this.pdfDoc.getPage(1);
      this.renderPage(page);
      
      this.updateStatus('PDF loaded - You can now draw!');
    } catch (error) {
      console.error('Error loading PDF:', error);
      this.updateStatus(`Error loading PDF: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async renderPage(page: pdfjsLib.PDFPage): Promise<void> {
    const container = getRequiredElement('pdfContainer');
    container.innerHTML = '';

    // Store page reference for export
    this.pdfPageRef = page;
    
    const viewport = page.getViewport({ scale: this.displayScale });
    
    // Create page wrapper
    const pageDiv = document.createElement('div');
    pageDiv.className = 'pdf-page';
    
    // Create PDF canvas
    const pdfCanvas = document.createElement('canvas');
    pdfCanvas.className = 'pdf-canvas';
    pdfCanvas.width = viewport.width;
    pdfCanvas.height = viewport.height;
    
    // Render PDF
    await page.render({
      canvasContext: pdfCanvas.getContext('2d')!,
      viewport: viewport
    }).promise;

    // Create Fabric canvas
    const fabricCanvas = document.createElement('canvas');
    fabricCanvas.id = 'drawingCanvas';
    fabricCanvas.width = viewport.width;
    fabricCanvas.height = viewport.height;
    fabricCanvas.style.position = 'absolute';
    fabricCanvas.style.top = '0';
    fabricCanvas.style.left = '0';
    fabricCanvas.style.pointerEvents = 'auto';

    // Add to page
    pageDiv.appendChild(pdfCanvas);
    pageDiv.appendChild(fabricCanvas);
    container.appendChild(pageDiv);

    // Initialize Fabric
    this.canvas = new fabric.Canvas('drawingCanvas', {
      width: viewport.width,
      height: viewport.height
    });

    this.setTool('draw');
    this.updateBrush();

    // Debug events
    this.canvas.on('mouse:down', (e: fabric.IEvent) => {
      console.log('Mouse down:', e.pointer);
    });

    this.canvas.on('path:created', () => {
      console.log('Drawing created!');
      this.updateStatus('Drawing created!');
    });
  }

  private setTool(tool: Tool): void {
    this.currentTool = tool;
    
    // Update UI
    document.querySelectorAll('.btn').forEach(b => b.classList.remove('active'));
    const toolBtn = getRequiredElement(tool + 'Tool');
    toolBtn.classList.add('active');

    if (!this.canvas) return;

    switch (tool) {
      case 'draw':
        this.canvas.isDrawingMode = true;
        this.canvas.selection = false;
        break;
      case 'text':
        this.canvas.isDrawingMode = false;
        this.canvas.selection = true;
        this.canvas.off('mouse:down', this.textHandler);
        this.canvas.on('mouse:down', this.textHandler);
        break;
      case 'select':
        this.canvas.isDrawingMode = false;
        this.canvas.selection = true;
        break;
    }

    this.updateStatus(`Tool: ${tool}`);
  }

  private textHandler = (e: fabric.IEvent): void => {
    if (!e.target && e.pointer) {
      const colorPicker = getRequiredElement('colorPicker') as HTMLInputElement;
      const text = new fabric.IText('Type here...', {
        left: e.pointer.x,
        top: e.pointer.y,
        fill: colorPicker.value
      });
      this.canvas!.add(text);
      text.enterEditing();
    }
  };

  private updateBrush(): void {
    if (!this.canvas) return;
    
    const colorPicker = getRequiredElement('colorPicker') as HTMLInputElement;
    const strokeWidth = getRequiredElement('strokeWidth') as HTMLInputElement;
    
    const color = colorPicker.value;
    const width = parseInt(strokeWidth.value);
    
    this.canvas.freeDrawingBrush.color = color;
    this.canvas.freeDrawingBrush.width = width;
  }

  private clearCanvas(): void {
    if (this.canvas) {
      this.canvas.clear();
      this.updateStatus('Canvas cleared');
    }
  }

  async exportPDF(): Promise<void> {
    if (!this.canvas || !this.originalBytes) {
      this.updateStatus('No PDF or annotations to export');
      return;
    }

    try {
      this.updateStatus('Exporting...');
      
      console.log('Starting export, original bytes length:', this.originalBytes.byteLength);
      console.log('ArrayBuffer is detached?', this.originalBytes.byteLength === 0);

      // Create a fresh copy of the ArrayBuffer for pdf-lib
      const freshBuffer = this.originalBytes.slice(0);
      console.log('Fresh buffer length:', freshBuffer.byteLength);

      // Load the original PDF with pdf-lib
      const pdfDoc = await PDFLib.PDFDocument.load(freshBuffer);
      console.log('PDF loaded into pdf-lib successfully');
      
      const pages = pdfDoc.getPages();
      const page = pages[0];
      console.log('Got first page, size:', page.getSize());

      // Only export if there are annotations
      if (this.canvas.getObjects().length === 0) {
        this.updateStatus('No annotations to export');
        return;
      }

      // Get the original PDF page dimensions (at scale 1.0)
      if (!this.pdfPageRef) {
        this.updateStatus('No page reference available');
        return;
      }
      
      const originalViewport = this.pdfPageRef.getViewport({ scale: 1.0 });
      
      console.log('Display scale:', this.displayScale);
      console.log('Canvas dimensions:', { width: this.canvas.width, height: this.canvas.height });
      console.log('Original viewport:', { width: originalViewport.width, height: originalViewport.height });
      
      // Export Fabric.js canvas directly as data URL at correct scale
      const fabricDataUrl = this.canvas.toDataURL({
        format: 'png',
        multiplier: 1.0, // Keep full size for proper annotation thickness
        left: 0,
        top: 0,
        width: this.canvas.width,
        height: this.canvas.height
      });
      
      console.log('Fabric canvas exported with scale multiplier:', 1.0);
      
      // Embed in PDF
      const pngImage = await pdfDoc.embedPng(fabricDataUrl);
      
      console.log('Image embedded, drawing on page...');
      
      // Draw the annotation image on the PDF page at original viewport size
      // Note: PDF coordinates start at bottom-left, so we need to flip Y
      const { width: pdfWidth, height: pdfHeight } = page.getSize();
      page.drawImage(pngImage, {
        x: -20, // Move left by 20 points
        y: pdfHeight - originalViewport.height + 30, // Flip Y coordinate and move up by 30 points
        width: this.canvas.width / this.displayScale, // Scale width to match PDF size
        height: this.canvas.height / this.displayScale // Scale height to match PDF size
      });

      // Save the PDF
      console.log('Saving PDF...');
      const pdfBytes = await pdfDoc.save();
      console.log('PDF saved, size:', pdfBytes.length);

      // Download
      const blob = new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' });
      downloadBlob(blob, `annotated-${Date.now()}.pdf`);

      this.updateStatus('PDF exported successfully!');
      
    } catch (error) {
      console.error('Export error:', error);
      this.updateStatus(`Export failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private updateStatus(message: string): void {
    const statusElement = getRequiredElement('status');
    statusElement.textContent = message;
  }
}
