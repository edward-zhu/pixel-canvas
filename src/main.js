import './style.css'
import { CanvasManager } from './canvas.js'

document.addEventListener('DOMContentLoaded', () => {
  const canvasManager = new CanvasManager();

  // Tool buttons
  const toolButtons = document.querySelectorAll('.tool-btn');

  const updateToolButtons = (activeTool) => {
    toolButtons.forEach(btn => {
      const tool = btn.id.replace('tool-', '');
      if (tool === activeTool) {
        btn.classList.add('active');
      } else {
        btn.classList.remove('active');
      }
    });
  };

  canvasManager.onToolChange = updateToolButtons;

  toolButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const tool = btn.id.replace('tool-', '');
      canvasManager.setTool(tool);
      updateToolButtons(tool);
    });
  });


  // Resize controls
  const widthInput = document.getElementById('canvas-w');
  const heightInput = document.getElementById('canvas-h');
  const updateBtn = document.getElementById('update-size');

  updateBtn.addEventListener('click', () => {
    const w = parseInt(widthInput.value);
    const h = parseInt(heightInput.value);
    if (w > 0 && h > 0) {
      canvasManager.resize(w, h);
    }
  });

  // Zoom controls
  document.getElementById('zoom-in').addEventListener('click', () => {
    canvasManager.setZoom(canvasManager.zoomLevel + 0.1);
  });

  document.getElementById('zoom-out').addEventListener('click', () => {
    canvasManager.setZoom(canvasManager.zoomLevel - 0.1);
  });

  document.getElementById('zoom-reset').addEventListener('click', () => {
    canvasManager.setZoom(1.0);
  });

  // Mouse wheel zoom
  window.addEventListener('wheel', (e) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const delta = e.deltaY > 0 ? -0.1 : 0.1;
      canvasManager.setZoom(canvasManager.zoomLevel + delta);
    }
  }, { passive: false });

  // Export/Import
  document.getElementById('export-json').addEventListener('click', () => {
    canvasManager.exportToJSON();
  });

  const importInput = document.getElementById('import-input');
  document.getElementById('import-json').addEventListener('click', () => {
    importInput.click();
  });

  importInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        canvasManager.importFromJSON(event.target.result);
        // Reset input so the same file can be imported again if needed
        importInput.value = '';
      };
      reader.readAsText(file);
    }
  });

  // Hotkeys
  window.addEventListener('keydown', (e) => {
    if (e.key === 'z' && (e.ctrlKey || e.metaKey)) {
      canvasManager.shapes.pop();
      canvasManager.renderAll();
      canvasManager.updateShapeInfo(canvasManager.shapes[canvasManager.shapes.length - 1]);
    }

    if (e.key === 'Delete' || e.key === 'Backspace') {
      // Don't delete if we're in an input field
      if (e.target.tagName !== 'INPUT') {
        canvasManager.deleteSelected();
      }
    }
  });
});

