// src/PDFEditor.ts
import * as fabric from "fabric";
import { PDFDocument } from "pdf-lib";
import * as pdfjsLib from "pdfjs-dist";

// Types for page info
interface PageInfo {
    pageIndex: number;
    viewport: pdfjsLib.PageViewport;
    pdfCanvas: HTMLCanvasElement;
    fabricCanvas: fabric.Canvas;
    container: HTMLDivElement;
}

type Tool = "select" | "draw" | "text";

export class PDFEditor {
    private pdfDoc: pdfjsLib.PDFDocumentProxy | null = null;
    private pages: PageInfo[] = [];
    private currentPageIndex = 0;
    private scale = 1.0;
    private currentTool: Tool = "select";

    private canvases: Map<number, fabric.Canvas> = new Map();
    private originalPdfBytes: ArrayBuffer | null = null;

    // UI elements
    private pdfContainer: HTMLElement;
    private statusText: HTMLElement;
    private pageInfo: HTMLElement;

    //private textModeHandler?: (e: fabric.TEvent<MouseEvent>) => void;
    private textModeHandler?: (eventInfo: fabric.TPointerEventInfo<fabric.TPointerEvent>) => void;

    constructor() {
        // Grab UI elements
        this.pdfContainer = document.getElementById("pdfContainer")!;
        this.statusText = document.getElementById("statusText")!;
        this.pageInfo = document.getElementById("pageInfo")!;

        this.initializeEventListeners();
    }

    /**
     * Set up all event listeners for the UI
     */
    private initializeEventListeners(): void {
        // File input
        document.getElementById("loadPdfBtn")?.addEventListener("click", () => {
            document.getElementById("pdfInput")?.click();
        });

        document.getElementById("pdfInput")?.addEventListener("change", (e) => {
            const input = e.target as HTMLInputElement;
            if (input.files && input.files.length > 0) {
                this.loadPDF(input.files[0]);
            }
        });

        // Tool selection
        document.querySelectorAll<HTMLButtonElement>(".tool-btn").forEach((btn) => {
            btn.addEventListener("click", () => {
                this.setTool(btn.dataset.tool as Tool);
            });
        });

        // Drawing controls
        document.getElementById("colorPicker")?.addEventListener("change", () => {
            this.updateBrushSettings();
        });

        document.getElementById("strokeWidth")?.addEventListener("input", (e) => {
            const input = e.target as HTMLInputElement;
            document.getElementById("strokeWidthValue")!.textContent = input.value;
            this.updateBrushSettings();
        });

        // Page navigation
        document.getElementById("prevPageBtn")?.addEventListener("click", () => {
            this.goToPage(this.currentPageIndex - 1);
        });

        document.getElementById("nextPageBtn")?.addEventListener("click", () => {
            this.goToPage(this.currentPageIndex + 1);
        });

        // Actions
        document.getElementById("clearPageBtn")?.addEventListener("click", () => {
            this.clearCurrentPage();
        });

        document.getElementById("exportBtn")?.addEventListener("click", () => {
            this.exportPDF();
        });

        // Drag and drop
        this.setupDragAndDrop();
    }

    /**
     * Set up drag and drop functionality
     */
    private setupDragAndDrop(): void {
        const dropZone = document.getElementById("dropZone")!;
        const preventDefaults = (e: Event) => {
            e.preventDefault();
            e.stopPropagation();
        };

        ["dragenter", "dragover", "dragleave", "drop"].forEach((eventName) => {
            dropZone.addEventListener(eventName, preventDefaults, false);
        });

        ["dragenter", "dragover"].forEach((eventName) => {
            dropZone.addEventListener(
                eventName,
                () => dropZone.classList.add("drag-over"),
                false
            );
        });

        ["dragleave", "drop"].forEach((eventName) => {
            dropZone.addEventListener(
                eventName,
                () => dropZone.classList.remove("drag-over"),
                false
            );
        });

        dropZone.addEventListener(
            "drop",
            (e: DragEvent) => {
                const files = e.dataTransfer?.files;
                if (files && files.length > 0 && files[0].type === "application/pdf") {
                    this.loadPDF(files[0]);
                }
            },
            false
        );
    }

    /**
     * Load and render a PDF file
     */
    async loadPDF(file: File): Promise<void> {
        try {
            this.setStatus("Loading PDF...");
            this.showLoading();

            const arrayBuffer = await file.arrayBuffer();
            this.originalPdfBytes = arrayBuffer.slice(0);

            const pdfJsBuffer = arrayBuffer.slice(0);
            const loadingTask = pdfjsLib.getDocument({ data: pdfJsBuffer });
            this.pdfDoc = await loadingTask.promise;

            this.setStatus(`PDF loaded: ${this.pdfDoc.numPages} pages`);
            await this.renderAllPages();

            this.currentPageIndex = 0;
            this.updateNavigation();
            this.setTool("draw");
        } catch (error) {
            console.error("Error loading PDF:", error);
            this.setStatus("Error loading PDF");
        }
    }

    private async renderAllPages(): Promise<void> {
        this.pdfContainer.innerHTML = "";
        this.canvases.clear();
        this.pages = [];

        if (!this.pdfDoc) return;

        for (let pageNum = 1; pageNum <= this.pdfDoc.numPages; pageNum++) {
            const page = await this.pdfDoc.getPage(pageNum);
            const pageContainer = await this.renderPage(page, pageNum - 1);
            this.pdfContainer.appendChild(pageContainer);
        }
    }

    private async renderPage(
        page: pdfjsLib.PDFPageProxy,
        pageIndex: number
    ): Promise<HTMLDivElement> {
        const pageContainer = document.createElement("div");
        pageContainer.className = "pdf-page";
        pageContainer.style.display = pageIndex === 0 ? "block" : "none";

        const viewport = page.getViewport({ scale: 1.5 });
        this.scale = 1.5;

        const pdfCanvas = document.createElement("canvas");
        pdfCanvas.width = viewport.width;
        pdfCanvas.height = viewport.height;

        await page.render({
            canvasContext: pdfCanvas.getContext("2d")!,
            canvas: null,
            viewport,
        }).promise;

        const annotationCanvas = document.createElement("canvas");
        annotationCanvas.id = `annotation-canvas-${pageIndex}`;
        annotationCanvas.width = viewport.width;
        annotationCanvas.height = viewport.height;

        const fabricCanvas = new fabric.Canvas(annotationCanvas, {
            width: viewport.width,
            height: viewport.height,
            backgroundColor: undefined,
        });

        this.updateCanvasMode(fabricCanvas);
        this.updateBrushSettings(fabricCanvas);

        this.canvases.set(pageIndex, fabricCanvas);

        this.pages.push({
            pageIndex,
            viewport,
            pdfCanvas,
            fabricCanvas,
            container: pageContainer,
        });

        pageContainer.appendChild(pdfCanvas);
        pageContainer.appendChild(annotationCanvas);

        return pageContainer;
    }

    private setTool(tool: Tool): void {
        this.currentTool = tool;

        document.querySelectorAll(".tool-btn").forEach((btn) => {
            btn.classList.remove("active");
        });
        document.querySelector(`[data-tool="${tool}"]`)?.classList.add("active");

        this.canvases.forEach((canvas) => {
            this.updateCanvasMode(canvas);
        });

        this.setStatus(`Tool: ${tool}`);
    }

    private updateCanvasMode(canvas: fabric.Canvas): void {
        switch (this.currentTool) {
            case "draw":
                canvas.isDrawingMode = true;
                canvas.selection = false;
                this.updateBrushSettings(canvas);
                break;
            case "text":
                canvas.isDrawingMode = false;
                canvas.selection = true;
                this.setupTextMode(canvas);
                break;
            case "select":
            default:
                canvas.isDrawingMode = false;
                canvas.selection = true;
                break;
        }
    }

    private updateBrushSettings(canvas?: fabric.Canvas): void {
        const color = (document.getElementById("colorPicker") as HTMLInputElement)
            .value;
        const width = parseInt(
            (document.getElementById("strokeWidth") as HTMLInputElement).value,
            10
        );

        const canvasesToUpdate = canvas ? [canvas] : Array.from(this.canvases.values());
        canvasesToUpdate.forEach((c) => {
            if (!c.freeDrawingBrush) {
                c.freeDrawingBrush = new fabric.PencilBrush(c);
            }
            c.freeDrawingBrush.color = color;
            c.freeDrawingBrush.width = width;
        });
    }

    private setupTextMode(canvas: fabric.Canvas): void {
        if (this.textModeHandler) {
            canvas.off("mouse:down", this.textModeHandler);
        }

        this.textModeHandler = (eventInfo: fabric.TPointerEventInfo<fabric.TPointerEvent>) => {
            if (this.currentTool === "text" && !eventInfo.e.target) {
                const pointer = canvas.getPointer(eventInfo.e);
                this.addTextBox(canvas, pointer.x, pointer.y);
            }
        };


        canvas.on("mouse:down", this.textModeHandler!);
    }

    private addTextBox(canvas: fabric.Canvas, x: number, y: number): void {
        const color = (document.getElementById("colorPicker") as HTMLInputElement)
            .value;

        const textBox = new fabric.IText("Type here...", {
            left: x,
            top: y,
            fontFamily: "Arial",
            fontSize: 20,
            fill: color,
        });

        canvas.add(textBox);
        canvas.setActiveObject(textBox);
        textBox.enterEditing();
        canvas.renderAll();
    }

    private goToPage(pageIndex: number): void {
        if (pageIndex < 0 || pageIndex >= this.pages.length) return;

        this.pages[this.currentPageIndex]?.container.style.setProperty("display", "none");
        this.currentPageIndex = pageIndex;
        this.pages[this.currentPageIndex].container.style.setProperty("display", "block");
        this.updateNavigation();
    }

    private updateNavigation(): void {
        const prevBtn = document.getElementById("prevPageBtn") as HTMLButtonElement;
        const nextBtn = document.getElementById("nextPageBtn") as HTMLButtonElement;

        prevBtn.disabled = this.currentPageIndex === 0;
        nextBtn.disabled = this.currentPageIndex === this.pages.length - 1;

        this.pageInfo.textContent = `Page ${this.currentPageIndex + 1} of ${this.pages.length}`;
    }

    private clearCurrentPage(): void {
        const canvas = this.canvases.get(this.currentPageIndex);
        canvas?.clear();
        this.setStatus("Page cleared");
    }

    private async exportPDF(): Promise<void> {
        if (!this.originalPdfBytes) return;

        const pdfDoc = await PDFDocument.load(this.originalPdfBytes.slice(0));
        const pages = pdfDoc.getPages();

        for (let i = 0; i < pages.length; i++) {
            const canvas = this.canvases.get(i);
            if (!canvas || canvas.getObjects().length === 0) continue;

            const page = pages[i];
            const { width: pdfWidth, height: pdfHeight } = page.getSize();

            const fabricDataUrl = canvas.toDataURL({
                format: "png",
                multiplier: 1.0 / this.scale,
            });

            const annotationImage = await pdfDoc.embedPng(fabricDataUrl);
            page.drawImage(annotationImage, {
                x: 0,
                y: 0,
                width: pdfWidth,
                height: pdfHeight,
            });
        }

        const pdfBytes = await pdfDoc.save();
        this.downloadPDF(pdfBytes, "edited-document.pdf");
        this.setStatus("PDF exported successfully");
    }

    private downloadPDF(pdfBytes: Uint8Array, filename: string): void {
        const blob = new Blob([pdfBytes], { type: "application/pdf" });
        const url = URL.createObjectURL(blob);

        const link = document.createElement("a");
        link.href = url;
        link.download = filename;
        link.click();

        URL.revokeObjectURL(url);
    }

    private showLoading(): void {
        this.pdfContainer.innerHTML = `<div class="loading">Loading PDF...</div>`;
    }

    private setStatus(message: string): void {
        this.statusText.textContent = message;
    }
}
