"use client";

import { EditorContent, useEditor } from "@tiptap/react";
import { Color, TextStyle } from "@tiptap/extension-text-style";
import { TableKit } from "@tiptap/extension-table";
import StarterKit from "@tiptap/starter-kit";
import {
  Bold,
  Code,
  Code2,
  Heading2,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  Minus,
  Palette,
  Quote,
  Strikethrough,
  Table,
} from "lucide-react";
import { useState } from "react";
import { TEXT_COLOURS } from "@/lib/text-colours";
import { cn } from "@/lib/utils";

// "example.com" would become a path inside this app, so add https:// unless a scheme is there.
const withScheme = (typed: string) =>
  /^[a-z][a-z0-9+.-]*:/i.test(typed) ? typed : `https://${typed}`;

// Tiptap with only what the server's sanitiser keeps. Calls onChange with HTML.
export function RichEditor({
  initial,
  onChange,
  label,
  tables = false,
}: {
  initial: string;
  onChange: (html: string) => void;
  label: string;
  tables?: boolean; // a Table button (Docs only)
}) {
  const [linking, setLinking] = useState(false);
  const [address, setAddress] = useState("");
  const [colouring, setColouring] = useState(false);
  const editor = useEditor({
    immediatelyRender: false, // server render has no editor; avoids a hydration mismatch
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        link: { openOnClick: false },
        underline: false,
      }),
      TextStyle,
      Color,
      ...(tables ? [TableKit.configure({ table: { resizable: false } })] : []),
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
  const closeLink = () => {
    setLinking(false);
    setAddress("");
    editor.commands.focus();
  };
  const addLink = () => {
    const typed = address.trim();
    if (!typed) return;
    const href = withScheme(typed);
    const chain = editor.chain().focus();
    // Nothing selected: there is no text to link, so the address itself becomes the linked text.
    if (editor.state.selection.empty)
      chain
        .insertContent({
          type: "text",
          text: typed,
          marks: [{ type: "link", attrs: { href } }],
        })
        .run();
    else chain.setLink({ href }).run();
    setLinking(false);
    setAddress("");
  };
  const tools = [
    ["Bold", Bold, "bold", () => editor.chain().focus().toggleBold().run()],
    [
      "Italic",
      Italic,
      "italic",
      () => editor.chain().focus().toggleItalic().run(),
    ],
    [
      "Strikethrough",
      Strikethrough,
      "strike",
      () => editor.chain().focus().toggleStrike().run(),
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
    ["Code", Code, "code", () => editor.chain().focus().toggleCode().run()],
    [
      "Code block",
      Code2,
      "codeBlock",
      () => editor.chain().focus().toggleCodeBlock().run(),
    ],
    [
      "Divider",
      Minus,
      "horizontalRule",
      () => editor.chain().focus().setHorizontalRule().run(),
    ],
    ...(tables
      ? ([
          [
            "Table",
            Table,
            "table",
            () =>
              editor.isActive("table") ||
              editor
                .chain()
                .focus()
                .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
                .run(),
          ],
        ] as const)
      : []),
    [
      "Text colour",
      Palette,
      "textStyle",
      () => {
        setColouring((open) => !open);
        return true;
      },
    ],
    [
      "Link",
      LinkIcon,
      "link",
      () => {
        if (editor.isActive("link"))
          return editor.chain().focus().unsetLink().run();
        setLinking((open) => !open);
        return true;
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
      {tables && editor.isActive("table") && (
        <div
          role="group"
          aria-label="Table"
          className="flex flex-wrap items-center gap-1 border-b p-1.5"
        >
          {(
            [
              ["Add row", () => editor.chain().focus().addRowAfter().run()],
              ["Delete row", () => editor.chain().focus().deleteRow().run()],
              [
                "Add column",
                () => editor.chain().focus().addColumnAfter().run(),
              ],
              [
                "Delete column",
                () => editor.chain().focus().deleteColumn().run(),
              ],
              [
                "Delete table",
                () => editor.chain().focus().deleteTable().run(),
              ],
            ] as const
          ).map(([name, fn]) => (
            <button
              key={name}
              type="button"
              onClick={() => run(fn)}
              className="h-11 rounded-md px-2.5 text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 sm:h-8"
            >
              {name}
            </button>
          ))}
        </div>
      )}
      {colouring && (
        <div
          role="group"
          aria-label="Text colour"
          className="flex flex-wrap items-center gap-1 border-b p-1.5"
        >
          {TEXT_COLOURS.map((c) => (
            <button
              key={c.value}
              type="button"
              title={c.name}
              aria-label={c.name}
              aria-pressed={editor.isActive("textStyle", { color: c.value })}
              onClick={() => {
                editor.chain().focus().setColor(c.value).run();
                setColouring(false);
              }}
              className="flex size-11 items-center justify-center rounded-md outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 sm:size-8"
            >
              <span
                aria-hidden
                className={cn(
                  "size-5 rounded-full",
                  editor.isActive("textStyle", { color: c.value }) &&
                    "ring-2 ring-foreground ring-offset-2 ring-offset-card",
                )}
                style={{ backgroundColor: c.value }}
              />
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              editor.chain().focus().unsetColor().run();
              setColouring(false);
            }}
            className="h-11 rounded-md px-2.5 text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 sm:h-8"
          >
            No colour
          </button>
        </div>
      )}
      {linking && (
        <div className="flex flex-wrap items-center gap-2 border-b p-2">
          <input
            autoFocus
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            autoComplete="off"
            inputMode="url"
            aria-label="Link address"
            placeholder="Link address (https://…)"
            onKeyDown={(e) => {
              // Enter adds the link, not the page's form.
              if (e.key === "Enter") {
                e.preventDefault();
                addLink();
              } else if (e.key === "Escape") closeLink();
            }}
            className="h-11 min-w-0 flex-1 rounded-lg border border-input bg-transparent px-2.5 text-base outline-none focus-visible:border-ring sm:h-9 sm:text-sm"
          />
          <button
            type="button"
            onClick={addLink}
            className="h-11 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:h-9"
          >
            Add link
          </button>
          <button
            type="button"
            onClick={closeLink}
            className="h-11 rounded-lg px-3 text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 sm:h-9"
          >
            Cancel
          </button>
        </div>
      )}
      <EditorContent editor={editor} className="rich p-3" />
    </div>
  );
}
