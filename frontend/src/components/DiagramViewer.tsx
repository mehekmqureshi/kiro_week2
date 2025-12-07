import { useEffect, useRef, useState } from 'react';
import { Graphviz } from '@hpcc-js/wasm';

interface DiagramViewerProps {
  dotCode: string;
  title: string;
}

export function DiagramViewer({ dotCode, title }: DiagramViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [svg, setSvg] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!dotCode || dotCode === 'digraph { label="No diagram generated yet"; }') {
      setLoading(false);
      return;
    }

    const renderDiagram = async () => {
      try {
        setLoading(true);
        setError('');
        
        const graphviz = await Graphviz.load();
        const svgOutput = graphviz.dot(dotCode);
        setSvg(svgOutput);
        setLoading(false);
      } catch (err) {
        console.error('Error rendering diagram:', err);
        setError('Failed to render diagram. The DOT code may be invalid.');
        setLoading(false);
      }
    };

    renderDiagram();
  }, [dotCode]);

  const handleDownloadSVG = () => {
    const blob = new Blob([svg], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.toLowerCase().replace(/\s+/g, '-')}.svg`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadPNG = async () => {
    if (!svg) return;

    // Create a canvas and convert SVG to PNG
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    img.onload = () => {
      canvas.width = img.width;
      canvas.height = img.height;
      ctx.fillStyle = 'white';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);

      canvas.toBlob((blob) => {
        if (blob) {
          const pngUrl = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = pngUrl;
          a.download = `${title.toLowerCase().replace(/\s+/g, '-')}.png`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(pngUrl);
        }
      });

      URL.revokeObjectURL(url);
    };

    img.src = url;
  };

  const handleCopyDOT = () => {
    navigator.clipboard.writeText(dotCode);
    alert('DOT code copied to clipboard!');
  };

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="text-lg font-bold mb-3">{title}</h3>
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          <span className="ml-3 text-gray-600">Rendering diagram...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="text-lg font-bold mb-3">{title}</h3>
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
          {error}
        </div>
        <details className="mt-4">
          <summary className="cursor-pointer text-sm text-gray-600 hover:text-gray-800">
            View DOT Code
          </summary>
          <pre className="mt-2 bg-gray-900 text-gray-100 p-4 rounded-lg overflow-x-auto text-sm">
            {dotCode}
          </pre>
        </details>
      </div>
    );
  }

  if (!svg) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="text-lg font-bold mb-3">{title}</h3>
        <p className="text-gray-600">No diagram available</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-lg font-bold">{title}</h3>
        <div className="flex gap-2">
          <button
            onClick={handleCopyDOT}
            className="px-3 py-1 text-sm bg-gray-200 text-gray-700 rounded hover:bg-gray-300"
            title="Copy DOT code"
          >
            📋 Copy DOT
          </button>
          <button
            onClick={handleDownloadSVG}
            className="px-3 py-1 text-sm bg-blue-600 text-white rounded hover:bg-blue-700"
            title="Download as SVG"
          >
            ⬇️ SVG
          </button>
          <button
            onClick={handleDownloadPNG}
            className="px-3 py-1 text-sm bg-green-600 text-white rounded hover:bg-green-700"
            title="Download as PNG"
          >
            ⬇️ PNG
          </button>
        </div>
      </div>

      {/* Rendered SVG */}
      <div
        ref={containerRef}
        className="border border-gray-200 rounded-lg p-4 overflow-auto bg-white"
        style={{ maxHeight: '600px' }}
        dangerouslySetInnerHTML={{ __html: svg }}
      />

      {/* DOT Code (collapsible) */}
      <details className="mt-4">
        <summary className="cursor-pointer text-sm text-gray-600 hover:text-gray-800 font-medium">
          View DOT Source Code
        </summary>
        <pre className="mt-2 bg-gray-900 text-gray-100 p-4 rounded-lg overflow-x-auto text-sm">
          {dotCode}
        </pre>
      </details>
    </div>
  );
}
