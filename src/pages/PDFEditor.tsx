export default function PDFEditorPage() {
  // TODO: use style.css

  return <div className={"container"}>
    <div className={"toolbar"}>
      <div className={"toolbar-section"}>
        <input type={"file"} id={"pdfInput"} accept={".pdf"} style={{display: "none"}}/>
        <button id={"loadPdfBtn"} className={"btn btn-primary"}>Load PDF</button>
      </div>

      <div className={"toolbar-section"}>
        <button id={"drawBtn"} className={"btn tool-btn"} data-tool={"draw"}>
          ✏️ Draw
        </button>
        <button id={"textBtn"} className={"btn tool-btn"} data-tool={"text"}>
          📝 Text
        </button>
        <button id={"selectBtn"} className={"btn tool-btn"} data-tool={"select"}>
          👆 Select
        </button>
      </div>

      <div className={"toolbar-section"}>
        <label htmlFor={"colorPicker"}>Color:</label>
        <input type={"color"} id={"colorPicker"} value={"#ff0000"}/>

        <label htmlFor={"strokeWidth"}>Width:</label>
        <input type={"range"} id={"strokeWidth"} min={"1"} max={"20"} value={"3"}/>
        <span id={"strokeWidthValue"}>3</span>
      </div>

      <div className={"toolbar-section"}>
        <button id={"clearPageBtn"} className={"btn btn-warning"}>Clear Page</button>
        <button id={"exportBtn"} className={"btn btn-success"}>Export PDF</button>
      </div>
    </div>

    <div className={"navigation"}>
      <button id={"prevPageBtn"} className={"btn"} disabled>← Previous</button>
      <span id={"pageInfo"}>Page 0 of 0</span>
      <button id={"nextPageBtn"} className={"btn"} disabled>Next →</button>
    </div>

    <div className={"content"}>
      <div id={"pdfContainer"}>
        <div className={"drop-zone"} id={"dropZone"}>
          <p>Drop a PDF file here or click "Load PDF" to get started</p>
        </div>
      </div>
    </div>

    <div className={"status-bar"}>
      <span id={"statusText"}>Ready - Load a PDF to begin</span>
    </div>
  </div>
}