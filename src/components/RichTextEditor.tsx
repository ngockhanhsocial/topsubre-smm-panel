import { useMemo, useRef, useCallback, useState } from "react";
import { safeHtml } from "@/lib/sanitize";
import ReactQuill from "react-quill-new";
import "react-quill-new/dist/quill.snow.css";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Eye, Code2, Upload, Loader2 } from "lucide-react";

interface RichTextEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  minHeight?: string;
  showPreview?: boolean;
}

export default function RichTextEditor({
  value,
  onChange,
  placeholder = "Nhập nội dung...",
  className,
  minHeight = "120px",
  showPreview = true,
}: RichTextEditorProps) {
  const quillRef = useRef<ReactQuill>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [previewMode, setPreviewMode] = useState(false);
  const [uploading, setUploading] = useState(false);

  const uploadImage = useCallback(async (file: File) => {
    setUploading(true);
    try {
      const ext = file.name.split(".").pop() || "png";
      const fileName = `${Date.now()}-${Math.random().toString(36).substring(2, 8)}.${ext}`;
      const filePath = `uploads/${fileName}`;

      const { error } = await supabase.storage
        .from("editor-uploads")
        .upload(filePath, file, { cacheControl: "3600", upsert: false });

      if (error) throw error;

      const { data: urlData } = supabase.storage
        .from("editor-uploads")
        .getPublicUrl(filePath);

      return urlData.publicUrl;
    } catch (err) {
      console.error("Upload failed:", err);
      return null;
    } finally {
      setUploading(false);
    }
  }, []);

  const imageHandler = useCallback(() => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  }, []);

  const handleFileSelect = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !quillRef.current) return;

    const url = await uploadImage(file);
    if (url) {
      const editor = quillRef.current.getEditor();
      const range = editor.getSelection(true);
      editor.insertEmbed(range.index, "image", url);
      editor.setSelection(range.index + 1, 0);
    }

    // Reset input
    if (fileInputRef.current) fileInputRef.current.value = "";
  }, [uploadImage]);

  const insertImageByUrl = useCallback(() => {
    const url = prompt("Nhập URL hình ảnh:");
    if (url && quillRef.current) {
      const editor = quillRef.current.getEditor();
      const range = editor.getSelection(true);
      editor.insertEmbed(range.index, "image", url);
      editor.setSelection(range.index + 1, 0);
    }
  }, []);

  const modules = useMemo(
    () => ({
      toolbar: {
        container: [
          [{ header: [1, 2, 3, false] }],
          [{ font: [] }],
          [{ size: ["small", false, "large", "huge"] }],
          ["bold", "italic", "underline", "strike"],
          [{ color: [] }, { background: [] }],
          [{ align: [] }],
          [{ list: "ordered" }, { list: "bullet" }],
          [{ indent: "-1" }, { indent: "+1" }],
          ["blockquote", "code-block"],
          ["link", "image", "video"],
          ["clean"],
        ],
        handlers: {
          image: imageHandler,
        },
      },
      clipboard: {
        matchVisual: false,
      },
    }),
    [imageHandler]
  );

  const formats = [
    "header", "font", "size",
    "bold", "italic", "underline", "strike",
    "color", "background",
    "align",
    "list", "indent",
    "blockquote", "code-block",
    "link", "image", "video",
  ];

  return (
    <div className={cn("rich-editor-wrapper", className)}>
      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileSelect}
      />

      {/* Top action bar */}
      <div className="flex items-center gap-1.5 mb-1.5 flex-wrap">
        {uploading && (
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground animate-pulse">
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Đang tải ảnh...
          </span>
        )}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-7 text-xs gap-1"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
        >
          <Upload className="h-3 w-3" /> Upload ảnh
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-7 text-xs gap-1"
          onClick={insertImageByUrl}
        >
          🔗 URL ảnh
        </Button>
        {showPreview && (
          <Button
            type="button"
            variant={previewMode ? "default" : "outline"}
            size="sm"
            className="h-7 text-xs gap-1 ml-auto"
            onClick={() => setPreviewMode(!previewMode)}
          >
            {previewMode ? <Code2 className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
            {previewMode ? "Soạn thảo" : "Xem trước"}
          </Button>
        )}
      </div>

      {previewMode ? (
        <div
          className="border rounded-lg p-4 bg-background prose prose-sm max-w-none overflow-auto"
          style={{ minHeight }}
          dangerouslySetInnerHTML={safeHtml(value || '<p class="text-muted-foreground">Chưa có nội dung</p>')}
        />
      ) : (
        <ReactQuill
          ref={quillRef}
          theme="snow"
          value={value}
          onChange={onChange}
          modules={modules}
          formats={formats}
          placeholder={placeholder}
        />
      )}

      <style>{`
        .rich-editor-wrapper .ql-container {
          min-height: ${minHeight};
          font-size: 14px;
          border-bottom-left-radius: 8px;
          border-bottom-right-radius: 8px;
          background: hsl(var(--background));
          color: hsl(var(--foreground));
          border-color: hsl(var(--border));
        }
        .rich-editor-wrapper .ql-toolbar {
          border-top-left-radius: 8px;
          border-top-right-radius: 8px;
          background: hsl(var(--muted));
          border-color: hsl(var(--border));
          flex-wrap: wrap;
        }
        .rich-editor-wrapper .ql-toolbar .ql-stroke {
          stroke: hsl(var(--foreground));
        }
        .rich-editor-wrapper .ql-toolbar .ql-fill {
          fill: hsl(var(--foreground));
        }
        .rich-editor-wrapper .ql-toolbar .ql-picker-label {
          color: hsl(var(--foreground));
        }
        .rich-editor-wrapper .ql-toolbar button:hover .ql-stroke,
        .rich-editor-wrapper .ql-toolbar .ql-picker-label:hover .ql-stroke {
          stroke: hsl(var(--primary));
        }
        .rich-editor-wrapper .ql-toolbar button:hover .ql-fill,
        .rich-editor-wrapper .ql-toolbar .ql-picker-label:hover .ql-fill {
          fill: hsl(var(--primary));
        }
        .rich-editor-wrapper .ql-toolbar button.ql-active .ql-stroke {
          stroke: hsl(var(--primary));
        }
        .rich-editor-wrapper .ql-toolbar button.ql-active .ql-fill {
          fill: hsl(var(--primary));
        }
        .rich-editor-wrapper .ql-editor {
          min-height: ${minHeight};
          padding: 12px 16px;
        }
        .rich-editor-wrapper .ql-editor.ql-blank::before {
          color: hsl(var(--muted-foreground));
          font-style: normal;
        }
        .rich-editor-wrapper .ql-editor a {
          color: hsl(var(--primary));
        }
        .rich-editor-wrapper .ql-editor img {
          max-width: 100%;
          border-radius: 8px;
        }
        .rich-editor-wrapper .ql-snow .ql-picker-options {
          background: hsl(var(--popover));
          border-color: hsl(var(--border));
          border-radius: 8px;
          box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        }
        .rich-editor-wrapper .ql-snow .ql-picker-item {
          color: hsl(var(--foreground));
        }
        .rich-editor-wrapper .ql-snow .ql-tooltip {
          background: hsl(var(--popover));
          border-color: hsl(var(--border));
          color: hsl(var(--foreground));
          border-radius: 8px;
          box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        }
        .rich-editor-wrapper .ql-snow .ql-tooltip input[type="text"] {
          background: hsl(var(--input));
          border-color: hsl(var(--border));
          color: hsl(var(--foreground));
          border-radius: 4px;
        }
      `}</style>
    </div>
  );
}
