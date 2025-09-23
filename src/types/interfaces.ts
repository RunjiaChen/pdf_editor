// Core application interfaces and types

export interface PageInfo {
  pageIndex: number;
  viewport: pdfjsLib.PDFViewport;
  pdfCanvas: HTMLCanvasElement;
  fabricCanvas: fabric.Canvas;
  container: HTMLDivElement;
}

export type Tool = 'draw' | 'text' | 'select';

export interface BrushSettings {
  color: string;
  width: number;
}

export interface ExportProgress {
  currentPage: number;
  totalPages: number;
  status: string;
}

export interface LibraryStatus {
  'PDF.js': boolean;
  'Fabric.js': boolean;
  'pdf-lib': boolean;
}

// Event handler types
export type FileInputHandler = (event: Event) => void;
export type ToolButtonHandler = (event: Event) => void;
export type MouseEventHandler = (event: MouseEvent) => void;
export type FabricEventHandler = (event: fabric.IEvent) => void;

// DOM element types
export type RequiredElement = HTMLElement;
export type OptionalElement = HTMLElement | null;
