// Type definitions for PDF.js
declare namespace pdfjsLib {
  interface GlobalWorkerOptions {
    workerSrc: string;
  }

  interface LoadingTask {
    promise: Promise<PDFDocument>;
  }

  interface PDFDocument {
    numPages: number;
    getPage(pageNumber: number): Promise<PDFPage>;
  }

  interface PDFPage {
    getViewport(params: { scale: number }): PDFViewport;
    render(context: RenderContext): RenderTask;
  }

  interface PDFViewport {
    width: number;
    height: number;
  }

  interface RenderContext {
    canvasContext: CanvasRenderingContext2D;
    viewport: PDFViewport;
  }

  interface RenderTask {
    promise: Promise<void>;
  }

  function getDocument(src: ArrayBuffer | Uint8Array): LoadingTask;
}

declare const pdfjsLib: {
  GlobalWorkerOptions: pdfjsLib.GlobalWorkerOptions;
  getDocument: typeof pdfjsLib.getDocument;
};
