// Additional type definitions for Fabric.js
declare namespace fabric {
  interface Canvas {
    width: number;
    height: number;
    isDrawingMode: boolean;
    selection: boolean;
    freeDrawingBrush: BaseBrush;
    wrapperEl: HTMLElement;

    add(object: Object): Canvas;
    clear(): Canvas;
    getObjects(): Object[];
    getElement(): HTMLCanvasElement;
    setActiveObject(object: Object): Canvas;
    renderAll(): Canvas;
    getPointer(e: Event): Point;
    toDataURL(options?: IDataURLOptions): string;
    on(eventName: string, handler: (e: any) => void): Canvas;
    off(eventName: string, handler: (e: any) => void): Canvas;
  }

  interface Object {
    left?: number;
    top?: number;
    fill?: string;
    selectable?: boolean;
    editable?: boolean;
  }

  interface IText extends Object {
    fontFamily?: string;
    fontSize?: number;
    enterEditing(): void;
  }

  interface BaseBrush {
    color: string;
    width: number;
  }

  interface PencilBrush extends BaseBrush {
    constructor(canvas: Canvas): PencilBrush;
  }

  interface Point {
    x: number;
    y: number;
  }

  interface IDataURLOptions {
    format?: string;
    multiplier?: number;
    left?: number;
    top?: number;
    width?: number;
    height?: number;
  }

  interface IEvent {
    e: Event;
    target?: Object;
    pointer?: Point;
  }

  const Canvas: {
    new (element: string | HTMLCanvasElement, options?: any): Canvas;
  };

  const IText: {
    new (text: string, options?: any): IText;
  };

  const PencilBrush: {
    new (canvas: Canvas): PencilBrush;
  };
}

declare const fabric: typeof fabric;
