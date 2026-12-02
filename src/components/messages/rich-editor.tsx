"use client";

import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  Bold,
  Heading2,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  Quote,
} from "lucide-react";
import { cn } from "@/lib/utils";

// Tiptap with only what the server's sanitiser keeps. Calls onChange with HTML.
export function RichEditor({
  initial,
  onChange,
  label,
}: {
  initial: string;
  onChange: (html: string) => void;
  label: string;
}) {
  const editor = useEditor({
    immediatelyRender: false, // server render has no editor; avoids a hydration mismatch
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        link: { openOnClick: false },
        underline: false,
        code: false,
        codeBlock: false,
        horizontalRule: false,
      }),
    ],
    content: initial,
    editorProps: {
      attributes: {
        "aria-label": label,
        role: "textbox",
        "aria-multiline": "true",
      },
    },
    onUpdate: ({ editor }) => onChange(editor.isEmpty ? "" : editor.getHTML()),
  });
  if (!editor) return <div className="min-h-64 rounded-lg border" />;

  const run = (f: () => boolean) => f();
  const tools = [
    ["Bold", Bold, "bold", () => editor.chain().focus().toggleBold().run()],
    [
      "Italic",
      Italic,
      "italic",
      () => editor.chain().focus().toggleItalic().run(),
    ],
    [
      "Heading",
      Heading2,
      "heading",
      () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
    ],
    [
      "Bulleted list",
      List,
      "bulletList",
      () => editor.chain().focus().toggleBulletList().run(),
    ],
    [
      "Numbered list",
      ListOrdered,
      "orderedList",
      () => editor.chain().focus().toggleOrderedList().run(),
    ],
    [
      "Quote",
      Quote,
      "blockquote",
      () => editor.chain().focus().toggleBlockquote().run(),
    ],
    [
      "Link",
      LinkIcon,
      "link",
      () => {
        if (editor.isActive("link"))
          return editor.chain().focus().unsetLink().run();
        const typed = window.prompt("Link address (https://…)")?.trim();
        if (!typed) return false;
        // "example.com" would become a path inside this app, so add https:// unless a scheme is there.
        const href = /^[a-z][a-z0-9+.-]*:/i.test(typed)
          ? typed
          : `https://${typed}`;
        return editor.chain().focus().setLink({ href }).run();
      },
    ],
  ] as const;

  return (
    <div className="rounded-lg border bg-card focus-within:border-ring">
      <div
        role="toolbar"
        aria-label="Formatting"
        className="flex flex-wrap gap-1 border-b p-1"
      >
        {tools.map(([name, Icon, mark, fn]) => (
          <button
            key={name}
            type="button"
            title={name}
            aria-label={name}
            aria-pressed={editor.isActive(mark)}
            onClick={() => run(fn)}
            className={cn(
              "flex size-11 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 sm:size-8",
              editor.isActive(mark) && "bg-muted text-foreground",
            )}
          >
            <Icon aria-hidden className="size-4" />
          </button>
        ))}
      </div>
      <EditorContent editor={editor} className="rich p-3" />
    </div>
  );
}
