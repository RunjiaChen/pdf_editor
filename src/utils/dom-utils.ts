// DOM utility functions

export function getRequiredElement(id: string): HTMLElement {
  const element = document.getElementById(id);
  if (!element) {
    throw new Error(`Required element #${id} not found`);
  }
  return element;
}

export function getRequiredElementByClass(className: string): HTMLElement {
  const element = document.querySelector(`.${className}`) as HTMLElement;
  if (!element) {
    throw new Error(`Required element .${className} not found`);
  }
  return element;
}

export function getAllElementsByClass(className: string): HTMLElement[] {
  return Array.from(document.querySelectorAll(`.${className}`)) as HTMLElement[];
}

export function createCanvas(id: string, width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.id = id;
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

export function createDiv(className: string): HTMLDivElement {
  const div = document.createElement('div');
  div.className = className;
  return div;
}

export function isValidPDFFile(file: File): boolean {
  return file.type === 'application/pdf';
}

export function preventDefaults(event: Event): void {
  event.preventDefault();
  event.stopPropagation();
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
