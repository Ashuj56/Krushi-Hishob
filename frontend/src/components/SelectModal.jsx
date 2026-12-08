import React, { useState, useMemo, useEffect } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Check, Search, X } from "lucide-react";

/**
 * Custom mobile-friendly picker replacing native <select> dropdowns.
 * Opens a clean bottom-sheet / modal list with large touch targets and optional search.
 */
export default function SelectModal({
  value,
  onChange,
  options = [],
  placeholder = "Select...",
  title = "Select",
  searchable = false,
  searchPlaceholder = "Search...",
  emptyText = "No options available",
  icon: LeadingIcon = null,
  renderTrigger = null,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!open) setQuery("");
  }, [open]);

  const selectedOption = options.find((o) => String(o.value) === String(value));

  const filtered = useMemo(() => {
    if (!searchable || !query.trim()) return options;
    const q = query.toLowerCase().trim();
    return options.filter(
      (o) =>
        (o.label && o.label.toLowerCase().includes(q)) ||
        (o.sub && o.sub.toLowerCase().includes(q)) ||
        (o.searchText && o.searchText.toLowerCase().includes(q))
    );
  }, [options, query, searchable]);

  return (
    <>
      {renderTrigger ? (
        renderTrigger({ open, onOpen: () => setOpen(true), selectedOption })
      ) : (
        <button
          type="button"
          className="picker-trigger"
          onClick={() => setOpen(true)}
          aria-haspopup="listbox"
          aria-expanded={open}
        >
          <span className="picker-trigger-left">
            {LeadingIcon && <LeadingIcon size={18} className="picker-trigger-icon" />}
            <span className={selectedOption ? "picker-trigger-text" : "picker-trigger-placeholder"}>
              {selectedOption ? selectedOption.label : placeholder}
            </span>
          </span>
          <ChevronDown size={18} className="picker-trigger-chevron" />
        </button>
      )}

      {open &&
        createPortal(
          <div className="modal-backdrop picker-backdrop" onClick={() => setOpen(false)}>
          <div
            className="picker-sheet"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={title}
          >
            <div className="picker-sheet-header">
              <h3 className="picker-sheet-title">{title}</h3>
              <button
                type="button"
                className="picker-close-btn"
                onClick={() => setOpen(false)}
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            {searchable && options.length > 0 && (
              <div className="search-bar-wrap" style={{ marginBottom: 10 }}>
                <Search size={17} className="search-icon" />
                <input
                  type="text"
                  className="search-input"
                  placeholder={searchPlaceholder}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  autoFocus
                />
                {query && (
                  <button
                    type="button"
                    className="search-clear-btn"
                    onClick={() => setQuery("")}
                    aria-label="Clear"
                  >
                    <X size={15} />
                  </button>
                )}
              </div>
            )}

            <div className="picker-options-list" role="listbox">
              {filtered.length === 0 ? (
                <div className="picker-empty">{emptyText}</div>
              ) : (
                filtered.map((opt) => {
                  const isSelected = String(opt.value) === String(value);
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      className={`picker-option ${isSelected ? "selected" : ""}`}
                      onClick={() => {
                        onChange(String(opt.value));
                        setOpen(false);
                      }}
                    >
                      <div className="picker-option-main">
                        {opt.badge && <span className="picker-option-badge">{opt.badge}</span>}
                        <div className="picker-option-text">
                          <span className="picker-option-label">{opt.label}</span>
                          {opt.sub && <span className="picker-option-sub">{opt.sub}</span>}
                        </div>
                      </div>
                      {isSelected && (
                        <span className="picker-option-check">
                          <Check size={18} strokeWidth={2.8} />
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>,
          document.body
        )}
    </>
  );
}
