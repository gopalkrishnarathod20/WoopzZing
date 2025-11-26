import { useRef, useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Camera, X, Check, RotateCcw, Type, Sticker } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface CameraCaptureProps {
  onCapture: (imageBlob: Blob, caption: string, sticker: string | null) => void;
  onClose: () => void;
}

const FILTERS = [
  { name: "None", filter: "" },
  { name: "Vintage", filter: "sepia(50%) contrast(120%)" },
  { name: "Neon Glow", filter: "saturate(200%) brightness(120%) contrast(110%)" },
  { name: "Black & White", filter: "grayscale(100%)" },
  { name: "High Contrast", filter: "contrast(180%)" },
  { name: "Warm", filter: "saturate(140%) brightness(110%)" },
  { name: "Cool", filter: "hue-rotate(180deg) saturate(120%)" },
  { name: "Sepia", filter: "sepia(100%)" },
];

const STICKERS = ["😀", "😎", "❤️", "🔥", "⭐", "🎉", "💯", "✨", "🌈", "🎨", "🚀", "💪"];

export const CameraCapture = ({ onCapture, onClose }: CameraCaptureProps) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [selectedFilter, setSelectedFilter] = useState(0);
  const [caption, setCaption] = useState("");
  const [selectedSticker, setSelectedSticker] = useState<string | null>(null);
  const [showCaption, setShowCaption] = useState(false);
  const [showStickers, setShowStickers] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    startCamera();
    return () => {
      stopCamera();
    };
  }, []);

  const startCamera = async () => {
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: 1280, height: 720 },
        audio: false,
      });
      setStream(mediaStream);
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Camera Error",
        description: "Could not access camera. Please check permissions.",
      });
      onClose();
    }
  };

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
    }
  };

  const capturePhoto = () => {
    if (!videoRef.current || !canvasRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Apply filter and draw video frame
    ctx.filter = FILTERS[selectedFilter].filter;
    ctx.drawImage(video, 0, 0);
    
    // Reset filter for text drawing
    ctx.filter = "none";

    // Draw sticker directly on the canvas if selected
    if (selectedSticker) {
      ctx.font = "100px Arial";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(selectedSticker, canvas.width / 2, canvas.height / 2);
    }

    setCapturedImage(canvas.toDataURL("image/jpeg", 0.9));
  };

  const retakePhoto = () => {
    setCapturedImage(null);
    setSelectedFilter(0);
    setCaption("");
    setSelectedSticker(null);
    setShowCaption(false);
    setShowStickers(false);
  };

  const confirmPhoto = async () => {
    if (!canvasRef.current || isProcessing) return;

    setIsProcessing(true);

    try {
      // Create a new canvas to apply sticker if needed
      const finalCanvas = document.createElement("canvas");
      const sourceCanvas = canvasRef.current;
      
      finalCanvas.width = sourceCanvas.width;
      finalCanvas.height = sourceCanvas.height;
      
      const ctx = finalCanvas.getContext("2d");
      if (!ctx) {
        throw new Error("Failed to get canvas context");
      }

      // Draw the captured image
      const img = new Image();
      img.src = capturedImage!;
      
      await new Promise<void>((resolve, reject) => {
        img.onload = () => {
          ctx.drawImage(img, 0, 0);
          
          // Draw sticker if selected
          if (selectedSticker) {
            ctx.font = "100px Arial";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(selectedSticker, finalCanvas.width / 2, finalCanvas.height / 2);
          }
          
          resolve();
        };
        img.onerror = reject;
      });

      // Convert to blob
      finalCanvas.toBlob((blob) => {
        if (blob) {
          onCapture(blob, caption, selectedSticker);
          stopCamera();
        } else {
          throw new Error("Failed to create image blob");
        }
        setIsProcessing(false);
      }, "image/jpeg", 0.9);
    } catch (error) {
      console.error("Error processing photo:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to process photo. Please try again.",
      });
      setIsProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-background flex flex-col animate-fade-in">
      {/* Header */}
      <div className="p-4 flex items-center justify-between border-b border-border">
        <h2 className="text-lg font-semibold">Create Post</h2>
        <Button size="icon" variant="ghost" onClick={onClose}>
          <X className="h-5 w-5" />
        </Button>
      </div>

      {/* Camera/Preview */}
      <div className="flex-1 relative bg-black flex items-center justify-center overflow-hidden">
        {!capturedImage ? (
          <>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              className="w-full h-full object-cover"
              style={{ filter: FILTERS[selectedFilter].filter }}
            />
            <canvas ref={canvasRef} className="hidden" />
          </>
        ) : (
          <div className="relative w-full h-full flex items-center justify-center">
            <img
              src={capturedImage}
              alt="Captured"
              className="w-full h-full object-contain"
            />
            
            {/* Sticker Overlay */}
            {selectedSticker && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <span className="text-8xl drop-shadow-lg">{selectedSticker}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Caption Input */}
      {capturedImage && showCaption && (
        <div className="p-4 bg-card border-t border-border">
          <Input
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Add a caption..."
            className="w-full"
            maxLength={200}
          />
        </div>
      )}

      {/* Stickers */}
      {capturedImage && showStickers && (
        <div className="p-4 bg-card border-t border-border">
          <div className="flex gap-2 overflow-x-auto pb-2">
            {STICKERS.map((sticker) => (
              <button
                key={sticker}
                onClick={() => {
                  const newSticker = sticker === selectedSticker ? null : sticker;
                  setSelectedSticker(newSticker);
                  
                  // Redraw the photo with the new sticker
                  if (canvasRef.current && capturedImage) {
                    const canvas = canvasRef.current;
                    const ctx = canvas.getContext("2d");
                    if (ctx) {
                      const img = new Image();
                      img.onload = () => {
                        ctx.clearRect(0, 0, canvas.width, canvas.height);
                        ctx.drawImage(img, 0, 0);
                        
                        if (newSticker) {
                          ctx.font = "100px Arial";
                          ctx.textAlign = "center";
                          ctx.textBaseline = "middle";
                          ctx.fillText(newSticker, canvas.width / 2, canvas.height / 2);
                        }
                        
                        setCapturedImage(canvas.toDataURL("image/jpeg", 0.9));
                      };
                      img.src = capturedImage;
                    }
                  }
                }}
                className={`flex-shrink-0 w-12 h-12 rounded-lg text-3xl flex items-center justify-center transition-all ${
                  selectedSticker === sticker
                    ? "bg-primary/20 scale-110"
                    : "bg-muted hover:bg-muted/80"
                }`}
              >
                {sticker}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Filters */}
      {!capturedImage && (
        <div className="p-4 bg-card border-t border-border">
          <div className="flex gap-2 overflow-x-auto pb-2">
            {FILTERS.map((filter, index) => (
              <button
                key={filter.name}
                onClick={() => setSelectedFilter(index)}
                className={`flex-shrink-0 px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                  selectedFilter === index
                    ? "bg-gradient-primary text-primary-foreground"
                    : "bg-muted hover:bg-muted/80"
                }`}
              >
                {filter.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Controls */}
      <div className="p-6 bg-card border-t border-border">
        {!capturedImage ? (
          <div className="flex justify-center">
            <Button
              size="lg"
              onClick={capturePhoto}
              className="w-16 h-16 rounded-full bg-gradient-primary p-0"
            >
              <Camera className="h-8 w-8" />
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Action Buttons */}
            <div className="flex gap-2 justify-center">
              <Button
                size="icon"
                variant="outline"
                onClick={() => {
                  setShowCaption(!showCaption);
                  setShowStickers(false);
                }}
                className={showCaption ? "bg-primary/10" : ""}
                disabled={isProcessing}
              >
                <Type className="h-5 w-5" />
              </Button>
              <Button
                size="icon"
                variant="outline"
                onClick={() => {
                  setShowStickers(!showStickers);
                  setShowCaption(false);
                }}
                className={showStickers ? "bg-primary/10" : ""}
                disabled={isProcessing}
              >
                <Sticker className="h-5 w-5" />
              </Button>
            </div>

            {/* Post/Retake Buttons */}
            <div className="flex gap-4 justify-center">
              <Button
                size="lg"
                variant="outline"
                onClick={retakePhoto}
                className="rounded-full"
                disabled={isProcessing}
              >
                <RotateCcw className="h-5 w-5 mr-2" />
                Retake
              </Button>
              <Button
                size="lg"
                onClick={confirmPhoto}
                className="rounded-full bg-gradient-primary"
                disabled={isProcessing}
              >
                <Check className="h-5 w-5 mr-2" />
                {isProcessing ? "Processing..." : "Share Post"}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
