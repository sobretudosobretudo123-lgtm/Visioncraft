import React, { useState, useCallback, useRef } from 'react';
import { useDropzone } from 'react-dropzone';
import { 
  Upload, 
  X, 
  Wand2, 
  Download, 
  Trash2, 
  Image as ImageIcon, 
  Loader2,
  Maximize,
  Square,
  Smartphone
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { GoogleGenAI } from "@google/genai";
import { cn } from '../lib/utils';

type AspectRatio = '1:1' | '16:9' | '9:16';

interface ImageFile {
  file: File;
  preview: string;
}

export default function ImageEditor() {
  const [images, setImages] = useState<ImageFile[]>([]);
  const [prompt, setPrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('1:1');
  const [isGenerating, setIsGenerating] = useState(false);
  const [resultImage, setResultImage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const newImages = acceptedFiles.map(file => ({
      file,
      preview: URL.createObjectURL(file)
    }));
    setImages(prev => [...prev, ...newImages]);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'image/*': [] },
    maxFiles: 5,
    multiple: true
  } as any);

  const removeImage = (index: number) => {
    setImages(prev => {
      const newImages = [...prev];
      URL.revokeObjectURL(newImages[index].preview);
      newImages.splice(index, 1);
      return newImages;
    });
  };

  const clearAll = () => {
    images.forEach(img => URL.revokeObjectURL(img.preview));
    setImages([]);
    setPrompt('');
    setResultImage(null);
    setError(null);
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => {
        const base64 = (reader.result as string).split(',')[1];
        resolve(base64);
      };
      reader.onerror = error => reject(error);
    });
  };

  const handleGenerate = async () => {
    if (!prompt.trim() && images.length === 0) {
      setError('Por favor, forneça um prompt ou faça upload de pelo menos uma imagem.');
      return;
    }

    setIsGenerating(true);
    setError(null);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
      
      const parts: any[] = [{ text: prompt || "Editar ou gerar com base nestas imagens" }];

      for (const img of images) {
        const base64 = await fileToBase64(img.file);
        parts.push({
          inlineData: {
            data: base64,
            mimeType: img.file.type
          }
        });
      }

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: { parts },
        config: {
          imageConfig: {
            aspectRatio: aspectRatio
          }
        }
      });

      let foundImage = false;
      for (const part of response.candidates?.[0]?.content?.parts || []) {
        if (part.inlineData) {
          setResultImage(`data:image/png;base64,${part.inlineData.data}`);
          foundImage = true;
          break;
        }
      }

      if (!foundImage) {
        setError('Nenhuma imagem foi gerada. Tente um prompt diferente.');
      }
    } catch (err: any) {
      console.error('Generation error:', err);
      setError(err.message || 'Ocorreu um erro durante a geração.');
    } finally {
      setIsGenerating(false);
    }
  };

  const downloadImage = () => {
    if (!resultImage) return;
    const link = document.createElement('a');
    link.href = resultImage;
    link.download = `visioncraft-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white p-4 md:p-8 font-sans">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Header */}
        <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-white/10 pb-6">
          <div>
            <h1 className="text-4xl font-bold tracking-tighter bg-gradient-to-r from-orange-500 to-rose-500 bg-clip-text text-transparent">
              VisionCraft AI
            </h1>
            <p className="text-white/50 text-sm mt-1">Geração e Edição Profissional de Imagens</p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={clearAll}
              className="flex items-center gap-2 px-4 py-2 rounded-full border border-white/10 hover:bg-white/5 transition-colors text-sm font-medium"
            >
              <Trash2 size={16} />
              Limpar Tudo
            </button>
          </div>
        </header>

        <main className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Controls Column */}
          <div className="lg:col-span-5 space-y-6">
            {/* Upload Section */}
            <section className="space-y-3">
              <label className="text-xs font-semibold uppercase tracking-wider text-white/40">
                Imagens de Origem (Opcional)
              </label>
              <div
                {...getRootProps()}
                className={cn(
                  "border-2 border-dashed rounded-2xl p-8 transition-all cursor-pointer flex flex-col items-center justify-center gap-3",
                  isDragActive ? "border-orange-500 bg-orange-500/5" : "border-white/10 hover:border-white/20 bg-white/5"
                )}
              >
                <input {...getInputProps()} />
                <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center">
                  <Upload size={24} className="text-orange-500" />
                </div>
                <div className="text-center">
                  <p className="text-sm font-medium">Clique ou arraste imagens aqui</p>
                  <p className="text-xs text-white/40 mt-1">Até 5 imagens para contexto</p>
                </div>
              </div>

              {/* Previews */}
              <div className="grid grid-cols-5 gap-2 mt-4">
                <AnimatePresence>
                  {images.map((img, idx) => (
                    <motion.div
                      key={img.preview}
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.8 }}
                      className="relative aspect-square rounded-lg overflow-hidden border border-white/10 group"
                    >
                      <img src={img.preview} alt="Preview" className="w-full h-full object-cover" />
                      <button
                        onClick={() => removeImage(idx)}
                        className="absolute top-1 right-1 p-1 bg-black/60 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <X size={12} />
                      </button>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            </section>

            {/* Prompt Section */}
            <section className="space-y-3">
              <label className="text-xs font-semibold uppercase tracking-wider text-white/40">
                Prompt de IA
              </label>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Descreva o que você deseja criar ou editar..."
                className="w-full h-32 bg-white/5 border border-white/10 rounded-2xl p-4 text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/50 transition-all resize-none"
              />
            </section>

            {/* Settings Section */}
            <section className="space-y-3">
              <label className="text-xs font-semibold uppercase tracking-wider text-white/40">
                Proporção
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: '1:1', label: 'Quadrado', icon: Square },
                  { id: '16:9', label: 'Paisagem', icon: Maximize },
                  { id: '9:16', label: 'Vertical', icon: Smartphone },
                ].map((ratio) => (
                  <button
                    key={ratio.id}
                    onClick={() => setAspectRatio(ratio.id as AspectRatio)}
                    className={cn(
                      "flex flex-col items-center gap-2 p-3 rounded-xl border transition-all",
                      aspectRatio === ratio.id 
                        ? "border-orange-500 bg-orange-500/10 text-orange-500" 
                        : "border-white/10 bg-white/5 hover:bg-white/10"
                    )}
                  >
                    <ratio.icon size={20} />
                    <span className="text-[10px] font-bold uppercase tracking-tighter">{ratio.label}</span>
                  </button>
                ))}
              </div>
            </section>

            {/* Action Button */}
            <button
              onClick={handleGenerate}
              disabled={isGenerating}
              className={cn(
                "w-full py-4 rounded-2xl font-bold flex items-center justify-center gap-2 transition-all shadow-lg",
                isGenerating 
                  ? "bg-white/10 cursor-not-allowed" 
                  : "bg-gradient-to-r from-orange-500 to-rose-500 hover:scale-[1.02] active:scale-[0.98]"
              )}
            >
              {isGenerating ? (
                <>
                  <Loader2 size={20} className="animate-spin" />
                  Gerando Mágica...
                </>
              ) : (
                <>
                  <Wand2 size={20} />
                  Gerar Imagem
                </>
              )}
            </button>

            {error && (
              <p className="text-rose-500 text-xs font-medium text-center bg-rose-500/10 p-3 rounded-xl">
                {error}
              </p>
            )}
          </div>

          {/* Result Column */}
          <div className="lg:col-span-7">
            <div className="relative aspect-square lg:aspect-auto lg:h-[calc(100vh-200px)] bg-white/5 rounded-3xl border border-white/10 overflow-hidden flex items-center justify-center">
              <AnimatePresence mode="wait">
                {resultImage ? (
                  <motion.div
                    key="result"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="relative w-full h-full flex items-center justify-center p-4"
                  >
                    <img 
                      src={resultImage} 
                      alt="Generated result" 
                      className="max-w-full max-h-full object-contain rounded-xl shadow-2xl shadow-orange-500/10"
                    />
                    <div className="absolute bottom-6 right-6 flex gap-2">
                      <button
                        onClick={downloadImage}
                        className="p-3 bg-white text-black rounded-full shadow-xl hover:scale-110 transition-transform flex items-center gap-2 font-bold text-sm px-6"
                      >
                        <Download size={18} />
                        Baixar
                      </button>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="placeholder"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="text-center space-y-4"
                  >
                    <div className="w-20 h-20 rounded-full bg-white/5 flex items-center justify-center mx-auto border border-white/10">
                      <ImageIcon size={32} className="text-white/20" />
                    </div>
                    <div>
                      <p className="text-white/40 font-medium">Sua criação aparecerá aqui</p>
                      <p className="text-white/20 text-xs mt-1">Faça upload de imagens ou escreva um prompt para começar</p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {isGenerating && (
                <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex flex-col items-center justify-center gap-4">
                  <div className="relative">
                    <div className="w-16 h-16 border-4 border-orange-500/20 border-t-orange-500 rounded-full animate-spin" />
                    <Wand2 size={24} className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-orange-500 animate-pulse" />
                  </div>
                  <p className="text-orange-500 font-bold tracking-widest uppercase text-xs">Processando Visão de IA</p>
                </div>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
