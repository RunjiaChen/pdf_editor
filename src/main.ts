/**
 * Main entry point for the PDF Editor application
 */

import { PDFEditor } from './pdf-editor.js';
import { checkLibraries } from './utils/library-utils.js';

// Initialize the application when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  console.log('PDF Editor starting...');
  
  // Check if all required libraries are loaded
  const libraryStatus = checkLibraries();
  const allLibrariesLoaded = Object.values(libraryStatus).every(loaded => loaded);
  
  if (!allLibrariesLoaded) {
    console.error('Cannot start PDF Editor: missing required libraries');
    return;
  }
  
  try {
    const pdfEditor = new PDFEditor();
    
    // Make it globally accessible for debugging
    (window as any).pdfEditor = pdfEditor;
    
    console.log('PDF Editor initialized successfully');
  } catch (error) {
    console.error('Failed to initialize PDF Editor:', error);
    alert('Failed to initialize PDF Editor. Please check the console for details.');
  }
});

// Check libraries after a short delay to ensure they're loaded
setTimeout(() => {
  checkLibraries();
}, 1000);
