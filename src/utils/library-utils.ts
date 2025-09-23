// Library checking utilities

import type { LibraryStatus } from '../types/interfaces.js';

export function checkLibraries(): LibraryStatus {
  const libs: LibraryStatus = {
    'PDF.js': typeof pdfjsLib !== 'undefined',
    'Fabric.js': typeof fabric !== 'undefined',
    'pdf-lib': typeof PDFLib !== 'undefined'
  };
  
  console.log('Library status:', libs);
  
  const missing = Object.entries(libs)
    .filter(([, loaded]) => !loaded)
    .map(([name]) => name);
  
  if (missing.length > 0) {
    console.error('Missing libraries:', missing);
    alert('Some required libraries failed to load: ' + missing.join(', '));
  }
  
  return libs;
}

export function setupPDFjs(): void {
  (pdfjsLib as any).GlobalWorkerOptions.workerSrc = 
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
}
