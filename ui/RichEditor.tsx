import React, { useLayoutEffect, useRef, useState } from "react";
import {
  escapeText,
  plain,
  properties,
  token,
  type Language,
  type Measures,
} from "./editorial";
import type { Translate } from "./identity";

export function RichEditor({
  value,
  onChange,
  label,
  t,
  lang,
  technical,
  note = false,
}: {
  value: string;
  onChange: (s: string) => void;
  label: string;
  t: Translate;
  lang: Language;
  technical?: Measures["technical"];
  note?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const range = useRef<Range | null>(null);
  const [link, setLink] = useState(false),
    [url, setUrl] = useState("");
  useLayoutEffect(() => {
    const el = ref.current!;
    if (el.innerHTML !== value && document.activeElement !== el)
      el.innerHTML = value;
  }, [value]);
  function remember() {
    const s = window.getSelection();
    if (
      s?.rangeCount &&
      ref.current?.contains(s.getRangeAt(0).commonAncestorContainer)
    )
      range.current = s.getRangeAt(0).cloneRange();
  }
  function command(name: string, arg = "") {
    const el = ref.current!;
    remember();
    el.focus();
    const s = window.getSelection()!;
    if (range.current && el.contains(range.current.commonAncestorContainer)) {
      s.removeAllRanges();
      s.addRange(range.current);
    } else {
      s.selectAllChildren(el);
      s.collapseToEnd();
    }
    // Chromium can leave the caret inside a non-editable token.
    if (name === "insertHTML" && arg.includes("data-field=")) {
      const range = s.getRangeAt(0);
      const node = range.startContainer;
      const token = (
        node instanceof Element ? node : node.parentElement
      )?.closest("[data-field]");
      if (token && el.contains(token)) {
        range.setStartAfter(token);
        range.collapse(true);
      }
      const before = el.innerHTML;
      if (
        range.startContainer.childNodes[range.startOffset - 1] instanceof
          HTMLElement &&
        (range.startContainer.childNodes[range.startOffset - 1] as HTMLElement)
          .dataset.field
      )
        arg = " " + arg;
      document.execCommand(name, false, arg);
      if (el.innerHTML === before) {
        const fragment = range.createContextualFragment(arg);
        const last = fragment.lastChild!;
        range.deleteContents();
        range.insertNode(fragment);
        range.setStartAfter(last);
        range.collapse(true);
        onChange(el.innerHTML);
      }
    } else document.execCommand(name, false, arg);
    remember();
  }
  function tool(text: string, title: string, cmd: string, arg = "") {
    return (
      <button
        key={cmd + arg}
        title={title}
        aria-label={title}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => (cmd === "link" ? setLink(!link) : command(cmd, arg))}
      >
        {text}
      </button>
    );
  }
  const text = plain(value);
  return (
    <div className="rich">
      <div className="tools" role="toolbar" aria-label={label}>
        {tool("𝗕", t("Gras", "Bold"), "bold")}
        {tool("𝘐", t("Italique", "Italic"), "italic")}
        {!note && (
          <>
            {tool("U̲", t("Souligné", "Underline"), "underline")}
            <i />
            {tool("H2", t("Titre", "Heading"), "formatBlock", "H2")}
            {tool("H3", t("Sous-titre", "Subheading"), "formatBlock", "H3")}
            {tool("¶", t("Paragraphe", "Paragraph"), "formatBlock", "P")}
          </>
        )}
        <i />
        {tool("• ≡", t("Liste à puces", "Bullet list"), "insertUnorderedList")}
        {tool(
          "1 ≡",
          t("Liste numérotée", "Numbered list"),
          "insertOrderedList",
        )}
        {tool(t("Lien", "Link"), t("Insérer un lien", "Insert link"), "link")}
        {tool("Tx", t("Effacer le format", "Clear formatting"), "removeFormat")}
        {!note && (
          <select
            aria-label={t("Insérer une propriété", "Insert property")}
            value=""
            onChange={(e) => {
              const [key, mode] = e.target.value.split(":");
              if (key)
                command(
                  "insertHTML",
                  token(key, mode === "optional", lang, technical),
                );
            }}
          >
            <option value="" disabled>
              {t("+ Propriété", "+ Property")}
            </option>
            {["required", "optional"].map((mode) => (
              <optgroup
                key={mode}
                label={
                  mode === "required"
                    ? t("Obligatoire", "Required")
                    : t("◇ Si renseigné", "◇ If present")
                }
              >
                {Object.entries(properties).map(([key, [fr, en]]) => (
                  <option key={key} value={key + ":" + mode}>
                    {t(fr, en)}
                  </option>
                ))}
                {Object.entries(technical ?? {}).map(([id, f]) => (
                  <option key={id} value={id + ":" + mode}>
                    {lang === "en" ? f.english : f.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        )}
        <span />
        {tool("↶", t("Annuler la frappe", "Undo"), "undo")}
        {tool("↷", t("Rétablir", "Redo"), "redo")}
      </div>
      {link && (
        <div className="link-row">
          <input
            aria-label="URL"
            type="url"
            placeholder="https://"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
          <button
            disabled={!/^https?:\/\/\S+$/i.test(url)}
            onClick={() => {
              if (!range.current || range.current.collapsed)
                command(
                  "insertHTML",
                  '<a href="' +
                    escapeText(url).replaceAll('"', "&quot;") +
                    '">' +
                    escapeText(url) +
                    "</a>",
                );
              else command("createLink", url);
              setUrl("");
              setLink(false);
            }}
          >
            {t("Insérer", "Insert")}
          </button>
        </div>
      )}
      <div
        className="prose"
        ref={ref}
        role="textbox"
        aria-label={label}
        aria-multiline
        contentEditable
        suppressContentEditableWarning
        onInput={(e) => {
          remember();
          onChange(
            e.currentTarget.textContent.trim() ? e.currentTarget.innerHTML : "",
          );
        }}
        onKeyUp={remember}
        onMouseUp={remember}
        onBlur={remember}
        onDrop={(e) => e.preventDefault()}
        onPaste={(e) => {
          e.preventDefault();
          document.execCommand(
            "insertText",
            false,
            e.clipboardData.getData("text/plain"),
          );
        }}
      />
      <small className="count">
        {text ? text.split(/\s+/).length : 0} {t("mots", "words")} ·{" "}
        {Array.from(text).length} {t("caractères", "characters")}
      </small>
    </div>
  );
}
