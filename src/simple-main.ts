/**
 * Simple Editor entry point
 */

import { SimplePDFEditor } from './simple-editor.js';
import { checkLibraries } from './utils/library-utils.js';

// Initialize the simple editor when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  console.log('Simple PDF Editor starting...');
  
  // Check if all required libraries are loaded
  const libraryStatus = checkLibraries();
  const allLibrariesLoaded = Object.values(libraryStatus).every(loaded => loaded);
  
  if (!allLibrariesLoaded) {
    console.error('Cannot start Simple PDF Editor: missing required libraries');
    return;
  }
  
  try {
    const simplePDFEditor = new SimplePDFEditor();
    
    // Make it globally accessible for debugging
    (window as any).simplePDFEditor = simplePDFEditor;
    
    console.log('Simple PDF Editor initialized successfully');
  } catch (error) {
    console.error('Failed to initialize Simple PDF Editor:', error);
    alert('Failed to initialize Simple PDF Editor. Please check the console for details.');
  }
});
