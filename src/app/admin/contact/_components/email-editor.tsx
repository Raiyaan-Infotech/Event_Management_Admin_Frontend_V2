"use client";

import { ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { AlignLeft, AlignRight, Bold, ImageIcon, IndentIncrease, Italic, Link2, List, ListOrdered, Maximize, Minimize, Strikethrough, Underline } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

/**
 * The reply editor. Plain contentEditable: email programs need simple HTML (real <ol>/<ul>),
 * which the portal's Quill editor does not write. The server cleans the result again.
 * `start` is put in when `startKey` changes (another template); after that the box owns its text.
 */
export function EmailEditor({ start, startKey, onChange, full, onFull }: { start: string; startKey: string; onChange: (html: string) => void; full: boolean; onFull: (v: boolean) => void }) {
    const box = useRef<HTMLDivElement>(null);
    const range = useRef<Range | null>(null);
    const [active, setActive] = useState<Record<string, boolean>>({});
    const [block, setBlock] = useState("p");
    const [ask, setAsk] = useState<"link" | "image" | null>(null);
    const [url, setUrl] = useState("");

    useEffect(() => {
        if (box.current) box.current.innerHTML = start;
        document.execCommand("defaultParagraphSeparator", false, "p");
        range.current = null;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [startKey]);

    const look = useCallback(() => {
        const sel = window.getSelection();
        if (!sel?.rangeCount || !box.current?.contains(sel.anchorNode)) return;
        range.current = sel.getRangeAt(0).cloneRange();
        setActive(Object.fromEntries(["bold", "italic", "underline", "strikeThrough", "insertUnorderedList", "insertOrderedList", "justifyRight"].map((c) => [c, document.queryCommandState(c)])));
        const tag = String(document.queryCommandValue("formatBlock")).toLowerCase();
        setBlock(["h2", "h3"].includes(tag) ? tag : "p");
    }, []);
    useEffect(() => {
        document.addEventListener("selectionchange", look);
        return () => document.removeEventListener("selectionchange", look);
    }, [look]);

    const run = (command: string, value?: string) => {
        box.current?.focus();
        // A dropdown or the link field took the cursor away; put it back where it was.
        if (range.current) { const sel = window.getSelection(); sel?.removeAllRanges(); sel?.addRange(range.current); }
        document.execCommand("styleWithCSS", false, command.startsWith("justify") ? "true" : "false");
        document.execCommand(command, false, value);
        look();
        onChange(box.current?.innerHTML ?? "");
    };
    const address = /^https?:\/\/\S+\.\S+$/i.test(url.trim()) ? url.trim() : ask === "link" && /^\S+\.\S+$/.test(url.trim()) && !url.includes(":") ? `https://${url.trim()}` : null;
    const insert = () => {
        if (!address) return;
        if (ask === "image") run("insertImage", address);
        else if (range.current && !range.current.collapsed) run("createLink", address);
        else { const a = document.createElement("a"); a.href = address; a.textContent = address; run("insertHTML", a.outerHTML); }
        setAsk(null); setUrl("");
    };

    const tool = (command: string, label: string, icon: ReactNode) => (
        <button
            type="button" title={label} aria-label={label} aria-pressed={Boolean(active[command])} onMouseDown={(e) => e.preventDefault()} onClick={() => run(command)}
            className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-md hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 [&_svg]:h-4 [&_svg]:w-4", active[command] && "bg-primary/10 text-primary")}
        >{icon}</button>
    );
    const bar = <span className="mx-1 h-5 w-px shrink-0 bg-border" aria-hidden />;

    return (
        <div className={cn("flex flex-col rounded-lg border border-input", full && "min-h-[50dvh]")}>
            <div role="toolbar" aria-label="Text formatting" className="flex flex-wrap items-center gap-0.5 border-b border-border px-2 py-1.5">
                <div className="w-[124px]">
                    <Select value={block} onValueChange={(v) => { setBlock(v); run("formatBlock", v); }}>
                        <SelectTrigger aria-label="Text style" className="h-8 border-0"><SelectValue /></SelectTrigger>
                        <SelectContent><SelectItem value="p">Paragraph</SelectItem><SelectItem value="h2">Heading</SelectItem><SelectItem value="h3">Subheading</SelectItem></SelectContent>
                    </Select>
                </div>
                {bar}
                {tool("bold", "Bold", <Bold />)}{tool("italic", "Italic", <Italic />)}{tool("underline", "Underline", <Underline />)}{tool("strikeThrough", "Strikethrough", <Strikethrough />)}
                {bar}
                {tool("insertUnorderedList", "Bullet list", <List />)}{tool("insertOrderedList", "Numbered list", <ListOrdered />)}
                {bar}
                {tool("justifyLeft", "Align left", <AlignLeft />)}{tool("justifyRight", "Align right", <AlignRight />)}{tool("indent", "Indent", <IndentIncrease />)}
                {bar}
                <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Add link" title="Add link" onClick={() => setAsk(ask === "link" ? null : "link")}><Link2 /></Button>
                <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Add image" title="Add image" onClick={() => setAsk(ask === "image" ? null : "image")}><ImageIcon /></Button>
                {bar}
                <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={full ? "Exit full screen" : "Full screen"} title={full ? "Exit full screen" : "Full screen"} aria-pressed={full} onClick={() => onFull(!full)}>{full ? <Minimize /> : <Maximize />}</Button>
            </div>
            {ask ? (
                <div className="flex items-center gap-2 border-b border-border bg-muted/30 px-2 py-2">
                    <Input autoFocus aria-label={ask === "link" ? "Link address" : "Image address"} placeholder={ask === "link" ? "https://example.com" : "https://… (address of a picture on the web)"} value={url} onChange={(e) => setUrl(e.target.value)}
                        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); insert(); } }} className="h-8" />
                    <Button size="sm" disabled={!address} onClick={insert}>Insert</Button>
                    <Button size="sm" variant="ghost" onClick={() => { setAsk(null); setUrl(""); }}>Cancel</Button>
                </div>
            ) : null}
            <div
                ref={box} contentEditable suppressContentEditableWarning role="textbox" aria-multiline="true" aria-label="Message"
                onInput={(e) => onChange(e.currentTarget.innerHTML)}
                // Text only: pasted pages bring styles and hidden parts nobody wants in an email.
                onPaste={(e) => { e.preventDefault(); document.execCommand("insertText", false, e.clipboardData.getData("text/plain")); }}
                className="min-h-[180px] flex-1 space-y-2 overflow-y-auto break-words px-4 py-3 text-[14px] leading-relaxed outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/30 [&_a]:text-primary [&_a]:underline [&_blockquote]:pl-8 [&_h2]:text-lg [&_h2]:font-bold [&_h3]:font-semibold [&_img]:max-w-full [&_ol]:list-decimal [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:pl-6"
            />
        </div>
    );
}
