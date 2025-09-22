# PDF Editor - Browser-Based PDF Annotation Tool

A browser-based PDF editor with freehand drawing and text annotation capabilities. Features both a full multi-page editor and a simplified single-page version.

## Features

- 📄 **Load PDF Files**: Drag & drop or browse to load PDF documents
- ✏️ **Freehand Drawing**: Draw directly on PDF pages with customizable pen colors and stroke width
- 📝 **Text Annotations**: Click anywhere to add editable text boxes
- 🎨 **Customization**: Adjust drawing color and stroke width
- 📱 **Multi-page Support**: Navigate through all pages of the PDF (main app)
- 💾 **Export**: Save your annotated PDF with all changes permanently flattened
- 🌐 **No Backend Required**: Runs entirely in the browser
- 🔧 **Two Interfaces**: Full-featured app and simplified single-page editor

## Technologies Used

- **PDF.js** (v3.11.174) - PDF rendering and parsing
- **Fabric.js** (v5.3.0) - Canvas-based drawing and text editing
- **pdf-lib** (v1.17.1) - PDF manipulation and export
- Vanilla JavaScript, HTML5, CSS3

## File Structure

```
pdf_editor/
├── index.html           # Main multi-page PDF editor
├── app.js              # Core application logic
├── style.css           # Application styling
├── simple-editor.html  # Simplified single-page editor
├── drawing-test.html   # Basic drawing functionality test
├── test-document.html  # Sample document for testing
└── README.md           # This file
```

## Getting Started

1. Clone this repository:
   ```bash
   git clone https://github.com/YOUR_USERNAME/pdf-editor.git
   cd pdf-editor
   ```

2. Start a local HTTP server (required for PDF.js):
   ```bash
   # Using Python 3
   python -m http.server 8080
   
   # Or using Node.js
   npx http-server -p 8080
   ```

3. Open your browser and navigate to:
   ```
   http://localhost:8080
   ```
4. Click outside the text box when done

#### Selection Mode:
1. Click the "👆 Select" button
2. Click on any annotation to select, move, or modify it

### 4. Navigate Pages
- Use "← Previous" and "Next →" buttons to navigate multi-page PDFs
- Current page indicator shows "Page X of Y"

### 5. Export Your Work
- Click "Export PDF" to download your annotated PDF
- All drawings and text will be permanently embedded in the new PDF

### 6. Additional Features
- **Clear Page**: Remove all annotations from the current page
- **Color Picker**: Change the color for drawing and text
- **Stroke Width**: Adjust the thickness of your drawings (1-20px)

## Browser Compatibility

This application works in modern web browsers that support:
- HTML5 Canvas
- ES6+ JavaScript features
- File API
- Blob/URL APIs

**Recommended browsers:**
- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+

## Technical Details

### Architecture
- **Frontend Only**: No server required, runs entirely in browser
- **Modular Design**: Clean separation between PDF rendering, annotation layer, and export functionality
- **Canvas Layering**: PDF content rendered on HTML5 canvas, annotations on Fabric.js canvas overlay

### Key Components
1. **PDFEditor Class**: Main application controller
2. **PDF Rendering**: Uses PDF.js to render pages to HTML5 canvas
3. **Annotation Layer**: Fabric.js canvas overlaid on each PDF page
4. **Export Pipeline**: Combines PDF content with annotation images using pdf-lib

### Data Flow
1. Load PDF → PDF.js parses and renders pages
2. User annotations → Stored in Fabric.js canvas objects
3. Export → Annotations converted to images and embedded in PDF using pdf-lib

## Limitations

- **Flattened Output**: Annotations cannot be edited after export
- **Browser Memory**: Large PDFs may consume significant memory
- **No Real-time Collaboration**: Single-user editing only
- **No Undo/Redo**: Clear page to remove all annotations

## Development Notes

### Code Structure
- `index.html`: UI layout and library imports
- `style.css`: Responsive design with modern UI components
- `app.js`: Main application logic with clear method separation

### Key Methods
- `loadPDF()`: Handles PDF file loading and parsing
- `renderPage()`: Creates PDF canvas and annotation overlay
- `setTool()`: Switches between draw/text/select modes
- `exportPDF()`: Flattens annotations and generates final PDF

## Troubleshooting

### PDF Won't Load
- Ensure the file is a valid PDF
- Check browser console for error messages
- Try a smaller PDF file

### Drawings Not Appearing
- Make sure "Draw" tool is selected (button should be blue)
- Check that you're clicking and dragging on the PDF
- Verify stroke width is not set to minimum

### Export Issues
- Ensure all required libraries loaded (check console)
- Try with a simpler PDF first
- Check available browser memory

### Performance Issues
- Large PDFs may be slow to render
- Try reducing PDF file size or page count
- Close other browser tabs to free memory

## License

This project uses open-source libraries:
- PDF.js: Apache License 2.0
- Fabric.js: MIT License
- pdf-lib: MIT License

## Support

For issues or questions:
1. Check the browser console for error messages
2. Verify all three libraries loaded successfully
3. Test with a simple, small PDF file first
