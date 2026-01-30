export class CanvasManager {
    constructor() {
        this.gridCanvas = document.getElementById('grid-canvas');
        this.drawingCanvas = document.getElementById('drawing-canvas');
        this.gridCtx = this.gridCanvas.getContext('2d');
        this.drawingCtx = this.drawingCanvas.getContext('2d');

        this.width = 128;
        this.height = 64;
        this.basePixelSize = 10;
        this.zoomLevel = 1.0;
        this.pixelSize = this.basePixelSize * this.zoomLevel;

        this.shapes = [];
        this.selectedShape = null;
        this.activeTool = 'select';
        this.isDrawing = false;
        this.isMoving = false;
        this.isResizing = false;
        this.resizeHandle = null;
        this.startPos = { x: 0, y: 0 };
        this.currentPos = { x: 0, y: 0 };
        this.dragStartPos = { x: 0, y: 0 };
        this.dragMouseStartPos = { x: 0, y: 0 };
        this.resizeStartShape = null;

        this.onToolChange = null;

        this.init();
    }

    init() {
        this.resize(128, 64);
        this.setupEventListeners();
    }

    setZoom(level) {
        this.zoomLevel = Math.max(0.1, Math.min(level, 5.0));
        this.pixelSize = this.basePixelSize * this.zoomLevel;
        this.resize(this.width, this.height);
        document.getElementById('zoom-level').textContent = `${Math.round(this.zoomLevel * 100)}%`;
    }

    resize(w, h) {
        this.width = w;
        this.height = h;

        // Scale canvas for sharp pixels and visual grid
        const totalWidth = this.width * this.pixelSize;
        const totalHeight = this.height * this.pixelSize;

        this.gridCanvas.width = totalWidth;
        this.gridCanvas.height = totalHeight;
        this.drawingCanvas.width = totalWidth;
        this.drawingCanvas.height = totalHeight;

        this.renderGrid();
        this.renderAll();
    }

    renderGrid() {
        this.gridCtx.clearRect(0, 0, this.gridCanvas.width, this.gridCanvas.height);
        this.gridCtx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
        this.gridCtx.lineWidth = 1;

        for (let x = 0; x <= this.width; x++) {
            this.gridCtx.beginPath();
            this.gridCtx.moveTo(x * this.pixelSize, 0);
            this.gridCtx.lineTo(x * this.pixelSize, this.height * this.pixelSize);
            this.gridCtx.stroke();
        }

        for (let y = 0; y <= this.height; y++) {
            this.gridCtx.beginPath();
            this.gridCtx.moveTo(0, y * this.pixelSize);
            this.gridCtx.lineTo(this.width * this.pixelSize, y * this.pixelSize);
            this.gridCtx.stroke();
        }
    }

    getMousePos(e) {
        const rect = this.drawingCanvas.getBoundingClientRect();
        const x = Math.floor((e.clientX - rect.left) / this.pixelSize);
        const y = Math.floor((e.clientY - rect.top) / this.pixelSize);
        return {
            x: Math.max(0, Math.min(x, this.width - 1)),
            y: Math.max(0, Math.min(y, this.height - 1))
        };
    }

    setupEventListeners() {
        const updateMousePosDisplay = (pos) => {
            document.getElementById('mouse-x').textContent = pos.x;
            document.getElementById('mouse-y').textContent = pos.y;
        };

        this.drawingCanvas.addEventListener('mousemove', (e) => {
            const pos = this.getMousePos(e);
            updateMousePosDisplay(pos);
            this.currentPos = pos;

            if (this.isDrawing) {
                this.renderAll();
                this.renderPreview();
            } else if (this.isResizing && this.selectedShape) {
                this.resizeSelected(pos);
                this.renderAll();
                this.updateShapeInfo(this.selectedShape);
            } else if (this.isMoving && this.selectedShape) {
                this.moveSelected(pos);
                this.renderAll();
                this.updateShapeInfo(this.selectedShape);
            }
        });

        this.drawingCanvas.addEventListener('mousedown', (e) => {
            const pos = this.getMousePos(e);
            if (this.activeTool === 'select') {
                if (this.selectedShape) {
                    const handle = this.getHandleAt(this.selectedShape, pos);
                    if (handle) {
                        this.isResizing = true;
                        this.resizeHandle = handle;
                        this.resizeStartShape = { ...this.selectedShape };
                        return;
                    }
                }

                const hit = this.shapes.slice().reverse().find(s => this.hitTest(s, pos));
                if (hit) {
                    this.selectedShape = hit;
                    this.isMoving = true;
                    this.dragMouseStartPos = { ...pos };
                    this.dragStartPos = { x: hit.x, y: hit.y };
                    if (hit.type === 'line') {
                        this.dragStartPos.x1 = hit.x1;
                        this.dragStartPos.y1 = hit.y1;
                        this.dragStartPos.x2 = hit.x2;
                        this.dragStartPos.y2 = hit.y2;
                    }
                    this.updateShapeInfo(hit);
                    this.renderAll();
                } else {
                    this.selectedShape = null;
                    this.updateShapeInfo(null);
                    this.renderAll();
                }
                return;
            }
            this.isDrawing = true;
            this.startPos = pos;
        });

        window.addEventListener('mouseup', () => {
            if (this.isDrawing) {
                this.isDrawing = false;
                this.addShape();
                this.renderAll();
            }
            this.isMoving = false;
            this.isResizing = false;
            this.resizeHandle = null;
        });
    }

    moveSelected(currentMousePos) {
        const dx = currentMousePos.x - this.dragMouseStartPos.x;
        const dy = currentMousePos.y - this.dragMouseStartPos.y;

        if (this.selectedShape.type === 'line') {
            this.selectedShape.x1 = this.dragStartPos.x1 + dx;
            this.selectedShape.y1 = this.dragStartPos.y1 + dy;
            this.selectedShape.x2 = this.dragStartPos.x2 + dx;
            this.selectedShape.y2 = this.dragStartPos.y2 + dy;
            this.selectedShape.x = Math.min(this.selectedShape.x1, this.selectedShape.x2);
            this.selectedShape.y = Math.min(this.selectedShape.y1, this.selectedShape.y2);
            this.selectedShape.w = Math.abs(this.selectedShape.x1 - this.selectedShape.x2) + 1;
            this.selectedShape.h = Math.abs(this.selectedShape.y1 - this.selectedShape.y2) + 1;
        } else {
            this.selectedShape.x = this.dragStartPos.x + dx;
            this.selectedShape.y = this.dragStartPos.y + dy;
        }
    }

    resizeSelected(pos) {
        const s = this.resizeStartShape;
        const h = this.resizeHandle;

        if (s.type === 'line') {
            if (h === 'p1') {
                this.selectedShape.x1 = pos.x;
                this.selectedShape.y1 = pos.y;
            } else {
                this.selectedShape.x2 = pos.x;
                this.selectedShape.y2 = pos.y;
            }
            this.selectedShape.x = Math.min(this.selectedShape.x1, this.selectedShape.x2);
            this.selectedShape.y = Math.min(this.selectedShape.y1, this.selectedShape.y2);
            this.selectedShape.w = Math.abs(this.selectedShape.x1 - this.selectedShape.x2) + 1;
            this.selectedShape.h = Math.abs(this.selectedShape.y1 - this.selectedShape.y2) + 1;
        } else {
            let x1 = s.x, y1 = s.y, x2 = s.x + s.w - 1, y2 = s.y + s.h - 1;

            if (h.includes('n')) y1 = pos.y;
            if (h.includes('s')) y2 = pos.y;
            if (h.includes('w')) x1 = pos.x;
            if (h.includes('e')) x2 = pos.x;

            this.selectedShape.x = Math.min(x1, x2);
            this.selectedShape.y = Math.min(y1, y2);
            this.selectedShape.w = Math.abs(x1 - x2) + 1;
            this.selectedShape.h = Math.abs(y1 - y2) + 1;
        }
    }

    getHandleAt(shape, pos) {
        const handles = this.getHandles(shape);
        // Using a small tolerance (1 pixel in grid coordinates)
        return handles.find(h => Math.abs(h.x - pos.x) <= 1 && Math.abs(h.y - pos.y) <= 1)?.id;
    }

    getHandles(shape) {
        if (shape.type === 'line') {
            return [
                { id: 'p1', x: shape.x1, y: shape.y1 },
                { id: 'p2', x: shape.x2, y: shape.y2 }
            ];
        } else {
            const x = shape.x, y = shape.y, w = shape.w, h = shape.h;
            const r = x + w - 1, b = y + h - 1;
            const mx = Math.floor(x + (w - 1) / 2);
            const my = Math.floor(y + (h - 1) / 2);

            return [
                { id: 'nw', x: x, y: y }, { id: 'n', x: mx, y: y }, { id: 'ne', x: r, y: y },
                { id: 'w', x: x, y: my }, { id: 'e', x: r, y: my },
                { id: 'sw', x: x, y: b }, { id: 's', x: mx, y: b }, { id: 'se', x: r, y: b }
            ];
        }
    }

    setTool(tool) {
        this.activeTool = tool;
        if (tool !== 'select') {
            this.selectedShape = null;
            this.renderAll();
        }
    }

    selectShapeAt(pos) {
        // Iterate backwards to select the topmost shape
        for (let i = this.shapes.length - 1; i >= 0; i--) {
            const shape = this.shapes[i];
            if (this.hitTest(shape, pos)) {
                this.selectedShape = shape;
                this.updateShapeInfo(shape);
                this.renderAll();
                return;
            }
        }
        this.selectedShape = null;
        this.updateShapeInfo(null);
        this.renderAll();
    }

    hitTest(shape, pos) {
        const { x, y, w, h } = shape;
        if (shape.type === 'rect') {
            return pos.x >= x && pos.x < x + w && pos.y >= y && pos.y < y + h;
        } else if (shape.type === 'circle') {
            const centerX = x + w / 2 - 0.5;
            const centerY = y + h / 2 - 0.5;
            const radiusX = w / 2;
            const radiusY = h / 2;
            const dx = (pos.x - centerX) / radiusX;
            const dy = (pos.y - centerY) / radiusY;
            return (dx * dx + dy * dy) <= 1;
        } else if (shape.type === 'line') {
            const { x1, y1, x2, y2 } = shape;
            return this.isPointNearLine(pos.x, pos.y, x1, y1, x2, y2, 1);
        }
        return false;
    }

    isPointNearLine(px, py, x1, y1, x2, y2, tolerance) {
        const distance = Math.abs((y2 - y1) * px - (x2 - x1) * py + x2 * y1 - y2 * x1) /
            Math.sqrt(Math.pow(y2 - y1, 2) + Math.pow(x2 - x1, 2));

        const dotProduct = (px - x1) * (x2 - x1) + (py - y1) * (y2 - y1);
        const squaredLength = Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2);
        if (dotProduct < 0 || dotProduct > squaredLength) return false;

        return distance <= tolerance;
    }

    addShape() {
        const shape = {
            id: Date.now(),
            type: this.activeTool,
            x: Math.min(this.startPos.x, this.currentPos.x),
            y: Math.min(this.startPos.y, this.currentPos.y),
            w: Math.abs(this.currentPos.x - this.startPos.x) + 1,
            h: Math.abs(this.currentPos.y - this.startPos.y) + 1,
            color: 'rgba(0, 255, 204, 0.3)'
        };

        if (this.activeTool === 'line') {
            shape.x1 = this.startPos.x;
            shape.y1 = this.startPos.y;
            shape.x2 = this.currentPos.x;
            shape.y2 = this.currentPos.y;
        }

        this.shapes.push(shape);
        this.selectedShape = shape;
        this.updateShapeInfo(shape);

        if (this.onToolChange) {
            this.setTool('select');
            this.onToolChange('select');
        }
    }

    deleteSelected() {
        if (this.selectedShape) {
            this.shapes = this.shapes.filter(s => s.id !== this.selectedShape.id);
            this.selectedShape = null;
            this.updateShapeInfo(null);
            this.renderAll();
        }
    }

    exportToJSON() {
        const data = {
            width: this.width,
            height: this.height,
            shapes: this.shapes
        };
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `pixel-canvas-export-${Date.now()}.json`;
        a.click();
        URL.revokeObjectURL(url);
    }

    importFromJSON(jsonData) {
        try {
            const data = JSON.parse(jsonData);
            if (data.width && data.height && Array.isArray(data.shapes)) {
                this.resize(data.width, data.height);
                this.shapes = data.shapes;
                this.selectedShape = null;
                this.updateShapeInfo(null);
                this.renderAll();

                // Update UI inputs if they exist
                const widthInput = document.getElementById('canvas-w');
                const heightInput = document.getElementById('canvas-h');
                if (widthInput) widthInput.value = data.width;
                if (heightInput) heightInput.value = data.height;
            } else {
                alert('Invalid JSON format');
            }
        } catch (e) {
            console.error('Error importing JSON:', e);
            alert('Failed to parse JSON file');
        }
    }

    updateShapeInfo(shape) {
        const infoPanel = document.getElementById('shape-info');
        if (shape) {
            infoPanel.style.display = 'flex';
            document.getElementById('info-x').textContent = shape.x;
            document.getElementById('info-y').textContent = shape.y;
            document.getElementById('info-w').textContent = shape.w;
            document.getElementById('info-h').textContent = shape.h;
        } else {
            infoPanel.style.display = 'none';
        }
    }

    renderPreview() {
        const previewShape = {
            type: this.activeTool,
            x: Math.min(this.startPos.x, this.currentPos.x),
            y: Math.min(this.startPos.y, this.currentPos.y),
            w: Math.abs(this.currentPos.x - this.startPos.x) + 1,
            h: Math.abs(this.currentPos.y - this.startPos.y) + 1,
            x1: this.startPos.x,
            y1: this.startPos.y,
            x2: this.currentPos.x,
            y2: this.currentPos.y,
            color: 'rgba(0, 255, 204, 0.2)'
        };
        this.drawShape(previewShape, true);
    }

    renderAll() {
        this.drawingCtx.clearRect(0, 0, this.drawingCanvas.width, this.drawingCanvas.height);
        this.shapes.forEach(shape => this.drawShape(shape, false, shape === this.selectedShape));
    }

    drawShape(shape, isPreview = false, isSelected = false) {
        const ctx = this.drawingCtx;
        ctx.fillStyle = shape.color;
        ctx.strokeStyle = isSelected ? '#ffffff' : '#00ffcc';
        ctx.lineWidth = isSelected ? 2 : 1;

        const x = shape.x * this.pixelSize;
        const y = shape.y * this.pixelSize;
        const w = shape.w * this.pixelSize;
        const h = shape.h * this.pixelSize;

        if (shape.type === 'rect') {
            ctx.fillRect(x, y, w, h);
            ctx.strokeRect(x, y, w, h);
        } else if (shape.type === 'circle') {
            const centerX = x + w / 2;
            const centerY = y + h / 2;
            const radiusX = Math.max(0, w / 2);
            const radiusY = Math.max(0, h / 2);
            ctx.beginPath();
            ctx.ellipse(centerX, centerY, radiusX, radiusY, 0, 0, 2 * Math.PI);
            ctx.fill();
            ctx.stroke();
        } else if (shape.type === 'line') {
            ctx.beginPath();
            ctx.moveTo(shape.x1 * this.pixelSize + this.pixelSize / 2, shape.y1 * this.pixelSize + this.pixelSize / 2);
            ctx.lineTo(shape.x2 * this.pixelSize + this.pixelSize / 2, shape.y2 * this.pixelSize + this.pixelSize / 2);
            ctx.stroke();
        }

        if (isSelected) {
            this.drawHandles(shape);
        }
    }

    drawHandles(shape) {
        const ctx = this.drawingCtx;
        const handles = this.getHandles(shape);
        const handleSize = Math.max(4, this.pixelSize * 0.6);

        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 1;

        handles.forEach(h => {
            const hx = h.x * this.pixelSize + this.pixelSize / 2;
            const hy = h.y * this.pixelSize + this.pixelSize / 2;
            ctx.fillRect(hx - handleSize / 2, hy - handleSize / 2, handleSize, handleSize);
            ctx.strokeRect(hx - handleSize / 2, hy - handleSize / 2, handleSize, handleSize);
        });
    }
}
