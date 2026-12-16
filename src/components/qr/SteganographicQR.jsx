import React, { useState, useRef, useEffect } from 'react';
import { embedPayload, readPayload } from './pngPayload.js';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Upload, Download, Eye, EyeOff, Image as ImageIcon, Scan, AlertCircle } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from 'sonner';

export default function SteganographicQR({ qrPayload, qrGenerated, onEmbedded, onCreate }) {
  const [coverImage, setCoverImage] = useState(null);
  const [coverImageUrl, setCoverImageUrl] = useState(null);
  const [coverImageLoaded, setCoverImageLoaded] = useState(false);
  const [stegoImage, setStegoImage] = useState(null);
  const [isEncoding, setIsEncoding] = useState(false);
  const [isDecoding, setIsDecoding] = useState(false);
  const [decodedData, setDecodedData] = useState(null);
  const [extractedImage, setExtractedImage] = useState(null);
  const [error, setError] = useState(null);
  const fileInputRef = useRef(null);
  const decodeInputRef = useRef(null);
  const coverImgRef = useRef(null);

  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    e.target.value = '';
    if (!['image/png','image/jpeg'].includes(file.type) || file.size > 10*1024*1024) {
      setError('Choose a PNG or JPEG up to 10 MB.');
      toast.error('Invalid file type');
      return;
    }

    setError(null);
    setStegoImage(null);
    setCoverImage(file);
    setCoverImageLoaded(false);
    
    const reader = new FileReader();
    reader.onload = (event) => {
      setCoverImageUrl(event.target.result);
    };
    reader.onerror = () => {
      setError('Failed to read image file. Please try again.');
      toast.error('Failed to read image');
    };
    reader.readAsDataURL(file);
  };

  const handleImageLoad = () => {
    setCoverImageLoaded(true);
    setError(null);
  };

  const handleImageError = () => {
    setError('Failed to load image. Please try a different image.');
    setCoverImageLoaded(false);
    toast.error('Image load failed');
  };

  const encodeQRInImage = async () => {
    if (!coverImage || !qrPayload || !coverImageUrl || !coverImageLoaded) {
      setError('Please wait for the image to fully load before encoding');
      toast.error('Image not ready');
      return;
    }

    setIsEncoding(true);
    setError(null);

    try {
      const img = coverImgRef.current;
      if (!img || !img.complete) {
        throw new Error('Image not properly loaded');
      }

      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth || img.width;
      canvas.height = img.naturalHeight || img.height;
      if (canvas.width * canvas.height > 16000000) throw new Error('Choose an image under 16 megapixels.');
      if (canvas.width === 0 || canvas.height === 0) {
        throw new Error('Invalid image dimensions');
      }

      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) {
        throw new Error('Could not get canvas context');
      }
      
      // Transparent pixels cannot retain arbitrary low bits through canvas premultiplication.
      ctx.fillStyle = '#fff';
      ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      embedPayload(imageData.data, qrPayload);
      ctx.putImageData(imageData, 0, 0);
      
      canvas.toBlob((blob) => {
        if (blob) {
          const url = URL.createObjectURL(blob);
          setStegoImage(url);
          if (onEmbedded) {
            onEmbedded(url, 'lsb');
          }
          toast.success('QR data hidden in image successfully!');
        } else {
          setError('Failed to create steganographic image');
          toast.error('Encoding failed');
        }
        setIsEncoding(false);
      }, 'image/png');

    } catch (err) {
      console.error('Encoding error:', err);
      setError(err.message || 'Failed to encode QR code into image');
      toast.error(err.message || 'Encoding failed');
      setIsEncoding(false);
    }
  };

  const decodeQRFromImage = async (file) => {
    setIsDecoding(true);
    setDecodedData(null);
    setError(null);

    try {
      const reader = new FileReader();
      
      const dataUrl = await new Promise((resolve, reject) => {
        reader.onload = (e) => resolve(e.target.result);
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsDataURL(file);
      });

      const img = new Image();
      
      await new Promise((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Failed to load image'));
        img.src = dataUrl;
      });

      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      if (canvas.width * canvas.height > 16000000) throw new Error('Choose an image under 16 megapixels.');
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      
      if (!ctx) {
        throw new Error('Could not get canvas context');
      }
      
      ctx.drawImage(img, 0, 0);

      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const pixels = imageData.data;

      const hiddenData = readPayload(pixels);
      setDecodedData(hiddenData);
      setExtractedImage(dataUrl);
      setIsDecoding(false);
      toast.success('Hidden data extracted successfully!');
      
    } catch (err) {
      console.error('Decoding error:', err);
      setError(err.message || 'Failed to decode image');
      toast.error(err.message || 'Decoding failed');
      setIsDecoding(false);
    }
  };

  const handleDecodeUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    e.target.value = '';
    setDecodedData(null);
    if (file.type !== 'image/png' || file.size > 64*1024*1024) {
      setError('Use an original PNG up to 64 MB.');
      toast.error('Invalid file type');
      return;
    }

    decodeQRFromImage(file);
  };

  const downloadStegoImage = () => {
    if (!stegoImage) return;
    
    const link = document.createElement('a');
    link.href = stegoImage;
    link.download = 'steganographic-qr.png';
    link.click();
    toast.success('Steganographic image downloaded');
  };

  useEffect(() => {
    return () => {
      if (stegoImage) URL.revokeObjectURL(stegoImage);
    };
  }, [stegoImage]);

  return (
    <Card className="bg-gray-900 border-gray-800">
      <CardHeader>
        <CardTitle className="text-white flex items-center gap-2">
          <EyeOff className="w-5 h-5" />
          PNG payload
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="encode" onValueChange={()=>setError(null)}>
          <TabsList className="grid w-full grid-cols-2 bg-gray-800">
            <TabsTrigger value="encode" className="text-white data-[state=active]:text-blue-400">
              Encode (Hide)
            </TabsTrigger>
            <TabsTrigger value="decode" className="text-white data-[state=active]:text-blue-400">
              Decode (Extract)
            </TabsTrigger>
          </TabsList>

          <TabsContent value="encode" className="space-y-6">
            {!qrGenerated && (
              <Alert className="bg-yellow-500/10 border-yellow-500/30">
                <AlertDescription className="text-white">
                  Generate a code first, or choose Decode to read an existing PNG.
                  <Button className="mt-3 block bg-cyan-200 text-slate-950 hover:bg-white" onClick={onCreate}>Create a QR code</Button>
                </AlertDescription>
              </Alert>
            )}

            {error && (
              <Alert className="bg-red-500/10 border-red-500/30">
                <AlertCircle className="h-4 w-4 text-red-400" />
                <AlertDescription className="text-white ml-2">
                  {error}
                </AlertDescription>
              </Alert>
            )}

            {qrGenerated && (
              <>
                <div>
                  <Label className="text-white mb-2 block">Step 1: Upload Cover Image</Label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/jpg"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                  
                  {coverImageUrl ? (
                    <div className="space-y-3">
                      <div className="border-2 border-gray-700 rounded-lg p-4 bg-gray-800">
                        <img 
                          ref={coverImgRef}
                          src={coverImageUrl} 
                          alt="Cover" 
                          className="max-w-full max-h-48 mx-auto rounded"
                          onLoad={handleImageLoad}
                          onError={handleImageError}
                        />
                        {!coverImageLoaded && (
                          <p className="text-center text-gray-400 text-sm mt-2">Loading image...</p>
                        )}
                      </div>
                      <Button
                        onClick={() => {
                          fileInputRef.current?.click();
                          setStegoImage(null);
                        }}
                        variant="outline"
                        className="w-full border-blue-500/50 hover:bg-blue-500/10 text-white"
                      >
                        <Upload className="w-4 h-4 mr-2" />
                        Change Image
                      </Button>
                    </div>
                  ) : (
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full border-2 border-dashed border-gray-700 rounded-lg p-8 hover:border-blue-500/50 transition-colors"
                    >
                      <Upload className="w-12 h-12 text-gray-500 mx-auto mb-3" />
                      <p className="text-white">Click to upload cover image</p>
                      <p className="text-xs text-gray-300 mt-1">PNG or JPG up to 10 MB and 16 MP. Transparent areas become white.</p>
                    </button>
                  )}
                </div>

                <Button
                  onClick={encodeQRInImage}
                  disabled={!coverImage || !coverImageLoaded || isEncoding}
                  className="w-full bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white disabled:opacity-50"
                >
                  {isEncoding ? (
                    <>
                      <EyeOff className="w-4 h-4 mr-2 animate-pulse" />
                      Hiding QR in Image...
                    </>
                  ) : !coverImageLoaded && coverImage ? (
                    <>
                      <AlertCircle className="w-4 h-4 mr-2" />
                      Waiting for image to load...
                    </>
                  ) : (
                    <>
                      <EyeOff className="w-4 h-4 mr-2" />
                      Hide QR Code in Image (LSB Encoding)
                    </>
                  )}
                </Button>

                {stegoImage && (
                  <div className="space-y-3">
                    <Alert className="bg-green-500/10 border-green-500/30">
                      <AlertDescription className="text-white">
                        <strong>QR text embedded in PNG</strong>
                        <p className="text-xs text-gray-400 mt-1">
                          Keep this PNG at its original size. You can test it in Decode.
                        </p>
                      </AlertDescription>
                    </Alert>

                    <div className="border-2 border-green-500/30 rounded-lg p-4 bg-gray-800">
                      <Label className="text-white text-sm mb-2 block">Steganographic Image</Label>
                      <img 
                        src={stegoImage} 
                        alt="Steganographic" 
                        className="max-w-full max-h-48 mx-auto rounded mb-3"
                      />
                      <p className="text-xs text-gray-400 text-center">
                        Contains hidden text. A standard QR scanner cannot read this layer.
                      </p>
                    </div>

                    <Button
                      onClick={downloadStegoImage}
                      variant="outline"
                      className="w-full border-green-500/50 text-green-400 hover:bg-green-500/10"
                    >
                      <Download className="w-4 h-4 mr-2" />
                      Download Steganographic Image
                    </Button>
                  </div>
                )}

                <Alert className="bg-blue-500/10 border-blue-500/30">
                  <AlertDescription className="text-xs text-white">
                    <strong>How it works:</strong> LSB (Least Significant Bit) encoding hides data by modifying the last bit of each RGB pixel. Changes are invisible to human eyes but can be extracted programmatically.
                  </AlertDescription>
                </Alert>
              </>
            )}
          </TabsContent>

          <TabsContent value="decode" className="space-y-6">
            {error && (
              <Alert className="bg-red-500/10 border-red-500/30">
                <AlertCircle className="h-4 w-4 text-red-400" />
                <AlertDescription className="text-white ml-2">
                  {error}
                </AlertDescription>
              </Alert>
            )}

            <div>
              <Label className="text-white mb-2 block">Upload Image to Extract Hidden QR</Label>
              <input
                ref={decodeInputRef}
                type="file"
                accept="image/png"
                onChange={handleDecodeUpload}
                className="hidden"
              />
              
              <button
                onClick={() => decodeInputRef.current?.click()}
                className="w-full border-2 border-dashed border-gray-700 rounded-lg p-8 hover:border-blue-500/50 transition-colors disabled:opacity-50"
                disabled={isDecoding}
              >
                {isDecoding ? (
                  <>
                    <Scan className="w-12 h-12 text-blue-400 mx-auto mb-3 animate-pulse" />
                    <p className="text-white">Extracting hidden data...</p>
                  </>
                ) : (
                  <>
                    <Scan className="w-12 h-12 text-gray-500 mx-auto mb-3" />
                    <p className="text-white">Click to upload steganographic image</p>
                    <p className="text-xs text-gray-300 mt-1">Use the exported PNG. Compression and resizing can damage its hidden text.</p>
                  </>
                )}
              </button>
            </div>

            {decodedData && (
              <div className="space-y-3">
                <Alert className="bg-green-500/10 border-green-500/30">
                  <AlertDescription className="text-white">
                    <strong>✓ Hidden QR Data Extracted!</strong>
                  </AlertDescription>
                </Alert>

                {extractedImage && (
                  <div className="border-2 border-gray-700 rounded-lg p-4 bg-gray-800">
                    <Label className="text-white text-sm mb-2 block">Original Image</Label>
                    <img 
                      src={extractedImage} 
                      alt="Extracted" 
                      className="max-w-full max-h-32 mx-auto rounded"
                    />
                  </div>
                )}

                <div className="bg-gray-800 border border-gray-700 rounded-lg p-4">
                  <Label className="text-white text-sm mb-2 block">Extracted QR Payload</Label>
                  <div className="bg-gray-900 p-3 rounded border border-gray-700">
                    <p className="text-white text-sm font-mono break-all">{decodedData}</p>
                  </div>
                </div>
              </div>
            )}

            <Alert className="bg-blue-500/10 border-blue-500/30">
              <AlertDescription className="text-xs text-white">
                Hidden text can be read by others. Treat extracted links as untrusted.
              </AlertDescription>
            </Alert>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
