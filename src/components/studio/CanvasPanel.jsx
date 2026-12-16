import React, { useRef, useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ZoomIn, ZoomOut } from "lucide-react";

export default function CanvasPanel({ 
  imageUrl, 
  imageName,
  hotspots, 
  selectedHotspot, 
  activeTool,
  onAddHotspot, 
  onSelectHotspot 
}) {
  const canvasRef = useRef(null);
  const [image, setImage] = useState(null);
  const [zoom, setZoom] = useState(100);
  const [isDrawing, setIsDrawing] = useState(false);
  const [startPos, setStartPos] = useState(null);
  const [currentRect, setCurrentRect] = useState(null);
  const pan = useRef(null);
  const [viewport, setViewport] = useState(0);
  const [loadFailed, setLoadFailed] = useState(false);
  useEffect(()=>{
    const parent = canvasRef.current.parentElement;
    const observer = new ResizeObserver(()=>setViewport(parent.clientWidth));
    observer.observe(parent);
    return ()=>observer.disconnect();
  }, []);

  useEffect(() => {
    if (imageUrl) {
      const img = new Image();
      setLoadFailed(false);
      img.onerror = () => setLoadFailed(true);
      img.onload = () => setImage(img);
      img.src = imageUrl;
    }
  }, [imageUrl]);

  useEffect(() => {
    if (image && canvasRef.current) {
      drawCanvas();
    }
  }, [image, hotspots, selectedHotspot, currentRect, zoom, viewport]);

  const drawCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas || !image) return;

    const ctx = canvas.getContext('2d');
    const containerWidth = viewport || canvas.parentElement.clientWidth;
    const scale = Math.min(containerWidth / image.width * zoom / 100, 4096 / Math.max(image.width,image.height));
    const scaledWidth = Math.max(1, Math.round(image.width * scale));
    const scaledHeight = Math.max(1, Math.round(image.height * scale));

    canvas.width = scaledWidth;
    canvas.height = scaledHeight;

    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, scaledWidth, scaledHeight);
    ctx.drawImage(image, 0, 0, scaledWidth, scaledHeight);

    hotspots.forEach(hotspot => {
      const x = (hotspot.x / 100) * scaledWidth;
      const y = (hotspot.y / 100) * scaledHeight;
      const w = (hotspot.width / 100) * scaledWidth;
      const h = (hotspot.height / 100) * scaledHeight;

      const isSelected = selectedHotspot?.id === hotspot.id;

      ctx.strokeStyle = isSelected ? '#22d3ee' : '#a855f7';
      ctx.lineWidth = isSelected ? 3 : 2;
      ctx.shadowColor = isSelected ? '#22d3ee' : '#a855f7';
      ctx.shadowBlur = isSelected ? 15 : 10;
      ctx.strokeRect(x, y, w, h);
      ctx.shadowBlur = 0;

      ctx.fillStyle = isSelected ? 'rgba(34, 211, 238, 0.15)' : 'rgba(168, 85, 247, 0.1)';
      ctx.fillRect(x, y, w, h);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 14px Arial';
      ctx.shadowColor = '#000000';
      ctx.shadowBlur = 4;
      ctx.fillText(hotspot.label, x + 8, y + 22);
      ctx.shadowBlur = 0;
    });

    if (currentRect) {
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.shadowColor = '#22d3ee';
      ctx.shadowBlur = 10;
      ctx.strokeRect(currentRect.x, currentRect.y, currentRect.width, currentRect.height);
      ctx.setLineDash([]);
      ctx.shadowBlur = 0;
    }
  };

  const locate = (e) => {
    const canvas = canvasRef.current;
    const box = canvas.getBoundingClientRect();
    const clamp = v => Math.min(1,Math.max(0,v));
    return {
      x:clamp((e.clientX-box.left)/box.width)*canvas.width,
      y:clamp((e.clientY-box.top)/box.height)*canvas.height
    };
  };

  const begin = e => {
    if (!image || !e.isPrimary || e.button!==0) return;
    const canvas = canvasRef.current;
    canvas.setPointerCapture(e.pointerId);
    const {x,y} = locate(e);
    if (activeTool === 'zoom') return handleZoomIn();
    if (activeTool === 'pan') {
      const parent = canvas.parentElement;
      pan.current = { x:e.clientX+parent.scrollLeft, y:e.clientY+parent.scrollTop };
      return;
    }

    if (activeTool === "select") {
      const clickedHotspot = hotspots.find(h => {
        const hx = (h.x / 100) * canvas.width;
        const hy = (h.y / 100) * canvas.height;
        const hw = (h.width / 100) * canvas.width;
        const hh = (h.height / 100) * canvas.height;
        return x >= hx && x <= hx + hw && y >= hy && y <= hy + hh;
      });

      if (clickedHotspot) {
        onSelectHotspot(clickedHotspot);
      } else {
        onSelectHotspot(null);
      }
    } else if (activeTool === "hotspot") {
      setIsDrawing(true);
      setStartPos({ x, y });
      onSelectHotspot(null);
    }
  };

  const move = e => {
    if(!e.isPrimary) return;
    if (pan.current) {
      const parent = canvasRef.current.parentElement;
      parent.scrollLeft = pan.current.x - e.clientX;
      parent.scrollTop = pan.current.y - e.clientY;
      return;
    }
    if (!isDrawing || activeTool !== 'hotspot') return;
    const {x,y} = locate(e);

    const width = x - startPos.x;
    const height = y - startPos.y;

    setCurrentRect({
      x: width > 0 ? startPos.x : x,
      y: height > 0 ? startPos.y : y,
      width: Math.abs(width),
      height: Math.abs(height)
    });
  };

  const finish = e => {
    if (!e.isPrimary) return;
    pan.current = null;
    if (isDrawing && startPos && e.type === 'pointerup' && activeTool==='hotspot') {
      const canvas = canvasRef.current;
      const end = locate(e);
      const xPercent = Math.min(end.x,startPos.x)/canvas.width*100;
      const yPercent = Math.min(end.y,startPos.y)/canvas.height*100;
      const wPercent = Math.abs(end.x-startPos.x)/canvas.width*100;
      const hPercent = Math.abs(end.y-startPos.y)/canvas.height*100;

      if (wPercent>=1 && hPercent>=1) onAddHotspot({
        x: xPercent,
        y: yPercent,
        width: wPercent,
        height: hPercent
      });
    }

    setIsDrawing(false);
    setStartPos(null);
    setCurrentRect(null);
  };

  const handleZoomIn = () => {
    setZoom(Math.min(zoom + 25, 200));
  };

  const handleZoomOut = () => {
    setZoom(Math.max(zoom - 25, 50));
  };

  return (
    <Card className="glass-royal border-cyan-500/30 overflow-hidden" style={{background: 'rgba(30, 58, 138, 0.2)', backdropFilter: 'blur(16px)'}}>
      <CardHeader className="border-b border-purple-500/30" style={{background: 'transparent'}}>
        <CardTitle className="text-white flex items-center justify-between">
          <span className="truncate text-sm">{imageName}</span>
          <div className="flex items-center gap-2">
            <Button
              aria-label="Zoom out" onClick={handleZoomOut}
              disabled={zoom <= 50}
              size="icon"
              variant="ghost"
              className="text-cyan-400 hover:bg-cyan-500/20"
            >
              <ZoomOut className="w-4 h-4" />
            </Button>
            <span className="text-sm text-white/70 min-w-[60px] text-center">{zoom}%</span>
            <Button
              aria-label="Zoom in" onClick={handleZoomIn}
              disabled={zoom >= 200}
              size="icon"
              variant="ghost"
              className="text-cyan-400 hover:bg-cyan-500/20"
            >
              <ZoomIn className="w-4 h-4" />
            </Button>
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent className="p-4" style={{background: '#000000'}}>
        <div className="relative overflow-auto max-h-[600px] border-2 border-dashed border-purple-500/30 rounded-lg">
          <canvas
            ref={canvasRef}
            onPointerDown={begin}
            onPointerMove={move}
            onPointerUp={finish}
            onPointerCancel={finish}
            style={{touchAction:activeTool==='select'?'auto':'none',maxWidth:'none',cursor:({hotspot:'crosshair',pan:'grab',zoom:'zoom-in'})[activeTool] || 'pointer'}}
          />
        </div>
        <p className="text-xs text-white/40 mt-3 text-center">
          {loadFailed ? 'Image could not load. Check your connection and reopen the studio.' : ({hotspot:'Drag to draw a hotspot.',select:'Tap a hotspot to edit it.',pan:'Drag a zoomed picture to move it.',zoom:'Tap to zoom in. Use − to zoom out.'})[activeTool]}
        </p>
      </CardContent>
    </Card>
  );
}
