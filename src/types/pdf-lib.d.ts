// Type definitions for pdf-lib
declare namespace PDFLib {
  interface PDFDocument {
    getPages(): PDFPage[];
    embedPng(pngImageBytes: string | Uint8Array | ArrayBuffer): Promise<PDFImage>;
    save(): Promise<Uint8Array>;
  }

  interface PDFPage {
    getSize(): { width: number; height: number };
    drawImage(image: PDFImage, options: DrawImageOptions): void;
  }

  interface PDFImage {}

  interface DrawImageOptions {
    x: number;
    y: number;
    width: number;
    height: number;
  }

  namespace PDFDocument {
    function load(pdf: string | Uint8Array | ArrayBuffer): Promise<PDFDocument>;
  }
}

declare const PDFLib: {
  PDFDocument: typeof PDFLib.PDFDocument;
};
